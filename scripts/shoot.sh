#!/bin/bash
# usage: shoot.sh W H tag states
cd "$(dirname "$0")/.."
(npx vite preview --port 4173 >/tmp/vp.log 2>&1 &) ; sleep 3
python3 scripts/shoot.py "$@" 2>&1 | tail -12
pkill -f "vite preview"; exit 0
