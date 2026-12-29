#!/bin/sh
# Atajo: ejecuta un guion de Playwright dentro del contenedor (volumen wrapped-pw con los navegadores). Uso: sh scripts/e2e/dk.sh <guion> [VAR=valor ...]
script="$1"; shift
envs=""
for kv in "$@"; do envs="$envs -e $kv"; done
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W 2>/dev/null || pwd):/w" -v wrapped-pw:/pw -w /w $envs mcr.microsoft.com/playwright:v1.49.1-jammy sh scripts/e2e/run.sh "$script"
