#!/usr/bin/env bash
# Operator-only reproduction for issue #27. Run from a checkout of diagnostics/27-fedora.
set -eo pipefail
cd "$(dirname "$0")/.."

case "${1:-}" in
  '') browsers=(webkit) ;;
  --full) browsers=(chromium firefox webkit) ;;
  *) echo 'Uso: bash scripts/fedora-27.sh [--full]' >&2; exit 2 ;;
esac

if command -v pnpm >/dev/null && [[ "$(pnpm --version)" == 11.5.3 ]]; then
  manager=(pnpm)
else
  manager=(npx --yes pnpm@11.5.3)
fi

run_check() {
  cat /etc/fedora-release
  uname -rm
  git rev-parse HEAD
  node --version
  node -e 'const [major, minor] = process.versions.node.split(".").map(Number);
    if (!(major === 22 && minor >= 18 || major === 24 && minor >= 11)) {
      console.error("Use Node 22.18+ na linha 22 ou 24.11+ na linha 24.");
      process.exit(1);
    }'
  echo 'pnpm'
  "${manager[@]}" --version
  "${manager[@]}" install --frozen-lockfile
  "${manager[@]}" exec playwright --version
  echo 'Instalando navegadores do Playwright'
  "${manager[@]}" exec playwright install "${browsers[@]}"
  echo 'Compilando a biblioteca'
  "${manager[@]}" build
  echo 'Iniciando teste'
  if [[ "${1:-}" == --full ]]; then
    "${manager[@]}" exec playwright test --config playwright.config.ts
  else
    "${manager[@]}" exec playwright test --config playwright.config.ts \
      --project=webkit --grep 'draws and resizes the opt-in canvas renderer'
  fi
}

log="fedora-27-$(date +%Y%m%d-%H%M%S).log"
echo "Saída local em $log"
run_check "$@" 2>&1 | tee "$log"
