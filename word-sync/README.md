# Word sync

Separate sub-project: finds when each word is recited, reciter by reciter, on the InstaBox server. The website only
receives finished, checked files.

1. `server/queue.txt` is the order of work, one reciter at a time.
2. The `wordsync` service on the server handles each surah: downloads the recording listed in `recitations/catalog.json`,
   measures it with two independent speech models and keeps the words on which both agree. It stops if the source is down.
3. `./sync.sh status` shows progress and reciters that are READY TO COLLECT.
4. Every hour `publisher/publish.py` runs on the VPS (`recitation-publish.timer`): it fetches finished reciters, checks each surah
   and puts the good ones in `/srv/recitation-data/word-times`. The site reads them through `api.quranstudio.org/sync/`; no build needed.
   A surah that fails a check keeps ayah highlighting. Results: `/srv/recitation-data/reports/RECITER.json`, `journalctl -u recitation-publish`.
   The reciter named in `/etc/recitation-publish/early` goes live surah by surah while still being measured.
5. Without the file `/etc/recitation-publish/auto` a checked reciter waits in `/srv/recitation-data/waiting`. Publish one by hand:
   `sudo -u recitations python3 /opt/recitations/publish.py approve RECITER`.

`./sync.sh collect` is the older way, into `apps/edge/data`; the site no longer reads that.

Second worker: our VPS (`vps/`, service `wordsync-vps`, folder `/opt/wordsync`)
- Takes its own reciters from `vps/queue.txt`; those are commented out in `server/queue.txt`, so nothing is measured twice.
- Runs all day at the lowest priority, behind the website and the recitation copies. Its processor (2013, no AVX2) is slow: measured
  16 Dec 2026 about 70 s of work for 15 s of recitation with nothing beside it. The publisher collects its reciters like the others.
- Log: `/opt/wordsync/log`. Pause: `systemctl stop wordsync-vps`; finished surahs are kept.

Limits
- InstaBox pauses a free machine after at most 8 hours of work, then it must rest (minutes, up to about 2 h 15 for runs in a row).
  `waker/` runs on the VPS (`wordsync-waker.timer`): it reads the machine's state and resumes it once the whole rest is over,
  only when the pause came from the runtime limit. No pings to keep it awake. Its key is in `/etc/wordsync-waker/key` (root only).
  Log: `journalctl -u wordsync-waker`. Stop it: `systemctl disable --now wordsync-waker.timer`.
- Only Hafs reciters are queued. Warsh, Qaloon and others need their own Quran text first.
`adhkar/` holds the tools used for the Daily Adhkar. `box.sh` runs other heavy jobs on the same server.
