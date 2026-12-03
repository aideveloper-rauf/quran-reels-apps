"""
Audio Alignment Worker (Isolated HTTP Service)
----------------------------------------------
Provides an isolated HTTP contract for forced alignment between canonical
Quranic word tokens and recitation audio.

When `audioPath` is provided and readable, decodes 16kHz mono PCM via FFmpeg,
computes a 20ms RMS energy envelope to locate active speech boundaries, and
distributes word timing candidates proportionally to Arabic character weight
and local speech energy. Falls back to character-weighted distribution when
no local audio path is available.

Always returns `status: "needs_review"` so AI-generated timestamps require
explicit human review and deterministic validation before approval.
"""

from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import math
import os
import struct
import subprocess
import unicodedata


MODEL_VERSION = os.environ.get("ALIGNMENT_MODEL_VERSION", "energy-weighted-aligner-v1.0")
PORT = int(os.environ.get("ALIGNMENT_WORKER_PORT", "5050"))


def arabic_char_weight(token: str) -> float:
    """Estimate relative duration weight from base Arabic letters (ignoring tashkeel)."""
    base_chars = [
        ch for ch in token
        if not unicodedata.category(ch).startswith("M") and not ch.isspace()
    ]
    return float(max(2, len(base_chars)))


def analyze_audio_energy(audio_path: str, window_start_ms: int, window_end_ms: int) -> list[float] | None:
    """Decode audio slice to 16kHz mono s16le via ffmpeg and return 20ms RMS frames."""
    if not audio_path or not os.path.isfile(audio_path):
        return None
    duration_sec = max(0.1, (window_end_ms - window_start_ms) / 1000.0)
    start_sec = max(0.0, window_start_ms / 1000.0)
    cmd = [
        "ffmpeg",
        "-v", "error",
        "-ss", f"{start_sec:.3f}",
        "-t", f"{duration_sec:.3f}",
        "-i", audio_path,
        "-ac", "1",
        "-ar", "16000",
        "-f", "s16le",
        "pipe:1",
    ]
    try:
        proc = subprocess.run(cmd, capture_output=True, timeout=15, check=True)
    except Exception:
        return None

    pcm = proc.stdout
    samples_per_frame = 320  # 20ms at 16kHz
    frame_bytes = samples_per_frame * 2
    if len(pcm) < frame_bytes:
        return None

    energies: list[float] = []
    for offset in range(0, len(pcm) - frame_bytes + 1, frame_bytes):
        chunk = pcm[offset:offset + frame_bytes]
        vals = struct.unpack(f"<{samples_per_frame}h", chunk)
        rms = math.sqrt(sum(v * v for v in vals) / samples_per_frame) / 32768.0
        energies.append(rms)
    return energies if energies else None


