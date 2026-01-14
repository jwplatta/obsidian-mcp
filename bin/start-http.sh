#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd -- "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${REPO_ROOT}/.env" ]]; then
  set -a
  # shellcheck source=/dev/null
  . "${REPO_ROOT}/.env"
  set +a
fi

export MCP_TRANSPORT="${MCP_TRANSPORT:-http}"
export MCP_HTTP_HOST="${MCP_HTTP_HOST:-127.0.0.1}"
export MCP_HTTP_PORT="${MCP_HTTP_PORT:-27124}"
export MCP_HTTP_PATH="${MCP_HTTP_PATH:-/mcp}"

if [[ -z "${MCP_HTTP_AUTH_TOKEN:-}" ]]; then
  echo "Error: MCP_HTTP_AUTH_TOKEN is required in .env or environment." >&2
  exit 1
fi

node "${REPO_ROOT}/build/index.js"
