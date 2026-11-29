# Installing VisitPlan with git

Deutsch: [INSTALL.de.md](INSTALL.de.md)

This is the simple way for a self-hosted Nextcloud: clone the repository into the apps folder
and enable the app. No build step is needed; everything the app runs on is in the repository.

The examples use `/var/www/nextcloud` as the Nextcloud directory and `www-data` as the user of
the web server. Replace both where your installation differs.

## Requirements

- Nextcloud 30 to 36
- The Calendar app, to see the slots
- `git` on the server and a shell with `sudo`

## Install

```bash
cd /var/www/nextcloud/apps
sudo -u www-data git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git
sudo -u www-data php /var/www/nextcloud/occ app:enable visitplan
```

- The folder has to be named `visitplan`. `git clone` names it that way on its own.
- If your installation keeps additional apps in `custom_apps`, clone there instead.
- On a Nextcloud newer than 36: `occ app:enable --force visitplan`.

VisitPlan then appears in the top bar of Nextcloud.

## Update

```bash
cd /var/www/nextcloud/apps/visitplan
sudo -u www-data git pull
sudo -u www-data php /var/www/nextcloud/occ upgrade
```

`occ upgrade` is needed whenever the version number has changed. Without it Nextcloud shows a
message that an upgrade is required. Reload the browser page afterwards (Ctrl+F5), so that the
new script is loaded.

## A fixed version

`main` holds the latest state. To stay on a released version, check out its tag:

```bash
cd /var/www/nextcloud/apps/visitplan
sudo -u www-data git fetch --tags
sudo -u www-data git checkout v0.5.3
sudo -u www-data php /var/www/nextcloud/occ upgrade
```

Nextcloud does not install an older version over a newer one. To go back, disable the app,
check out the older tag and enable it again.

## Docker

With the official image, in a container named `nc`:

```bash
docker exec -u www-data nc git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git /var/www/html/custom_apps/visitplan
docker exec -u www-data nc php occ app:enable visitplan
```

Update: `git -C /var/www/html/custom_apps/visitplan pull` and `php occ upgrade`, run the same way.

## Remove

```bash
sudo -u www-data php /var/www/nextcloud/occ app:disable visitplan
sudo rm -rf /var/www/nextcloud/apps/visitplan
```

The calendar entries stay in the calendars. The planning data stays in Nextcloud's app
configuration and is used again when the app is installed again. To delete it as well:

```bash
sudo -u www-data php /var/www/nextcloud/occ config:app:delete visitplan planning_data
sudo -u www-data php /var/www/nextcloud/occ config:app:delete visitplan planning_rev
sudo -u www-data php /var/www/nextcloud/occ config:app:delete visitplan planning_log
```

## When something does not work

| What you see | What to do |
| --- | --- |
| "App … requires upgrade" or a maintenance page | `sudo -u www-data php /var/www/nextcloud/occ upgrade` |
| "fatal: detected dubious ownership" on `git pull` | Run git as the web server user: `sudo -u www-data git pull` |
| "Permission denied" on `git clone` | The apps folder belongs to the web server user; use `sudo -u www-data` |
| The app is enabled but the page stays empty | Reload with Ctrl+F5; then look at `occ log:tail` or `data/nextcloud.log` |
| "App not compatible with this version" | `occ app:enable --force visitplan` |
| The interface is English | It follows the language of the Nextcloud account: Settings → Personal info → Language |
