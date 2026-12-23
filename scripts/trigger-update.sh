#!/bin/sh
# Starts the "rkuSOL data update" workflow from a server whose clock is reliable.
#
# 1. Create a fine-grained GitHub token for this repository only, with "Actions: read and write".
# 2. Save it on the server:  install -m 600 /dev/null ~/.raikustats-token && nano ~/.raikustats-token
# 3. Add to crontab -e:      23 */3 * * * /path/to/trigger-update.sh
set -eu
TOKEN_FILE="${RAIKUSTATS_TOKEN_FILE:-$HOME/.raikustats-token}"
REPO="${RAIKUSTATS_REPO:-yjm26/raiku-dashboard}"
curl -fsS --retry 3 --max-time 30 -X POST \
  -H "Authorization: Bearer $(cat "$TOKEN_FILE")" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/repos/$REPO/actions/workflows/daily-update.yml/dispatches" \
  -d '{"ref":"main"}'
