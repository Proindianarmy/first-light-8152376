#!/bin/bash
cd /home/claude/first-light
(npx vite preview --port 4173 >/tmp/vp.log 2>&1 &); sleep 2.5
timeout 95 python3 scripts/batch.py "$1"
pkill -f "vite preview"; exit 0
