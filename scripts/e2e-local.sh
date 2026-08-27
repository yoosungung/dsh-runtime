#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

pnpm build
pnpm test

# Start stack in background for smoke (optional manual run)
echo "E2E: unit/integration tests passed."
echo "Manual smoke: start services with:"
echo "  node services/deploy-api/dist/index.js &"
echo "  node runtimes/dsh-base/dist/index.js &"
echo "  curl -X POST localhost:8080/invoke -H 'content-type: application/json' -d '{\"agent\":\"hello-agent\",\"version\":\"1.0.0\",\"input\":{},\"principal\":\"u1\"}'"
