#!/bin/sh
# One-time setup, from the repo root:   sh Scripts/install-hooks.sh
#
# Points git at the hooks in .githooks/ (they're in the repo, so everyone gets the same ones):
#   pre-commit  Struggle Map checks, and keeps "2PP Net/shared/" in step with the site's menu files
#   pre-push    after pushing main to origin, also pushes "2PP Net" to Schmilly-Political-Tool and
#               "StruggleMap" to Struggle-Map (see .githooks/split-repos)
set -e
cd "$(git rev-parse --show-toplevel)"
chmod +x .githooks/pre-commit .githooks/pre-push
git config core.hooksPath .githooks
git subtree >/dev/null 2>&1 || [ $? -eq 129 ] || echo "Note: 'git subtree' isn't installed - the pre-push hook needs it (it comes with git on most systems; on Debian/Ubuntu it's part of the git package)."
echo "Hooks installed (core.hooksPath = .githooks)."
echo "First push of the two folders (their repos are empty): .githooks/pre-push origin --now"
