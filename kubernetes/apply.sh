#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
mode="${1:-apply}"
if [[ $# -gt 1 || ( "$mode" != apply && "$mode" != --render && "$mode" != --dry-run=server ) ]]; then
  echo "Pemakaian: bash kubernetes/apply.sh [--render|--dry-run=server]" >&2
  exit 2
fi
host="${INVITATION_HOST:-undangan.example.com}"
image="${INVITATION_IMAGE:-localhost/kunikita-invitation:2026-v1}"
secret="${INVITATION_TLS:-}"
manifest="$(python3 render.py --host "$host" --image "$image" --tls-secret "$secret")"
if [[ "$mode" == --render ]]; then printf '%s\n' "$manifest"; exit 0; fi
case "$host" in
  example.com|*.example.com|*.invalid|*.example)
    echo 'Isi INVITATION_HOST dengan domain undangan yang sudah diarahkan ke Traefik.' >&2
    exit 2 ;;
esac
kubectl get ingressclass traefik -o name
ns="$(kubectl get namespace ciomy --ignore-not-found -o name)"
if [[ -z "$ns" ]]; then
  if [[ "$mode" == --dry-run=server ]]; then
    echo 'Buat dulu namespace dengan kubectl apply -f kubernetes/00-namespace.yaml' >&2
    exit 2
  fi
  kubectl apply -f 00-namespace.yaml
fi
if [[ -n "$secret" ]]; then kubectl -n ciomy get secret "$secret" -o name; fi
if [[ "$mode" == --dry-run=server ]]; then
  printf '%s\n' "$manifest" | kubectl apply --dry-run=server -f -
  exit 0
fi
printf '%s\n' "$manifest" | kubectl apply -f -
kubectl -n ciomy rollout status deployment/kunikita-invitation --timeout=180s
kubectl -n ciomy get deployment,service,ingress -o name | grep 'kunikita-invitation$'
