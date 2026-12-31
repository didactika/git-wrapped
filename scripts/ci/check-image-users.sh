#!/bin/sh
# Every image declares its user as a number other than 0: with “runAsNonRoot” Kubernetes refuses one that names it.
#   sh scripts/ci/check-image-users.sh <image>...
set -eu
for image in "$@"; do
  docker image inspect "$image" >/dev/null 2>&1 || docker pull -q "$image" >/dev/null
  user=$(docker image inspect --format '{{.Config.User}}' "$image")
  if ! printf '%s' "$user" | grep -Eq '^[1-9][0-9]*(:[0-9]+)?$'; then
    echo "$image declares the user “$user”: it must be a number other than 0" >&2
    exit 1
  fi
  echo "$image: user $user"
done