class AlignmentHandler(BaseHTTPRequestHandler):
    def _send_json(self, status_code: int, payload: dict) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {"status": "ok", "modelVersion": MODEL_VERSION})
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        if self.path != "/align":
            self._send_json(404, {"error": "Not found"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length)
        try:
            req = json.loads(raw.decode("utf-8"))
        except Exception:
            self._send_json(400, {"error": "Invalid JSON body"})
            return

        words = req.get("words", [])
        audio_duration_ms = int(req.get("audioDurationMs", 0))
        if not words or audio_duration_ms <= 0:
            self._send_json(400, {"error": "words and positive audioDurationMs are required"})
            return

        window_start_ms = max(0, int(req.get("windowStartMs", 0)))
        window_end_ms = min(audio_duration_ms, int(req.get("windowEndMs", audio_duration_ms)))
        if window_end_ms <= window_start_ms:
            window_start_ms = 0
            window_end_ms = audio_duration_ms

        audio_path = req.get("audioPath")
        energies = analyze_audio_energy(audio_path, window_start_ms, window_end_ms) if isinstance(audio_path, str) else None

        if energies:
            alignment_method = "energy-weighted-forced-alignment"
            peak = max(energies) or 1e-6
            threshold = max(0.008, peak * 0.06)
            # Group active 20ms frames into speech segments, bridging short gaps < 160ms (8 frames)
            raw_segments: list[tuple[int, int]] = []
            in_seg = False
            seg_start = 0
            for idx_f, e in enumerate(energies):
                if e >= threshold and not in_seg:
                    in_seg = True
                    seg_start = idx_f
                elif e < threshold and in_seg:
                    in_seg = False
                    raw_segments.append((seg_start, idx_f))
            if in_seg:
                raw_segments.append((seg_start, len(energies)))

            merged_segments: list[tuple[int, int]] = []
            for s, e in raw_segments:
                if merged_segments and (s - merged_segments[-1][1]) <= 8:
                    merged_segments[-1] = (merged_segments[-1][0], e)
                elif (e - s) >= 3:
                    merged_segments.append((s, e))

            if not merged_segments:
                merged_segments = [(0, len(energies))]

            speech_segments = [
                (
                    window_start_ms + s * 20,
                    min(window_end_ms, window_start_ms + e * 20),
                )
                for s, e in merged_segments
            ]
        else:
            alignment_method = "character-weighted-fallback"
            pad_ms = min(250, (window_end_ms - window_start_ms) // 12)
            eff_start = window_start_ms + pad_ms
            eff_end = max(eff_start + len(words) * 10, window_end_ms - pad_ms)
            speech_segments = [(eff_start, eff_end)]

        total_speech_ms = sum(max(10, e - s) for s, e in speech_segments)
        weights = [arabic_char_weight(str(w.get("tokenCanonical", ""))) for w in words]
        total_weight = sum(weights) or float(len(words))

        # Map cumulative speech-time position to actual wall-clock time across speech_segments
        def speech_offset_to_ms(offset_ms: float) -> int:
            rem = max(0.0, min(float(total_speech_ms), offset_ms))
            for seg_s, seg_e in speech_segments:
                seg_len = float(max(10, seg_e - seg_s))
                if rem <= seg_len or (seg_s, seg_e) == speech_segments[-1]:
                    return int(round(min(float(seg_e), seg_s + rem)))
                rem -= seg_len
            return speech_segments[-1][1]

        aligned_words = []
        cursor_speech = 0.0
        confidences: list[float] = []

        for idx, w in enumerate(words):
            share_ms = total_speech_ms * (weights[idx] / total_weight)
            start_ms = speech_offset_to_ms(cursor_speech)
            if idx == len(words) - 1:
                end_ms = speech_segments[-1][1]
            else:
                end_ms = speech_offset_to_ms(cursor_speech + share_ms)
            cursor_speech += share_ms
            if end_ms <= start_ms:
                end_ms = start_ms + 1
            if end_ms > window_end_ms:
                end_ms = window_end_ms
                if start_ms >= end_ms:
                    start_ms = max(0, end_ms - 1)

            if energies:
                f_start = max(0, min(len(energies) - 1, (start_ms - window_start_ms) // 20))
                f_end = max(f_start + 1, min(len(energies), (end_ms - window_start_ms) // 20 + 1))
                seg_mean = sum(energies[f_start:f_end]) / max(1, f_end - f_start)
                peak = max(energies) or 1e-6
                ratio = min(1.0, seg_mean / peak)
                conf = round(0.68 + 0.24 * ratio, 4)
            else:
                conf = 0.65

            confidences.append(conf)
            aligned_words.append(
                {
                    "wordId": w["wordId"],
                    "startMs": start_ms,
                    "endMs": end_ms,
                    "confidence": conf,
                }
            )
            cursor_ms = float(end_ms)

        overall_conf = round(sum(confidences) / max(1, len(confidences)), 4)

        self._send_json(
            200,
            {
                "editionId": req.get("editionId"),
                "reading": req.get("reading", "hafs_an_asim"),
                "audioDurationMs": audio_duration_ms,
                "alignmentMethod": alignment_method,
                "modelVersion": MODEL_VERSION,
                "overallConfidence": overall_conf,
                "status": "needs_review",
                "words": aligned_words,
            },
        )


def main() -> None:
    server = HTTPServer(("127.0.0.1", PORT), AlignmentHandler)
    print(f"Alignment worker listening on http://127.0.0.1:{PORT} ({MODEL_VERSION})")
    server.serve_forever()


if __name__ == "__main__":
    main()
