#!/usr/bin/env bash
# Run from a trusted checkout. Only the installed CLI needs elevated access.
set -euo pipefail
umask 077
[[ $# == 4 && $1 =~ ^[0-9a-f]{32}$ && $EUID != 0 ]] || exit 2
root=$PWD
dir=$(mktemp -d /tmp/overlook.XXXXXXXXXX)
cd "$dir"
trap 'rm -rf -- "$dir"' EXIT
echo "Downloading verified lab assets..."
curl -q -fsS --max-time 25 https://raw.githubusercontent.com/twbs/bootstrap/v5.3.3/dist/css/bootstrap.min.css -o bootstrap.min.css
curl -q -fsS --max-time 25 https://raw.githubusercontent.com/cytoscape/cytoscape.js/v3.30.3/dist/cytoscape.min.js -o cytoscape.min.js
curl -q -fsS --max-time 30 --retry 2 https://raw.githubusercontent.com/cdnjs/cdnjs/master/ajax/libs/Chart.js/4.4.1/chart.umd.js -o chart.umd.js
config=$(printf '%s' "$2" | base64 -d)
mapfile -t targets < <(printf '%s' "$4" | base64 -d)
if python3 -I -c 'import json,sys; c=json.load(sys.stdin); sys.exit(0 if c.get("repository") and not c.get("assembly") else 1)' <<< "$config" && [[ -f "$HOME/.ssh/overlook_lab_readonly" ]]; then
    curl -q -fsS --max-time 15 https://api.github.com/meta -o meta.json || echo "GitHub host metadata unavailable"
    python3 -I -c 'import json; print("\n".join("github.com "+k for k in json.load(open("meta.json"))["ssh_keys"] if k.startswith("ssh-ed25519 ")))' > known_hosts || echo "KB unavailable"
fi
echo "Validating sudo for read-only observation..."
sudo -v
echo "Starting temporary lab. Keep this terminal open. Ctrl+C stops it."
sudo -n /usr/bin/python3 -IB "$root/dashboard/observe.py" "$3" "${targets[@]}" |
    PYTHONPATH="$root" python3 -s -m dashboard.live "$1" "$config"
