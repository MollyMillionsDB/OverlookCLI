#!/bin/bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
case "${1:-install}" in
  install|rollback|uninstall) ;;
  *) echo "Usage: bash install.sh [install|rollback|uninstall]" >&2; exit 2 ;;
esac
[[ $# -le 1 ]] || exit 2
if (( EUID )); then
  exec sudo -- /usr/bin/python3 -IB tools/deploy.py "${1:-install}"
fi
exec /usr/bin/python3 -IB tools/deploy.py "${1:-install}"
