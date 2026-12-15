#!/usr/bin/env bash
# Build and assemble the Eplicant Cloudflare deploy package.
# Output: deploy-package/ + ../eplicant-cloudflare-deploy.zip
set -euo pipefail
cd "$(dirname "$0")/.."
bun install
bun run build
rm -rf deploy-package
mkdir -p deploy-package
cp -R dist functions migrations worker scripts deploy-package/
cp wrangler.toml CLOUDFLARE_DEPLOY.md CLOUDFLARE_MIGRATION.md package.json bun.lock deploy-package/ 2>/dev/null || true
# Never ship secrets or local state
find deploy-package -name '.dev.vars' -o -name '.env' -o -name 'node_modules' | xargs -r rm -rf
rm -f ../eplicant-cloudflare-deploy.zip
(cd deploy-package && zip -qr ../../eplicant-cloudflare-deploy.zip .)
echo "Package: $(pwd)/deploy-package"
echo "Zip: $(cd .. && pwd)/eplicant-cloudflare-deploy.zip"
