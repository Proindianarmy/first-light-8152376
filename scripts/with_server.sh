#!/usr/bin/env bash
# Run a command while the Vite dev server is up on :5173 (server lives only for this call).
# Usage: scripts/with_server.sh <command...>
cd "$(dirname "$0")/.."
npx vite --port 5173 --host 127.0.0.1 --strictPort >/tmp/vite.log 2>&1 &
SRV=$!
for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:5173/ && break; sleep 0.5; done
"$@"; RC=$?
kill $SRV 2>/dev/null; wait $SRV 2>/dev/null
exit $RC
