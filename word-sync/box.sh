#!/usr/bin/env bash
# Run heavy jobs on the InstaBox server (our second server) instead of the PC.
#
#   word-sync/box.sh status                     machine state, time left, cooldown, jobs
#   word-sync/box.sh run NAME 'COMMAND'         start a job and follow it to the end
#   word-sync/box.sh watch NAME                 follow a job again (after closing the PC, for example)
#   word-sync/box.sh log NAME                   last lines of a job's output
#   word-sync/box.sh push LOCAL REMOTE          copy a file or folder to the server
#   word-sync/box.sh pull REMOTE LOCAL          copy a file or folder back
#
# Free-plan limits, handled within InstaBox's rules:
#   - Idle pause (30 min): a lease (InstaBox's own feature for this) is held only while a job runs.
#   - Maximum runtime (2 h, growing to 8 h with use): InstaBox pauses the machine with its programs
#     kept in memory. We wait for the full cooldown, resume, and the job carries on. If the machine
#     was stopped instead, the job's command is started again, so commands should skip finished work.
#   - With no job running, nothing here keeps the machine awake or wakes it.
#
# Key: $INSTABOX_API_KEY, or the "X-API-Key:" line of .doc/instabox.md (never commit that file).
set -uo pipefail
export MSYS_NO_PATHCONV=1 # Git Bash: leave server paths alone

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOST="${BOX_HOST:-reel-demo}"
API=https://api.instabox.sh/v1/machines
KEY="${INSTABOX_API_KEY:-$(sed -n 's/^X-API-Key:[[:space:]]*\([^[:space:]]*\).*/\1/p' "$ROOT/.doc/instabox.md" 2>/dev/null | head -1)}"
MAX_RESTARTS=5

say() { echo "[$(date +%H:%M:%S)] $*"; }
die() { say "ERROR: $*" >&2; exit 1; }
[ -n "$KEY" ] || die "no API key: set INSTABOX_API_KEY or add it to .doc/instabox.md"

# The key goes in on stdin, so it never shows in the process list.
api() { # METHOD PATH [JSON]
  local a=(-sS -m 90 -X "$1" -K - -H 'Content-Type: application/json' -H "Idempotency-Key: box-$(date +%s)-$RANDOM$RANDOM")
  [ $# -ge 3 ] && a+=(-d "$3")
  printf 'header = "X-API-Key: %s"\n' "$KEY" | curl "${a[@]}" "$API$2"
}
field() { grep -oE "\"$1\": ?(\"[^\"]*\"|[^,}]*)" | head -1 | sed -E 's/^"[^"]*": ?//; s/"//g'; }
remote() { ssh -o BatchMode=yes -o ConnectTimeout=30 -o ServerAliveInterval=30 -o ServerAliveCountMax=3 "$HOST" "$@"; }

ID="${BOX_ID:-$(api GET '' | grep -oE '"id": ?"m_[a-z0-9]+"' | head -1 | grep -oE 'm_[a-z0-9]+')}"
[ -n "$ID" ] || die "no machine found for this API key"

# Bring the machine up for real work, waiting out any cooldown first.
ensure_up() {
  local info state until left
  while :; do
    info=$(api GET "/$ID") || { say "no internet connection, trying again in 1 min"; sleep 60; continue; }
    state=$(field state <<<"$info"); until=$(field cooldownUntil <<<"$info")
    if [ -n "$until" ] && [ "$until" != null ]; then
      left=$(( $(date -d "$until" +%s) - $(date +%s) ))
      if [ "$left" -gt 0 ]; then
        say "runtime limit reached; cooldown of $(( left / 60 + 1 )) min, then the job continues"
        sleep $(( left + 10 )); continue
      fi
    fi
    case "$state" in
      running) remote true 2>/dev/null && return 0; sleep 10 ;;
      suspended | paused) say "resuming the server"; api POST "/$ID/resume" '{}' >/dev/null; sleep 8 ;;
      stopped) say "starting the server"; api POST "/$ID/start" '{}' >/dev/null; sleep 8 ;;
      error | failed | deleted) die "machine state is '$state': check the InstaBox dashboard" ;;
      *) sleep 8 ;;
    esac
  done
}

