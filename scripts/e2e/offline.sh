#!/bin/sh
# Runs a command with no network but this machine (Linux), so that no test can reach an outside service.
#   sh scripts/e2e/offline.sh <command> [arguments]
# It uses sudo to create the network namespace and gives the command back to the user who asked. The dummy interface keeps the
# browser from believing that it is offline.
set -eu
if [ "${1:-}" != --inside ]; then
  [ "$(id -u)" = 0 ] && exec unshare --net -- sh "$0" --inside "$@"
  exec sudo -E env "PATH=$PATH" unshare --net -- sh "$0" --inside "$@"
fi
shift
ip link set lo up
ip link add gw0 type dummy
ip addr add 10.255.255.1/24 dev gw0
ip link set gw0 up
ip route add default dev gw0
[ -n "${SUDO_UID:-}" ] && exec setpriv --reuid="$SUDO_UID" --regid="$SUDO_GID" --init-groups env "HOME=$HOME" "$@"
exec "$@"
