# Word sync

Finds when each word is recited. The website only receives finished, checked files. Two sources:

**A. MP3Quran's published word timings (first choice, since 16 Dec 2026).** `publisher/import_timings.py`, on the website's VPS.
- Copying is allowed (mp3quran.net/eng/privacy, "Copyrights"). Their documents ask for a note that the times are made automatically: it stands
  in the reader, the source list and the content page.
- Nearly all Hafs recitations are covered. Other riwayahs are skipped: their words are numbered by another text.
- A surah is used only when the recording file has the same size, every word is in our text, the times run forwards and the ayah starts
  agree with the ayah timings. Otherwise it keeps ayah highlighting. A repeated phrase appears twice, in the order heard.
- One reciter: `cd /opt/recitations && sudo -u recitations env PYTHONDONTWRITEBYTECODE=1 python3 import_timings.py RECITER`.
  All, then daily: install `publisher/timings-import.service` and `.timer`. Both run: 157 reciters have words on the site (16 Dec 2026).
- It overwrites older files. Back up first: `tar czf /root/backup-word-times-DATE.tgz -C /srv recitation-data`.
- The edge keeps timing files for a day. When files of a live reciter change, raise `?v=` in `apps/edge/src/worker.ts` and `&v=` in `services/api.ts`.

**B. Our own measuring**, for what MP3Quran does not cover, reciter by reciter, on the servers below.

1. `server/queue.txt` is the order of work, one reciter at a time.
2. The `wordsync` service on the server handles each surah: downloads the recording listed in `recitations/catalog.json`,
   measures it with two independent speech models and keeps the words on which both agree. It stops if the source is down.
3. `./sync.sh status` shows progress and reciters that are READY TO COLLECT.
4. Every hour `publisher/publish.py` runs on the VPS (`recitation-publish.timer`): it fetches finished reciters, checks each surah
   and puts the good ones in `/srv/recitation-data/word-times`. The site reads them through `api.quranstudio.org/sync/`; no build needed.
   A surah that fails a check keeps ayah highlighting. Results: `/srv/recitation-data/reports/RECITER.json`, `journalctl -u recitation-publish`.
   The reciter named in `/etc/recitation-publish/early` goes live surah by surah while still being measured.
5. `/etc/recitation-publish/auto` exists since 16 Dec 2026: checked reciters go live by themselves. Without it a checked reciter waits in `/srv/recitation-data/waiting`. Publish one by hand:
   `sudo -u recitations python3 /opt/recitations/publish.py approve RECITER`.

`./sync.sh collect` is the older way, into `apps/edge/data`; the site no longer reads that.

Second worker: a VPS only for this work (`vps2/`, service `wordsync`, folder `/opt/wordsync`, since 16 Dec 2026)
- 6 cores, 8 GB: 477 s of recitation measured in 252 s. One surah at a time (up to 4.7 GB of memory). Works without rests.
- Takes its reciters from `vps2/queue.txt`; a reciter stands in one list only. The publisher reads finished reciters with a key that can
  only run `vps2/serve.sh` there, and only from the website's VPS.
- `systemctl status wordsync`, `/opt/wordsync/log`, `/opt/wordsync/status.json`.

The website's own VPS has the engine too (`vps/`, service `wordsync-vps`), switched off since then: it is about 16 times slower.

Limits
- InstaBox pauses a free machine after at most 8 hours of work, then it must rest (minutes, up to about 2 h 15 for runs in a row).
  `waker/` runs on the VPS (`wordsync-waker.timer`): it reads the machine's state and resumes it once the whole rest is over,
  only when the pause came from the runtime limit. No pings to keep it awake. Its key is in `/etc/wordsync-waker/key` (root only).
  Log: `journalctl -u wordsync-waker`. Stop it: `systemctl disable --now wordsync-waker.timer`.
- Only Hafs reciters are queued. Warsh, Qaloon and others need their own Quran text first.
`adhkar/` holds the tools used for the Daily Adhkar. `box.sh` runs other heavy jobs on the same server.
