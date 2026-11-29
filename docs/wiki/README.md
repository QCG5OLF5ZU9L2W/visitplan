# Pages for a wiki in Nextcloud

`de/` holds a short manual for the people who work with VisitPlan every day, written in plain
German: one page per task, short steps, the names of the buttons as they appear in the app.
It is made for [Collectives](https://apps.nextcloud.com/apps/collectives), where every page is
a Markdown file, and reads just as well in any other Markdown viewer.

## Putting it into Collectives

1. Create a collective, for example "VisitPlan", or a page in an existing one.
2. Open the Files app. The collective is the folder `Collectives/<name of the collective>/`.
3. Upload the files from `de/` into that folder. To keep them together below one page, upload
   them into a subfolder such as `VisitPlan/`; `Readme.md` becomes the text of that page.
4. Open the collective. The pages appear in the list on the left, in the order of their numbers.

`Readme.md` is the start page and links to the others. The links are relative links to the
`.md` files next to it.

## Keeping it right

The pages name buttons with the German texts from `tools/de.json`. When a text in the interface
changes, change it here too. The pages describe the practice of the first user (appointment
types such as GYN, the services John and johm); adapt the examples for another practice.

Not checked in a real Nextcloud: how Collectives renders the tables and whether it follows the
relative links between the pages.
