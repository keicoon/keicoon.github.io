#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

echo "▶ Building static site..."
npm run build

# Prevent GitHub Pages from ignoring _astro/ directory
touch dist/.nojekyll

TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

cp -R dist/. "$TMP_DIR/"

cd "$TMP_DIR"
git init -b gh-pages >/dev/null
git add -A
git commit -m "Deploy keicoon.log ($(date -u '+%Y-%m-%d %H:%M:%S UTC'))" >/dev/null
git remote add origin https://github.com/keicoon/keicoon.github.io.git
git push -f origin gh-pages

echo "✓ Deployed to gh-pages branch!"
