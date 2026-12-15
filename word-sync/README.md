# Word sync

Separate sub-project: finds when each word is recited, reciter by reciter, on the InstaBox server. The website only
receives finished, checked files.

1. `server/queue.txt` is the order of work, one reciter at a time.
2. The `wordsync` service on the server handles each surah: downloads the recording, measures it with a speech model, and
   confirms it with a second source. That is quran.com's published word times where they exist (fitted to our recording
   ayah by ayah), otherwise a second, independent model.
3. `./sync.sh status` shows progress and reciters that are READY TO COLLECT.
4. `./sync.sh collect RECITER` checks every file against the Quran text and puts them in `apps/edge/data` (old files go to `backup/`).
5. Raise `v=` of the word-timings address in `apps/web/src/services/api.ts`, build, test, ask the owner, publish.

Limits
- InstaBox pauses a free machine after at most 8 hours of work, then it must rest (minutes, up to about 2 h 15 for runs in a row).
  `waker/` runs on the VPS (`wordsync-waker.timer`): it reads the machine's state and resumes it once the whole rest is over,
  only when the pause came from the runtime limit. No pings to keep it awake. Its key is in `/etc/wordsync-waker/key` (root only).
  Log: `journalctl -u wordsync-waker`. Stop it: `systemctl disable --now wordsync-waker.timer`.
- Only Hafs reciters are queued. Warsh, Qaloon and others need their own Quran text first.
- Cloudflare's free plan allows 20,000 files per site; a reciter adds 228. Combine the files per reciter before about 75 reciters.

`adhkar/` holds the tools used for the Daily Adhkar. `box.sh` runs other heavy jobs on the same server.
