#!/bin/sh
# The only thing the publisher's key may run here (forced command of the user "collector"): read finished results.
cd /opt/wordsync/results || exit 1
set -f; set -- $SSH_ORIGINAL_COMMAND
case "$1" in
  list) set +f; for f in */report.json; do [ -f "$f" ] && echo "${f%/report.json}"; done; exit 0 ;;
  # reciters under way: name and number of surahs so far
  parts) set +f; for f in */partial.json; do r="${f%/partial.json}"; [ -f "$f" ] && [ ! -f "$r/report.json" ] && echo "$r $(ls "$r/word-timings" | wc -l)"; done; exit 0 ;;
  part) case "$2" in *[!a-z0-9.]*|.*|*..*|'') exit 2 ;; esac; [ -f "$2/partial.json" ] && cd "$2" && exec tar cf - partial.json word-timings ;;
  get) case "$2" in *[!a-z0-9.]*|.*|*..*|'') exit 2 ;; esac; [ -f "$2/report.json" ] && cd "$2" && exec tar cf - report.json word-timings ;;
esac
exit 2
