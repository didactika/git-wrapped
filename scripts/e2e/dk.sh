#!/bin/sh
# Shortcut: runs a Playwright script inside the container (volume wrapped-pw with the browsers). Usage: sh scripts/e2e/dk.sh <script> [VAR=value ...]
script="$1"; shift
envs=""
for kv in "$@"; do envs="$envs -e $kv"; done
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W 2>/dev/null || pwd):/w" -v wrapped-pw:/pw -w /w $envs mcr.microsoft.com/playwright:v1.49.1-jammy sh scripts/e2e/run.sh "$script"
