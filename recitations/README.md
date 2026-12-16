# Recitations

The site's own reciter catalogue: complete recordings from MP3Quran.net, whose policy page lets any visitor or developer
copy its material (https://www.mp3quran.net/eng/privacy). Credit is shown wherever recitations are listed.

- `catalog.json`: the reciters, their ids on our site and the folder with 001.mp3 to 114.mp3.
- `make_data.py mp3quran-timings` writes `apps/edge/data/recitations.json` and `apps/edge/data/ayah-times/`.
- Word timings are measured on these recordings by `word-sync/`.
- `photos.py` fetched the reciter photos from the Qurani.ai (QuranHub) catalogue by reciter id; `photos.json` says who has which.
- `mirror.py` makes our own copy on the VPS (`recitation-mirror` service, files in `/srv/recitations`): Opus, 30 kbit/s mono.
  Served by `audio-site.conf` at https://audio.quranstudio.org, only once a recitation is complete; the source's file is the fallback. Progress: `journalctl -u recitation-mirror`.
