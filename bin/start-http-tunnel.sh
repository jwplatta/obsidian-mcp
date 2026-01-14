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

if ! command -v npx >/dev/null 2>&1; then
  echo "Error: npx is required to run localtunnel." >&2
  exit 1
fi

TUNNEL_ARGS=(--port "${MCP_HTTP_PORT}")
if [[ -n "${MCP_TUNNEL_SUBDOMAIN:-}" ]]; then
  TUNNEL_ARGS+=(--subdomain "${MCP_TUNNEL_SUBDOMAIN}")
fi

TUNNEL_LOG="${REPO_ROOT}/tmp/localtunnel.log"
mkdir -p "${REPO_ROOT}/tmp"
rm -f "${TUNNEL_LOG}"

echo "Starting localtunnel on port ${MCP_HTTP_PORT}..."
npx --yes localtunnel "${TUNNEL_ARGS[@]}" 2>&1 | tee "${TUNNEL_LOG}" &
TUNNEL_PID=$!

cleanup() {
  if [[ -n "${SERVER_PID:-}" ]] && kill -0 "${SERVER_PID}" >/dev/null 2>&1; then
    kill "${SERVER_PID}"
  fi
  if kill -0 "${TUNNEL_PID}" >/dev/null 2>&1; then
    kill "${TUNNEL_PID}"
  fi
}
trap cleanup EXIT INT TERM

echo "Localtunnel is running. Copy the URL printed above (e.g. https://xxxx.loca.lt)."
read -r -p "Paste the localtunnel URL here: " TUNNEL_URL
if [[ -z "${TUNNEL_URL}" ]]; then
  echo "Error: no URL provided." >&2
  exit 1
fi

TUNNEL_HOST="${TUNNEL_URL#http://}"
TUNNEL_HOST="${TUNNEL_URL#https://}"

export MCP_HTTP_ALLOWED_HOSTS="${TUNNEL_HOST},${TUNNEL_HOST}:443"
echo "Set MCP_HTTP_ALLOWED_HOSTS=${MCP_HTTP_ALLOWED_HOSTS}"

node "${REPO_ROOT}/build/index.js" \
  --transport http \
  --http-allowed-hosts "${MCP_HTTP_ALLOWED_HOSTS}" &
SERVER_PID=$!

wait "${TUNNEL_PID}"
