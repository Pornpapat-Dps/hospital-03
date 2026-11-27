#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

if [[ ! -f .env ]]; then
  echo 'Missing .env. Copy .env.example and set production secrets and SITE_DOMAIN.' >&2
  exit 1
fi

compose=(docker compose --env-file .env -f compose.yaml -f compose.production.yaml)

# The Dockerfile runs tests and lint before Next.js builds. A failure stops deployment.
"${compose[@]}" config --quiet
"${compose[@]}" build --pull web
"${compose[@]}" up -d --no-build

for attempt in {1..30}; do
  if "${compose[@]}" exec -T web node -e "fetch('http://127.0.0.1:3000/auth/login').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"; then
    "${compose[@]}" ps
    echo 'Local web smoke check passed. Verify public HTTPS, OTP, and the sensor data path.'
    exit 0
  fi
  sleep 2
done

"${compose[@]}" ps
echo 'Web smoke check failed. Inspect docker compose logs web caddy.' >&2
exit 1
