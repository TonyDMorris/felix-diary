#!/usr/bin/env bash
#
# Build and push the Felix API container to Docker Hub.
#
# Usage:
#   ./scripts/docker-build-push.sh            # tag :latest + :<git-sha>
#   ./scripts/docker-build-push.sh v0.1.0     # tag :v0.1.0 + :<git-sha>
#
# Overrides (set in env or in the project-root .env):
#   DOCKER_HUB_USERNAME   (default: tonehmorris)
#   DOCKER_HUB_REPO       (default: felix-api)
#
# The repo is auto-created on Docker Hub on first push for public repos.
# For private repos, create it at hub.docker.com first or the push will
# fail with "denied: requested access to the resource is denied".
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a; source "$ROOT_DIR/.env"; set +a
fi

USERNAME="${DOCKER_HUB_USERNAME:-tonehmorris}"
REPO="${DOCKER_HUB_REPO:-felix-api}"
TAG="${1:-latest}"
IMAGE="$USERNAME/$REPO"

if ! command -v docker >/dev/null 2>&1; then
  echo "error: docker not found in PATH" >&2
  exit 1
fi
if ! docker buildx version >/dev/null 2>&1; then
  echo "error: docker buildx not available — install Docker Desktop or the buildx plugin" >&2
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "error: docker daemon not reachable (is Docker running, are you logged in via 'docker login'?)" >&2
  exit 1
fi

echo "Building $IMAGE:$TAG (linux/amd64) ..."
docker buildx build --platform linux/amd64 -t "$IMAGE:$TAG" --load "$ROOT_DIR/api"

if command -v git >/dev/null 2>&1 && git -C "$ROOT_DIR" rev-parse HEAD >/dev/null 2>&1; then
  SHA=$(git -C "$ROOT_DIR" rev-parse --short HEAD)
  docker tag "$IMAGE:$TAG" "$IMAGE:$SHA"
  echo "Tagged $IMAGE:$SHA"
fi

echo "Pushing $IMAGE:$TAG ..."
docker push "$IMAGE:$TAG"

if [ -n "${SHA:-}" ]; then
  echo "Pushing $IMAGE:$SHA ..."
  docker push "$IMAGE:$SHA"
fi

echo "Done. View at https://hub.docker.com/r/$USERNAME/$REPO/tags"
