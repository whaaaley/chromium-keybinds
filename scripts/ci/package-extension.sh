#!/bin/bash
set -euo pipefail

# Builds dist/ and zips it as chromium-keybinds-v$VERSION.zip for create-release.sh to attach.

if [ -z "${VERSION:-}" ]; then
  echo "VERSION is not set"
  exit 1
fi

vp run build

# Chromium shows the manifest's version, so the build carries the release's number.
jq --arg version "$VERSION" '.version = $version' dist/manifest.json > dist/manifest.json.tmp
mv dist/manifest.json.tmp dist/manifest.json
(cd dist && zip -qr "../chromium-keybinds-v$VERSION.zip" .)
