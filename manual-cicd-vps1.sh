#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_BRANCH="${1:-${VPS1_DEPLOY_BRANCH:-pre-develop}}"
DEPLOY_PATH="${VPS1_PROJECT_PATH:-$ROOT_DIR}"
FORCE_DEPLOY="${FORCE_DEPLOY:-0}"

log() {
  printf '[manual-cicd] %s\n' "$*"
}

run_frontend_checks() {
  if ! command -v pnpm >/dev/null 2>&1; then
    log "pnpm not found, skip JS install/build."
    return 0
  fi

  if [ -f pnpm-lock.yaml ]; then
    pnpm install --frozen-lockfile || pnpm install --no-frozen-lockfile
  else
    pnpm install --no-frozen-lockfile
  fi

  if [ -d apps/frontend ]; then
    pnpm --filter frontend build
  fi

  if [ -d apps/admin ]; then
    pnpm --filter admin build
  fi

  if [ -x apps/backend/platform/plugins/mer/deploy.sh ]; then
    log "Build and sync MER admin-spa (/mer-admin)."
    bash apps/backend/platform/plugins/mer/deploy.sh
  fi
}

run_backend_checks() {
  if [ ! -f apps/backend/composer.json ]; then
    return 0
  fi

  (
    cd apps/backend

    if command -v composer >/dev/null 2>&1; then
      if php -r 'exit((PHP_MAJOR_VERSION > 8 || (PHP_MAJOR_VERSION == 8 && PHP_MINOR_VERSION >= 4)) ? 0 : 1);'; then
        COMPOSER_ALLOW_SUPERUSER=1 composer install --no-interaction --prefer-dist --optimize-autoloader
      else
        log "Skip composer install in CI check: PHP $(php -r 'echo PHP_VERSION;') < 8.4."
      fi
    fi

    php artisan --version >/dev/null
  )
}

deploy_vps1() {
  if [ ! -d "$DEPLOY_PATH/.git" ]; then
    log "Deploy path is not a git repository: $DEPLOY_PATH"
    exit 1
  fi

  cd "$DEPLOY_PATH"
  log "Deploying branch $TARGET_BRANCH at $DEPLOY_PATH"

  git fetch origin "$TARGET_BRANCH"
  git checkout "$TARGET_BRANCH"
  git pull --ff-only origin "$TARGET_BRANCH"

  if [ -f apps/backend/platform/plugins/mer/public/js/mer-admin-vue.js ]; then
    mkdir -p apps/backend/public/vendor/core/plugins/mer/js
    cp apps/backend/platform/plugins/mer/public/js/mer-admin-vue.js apps/backend/public/vendor/core/plugins/mer/js/mer-admin-vue.js
  fi

  run_frontend_checks

  if [ -f apps/backend/composer.json ]; then
    (
      cd apps/backend

      if command -v composer >/dev/null 2>&1; then
        if php -r 'exit((PHP_MAJOR_VERSION > 8 || (PHP_MAJOR_VERSION == 8 && PHP_MINOR_VERSION >= 4)) ? 0 : 1);'; then
          COMPOSER_ALLOW_SUPERUSER=1 composer install --no-interaction --prefer-dist --optimize-autoloader --no-dev
        else
          log "Skip composer install in deploy: PHP $(php -r 'echo PHP_VERSION;') < 8.4."
        fi
      fi

      php artisan migrate --force
      php artisan optimize:clear
    )
  fi

  if command -v pm2 >/dev/null 2>&1 && [ -f ecosystem.config.js ]; then
    pm2 reload ecosystem.config.js --update-env || true
  fi

  log "Deploy completed for branch $TARGET_BRANCH"
}

cd "$ROOT_DIR"
log "Preparing CI checks for branch $TARGET_BRANCH in $ROOT_DIR"
git fetch origin "$TARGET_BRANCH"
git checkout "$TARGET_BRANCH"
git pull --ff-only origin "$TARGET_BRANCH"

run_frontend_checks
run_backend_checks

if [ "$FORCE_DEPLOY" = "1" ]; then
  log "FORCE_DEPLOY=1, continue deploy without prompt."
  deploy_vps1
  exit 0
fi

read -r -p "CI checks passed for $TARGET_BRANCH. Deploy to VPS1 now? (yes/no): " DEPLOY_CONFIRM
if [[ ! "$DEPLOY_CONFIRM" =~ ^([Yy]|[Yy][Ee][Ss])$ ]]; then
  log "Skip deploy by user choice."
  exit 0
fi

deploy_vps1
