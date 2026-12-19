#!/usr/bin/env bash
set -euo pipefail
set +x
umask 077
if [[ $# -lt 1 || $# -gt 2 || ( $# -eq 2 && "$2" != "--replace" ) ]]; then
  echo 'Usage: bash scripts/set-admin.sh USERNAME [--replace]' >&2
  exit 2
fi
IFS= read -rs -p 'New admin password (15–256 characters): ' password </dev/tty
printf '\n' >&2
IFS= read -rs -p 'Confirm password: ' confirmation </dev/tty
printf '\n' >&2
[[ "$password" == "$confirmation" ]] || { echo 'Passwords differ.' >&2; exit 1; }
printf '%s' "$password" | node scripts/provision-admin.mjs --username "$1" --password-stdin "${@:2}"
