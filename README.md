# VisitPlan

Plan office hours for personal services in Nextcloud. Deutsch: [README.de.md](README.de.md)

VisitPlan is a Nextcloud app for medical practices, hairdressers, physiotherapists and other
services that work with appointments. You draw a weekly pattern once, roll it out over a
period, and every slot becomes an ordinary entry in the Nextcloud calendar.

The app has no rights management and no interface of its own. Every calendar read and write
goes through CalDAV with the rights of the signed-in user, so Nextcloud alone decides who may
see or change a calendar.

## Status

Version 0.5.22 is a test version. The planning logic and the complete flow of the interface
are covered by automated tests against an in-memory calendar. In a real Nextcloud the app has
only been tried briefly so far. Please report what you find in the
[issue tracker](https://github.com/QCG5OLF5ZU9L2W/visitplan/issues).

## Features

- **Weekly patterns** per practitioner: draw blocks with the mouse, move them, change their length
- **Alternating weeks**: a pattern can run over a cycle of up to four different weeks
- **Practitioners side by side**: show several practitioners in the planning view and plan them in parallel
- **Calendar week view**: see the real slots of any week in the planning grid and edit them there
- **Apply changes to the future**: after changing the pattern, replace the free future slots in one step
- **Import**: copy the entries of an old calendar in as slots, by rules on the title
- **Reduced staffing**: drop every n-th slot for a period when support staff is short
- **Rollout** over a period with a preview: slots to create, days left out, collisions, slots already booked
- **Public holidays and bridge days** for Germany, Austria and Switzerland, by federal state or canton
- **Appointment types** with short code, pastel colour or a colour of your own, duration and paid/free flag; each practitioner can have own colours that take precedence
- **Booking** in the app or right in the Calendar app, through a template in the entry's description
- **Vacations and closures**, all day or with clock times: free slots stay in the calendar as dropped, booked ones can be marked for cancellation; dropped, to be cancelled and cancelled each have their own prefix and colour
- **Bulk changes** of free slots, also to a type of another length
- **Change log** with undo for bulk actions
- **Automatic continuation** of a pattern a number of weeks ahead
- **Protection of the past**: only future entries are ever removed or replaced
- English and German

## Installation

VisitPlan is not in the Nextcloud app store yet. Install it by hand. A separate test instance
is the safest place to try it.

```bash
# in the Nextcloud directory, as the web server user
cd custom_apps
git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git
php ../occ app:enable visitplan
```

With the official Docker image:

```bash
docker exec -u www-data nc git clone https://github.com/QCG5OLF5ZU9L2W/visitplan.git /var/www/html/custom_apps/visitplan
docker exec -u www-data nc php occ app:enable visitplan
```

The folder has to be named `visitplan`. The app declares Nextcloud 30 to 36; on a newer
version use `occ app:enable --force visitplan`. Install the Calendar app to see the slots.

No build step is needed: `js/visitplan.js` and `l10n/` are committed.

Updating, a fixed version, removing and common errors: [INSTALL.md](INSTALL.md)

## First steps

1. **Practitioners**: add a practitioner. Choose a new calendar per year or an existing calendar.
2. **Settings**: choose country and state or canton, check the holidays, close bridge days.
3. **Appointment types**: set short codes, colours and durations.
4. **Weekly pattern**: create a pattern and draw the blocks.
5. **Roll out**: choose a period, look at the preview, roll out.
6. **Slots**: book, release, mark for cancellation, change free slots in bulk.
7. **Vacation**: enter the period, check the affected slots, save.
8. **Log**: see who changed what and undo bulk actions.

More detail: [docs/user-guide.md](docs/user-guide.md)

## For other services

Booking agents, cancellation services and HR systems work directly on the calendar entries
through Nextcloud's CalDAV interface. The layout of an entry is described in
[docs/calendar-entry.md](docs/calendar-entry.md).

When a slot is saved, in the Calendar app or by a service, the server takes over the details
from the template in the description at once, so that a slot filled in by hand no longer
shows as free. This can be switched off in the settings.

People waiting for an earlier slot are tasks (VTODO) in a waiting list per practitioner and
year, reachable through CalDAV as well; see the same document.

The planning data a service needs for that (practitioners with their calendars, appointment
types, location settings, absences) can be read through a read-only endpoint with an app
password: [docs/planning-data.md](docs/planning-data.md).

## Known limits

- Automatic continuation runs when someone with write access opens the app, not as a server background job.
- The collision check runs when rolling out. All-day entries and entries marked as free time do not count.
- Undo covers the latest ten bulk actions. Single bookings are logged but undone by hand.
- Overlapping blocks in a pattern are not prevented yet.
- Reduced staffing thins out slots; other slot lengths for a period are not supported.
- Local time with a time zone is written for zones with the European summer time rule; other zones keep UTC.
- Swiss holidays are offered as a list and have to be checked per canton. German holidays that
  apply only in some municipalities can be switched on or off.
- Holiday names in the calendar are written in the language of the user who rolls out.
- Calendars are shared in the Calendar app; VisitPlan does not set shares.
- French, Spanish and Polish are planned but missing.

## Development

```bash
node tests/core.test.js   # planning logic
node tests/ui.smoke.js    # whole interface against an in-memory calendar
php tests/slot_sync.php   # sync of slots on save, same cases as tests/core.test.js
node tools/build.js       # rebuild js/visitplan.js and l10n/ from src/
```

| Path | Content |
| --- | --- |
| `appinfo/`, `lib/`, `templates/` | Nextcloud skeleton: page, storage for planning data and log, sync of slots on save (`lib/Dav/`, `lib/Service/SlotSync.php`) |
| `src/core.js` | holidays, time zones, slot planning, calendar entry |
| `src/dav.js` | CalDAV access |
| `src/ui.js` | interface |
| `js/visitplan.js`, `l10n/` | generated by `tools/build.js` |
| `tools/de.json` | German translation, the source for `l10n/` |

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

AGPL-3.0-or-later, see [LICENSE](LICENSE).
