# Checks in a real browser

These scripts open VisitPlan in Chrome and move a real mouse: dragging slots, changing their
type, adding slots, rolling the changes out. The server side is a small stand-in inside the
script (planning data, log and a CalDAV calendar in memory), so no Nextcloud is needed.

They are optional. They need [Playwright](https://playwright.dev) and Chrome, which are not
dependencies of the app and are not installed by this repository.

```bash
npm install -g playwright            # once, outside this repository
export NODE_PATH=$(npm root -g)
node tests/browser/drag.js           # move, change type, roll out
node tests/browser/chip.js           # drag a type onto a slot
node tests/browser/add.js            # add slots, drop a type on an empty spot, settings
node tests/browser/overlap.js        # two slots at the same time stand side by side
node tests/browser/pattern.js        # weekly pattern: change the type of blocks by dragging across them
node tests/browser/phone.js          # slot list as cards at phone width (390 px)
```

Set `CHROME=/path/to/chrome` if Chrome is not found, and `VP_SHOTS=/some/folder` to choose where
the screenshots go (default: the temporary folder).

The scripts print what happened; read the lines and compare. They show that the interface
reacts to a real mouse in Chrome. They do not show that anything works in a real Nextcloud.
