# Pages for a wiki in Nextcloud

`de/` holds a short manual for the people who work with VisitPlan every day, written in plain
German: one page per task, short steps, the names of the buttons as they appear in the app.
It is made for [Collectives](https://apps.nextcloud.com/apps/collectives), where every page is
a Markdown file, and reads just as well in any other Markdown viewer.

## Putting it into Collectives

Collectives opens a page from its title, not from its file name: the address of a page is
`…/apps/collectives/<collective>/<title>`, the title being the file name without `.md`. The
relative links in `de/` (`1%20Termin%20belegen.md`) work on GitHub, but not in Collectives: the
`.md` does not match the title, and on the start page a relative link leaves the collective.
So the pages for Collectives are built with absolute links:

```bash
node tools/build.js --wiki https://cloud.example.org/apps/collectives/VisitPlan-5
node tools/build.js --wiki https://cloud.example.org/apps/collectives/Praxis-3 --parent VisitPlan
```

The address is the one in the browser when the start page of the collective is open; copy it up
to and including the name of the collective (`VisitPlan-5`, with its number, so that renaming
the collective keeps the links working). With `--parent`, the pages go below a page of that
title, which must exist and sit at the top of the collective. The result is in
`build/wiki-collectives/`.

1. Create the collective, for example "VisitPlan", or the page above in an existing one.
2. Open the Files app. Since Collectives 4.0 its folder is hidden: switch on "Show hidden files"
   in the settings of the Files app, then open `.Collectives/<name of the collective>/`.
3. Upload all files from `build/wiki-collectives/` into it and replace the files that are there.
   `Readme.md` becomes the start page (or the text of the page above).
4. Open the collective. The pages appear in the list on the left; their numbers keep the order.

Do not rename the pages in Collectives: the links name them by title. To change a title, rename
the file in `de/`, build again and upload again; delete the page with the old title.

## Keeping it right

The pages name buttons with the German texts from `tools/de.json`. When a text in the interface
changes, change it here too. The pages describe the practice of the first user (appointment
types such as GYN, the services John and johm); adapt the examples for another practice.

Not checked in a real Nextcloud: how Collectives renders the tables and whether it opens the
absolute links. The form of the links follows the code of Collectives 4.4 (router, link handler,
page lookup by title).
