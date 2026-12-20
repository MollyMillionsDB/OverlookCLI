#!/usr/bin/env bash
# Run from a trusted checkout. Only the installed CLI needs elevated access.
set -euo pipefail
umask 077
[[ $# == 4 && $1 =~ ^[0-9a-f]{32}$ && $EUID != 0 ]] || exit 2
root=$PWD
dir="/tmp/lab-$1"
mkdir -m 700 "$dir"
cd "$dir"
trap 'rm -f -- bootstrap.min.css cytoscape.min.js' EXIT
echo "Downloading verified lab assets..."
curl -q -fsS --max-time 25 https://raw.githubusercontent.com/twbs/bootstrap/v5.3.3/dist/css/bootstrap.min.css -o bootstrap.min.css
curl -q -fsS --max-time 25 https://raw.githubusercontent.com/cytoscape/cytoscape.js/v3.30.3/dist/cytoscape.min.js -o cytoscape.min.js
config=$(printf '%s' "$2" | base64 -d)
mapfile -t targets < <(printf '%s' "$4" | base64 -d)
paths=()
for t in "${targets[@]}"; do paths+=(--path "$t"); done
echo "Validating sudo for the installed CLI..."
sudo -v
echo "Sampling host, services and private sources..."
report() {
    sudo -n /usr/local/bin/overlook "$@" || [[ $? == 1 ]]
}
{
    report -Hj
    sleep 3
    report -p "$3" -Hkwj
    report -drkj "${paths[@]}"
} | PYTHONPATH="$root" python3 -s -m dashboard.review "$config"
