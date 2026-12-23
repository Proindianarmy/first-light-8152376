#!/bin/bash
cd /home/claude/first-light
(npx vite --port 5173 --strictPort >/tmp/vd.log 2>&1 &); sleep 4
timeout 100 python3 scripts/batch.py "$1"
pkill -f "vite --port"; exit 0
