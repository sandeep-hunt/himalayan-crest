# Deploying to cPanel (HimalayanHost)

How the live site is set up, how to install it on a fresh cPanel account, and how to ship updates.

| | Address | Files on the server |
|---|---|---|
| Website (static Vite build of `Archive/`) | https://cresthimalaya.com (and `www.`) | `~/public_html` |
| CMS + API + admin (Laravel, `crest-cms/`) | https://cms.cresthimalaya.com (`/admin`) | `~/crest-cms`, served from `~/crest-cms/public` |
| Database | MySQL in cPanel, `<cpaneluser>_crest` | — |

The website loads its content from `https://cms.cresthimalaya.com/api/v1/site` in the visitor's browser. That address is
baked into the website build, and the CMS only answers browsers on the addresses listed in its `FRONTEND_URL`.

Server facts: PHP 8.2 (CloudLinux "Select PHP Version"), LiteSpeed/Apache with `.htaccess`, cPanel Terminal available.
There are no cron jobs or queue workers to set up.

---

## 1. Build the upload packages (on your computer)

Needs: PHP 8.2+ and Composer, Node 20.19+, Git Bash on Windows. Commit your changes first: the CMS package is made
from the last commit.

```bash
# Linux / macOS
EXPORT_DB=1 scripts/build-deploy.sh

# Windows + XAMPP (Git Bash)
PHP=/c/xampp/php/php.exe COMPOSER_CMD="/c/xampp/php/php.exe /c/xampp/php/composer.phar" \
MYSQLDUMP=/c/xampp/mysql/bin/mysqldump EXPORT_DB=1 scripts/build-deploy.sh
```

`EXPORT_DB=1` is only needed for a first install (it exports your local content). Other options are at the top of
[scripts/build-deploy.sh](scripts/build-deploy.sh) (`DOMAIN`, `CMS_URL`, `DB_NAME`, …).

Result in `deploy/` (git-ignored, **contains secrets, never commit or share it**):

| File | What it is | Where it goes |
|---|---|---|
| `crest-cms.zip` | CMS code with production libraries (`composer --no-dev`), no `.env` | extract in the cPanel home folder |
| `crest-cms.env` | production settings: new `APP_KEY`, a random admin password, `CHANGE_ME` DB values | first install only → `~/crest-cms/.env` |
| `website.zip` | website built for `https://cms.cresthimalaya.com`, incl. its `.htaccess` | extract in `public_html` |
| `crest_himalaya.sql` | content tables (cache, sessions and jobs as empty tables) | first install only → phpMyAdmin import |

The admin password is printed at the end of the script.

---

## 2. First install on a new cPanel account

Replace `<cpaneluser>` with the cPanel username (shown on the cPanel home page, right side).

### 2.1 Subdomain, SSL, PHP
1. **Domains → Create A New Domain**: `cms.cresthimalaya.com`, untick *Share document root*, Document Root
   `crest-cms/public`.
   - On this host cPanel may still create the subdomain with its own folder (`~/cms.cresthimalaya.com`). Fix it in
     **Domains → Manage** (New Document Root → `crest-cms/public`) or, if that is not editable, in step 2.5.
2. **SSL/TLS Status → Run AutoSSL**. Wait until `cresthimalaya.com`, `www.` and `cms.` have a green lock (the domain
   must already point to this hosting).
3. **Select PHP Version**: PHP **8.2 or newer** (the account default 8.2 is fine). Extensions ticked: `pdo_mysql`
   (or `nd_pdo_mysql`), `mbstring`, `openssl`, `curl`, `fileinfo`, `gd`, `intl`, `zip` (some are built in and not
   listed). Leave *Isolation* off.

### 2.2 Database
1. **MySQL Database Wizard**: database `crest`, user `crestuser` (cPanel prefixes both: `<cpaneluser>_crest`,
   `<cpaneluser>_crestuser`), generated password, **ALL PRIVILEGES**.
2. **phpMyAdmin** → select `<cpaneluser>_crest` → **Import** → `crest_himalaya.sql` → ~25 tables appear.
   (No `CREATE DATABASE`/`USE` in the file, so it imports into whatever database is selected.)

### 2.3 CMS files
1. **File Manager** → home folder (`/home/<cpaneluser>` or `/newhome/<cpaneluser>`, the one *containing*
   `public_html`) → **Upload** `crest-cms.zip` → **Extract** → delete the zip. You now have `~/crest-cms`.
2. **Upload** `crest-cms.env` into `~/crest-cms` and rename it to `.env`
   (File Manager → Settings → *Show Hidden Files* to see it).
3. Edit `.env` and replace the three `CHANGE_ME` lines:
   ```
   DB_DATABASE=<cpaneluser>_crest
   DB_USERNAME=<cpaneluser>_crestuser
   DB_PASSWORD=<the generated password>     # wrap in "double quotes" if it contains # or spaces
   ```