valid() { [[ "${1:-}" =~ ^[A-Za-z0-9_-]+$ ]] || die "give the job a simple name (letters, numbers, - or _)"; }
launch() { # NAME: (re)start the saved command
  remote "cd ~/jobs/$1 && rm -f exit && { setsid nohup bash -c 'echo \$\$ > pid; bash -l cmd.sh; echo \$? > exit' >> log 2>&1 < /dev/null & } ; sleep 1"
}
job_state() { # NAME -> done N | running | dead | missing
  remote "cd ~/jobs/$1 2>/dev/null || { echo missing; exit; }
    if [ -f exit ]; then echo done \$(cat exit); elif kill -0 \$(cat pid 2>/dev/null) 2>/dev/null; then echo running; else echo dead; fi"
}

watch_job() {
  local name=$1 restarts=0 st
  JOB=$name # global: the trap runs after this function has returned
  trap 'api DELETE "/$ID/activity-leases/$JOB" >/dev/null 2>&1' EXIT
  trap 'exit 130' INT TERM
  while :; do
    ensure_up
    st=$(job_state "$name" 2>/dev/null)
    case "$st" in
      done*)
        say "job '$name' finished with exit code ${st#done }"; remote "tail -n 15 ~/jobs/$name/log"
        return "${st#done }" ;;
      missing) die "no job called '$name' on the server" ;;
      dead)
        restarts=$(( restarts + 1 ))
        [ "$restarts" -le "$MAX_RESTARTS" ] || die "job '$name' stopped $MAX_RESTARTS times; see: word-sync/box.sh log $name"
        say "job '$name' was interrupted; starting it again ($restarts/$MAX_RESTARTS)"; launch "$name"; continue ;;
      running) ;;
      *) sleep 10; continue ;;
    esac
    # Held only while the job runs; expires by itself within an hour if this script is closed.
    api PUT "/$ID/activity-leases/$name" '{"ttlSeconds":3600}' >/dev/null
    say "job '$name' is running: $(remote "tail -n 1 ~/jobs/$name/log | cut -c1-150" 2>/dev/null)"
    # One quiet connection that returns when the job ends, or drops when the machine pauses.
    remote "cd ~/jobs/$name; for i in \$(seq 1 600); do [ -f exit ] && break; kill -0 \$(cat pid) 2>/dev/null || break; sleep 5; done" >/dev/null 2>&1 || sleep 5
  done
}

case "${1:-}" in
  status)
    info=$(api GET "/$ID"); state=$(field state <<<"$info"); began=$(field runStartedAt <<<"$info"); max=$(field maxRunMinutes <<<"$info"); cool=$(field cooldownUntil <<<"$info")
    echo "machine:  $(field name <<<"$info") is $state"
    if [ "$state" = running ] && [ "$began" != null ]; then
      used=$(( ( $(date +%s) - $(date -d "$began" +%s) ) / 60 ))
      echo "runtime:  $used of $max min used (the limit grows with use, up to 480)"
      remote 'cd ~/jobs 2>/dev/null && for j in */; do [ -d "$j" ] || continue; j=${j%/}; if [ -f $j/exit ]; then s="finished ($(cat $j/exit))"; elif kill -0 $(cat $j/pid) 2>/dev/null; then s=running; else s=interrupted; fi; echo "job:      $j, $s"; done' 2>/dev/null
    fi
    [ "$cool" != null ] && [ -n "$cool" ] && echo "cooldown: until $(date -d "$cool" +%H:%M)"
    exit 0 ;;
  run)
    valid "${2:-}"; [ -n "${3:-}" ] || die "usage: word-sync/box.sh run NAME 'COMMAND'"
    ensure_up
    [ "$(job_state "$2")" = running ] && die "job '$2' is already running; use: word-sync/box.sh watch $2"
    printf '%s\n' "$3" | remote "mkdir -p ~/jobs/$2 && cd ~/jobs/$2 && cat > cmd.sh && : > log" || die "could not save the job"
    launch "$2"; watch_job "$2" ;;
  watch) valid "${2:-}"; watch_job "$2" ;;
  log) valid "${2:-}"; ensure_up; remote "tail -n 60 ~/jobs/$2/log" ;;
  push) [ $# -eq 3 ] || die "usage: push LOCAL REMOTE"; ensure_up; scp -rq "$2" "$HOST:$3" ;;
  pull) [ $# -eq 3 ] || die "usage: pull REMOTE LOCAL"; ensure_up; scp -rq "$HOST:$2" "$3" ;;
  *) sed -n '2,10p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//' ;;
esac
