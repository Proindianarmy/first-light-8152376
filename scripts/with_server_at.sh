#!/usr/bin/env bash
# Like with_server.sh but serves another checkout: scripts/with_server_at.sh <dir> <command...>
D="$1"; shift; cd "$D" && npx vite --port 5173 --host 127.0.0.1 --strictPort >/tmp/vite2.log 2>&1 &
SRV=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:5173/ && break; sleep 0.5; done
cd /home/claude/first-light && "$@"; RC=$?
kill $SRV 2>/dev/null; wait $SRV 2>/dev/null; exit $RC
