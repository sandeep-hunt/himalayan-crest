#!/usr/bin/env bash
# Builds the cPanel upload packages into deploy/ (git-ignored). See DEPLOYMENT.md.
#
#   scripts/build-deploy.sh                 # CMS + website packages
#   EXPORT_DB=1 scripts/build-deploy.sh     # also export the local database (first install)
#
# Settings (environment variables, all optional):
#   DOMAIN     website domain                          default: cresthimalaya.com
#   CMS_URL    CMS address the website reads from      default: https://cms.$DOMAIN
#   PHP        PHP 8.2+ command                        default: php
#   COMPOSER_CMD Composer command                      default: composer   (not COMPOSER: Composer reads that one itself)
#   EXPORT_DB  1 = also write crest_himalaya.sql from the local MySQL/MariaDB
#   DB_NAME, DB_USER, DB_PASS, MYSQLDUMP               default: crest_himalaya, root, (empty), mysqldump
#   ALLOW_DIRTY 1 = build even with uncommitted changes (the CMS is always built from the last commit)
#
# Windows + XAMPP (Git Bash):
#   PHP=/c/xampp/php/php.exe COMPOSER_CMD="/c/xampp/php/php.exe /c/xampp/php/composer.phar" \
#   MYSQLDUMP=/c/xampp/mysql/bin/mysqldump EXPORT_DB=1 scripts/build-deploy.sh
set -euo pipefail

DOMAIN="${DOMAIN:-cresthimalaya.com}"
CMS_URL="${CMS_URL:-https://cms.$DOMAIN}"
PHP="${PHP:-php}"
COMPOSER_CMD="${COMPOSER_CMD:-composer}"
DB_NAME="${DB_NAME:-crest_himalaya}"
DB_USER="${DB_USER:-root}"
DB_PASS="${DB_PASS:-}"
MYSQLDUMP="${MYSQLDUMP:-mysqldump}"

ROOT="$(git rev-parse --show-toplevel)"
OUT="$ROOT/deploy"
BUILD="$OUT/build"
cd "$ROOT"

step() { printf '\n==> %s\n' "$*"; }

if [ "${ALLOW_DIRTY:-0}" != 1 ] && [ -n "$(git status --porcelain -- crest-cms Archive)" ]; then
  echo "Uncommitted changes in crest-cms/ or Archive/. Commit them first (or set ALLOW_DIRTY=1)." >&2
  git status --short -- crest-cms Archive >&2
  exit 1
fi

# zip <zipfile> <dir> <items...>: zip items relative to dir, with forward-slash paths
mkzip() {
  local zipfile="$1" dir="$2"; shift 2
  rm -f "$zipfile"
  if command -v zip >/dev/null 2>&1; then
    (cd "$dir" && zip -qr "$zipfile" "$@")
  elif [ -n "${SYSTEMROOT:-}" ] && [ -x "$(cygpath -u "$SYSTEMROOT")/System32/tar.exe" ]; then
    # Windows' own tar (bsdtar) writes proper zips; PowerShell's Compress-Archive does not (backslash paths)
    (cd "$dir" && "$(cygpath -u "$SYSTEMROOT")/System32/tar.exe" -a -c -f "$(cygpath -w "$zipfile")" "$@")
  else
    echo "Need 'zip' (Linux/macOS) or Windows tar.exe to make zip files." >&2; exit 1
  fi
}

rm -rf "$OUT"; mkdir -p "$BUILD"

step "CMS: export last commit of crest-cms/"
git archive HEAD crest-cms | tar -x -C "$BUILD"
CMS="$BUILD/crest-cms"

step "CMS: install production libraries (composer --no-dev)"
(cd "$CMS" && $COMPOSER_CMD install --no-dev --optimize-autoloader --no-interaction --no-progress)
rm -rf "$CMS/tests" "$CMS/phpunit.xml" "$CMS/package.json" "$CMS/package-lock.json" "$CMS/vite.config.js"

