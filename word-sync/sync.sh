#!/usr/bin/env bash
# Word sync: the server times one reciter after another by itself; this shows and collects the results.
#
#   word-sync/sync.sh status            progress, finished reciters, what is waiting to be published
#   word-sync/sync.sh setup             copy the engine and queue to the server and start the service
#   word-sync/sync.sh queue             send an edited word-sync/server/queue.txt to the server
#   word-sync/sync.sh collect RECITER   check a finished reciter and put its timings in apps/edge/data
#
# The service works with this PC off. InstaBox pauses a free machine after at most 8 hours of work and
# makes it rest; the first 'status' after that rest wakes it and the work goes on where it stopped.
set -uo pipefail
export MSYS_NO_PATHCONV=1
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; ROOT="$(dirname "$DIR")"; WIN="$(cygpath -m "$DIR" 2>/dev/null || echo "$DIR")"; BOX="$DIR/box.sh"; HOST="${BOX_HOST:-reel-demo}"
remote() { ssh -o BatchMode=yes -o ConnectTimeout=40 "$HOST" "$@"; }
up() { # wakes a machine that paused itself; during its rest nothing can
  local i; for i in 1 2 3 4; do remote true 2>/dev/null && return 0; sleep 12; done
  echo "The server is resting or offline:"; "$BOX" status; exit 1
}
case "${1:-status}" in
  status)
    up; remote 'cd ~/wordsync && cat status.json; echo; echo "service: $(systemctl is-active wordsync)"
      r=$(sed -n "s/.*\"reciter\":\"\([^\"]*\)\".*/\1/p" status.json); [ -n "$r" ] && echo "now: $r, $(ls work/$r 2>/dev/null | wc -l) of 114 surahs measured"
      grep -E "RECITER DONE|Error" log | tail -8'
    for r in $(remote 'cd ~/wordsync/results && ls */report.json 2>/dev/null | cut -d/ -f1'); do
      [ -f "$DIR/collected/$r.json" ] && echo "collected: $r" || echo "READY TO COLLECT: $r"
    done ;;
  setup)
    up; remote 'mkdir -p ~/wordsync'; cp "$ROOT/recitations/catalog.json" "$DIR/server/" && scp -q "$DIR"/server/* "$HOST:wordsync/" || exit 1
    remote 'sudo cp ~/wordsync/wordsync.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable -q wordsync && sudo systemctl restart wordsync; sleep 4; systemctl is-active wordsync' ;;
  queue)
    up; scp -q "$DIR/server/queue.txt" "$HOST:wordsync/queue.txt"; remote 'systemctl is-active -q wordsync || sudo systemctl start wordsync' ;;
  collect)
    r="${2:-}"; [[ "$r" =~ ^[a-z.]+$ ]] || { echo "usage: sync.sh collect RECITER"; exit 1; }
    up; t="$DIR/results/$r"; rm -rf "$t"; mkdir -p "$DIR/results"
    scp -rq "$HOST:wordsync/results/$r" "$DIR/results/" || { echo "no finished result for $r"; exit 1; }
    python "$WIN/collect.py" "$r" "$(dirname "$WIN")" ;;
  *) sed -n '2,10p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//' ;;
esac
