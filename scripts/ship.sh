#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

msg="${1:-chore: sync changes}"

export GIT_SSH_COMMAND="${GIT_SSH_COMMAND:-ssh -o BatchMode=yes}"
export PATH="${NODE_BIN:-$HOME/.nvm/versions/node/v24.22.3/bin}:$PATH"

git add -A
if ! git diff --cached --quiet; then
  git commit -q -m "$msg"
  echo "commit: $(git log -1 --pretty='%h %s')"
else
  echo "commit: tidak ada perubahan"
fi

git push origin main
echo "push: ok ($(git rev-parse --short HEAD))"

exec bash scripts/deploy.sh
