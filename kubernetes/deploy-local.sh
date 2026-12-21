#!/usr/bin/env bash
# VPS satu node. Jalankan di node tujuan dengan Docker, Python dan kubectl.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
: "${INVITATION_HOST:?Isi INVITATION_HOST dengan subdomain acara terlebih dahulu}"
case "$INVITATION_HOST" in
  example.com|*.example.com|*.invalid|*.example)
    echo 'Gunakan subdomain undangan yang sesungguhnya.' >&2
    exit 2 ;;
esac
export INVITATION_IMAGE="localhost/kunikita-invitation:$(date -u +%Y%m%d%H%M%S)-$$"
bash kubernetes/apply.sh --render >/dev/null
if command -v k3s >/dev/null; then
  importer=(k3s ctr images import -)
elif command -v ctr >/dev/null; then
  importer=(ctr -n k8s.io images import -)
else
  echo 'Perintah k3s atau ctr tidak ditemukan di VPS ini.' >&2
  exit 1
fi
docker build --tag "$INVITATION_IMAGE" .
docker run --rm --read-only --tmpfs /tmp "$INVITATION_IMAGE" -t
docker save "$INVITATION_IMAGE" | "${importer[@]}"
bash kubernetes/apply.sh