step "CMS: production settings file (crest-cms.env)"
APP_KEY="$(cd "$CMS" && $PHP artisan key:generate --show --no-ansi | tr -d '\r\n')"
ADMIN_PASSWORD="Crest-$($PHP -r 'echo bin2hex(random_bytes(6));')!"
sed -e "s|^APP_ENV=.*|APP_ENV=production|" \
    -e "s|^APP_KEY=.*|APP_KEY=$APP_KEY|" \
    -e "s|^APP_DEBUG=.*|APP_DEBUG=false|" \
    -e "s|^APP_URL=.*|APP_URL=$CMS_URL|" \
    -e "s|^FRONTEND_URL=.*|FRONTEND_URL=https://$DOMAIN,https://www.$DOMAIN|" \
    -e "s|^LOG_LEVEL=.*|LOG_LEVEL=error|" \
    -e "s|^DB_HOST=.*|DB_HOST=localhost|" \
    -e "s|^DB_DATABASE=.*|DB_DATABASE=CHANGE_ME_database_name|" \
    -e "s|^DB_USERNAME=.*|DB_USERNAME=CHANGE_ME_database_user|" \
    -e "s|^DB_PASSWORD=.*|DB_PASSWORD=CHANGE_ME_database_password|" \
    -e "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=$ADMIN_PASSWORD|" \
    "$CMS/.env.example" > "$OUT/crest-cms.env"
grep -q "^APP_KEY=base64:" "$OUT/crest-cms.env" || { echo "Could not generate APP_KEY." >&2; exit 1; }

step "CMS: zip (no .env inside, so extracting an update never overwrites the server's settings)"
mkzip "$OUT/crest-cms.zip" "$BUILD" crest-cms

step "Website: build Archive/ for $CMS_URL"
(cd Archive && { [ -d node_modules ] || npm ci; } && VITE_CMS_URL="$CMS_URL" npx vite build --outDir "$BUILD/website" --emptyOutDir)
if grep -rqs "localhost" "$BUILD/website/index.html" "$BUILD/website/assets"; then
  echo "The website build still mentions localhost - check VITE_CMS_URL." >&2; exit 1
fi
mkzip "$OUT/website.zip" "$BUILD/website" $(cd "$BUILD/website" && ls -A)

if [ "${EXPORT_DB:-0}" = 1 ]; then
  step "Database: export $DB_NAME (content tables with data; cache/sessions/jobs as empty tables)"
  SKIP="cache cache_locks sessions jobs job_batches failed_jobs password_reset_tokens"
  IGNORE=(); for t in $SKIP; do IGNORE+=("--ignore-table=$DB_NAME.$t"); done
  PASSARG=(); [ -n "$DB_PASS" ] && PASSARG=("-p$DB_PASS")
  OPTS=(-u "$DB_USER" "${PASSARG[@]}" --single-transaction --default-character-set=utf8mb4 --no-tablespaces)
  { "$MYSQLDUMP" "${OPTS[@]}" "$DB_NAME" "${IGNORE[@]}"
    # shellcheck disable=SC2086
    "$MYSQLDUMP" "${OPTS[@]}" --no-data "$DB_NAME" $SKIP; } > "$OUT/crest_himalaya.sql"
fi

rm -rf "$BUILD"

cat <<EOF

Done. Upload packages in deploy/:
$(cd "$OUT" && ls -1)

  crest-cms.zip       CMS code + libraries      -> extract in the cPanel home folder
  crest-cms.env       first install only        -> becomes crest-cms/.env (fill in the 3 DB_ values)
  website.zip         website for $CMS_URL      -> extract in public_html
$( [ "${EXPORT_DB:-0}" = 1 ] && echo "  crest_himalaya.sql  content                   -> first install only: import in phpMyAdmin" )

Admin password in crest-cms.env: $ADMIN_PASSWORD
(only used if crest-cms.env is installed and 'php artisan admin:sync' is run)
EOF
