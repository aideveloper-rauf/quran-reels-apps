#!/bin/sh
# The only thing the publisher's key may run here (forced command of the user "collector"): read finished results.
cd /opt/wordsync/results || exit 1
set -f; set -- $SSH_ORIGINAL_COMMAND
case "$1" in
  list) set +f; for f in */report.json; do [ -f "$f" ] && echo "${f%/report.json}"; done; exit 0 ;;
  get) case "$2" in *[!a-z0-9.]*|.*|*..*|'') exit 2 ;; esac; [ -f "$2/report.json" ] && cd "$2" && exec tar cf - report.json word-timings ;;
esac
exit 2
