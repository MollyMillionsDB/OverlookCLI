#!/usr/bin/env bash
# Run from a trusted checkout. Only the installed CLI needs elevated access.
set -euo pipefail
umask 077
[[ $# == 4 && $1 =~ ^[0-9a-f]{32}$ && $EUID != 0 ]] || exit 2
root=$PWD
dir="/tmp/lab-$1"
mkdir -m 700 "$dir"
cd "$dir"
trap 'rm -f -- bootstrap.min.css cytoscape.min.js chart.umd.js' EXIT
echo "Downloading verified lab assets..."
curl -q -fsS --max-time 25 https://raw.githubusercontent.com/twbs/bootstrap/v5.3.3/dist/css/bootstrap.min.css -o bootstrap.min.css
curl -q -fsS --max-time 25 https://raw.githubusercontent.com/cytoscape/cytoscape.js/v3.30.3/dist/cytoscape.min.js -o cytoscape.min.js
curl -q -fsS --max-time 30 --retry 2 https://raw.githubusercontent.com/cdnjs/cdnjs/master/ajax/libs/Chart.js/4.4.1/chart.umd.js -o chart.umd.js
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
    if /usr/local/bin/overlook --describe connections >/dev/null 2>&1; then
        report -drkj --connections "${paths[@]}"
        echo "Reading devices, interfaces, sockets and usage..." >&2
        report --devices --interfaces --listeners --usage -j
        echo "Comparing independent native inventories..." >&2
        report --audit -j
    else
        echo "Older CLI installed. Structural and audit sources unavailable." >&2
        report -drkj "${paths[@]}"
    fi
} | PYTHONPATH="$root" python3 -s -m dashboard.review "$config"