### 2.4 Website files
1. **File Manager → `public_html`**. Keep `.well-known`, `cgi-bin`, `.user.ini`, `php.ini`.
   Rename the host's existing `.htaccess` to `.htaccess-old` (the website zip brings its own) and delete any default
   `index.html`/`index.php`.
2. **Upload** `website.zip` → **Extract** → delete the zip. `public_html` must directly contain `index.html`,
   `.htaccess`, `assets/`, `img/`.

### 2.5 Terminal (cPanel → Advanced → Terminal)
Only if the subdomain's document root could not be changed in 2.1 (replaces the empty folder with a link to the CMS):
```bash
rm -rf ~/cms.cresthimalaya.com
ln -s ~/crest-cms/public ~/cms.cresthimalaya.com
```
Then:
```bash
cd ~/crest-cms
php -v                         # must be 8.2+; otherwise use the full path, e.g. /opt/alt/php82/usr/bin/php
                               # (CloudLinux) or /opt/cpanel/ea-php82/root/usr/bin/php
php artisan migrate --force    # "Nothing to migrate" after the SQL import
php artisan admin:sync         # admin login = ADMIN_EMAIL / ADMIN_PASSWORD from .env
php artisan config:cache
php artisan route:cache
php artisan view:cache
chmod -R 755 storage bootstrap/cache public/uploads
```

### 2.6 Check
| Open | Expect |
|---|---|
| https://cms.cresthimalaya.com/api/v1/site | JSON starting `{"data":{"locale":"en"` |
| https://cms.cresthimalaya.com/admin | login page; sign in with `admin@cresthimalaya.com` + the password from the build |
| https://cresthimalaya.com | the site with the CMS content; `http://` redirects to `https://` |

Then edit something small in the admin (e.g. an FAQ) and refresh the website: it should show the change.

---

## 3. Updating a live site

Never re-upload `crest-cms.env` or re-import the SQL on a live site: that would replace the app key and admin login,
and overwrite content edited in the admin.

**Website change** (anything in `Archive/`):
1. Commit, run `scripts/build-deploy.sh` (no `EXPORT_DB`).
2. `public_html`: delete the old `assets/` folder, upload `website.zip`, **Extract** (overwrite), delete the zip.

**CMS change** (anything in `crest-cms/`):
1. Commit, run `scripts/build-deploy.sh`.
2. Upload `crest-cms.zip` to the home folder and **Extract** over the existing `crest-cms` (the zip has no `.env`,
   so the server settings stay; images uploaded in the admin stay too). Delete the zip.
3. Terminal:
   ```bash
   cd ~/crest-cms
   php artisan migrate --force && php artisan config:cache && php artisan route:cache && php artisan view:cache
   ```
   Files deleted from the repo are not deleted on the server by extracting; remove them by hand if it matters.

**Settings change** (`~/crest-cms/.env`): edit it in File Manager, then `php artisan config:cache`
(and `php artisan admin:sync` if `ADMIN_EMAIL`/`ADMIN_PASSWORD` changed).

**Moving to another domain**: rebuild with `DOMAIN=newdomain.com scripts/build-deploy.sh`, and on the server set
`APP_URL` and `FRONTEND_URL` in `.env` to the new addresses, then `php artisan config:cache`.

---

## 4. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `cms.` shows 500 "Server Error" | Read the end of `~/crest-cms/storage/logs/laravel.log`. Usually wrong `DB_` values in `.env` → fix, then `php artisan config:cache`. |
| `cms.` shows 403, 404, an "Index of" page or the host's placeholder | The subdomain is not served from `crest-cms/public` (2.1 / 2.5). |
| Website shows its built-in content, admin edits don't appear | Open `/api/v1/site` on `cms.`. If that works, the site address must be listed in `FRONTEND_URL` (exact `https`, with/without `www`) → `php artisan config:cache`. If the site was built for another CMS address, rebuild with the right `CMS_URL`. |
| Images missing | `public/uploads` not readable → `chmod -R 755 public/uploads`; `APP_URL` must be `https://cms.cresthimalaya.com`. |
| Admin login refused | `php artisan admin:sync` after any `ADMIN_` change; 5 wrong attempts lock the login for 5 minutes. |
| `.env` changes have no effect | The config is cached: `php artisan config:cache`. |
| SQL import fails on collation | Export from MariaDB/MySQL with `utf8mb4_unicode_ci` tables (the script does); `utf8mb4_uca1400_*` collations from MariaDB 11 are not supported by MySQL. |

## 5. Local development notes

- `composer install` (with dev tools) needs PHP **8.3** because of `laravel/pint`. On PHP 8.2 use
  `composer install --ignore-platform-req=php`; pint is a formatter and not part of the deployed app.
- Local setup and the admin features are described in [crest-cms/README.md](crest-cms/README.md).
- Don't commit zips or exports to the repo: make upload packages with `scripts/build-deploy.sh` (they go to the
  git-ignored `deploy/` folder).
