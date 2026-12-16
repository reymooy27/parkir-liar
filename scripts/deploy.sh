#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN belum diset di .env}"

export PATH="${NODE_BIN:-$HOME/.nvm/versions/node/v24.22.3/bin}:$PATH"
command -v npm >/dev/null || { echo "npm tidak ditemukan; set NODE_BIN ke folder bin Node.js" >&2; exit 1; }

npm run build
npm run test --workspace=backend
npm run deploy

URL="${DEPLOY_URL:-https://parkir-liar.gdrrey.workers.dev}"
echo "cek ${URL}/api/pins"
curl -fsS -o /dev/null -w "health: %{http_code}\n" "${URL}/api/pins"
