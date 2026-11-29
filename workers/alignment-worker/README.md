# Audio Alignment Worker (Python)

Isolated Python HTTP service for word-level forced alignment against canonical Quran tokens.

## Run Locally
```bash
python workers/alignment-worker/server.py
```

Default port: `5050` (`ALIGNMENT_WORKER_PORT`).

## Endpoints
- `GET /health` — returns `{ "status": "ok", "modelVersion": "..." }`
- `POST /align` — accepts `{ editionId, reading, audioDurationMs, audioUrl?, words: [{ wordId, tokenCanonical }] }` and returns ordered `words: [{ wordId, startMs, endMs, confidence }]` with `status` (`needs_review` or `approved`).

## Important Note
The Phase 2 baseline (`poc-uniform-baseline-v0.1`) always returns `status: "needs_review"` with `0.65` confidence so the Node API validation gates, database persistence, and manual timing correction UI can be verified end-to-end before integrating a calibrated acoustic forced-alignment model.
