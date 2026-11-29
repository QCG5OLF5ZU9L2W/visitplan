# VisitPlan mit git installieren

English: [INSTALL.md](INSTALL.md)

Das ist der einfache Weg für eine selbst betriebene Nextcloud: das Repository in den
Apps-Ordner klonen und die App aktivieren. Ein Build ist nicht nötig; alles, was die App zum
Laufen braucht, liegt im Repository.

Die Beispiele verwenden `/var/www/nextcloud` als Nextcloud-Verzeichnis und `www-data` als
Benutzer des Webservers. Ersetzen Sie beides, wo Ihre Installation abweicht.

## Voraussetzungen

- Nextcloud 30 bis 36
- Die Kalender-App, um die Termine zu sehen
- `git` auf dem Server und eine Shell mit `sudo`

## Installieren

```bash
cd /var/www/nextcloud/apps
sudo -u www-data git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git
sudo -u www-data php /var/www/nextcloud/occ app:enable visitplan
```

- Der Ordner muss `visitplan` heißen. `git clone` nennt ihn von selbst so.
- Liegen zusätzliche Apps bei Ihnen in `custom_apps`, klonen Sie dorthin.
- Auf einer Nextcloud neuer als 36: `occ app:enable --force visitplan`.

VisitPlan erscheint danach in der oberen Leiste der Nextcloud.

## Aktualisieren

```bash
cd /var/www/nextcloud/apps/visitplan
sudo -u www-data git pull
sudo -u www-data php /var/www/nextcloud/occ upgrade
```

`occ upgrade` ist immer nötig, wenn sich die Versionsnummer geändert hat. Ohne den Befehl
meldet Nextcloud, dass ein Upgrade erforderlich ist. Laden Sie danach die Seite im Browser neu
(Strg+F5), damit das neue Skript geladen wird.

## Eine feste Version

`main` enthält den neuesten Stand. Um bei einer veröffentlichten Version zu bleiben, checken
Sie deren Tag aus:

```bash
cd /var/www/nextcloud/apps/visitplan
sudo -u www-data git fetch --tags
sudo -u www-data git checkout v0.5.3
sudo -u www-data php /var/www/nextcloud/occ upgrade
```

Nextcloud installiert keine ältere Version über eine neuere. Für den Weg zurück die App
deaktivieren, den älteren Tag auschecken und die App wieder aktivieren.

## Docker

Mit dem offiziellen Image, in einem Container namens `nc`:

```bash
docker exec -u www-data nc git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git /var/www/html/custom_apps/visitplan
docker exec -u www-data nc php occ app:enable visitplan
```

Aktualisieren: `git -C /var/www/html/custom_apps/visitplan pull` und `php occ upgrade`, auf
dieselbe Weise ausgeführt.

## Entfernen

```bash
sudo -u www-data php /var/www/nextcloud/occ app:disable visitplan
sudo rm -rf /var/www/nextcloud/apps/visitplan
```

Die Kalendereinträge bleiben in den Kalendern. Die Planungsdaten bleiben in der
App-Konfiguration der Nextcloud und werden wieder verwendet, wenn die App erneut installiert
wird. Um auch sie zu löschen:

```bash
sudo -u www-data php /var/www/nextcloud/occ config:app:delete visitplan planning_data
sudo -u www-data php /var/www/nextcloud/occ config:app:delete visitplan planning_rev
sudo -u www-data php /var/www/nextcloud/occ config:app:delete visitplan planning_log
```

## Wenn etwas nicht klappt

| Was Sie sehen | Was zu tun ist |
| --- | --- |
| „App … requires upgrade“ oder eine Wartungsseite | `sudo -u www-data php /var/www/nextcloud/occ upgrade` |
| „fatal: detected dubious ownership“ bei `git pull` | git als Webserver-Benutzer ausführen: `sudo -u www-data git pull` |
| „Permission denied“ bei `git clone` | Der Apps-Ordner gehört dem Webserver-Benutzer; `sudo -u www-data` verwenden |
| Die App ist aktiv, aber die Seite bleibt leer | Mit Strg+F5 neu laden; dann in `occ log:tail` oder `data/nextcloud.log` nachsehen |
| „App not compatible with this version“ | `occ app:enable --force visitplan` |
| Die Oberfläche ist englisch | Sie folgt der Sprache des Nextcloud-Kontos: Einstellungen → Persönliche Informationen → Sprache |
