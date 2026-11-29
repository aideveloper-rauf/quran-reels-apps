"""
Phase 2 Audio Alignment Worker (HTTP Contract Service)
-----------------------------------------------------
Provides a stable internal HTTP contract for forced alignment between
canonical Quranic word tokens and recitation audio.

Note: This baseline implementation uses uniform/silence-aware stub timing
marked with low-to-medium confidence (status: "needs_review") so the end-to-end
alignment contract, validation, and manual timing correction UI can be tested
before plugging in a GPU/CPU acoustic forced-alignment model (e.g. CTC / WhisperX).
"""

from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import os


MODEL_VERSION = os.environ.get("ALIGNMENT_MODEL_VERSION", "poc-uniform-baseline-v0.1")
PORT = int(os.environ.get("ALIGNMENT_WORKER_PORT", "5050"))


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

        # Distribute baseline windows across audio_duration_ms with explicit
        # needs_review status so human/benchmark verification is enforced.
        pad_ms = min(300, audio_duration_ms // 10)
        usable_ms = max(1, audio_duration_ms - 2 * pad_ms)
        step = usable_ms / len(words)

        aligned_words = []
        for idx, w in enumerate(words):
            start_ms = int(round(pad_ms + idx * step))
            end_ms = int(round(pad_ms + (idx + 1) * step))
            if end_ms <= start_ms:
                end_ms = start_ms + 1
            aligned_words.append(
                {
                    "wordId": w["wordId"],
                    "startMs": start_ms,
                    "endMs": end_ms,
                    "confidence": 0.65,
                }
            )

        self._send_json(
            200,
            {
                "editionId": req.get("editionId"),
                "reading": req.get("reading", "hafs_an_asim"),
                "audioDurationMs": audio_duration_ms,
                "modelVersion": MODEL_VERSION,
                "overallConfidence": 0.65,
                "status": "needs_review",
                "words": aligned_words,
            },
        )


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", PORT), AlignmentHandler)
    print(f"Alignment worker listening on http://127.0.0.1:{PORT}")
    server.serve_forever()
