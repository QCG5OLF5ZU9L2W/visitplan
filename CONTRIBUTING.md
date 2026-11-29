# Contributing

Deutsch: [CONTRIBUTING.de.md](CONTRIBUTING.de.md)

Bug reports, ideas and pull requests are welcome.

## Reporting a problem

Open an [issue](https://github.com/QCG5OLF5ZU9L2W/visitplan/issues) and include the Nextcloud
version, the VisitPlan version, what you did, what you expected, and any message from the
browser console (F12) or the Nextcloud log. Please remove names and contact details of real
people from screenshots and calendar entries first.

## Changing the code

- Edit the files in `src/`, never `js/visitplan.js` directly. Run `node tools/build.js` afterwards.
- Text in the interface is written in English in the code. Add the German text to `tools/de.json`;
  the build fails if a text is missing or no longer used.
- Run both test files before you open a pull request. Add a test for what you change.
- The app has no dependencies and no bundler. Please keep it that way unless there is a strong reason.
- Calendar access goes through CalDAV with the user's own session. Do not add server-side
  calendar access that bypasses Nextcloud's rights.
- Past entries are never removed or replaced. New features that delete or replace entries have to keep that rule.

## Working with AI agents

[AGENTS.md](AGENTS.md) holds the rules for AI agents working on the code. They apply to people as well.

## Translations

Copy `tools/de.json`, translate the values, and extend `tools/build.js` to write the new language.

## Licence

By contributing you agree that your contribution is licensed under AGPL-3.0-or-later.
