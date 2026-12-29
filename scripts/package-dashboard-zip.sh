#!/usr/bin/env bash
# Build a self-contained Cloudflare Pages dashboard-upload zip.
#
# Dashboard zip uploads do NOT compile functions/ (CLOUDFLARE_DEPLOY.md),
# so this packages the dist/ CONTENTS at the zip root (index.html,
# assets/, _headers, _redirects — no dist/ prefix) plus _worker.js: the
# Pages Functions (middleware + /api/*) bundled by esbuild from
# scripts/worker-entry.js (Pages advanced mode). Upload the resulting zip
# via Workers & Pages -> eplicant -> Create deployment -> Upload assets.
# Bindings/secrets (DB, PLUNK_*, ...) stay as configured on the project;
# the zip carries no secrets.
#
# Usage: scripts/package-dashboard-zip.sh [output.zip]
# Default output: ../eplicant-deploy-<YYYY-MM-DD>-dashboard.zip
# Set SKIP_BUILD=1 to reuse the existing dist/ as-is.
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="${1:-../eplicant-deploy-$(date +%F)-dashboard.zip}"
case "$OUT" in
  /*) ;;
  *) OUT="$(pwd)/$OUT" ;;
esac

if [ ! -x node_modules/.bin/esbuild ]; then
  echo "esbuild not found in node_modules/.bin — run 'bun install' first." >&2
  exit 1
fi

if [ "${SKIP_BUILD:-}" != "1" ]; then
  if command -v bun >/dev/null 2>&1; then
    bun run build
  else
    npm run build
  fi
fi

for required in dist/index.html dist/_headers dist/_redirects; do
  if [ ! -f "$required" ]; then
    echo "Missing $required — build did not produce a complete dist/." >&2
    exit 1
  fi
done

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

cp -R dist/. "$STAGE/"
node_modules/.bin/esbuild scripts/worker-entry.js \
  --bundle \
  --format=esm \
  --platform=neutral \
  --target=es2022 \
  --minify \
  --outfile="$STAGE/_worker.js"

# Structure guard: dashboard-uploadable contents only — never ship the
# source package layout (dist/ prefix, functions/) or local secrets.
for forbidden in dist functions .env .dev.vars node_modules; do
  if [ -e "$STAGE/$forbidden" ]; then
    echo "Refusing to package: $forbidden must not be in the dashboard zip." >&2
    exit 1
  fi
done
for required in index.html _worker.js _headers _redirects; do
  if [ ! -f "$STAGE/$required" ]; then
    echo "Refusing to package: $required missing at zip root." >&2
    exit 1
  fi
done

mkdir -p "$(dirname "$OUT")"
rm -f "$OUT"
(cd "$STAGE" && zip -qr "$OUT" .)
echo "Dashboard zip: $OUT"
unzip -l "$OUT" | head -30
