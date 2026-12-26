#!/bin/sh
# Installe ou met à jour le serveur Kumo sur cette machine.
set -eu
cd "$(dirname "$0")"
if ! docker compose version >/dev/null 2>&1; then
  echo "Docker est nécessaire : https://docs.docker.com/engine/install/" >&2
  exit 1
fi
if [ ! -f .env ]; then
  domaine="${1:-}"
  if [ -z "$domaine" ]; then
    printf 'Nom de domaine du serveur (exemple : kumo.exemple.fr) : '
    read -r domaine
  fi
  case "$domaine" in
    '' | *[!a-zA-Z0-9.-]* | .* | -* | *.) echo "Nom de domaine invalide." >&2; exit 1 ;;
    *.*) ;;
    *) echo "Nom de domaine invalide." >&2; exit 1 ;;
  esac
  secret=$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')
  umask 077
  printf 'KUMO_DOMAIN=%s\nTURN_SECRET=%s\n' "$domaine" "$secret" > .env
fi
docker compose up -d --build
sleep 4
docker compose logs --no-log-prefix --tail 5 kumo
