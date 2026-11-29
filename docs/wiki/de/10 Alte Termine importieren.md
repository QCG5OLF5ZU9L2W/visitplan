# Alte Termine importieren

Im alten Kalender stehen schon Termine. VisitPlan zeigt sie nicht an, weil es nur seine eigenen Termine kennt.
Mit dem Import holen Sie die alten Termine herüber.

Diese Seite ist für die Praxisleitung.

## Vorher

- Die Terminarten müssen in VisitPlan angelegt sein, zum Beispiel GYN, SCHW, SELF, AKUT. Das geht unter **Terminarten**.
- Die Ärztin muss unter **Behandler** angelegt sein.

## Schritt für Schritt

1. Oben auf **Import** klicken.
2. Bei **Alter Kalender** den Kalender mit den alten Terminen wählen.
3. Bei **Importieren für** die Ärztin wählen.
4. **Von** und **Bis** eintragen.
5. Die **Regeln** ansehen. Eine Regel sagt: Beginnt der Titel mit diesem Text, ist es diese Terminart.
6. Die Terminart wählen, die alle übrigen Einträge bekommen.
7. Auf **Vorschau zeigen** klicken. Es wird noch nichts geändert.
8. Die Vorschau ansehen. Stimmt sie, auf **Jetzt importieren** klicken.

## So liest VisitPlan die alten Titel

| Alter Titel | Wird zu |
| --- | --- |
| `GYN Müller, Anna` | GYN, belegt, Anna Müller |
| `GYN: Anna Müller` | GYN, belegt, Anna Müller |
| `GYN Anna Müller; Erstgespräch` | GYN, belegt, Anna Müller, Anmerkung „Erstgespräch“ |
| `GYN` | GYN, frei |
| `Müller` (keine Regel passt) | die gewählte Terminart, belegt, Müller |

## Einträge ohne passende Regel

Die Vorschau zeigt sie alle in einer Liste. Jeder hat einen Haken und eine Auswahl.

- **Haken weg:** Der Eintrag wird nicht geholt.
- **Auswahl:** Was daraus wird. Eine Terminart, dann wird es ein Termin. Oder **Notiz im Kalender**, dann steht nur der alte Text im Kalender.

Notiz passt für Vermerke wie „Weihnachtsferien – noch nichts eintragen“.

Über der Liste können Sie alle Haken auf einmal setzen oder entfernen.

## Zwei Einträge zur selben Zeit

Liegen im alten Kalender zwei Einträge übereinander, steht der zweite in einer eigenen Liste.
Dort ist der Haken zuerst **nicht** gesetzt. Haken Sie an, was trotzdem geholt werden soll.

## Gut zu wissen

- **Der alte Kalender bleibt, wie er ist.** Die Termine werden kopiert.
- **Nur Termine in der Zukunft** werden geholt.
- **Nichts doppelt:** Sie können den Import mehrmals laufen lassen. Was schon geholt ist, bleibt weg.
- **Steht dort schon ein Termin**, bleibt der alte Eintrag weg. Die Vorschau zeigt, welche das sind.
- **Ganztägige Einträge** wie Geburtstage werden nicht geholt.
- **Falsch gelaufen?** Im **Protokoll** beim Import auf **Rückgängig** klicken.

## Danach

Den alten Kalender in der Kalender-App ausblenden. Sonst sehen Sie jeden Termin zweimal.
