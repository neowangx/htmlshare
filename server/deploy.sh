#!/usr/bin/env bash
# Deploy htmlshare selfhost server.
# Usage: deploy.sh <user@host> <port> --token-stdin (preferred)
# Legacy positional token remains accepted with a warning.
#
# SESSION_SECRET signs the access-code session cookie. Set HTMLSHARE_SESSION_SECRET to a
# stable value so cookies survive redeploys; otherwise a fresh random secret is generated
# each run (existing unlock sessions are invalidated, users just re-enter the code).
set +x
set -euo pipefail

usage() {
  echo "Usage: $0 <user@host> <port> --token-stdin < /secure/path/upload-token" >&2
  echo "Legacy: $0 <user@host> <port> <token> (deprecated: token may appear in shell history/process arguments)" >&2
}

if [ "$#" -ne 3 ]; then
  usage
  exit 2
fi

HOST="$1"
PORT="$2"
if [ "$3" = "--token-stdin" ]; then
  IFS= read -r TOKEN || [ -n "${TOKEN:-}" ]
else
  TOKEN="$3"
  echo "Warning: positional token is deprecated; use --token-stdin to avoid shell history/process argument exposure." >&2
fi
if [ -z "$TOKEN" ] || [[ "$TOKEN" == *$'\n'* ]] || [[ "$TOKEN" == *$'\r'* ]]; then
  echo "Token must be a non-empty single line." >&2
  exit 2
fi
CONTAINER_NAME="${HTMLSHARE_CONTAINER_NAME:-htmlshare}"
IMAGE_NAME="${HTMLSHARE_IMAGE_NAME:-htmlshare-server:local}"
REMOTE_DIR="${HTMLSHARE_REMOTE_DIR:-~/htmlshare-server}"
VOLUME_NAME="${HTMLSHARE_VOLUME_NAME:-htmlshare-data}"
SESSION_SECRET="${HTMLSHARE_SESSION_SECRET:-$(openssl rand -hex 32)}"
PUBLIC_HOST="${HOST#*@}"
PUBLIC_BASE="${HTMLSHARE_PUBLIC_BASE:-http://${PUBLIC_HOST}:${PORT}}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCHIVE="$(mktemp -t htmlshare-image.XXXXXX.tar)"

cleanup() {
  rm -f "$ARCHIVE"
}
trap cleanup EXIT

quote() {
  printf "%q" "$1"
}

echo "Building ${IMAGE_NAME}..."
docker build -f "$ROOT_DIR/server/Dockerfile" -t "$IMAGE_NAME" "$ROOT_DIR"
docker save "$IMAGE_NAME" -o "$ARCHIVE"

echo "Uploading image to ${HOST}..."
# shellcheck disable=SC2029
ssh "$HOST" "mkdir -p ${REMOTE_DIR}"
scp "$ARCHIVE" "$HOST:${REMOTE_DIR}/htmlshare-image.tar"

REMOTE_RUN="
set -euo pipefail
cd ${REMOTE_DIR}
docker load -i htmlshare-image.tar
docker volume create $(quote "$VOLUME_NAME") >/dev/null
docker rm -f $(quote "$CONTAINER_NAME") >/dev/null 2>&1 || true
ENV_FILE=\$(mktemp)
umask 077
chmod 600 \"\$ENV_FILE\"
trap 'rm -f \"\$ENV_FILE\"' EXIT
printf '%s\\n' $(quote "UPLOAD_TOKEN=$TOKEN") $(quote "SESSION_SECRET=$SESSION_SECRET") > \"\$ENV_FILE\"
docker run -d --name $(quote "$CONTAINER_NAME") --restart unless-stopped \
  -p $(quote "${PORT}:8090") \
  -v $(quote "${VOLUME_NAME}:/data") \
  -e PORT=8090 \
  -e DATA_DIR=/data \
  --env-file \"\$ENV_FILE\" \
  -e PUBLIC_BASE=$(quote "$PUBLIC_BASE") \
  $(quote "$IMAGE_NAME")
rm -f htmlshare-image.tar
"

echo "Starting remote container..."
# shellcheck disable=SC2029
printf '%s\n' "$REMOTE_RUN" | ssh "$HOST" bash -s

echo "Verifying ${PUBLIC_BASE}/healthz..."
ok=0
for attempt in $(seq 1 15); do
  sleep 2
  if curl -fsS "${PUBLIC_BASE}/healthz" >/dev/null; then
    ok=1
    break
  fi
  echo "healthz attempt ${attempt}/15 failed, retrying..." >&2
done

if [ "$ok" -ne 1 ]; then
  echo "healthz FAILED after 15 attempts" >&2
  exit 1
fi

echo "Deployed htmlshare selfhost."
echo "baseUrl=${PUBLIC_BASE}"
echo "Upload token configured; it is not printed. Store it in your local HTMLShare configuration."
