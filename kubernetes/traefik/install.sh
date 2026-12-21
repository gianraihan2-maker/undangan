#!/usr/bin/env bash
# Opsional, untuk cluster baru. Gunakan controller eksisting bila sudah ada.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
existing="$(kubectl get ingressclass traefik --ignore-not-found -o name)"
if [[ -n "$existing" ]]; then
  echo "Sudah ada $existing. Instalasi dilewati."
  exit 0
fi
args=()
if [[ -n "${TRAEFIK_CHART_VERSION:-}" ]]; then args+=(--version "$TRAEFIK_CHART_VERSION"); fi
helm install kunikita-traefik traefik --repo https://traefik.github.io/charts \
  --namespace ciomy --create-namespace --skip-crds --values values.yaml \
  --wait --timeout 5m "${args[@]}"
kubectl get ingressclass traefik
