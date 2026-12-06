# Benutzerhandbuch

English: [user-guide.md](user-guide.md)

VisitPlan hat acht Reiter. Dieses Handbuch folgt der Reihenfolge, in der Sie sie beim ersten Mal brauchen.

## Behandler

Legen Sie alle an, deren Sprechzeiten Sie planen. Für jeden Behandler wählen Sie, wohin die Termine geschrieben werden:

- **Neuer Kalender pro Jahr (automatisch):** VisitPlan legt einen Kalender wie „Sprechzeiten Dr. Müller 2027“ an, sobald Sie zum ersten Mal Termine für dieses Jahr planen. Ein abgeschlossenes Jahr lässt sich später als Ganzes archivieren oder löschen. Löschen Sie Ihren eigenen Kalender eines Jahres in der Kalender-App, legt VisitPlan beim nächsten Ausrollen für dieses Jahr einen neuen an; Termine und Buchungen des gelöschten Kalenders kommen nicht zurück.
- **Vorhandenen Kalender verwenden:** Wählen Sie einen der Kalender, in die Sie schreiben dürfen, auch für Sie freigegebene.

**Terminarten:** Unter jedem Behandler stehen die Kürzel aller Terminarten. Ein Klick schaltet eine Terminart für diesen Behandler ein oder aus; ausgeschaltete erscheinen blass und durchgestrichen. Beim Zeichnen seines Wochenmusters, beim Ändern der Terminart seiner Termine und im Formular der Nachrückliste werden nur seine Terminarten angeboten. Blöcke einer nicht mehr angebotenen Terminart bleiben im Muster und bekommen einen rot gestrichelten Rahmen; Termine im Kalender bleiben, wie sie sind. Behandler, die vor 0.5.33 gespeichert wurden, bieten alle Terminarten an, bis Sie eine abschalten. Eine neue Terminart bietet niemand an, bis Sie sie bei einem Behandler einschalten.

**Eigene Farben und Dauern:** Standardmäßig hat eine Terminart für alle dieselbe Farbe und Länge. Unter „Eigene Farben und Dauern“ bekommt ein Behandler für einzelne Terminarten eine abweichende Farbe und eine abweichende Dauer in Minuten; beides hat Vorrang vor der Terminart. Ein leeres Dauerfeld heißt: Dauer der Terminart (sie steht blass im Feld). Die eigene Dauer gilt ab dem nächsten Ausrollen, beim Aufziehen von Terminen in der Kalenderwoche, beim Überbuchen und beim Sammeländern; vorhandene Termine behalten Länge und Farbe, bis sie neu ausgerollt werden (Farben auch über „für die Zukunft übernehmen“).

Was Sie tun dürfen, ergibt sich allein aus Ihren Rechten in Nextcloud. Damit Kollegen einen
Kalender planen können, geben Sie ihn in der Kalender-App mit Schreibrecht für sie frei.

## Einstellungen

- **Standort:** Land und Bundesland oder Kanton bestimmen, welche Feiertage gelten.
- **Zeitzone:** die Zeitzone der Praxis. Termine werden in UTC gespeichert und über die Zeitumstellung hinweg richtig angezeigt.
- **Titelzusatz für abzusagende Termine:** das Wort, das vor den Titel gesetzt wird, zum Beispiel ABSAGEN.
- **Anmerkung im Titel anzeigen:** hängt die Anmerkung eines belegten Termins hinter den Namen.
- **Termin sofort anpassen, wenn jemand ihn in der Kalender-App ändert:** Trägt jemand in der Kalender-App einen Namen in die Vorlage ein, gilt der Termin sofort als belegt, auch für Buchungsdienste. Ausgeschaltet geschieht das erst, wenn die Termine in VisitPlan angezeigt werden. Standard: eingeschaltet.
- **Feiertage:** Angehakte Tage werden beim Ausrollen ausgespart. Einzelne Tage lassen sich zu- oder abschalten; die Auswahl gilt für jedes Jahr.
- **Brückentage:** einzelne Werktage zwischen Feiertag und Wochenende. Haken Sie die an, an denen Sie schließen.
- **Weitere Schließtage:** jeder andere Tag, an dem niemand arbeitet.

## Terminarten

Jede Terminart hat ein Kürzel, einen Namen, eine Farbe, eine Dauer in Minuten und ein
Kostenkennzeichen. Kürzel dürfen Kleinbuchstaben enthalten; zwei Kürzel, die sich nur in Groß- und
Kleinschreibung unterscheiden, gelten als gleich. Kürzel und Farbe erscheinen an jedem Termin. Die Palette enthält Pastellfarben, die die
Kalender-App genau so anzeigt. Eine eigene Farbe erscheint dort als die nächstliegende benannte
Farbe; die App warnt, wenn zwei Terminarten im Kalender gleich aussähen.
Änderungen gelten für Termine, die danach angelegt werden.

Ein Termin trägt seine Farbe selbst. Eine neue Farbe einer Terminart gilt deshalb nur für Termine, die danach angelegt werden. „Farbe für bestehende Termine übernehmen“ in der Zeile der Terminart gibt allen künftigen Terminen dieser Terminart die jetzt gewählte Farbe, auch den belegten und bei jedem Behandler; hat ein Behandler eine eigene Farbe für die Terminart, gilt diese. Der Schritt fragt vorher nach und lässt sich im Protokoll rückgängig machen.

## Wochenmuster

Blöcke, die sich am selben Tag überschneiden, sind erlaubt, werden aber mit einem Hinweis angezeigt, weil ihre Termine dann übereinanderliegen.

Ein Muster beschreibt eine Woche für einen Behandler.

- Wählen Sie neben „Aufziehen mit“ eine Terminart und ziehen Sie auf einem Tag einen Block auf.
- Ziehen Sie einen Block, um ihn zu verschieben, auch auf einen anderen Tag. Ziehen Sie an seiner Unterkante, um die Länge zu ändern.
- Ein Block zeigt, wie viele Termine er ergibt. Ist seine Länge kein Vielfaches der Dauer der Terminart (bei diesem Behandler), stehen ab 0.5.40 auch die Minuten am Ende dabei, die kein Termin füllt: im Block („4 · Rest 10“) und in der Tabelle („4 · 10 Min. Rest“).
- Viele Blöcke auf einmal auf eine andere Terminart umstellen (ab 0.5.39): bei „Ziehen:“ auf „Terminart ändern“ klicken, die Terminart wählen und über die Blöcke eines Tages ziehen oder einzelne Blöcke anklicken. Sie bekommen die Terminart und behalten ihre Zeiten; nichts wird gelöscht oder neu aufgezogen. Ein Klick ändert genau den angeklickten Block; Ziehen ändert den Block, auf dem es beginnt, und jeden Block, dessen Mitte es überstreicht (ab 0.5.41). „Verschieben und anlegen“ schaltet zurück.
- Die Zeiten rasten auf 15 Minuten ein. Die Tabelle unter der Woche zeigt dieselben Blöcke und erlaubt genaue Uhrzeiten.
- Jeder Block wird in Termine der Dauer seiner Terminart geteilt.
- **Wechselwochen:** Stellen Sie „Länge des Zyklus“ auf zwei, drei oder vier Wochen. Jede Woche des Zyklus (Woche A, B, C, D) hat eigene Blöcke; Sie wechseln mit den Wochen-Knöpfen und können eine Woche als Ausgangspunkt in eine andere kopieren. „Woche A ist die Woche vom“ legt fest, wo die Zählung beginnt. Von dort an wechseln sich die Wochen der Reihe nach ab, auch über den Jahreswechsel. Feiertage und Urlaub verschieben den Rhythmus nicht. Wird der Zyklus verkürzt, entfallen die Blöcke der wegfallenden Wochen.
- **Mehrere Behandler nebeneinander:** Haken Sie unter „Daneben anzeigen“ weitere Behandler an. Jeder Tag teilt sich dann in eine Spalte je Behandler, so wie sich überschneidende Einträge in der Kalender-App. Blöcke ziehen, verschieben und ändern Sie in der Spalte des Behandlers, zu dem sie gehören. Ein Behandler braucht ein eigenes Muster, um in der Musteransicht zu erscheinen; angezeigt wird das erste. Die Tabelle der Blöcke und das Ausrollen beziehen sich auf den oben gewählten Behandler; Speichern sichert alle Muster. Die Kalenderwoche zeigt die echten Termine aller angehakten Behandler auf dieselbe Weise.
- **Terminart eines Blocks ändern:** Klicken Sie auf einen Block. Eine Leiste über der Woche zeigt den gewählten Block mit seiner Terminart; dort wählen Sie eine andere.
- **Kalenderwoche:** Stellen Sie „Anzeigen“ von „Muster“ auf „Kalenderwoche“, um die echten Termine einer Woche zu sehen. Mit den Pfeilen oder dem Datum wechseln Sie die Woche. Ein Klick auf einen Termin öffnet ihn: Terminart oder Zeiten ändern, belegen, freigeben, zur Absage markieren oder löschen. Ziehen Sie auf einer freien Fläche, um an diesem Tag Termine der gewählten Art zu ergänzen. Vergangene Termine lassen sich nicht entfernen.
- **Die Kalenderwoche mit der Maus ändern:** Einen Termin anklicken, um ihn zu belegen oder zu ändern. Einen Termin nach oben oder unten ziehen, um ihn zu verschieben. Auf einer leeren Stelle ziehen, um Termine der gewählten Terminart anzulegen. Eine Terminart aus der Zeile oben nehmen, auf einen Termin ziehen und loslassen: Der Termin bekommt diese Terminart; auf einer leeren Stelle entsteht ein neuer Termin. Mit „Terminart ändern“ ziehen Sie über mehrere Termine auf einmal; hat die Terminart eine andere Dauer, wird die Zeit neu aufgeteilt.
- **Vor dem Ausrollen passiert nichts:** Alles wird nur vorgemerkt und mit einem Stift gekennzeichnet. „Änderungen ausrollen“ schreibt es nach einer Rückfrage in den Kalender, „Änderungen verwerfen“ lässt es fallen. Belegte, entfallene und vergangene Termine werden durch Ziehen nicht geändert. Das Ausrollen lässt sich im Protokoll rückgängig machen.
- **Der Wochenplan richtet sich nach dem Kalender:** Hat ein Behandler Termine im Kalender, aber einen leeren Wochenplan, wird der Plan von selbst aus dem Kalender gefüllt. „Diese Woche als Wochenplan nehmen“ in der Kalenderwoche macht dasselbe für die Woche, die Sie gerade sehen. Der Kalender wird dadurch nicht geändert. In einer Woche ohne Termine springt „Zur nächsten Woche mit Terminen“ dorthin, wo Termine stehen, zum Beispiel ins nächste Jahr. Ein Ausrollen speichert den Plan immer zuerst.
- **Im Voraus ausgerollt halten:** Mit einer Wochenzahl über 0 wird das Muster automatisch weitergerollt, sobald jemand mit Schreibrecht die App öffnet.

## Ausrollen

Wählen Sie einen Zeitraum und klicken Sie auf „Vorschau“. Die Vorschau zeigt:

- wie viele Termine angelegt werden,
- welche Feiertage, Schließtage und Urlaubstage ausgespart werden,
- welche Termine sich mit anderen Einträgen im Kalender überschneiden,
- welche Termine im Zeitraum schon belegt sind.

Es ändert sich nichts, bis Sie auf „Jetzt ausrollen“ klicken. „Freie Termine ersetzen, die in
diesem Zeitraum schon vorhanden sind“ ist ab 0.5.38 von vornherein angehakt: Die freien Termine
im Zeitraum werden zuerst entfernt. So zeigt der Kalender nach einer Änderung das Muster, wie es
jetzt ist, und nicht das alte mit dem neuen darüber. Belegte Termine und Termine in der
Vergangenheit bleiben immer stehen. Ohne den Haken bleiben vorhandene Termine stehen, und neue
entstehen nur dort, wo noch nichts steht; die Vorschau warnt dann, wenn freie Termine
stehen bleiben, die das Muster nicht mehr vorsieht.

### Änderungen für die Zukunft übernehmen

Nach einer Änderung von Terminarten oder Zeiten im Muster folgen die schon ausgerollten Termine noch dem alten Muster. „Änderungen für die Zukunft übernehmen“ ersetzt die freien Termine ab einem Tag Ihrer Wahl bis zum letzten geplanten Tag durch das Muster in seinem jetzigen Stand. Die Vorschau zeigt, was entfällt und neu entsteht. Belegte Termine bleiben; die, die nicht mehr zum Muster passen, werden aufgeführt und lassen sich einzeln zur Absage markieren. Der Schritt lässt sich im Protokoll rückgängig machen.

## Termine

Lassen Sie die Termine eines Behandlers für einen Zeitraum anzeigen, dann können Sie:

- **Vergangene Termine** lassen sich nicht mehr belegen.
- **Einmalige Ressourcen:** Eine Terminart kann eine Ressource nennen, die sie braucht, zum Beispiel ein Sono-Gerät (Spalte „Einmalige Ressource“ unter Terminarten). Wird ein Termin belegt, während ein anderer belegter Termin mit derselben Ressource zur selben Zeit liegt, auch bei einem anderen Behandler, fragt VisitPlan vor dem Belegen nach.
- **Belegen:** Name, Vorname und Telefon eintragen (Pflicht), wenn bekannt auch E-Mail, den Wunsch nach einer SMS-Erinnerung und eine Anmerkung. Der Titel eines belegten Termins lautet „Kürzel: Vorname Name“.
- **Aus der Kalender-App nach VisitPlan:** Die erste Zeile der Beschreibung jedes Termins ist ein Link, „In VisitPlan bearbeiten“. Er öffnet VisitPlan mit dem Dialog genau dieses Termins. Im Dialog lässt sich ein anderer freier Termin desselben Tages wählen; das bereits Eingetragene bleibt. „Zurück zum Kalender“ führt zur Woche des Termins.
- **Belegen in der Kalender-App:** Die Vorlage in der Beschreibung ausfüllen. Wer stattdessen den Namen in den Titel schreibt („SELF: Erika Muster“), belegt den Termin ebenfalls; die App trägt Name und Vorname dann in die Vorlage ein.
- **Reservierungen von Diensten:** Ein Dienst kann einen Termin vorläufig belegen. Die Anmerkung lautet dann „Reserviert bis TT.MM.JJJJ HH:MM“. Ist der Zeitpunkt vorbei und der Termin noch belegt, steht daneben „Reservierung abgelaufen“. Die App gibt den Termin nicht von selbst frei. Was ein Dienst zusätzlich am Eintrag vermerkt hat, bleibt beim Ändern erhalten.
- **Aufräumen:** Sind unter den angezeigten Terminen entfallene oder abgesagte, erscheint eine Zeile „Aufräumen“. Dort geben Sie alle angezeigten entfallenen Termine wieder frei, löschen sie aus dem Kalender oder löschen die abgesagten. Grenzen Sie vorher mit Zeitraum und, wenn Sie möchten, dem Zustand „entfällt“ ein. Freigeben und Löschen entfallener Termine lässt sich im Protokoll rückgängig machen. Beim Löschen abgesagter Termine gehen die Namen mit verloren, das lässt sich nicht rückgängig machen. Vergangene Termine bleiben unberührt.
- Einzelne Termine **freigeben**, **zur Absage markieren** oder **löschen**.
- **Die angezeigten freien Termine ändern oder löschen**, eingegrenzt nach Art, Zustand und Wochentag. Beim Wechsel auf eine Terminart anderer Dauer werden zusammenhängende freie Termine neu geschnitten.

Termine lassen sich auch direkt in der Kalender-App ausfüllen, über die Vorlage in der
Beschreibung. VisitPlan übernimmt solche Änderungen, sobald Sie die Termine das nächste Mal anzeigen.

### Folgetermine, Ketten, Überbuchen

„Folgetermin“ an einem belegten Termin sucht für dieselbe Person einen freien Termin in einigen
Tagen, Wochen oder Monaten, mit ± Tagen Spielraum, für dieselbe oder eine andere Terminart und
einen Behandler; „Belegen“ trägt sie ein. Ist nichts frei: auf die Nachrückliste für diesen
Zeitraum, oder überbuchen: ein Termin zu einer selbst gewählten Uhrzeit außerhalb der freien
Termine, mit der Anmerkung „Überbucht“.

Eine Kette belegt mehrere Termine auf einmal, etwa regelmäßige Kontrollen. Ketten richten Sie frei
im Reiter „Terminarten“ ein: Name und Schritte, je mit Terminart, Tagen nach dem vorigen Schritt und
Spielraum. „Kette planen“ an einem belegten Termin schlägt für jeden weiteren Schritt den freien
Termin vor, der seinem Ziel am nächsten liegt; Sie ändern jeden, lassen einen aus oder überbuchen
ihn, dann „Alle belegen“. Die Termine einer Kette sind im Kalender als solche markiert.
„Rückgängig“ im Protokoll nimmt die ganze Kette zurück.

### Verspätung

„Verspätung melden“ oben im Reiter „Termine“ legt für heute fest, wie viele Minuten ein Behandler
später ist, oder wieder „pünktlich“. Dienste wie John benachrichtigen die Patienten der noch
anstehenden Termine, ab der Minutenzahl, die im Reiter „Einstellungen“ steht (Standard 15).

## Nachrückliste

Wer auf einen früheren Termin wartet, kommt auf die Nachrückliste eines Behandlers: Name, Vorname,
Telefon (Pflicht), E-Mail, Terminart, frühestes und spätestes Datum, dringend, und ob Termine per
Mail oder SMS angeboten werden dürfen. Ein Anruf der Praxis geht immer.

Gibt ein Patient einen Termin zurück (ein belegter Termin wird frei), zeigt die Terminliste, wie
viele Nachrücker passen und wer als Nächstes dran ist. Bis 72 Stunden vor dem Termin passen
Nachrücker aller Behandler, davor nur die für diesen Behandler. Dringende zuerst, dann wer am
längsten wartet. „Anbieten“ hält den Termin für diese Person fest, mit „Reserviert bis …“ und einer
Antwortfrist: 24 Stunden, 1 bis 3 Tage vorher 4 Stunden, unter einem Tag 1 Stunde. John schickt
dann das Angebot. Unter 24 Stunden steht zusätzlich „Bitte anrufen“ mit der Nummer. „Zusage“ bucht
den Termin; „Absage“ gibt ihn für den Nächsten frei. Wer einen Termin abgelehnt hat, bekommt ihn
nicht noch einmal angeboten. Hat ein Dienst wie John den Termin freigegeben, zeigt die Liste auch,
wer abgesagt hat („Abgesagt: …“); der Vermerk verschwindet mit der nächsten Belegung.

Die Nachrückliste erscheint, sobald Sie den Reiter öffnen. Bei „Anzeigen“ wählen Sie, was Sie sehen:
„Alle“ (jeder, der wartet, mit dem Behandler, auf den er wartet), einen Behandler oder „Ohne
Arztwunsch“. Beim Eintragen wählen Sie den Behandler im Formular; „Jeder Behandler“ für Nachrücker,
denen jeder recht ist, der Zeit hat. Sie passen jederzeit
bei jedem Behandler.
Wer auf einen bestimmten Behandler wartet, passt bis 72 Stunden vor einem Termin nur bei diesem.

Sie müssen nicht auf eine Absage warten. „Termin suchen“ an einem Eintrag der Nachrückliste zeigt
die freien Termine, die für diese Person passen, frühester zuerst, auch solche, die nie belegt
waren. „Anbieten“ hält den Termin fest und fragt die Person, wie oben; die Antwort tragen Sie dann in
der Terminliste ein. „Belegen“ ist für eine Person, die am Telefon oder am Tresen schon zugesagt
hat: Der Termin wird sofort belegt, und der Eintrag verschwindet aus der Liste.

In der Kalender- und der Aufgaben-App heißen Einträge der Nachrückliste „Nachrücker“, zum Beispiel
„Nachrücker KG: Erika Muster“, damit niemand sie für Termine hält.

Die Praxis hat eine Nachrückliste, eine Aufgabenliste in Nextcloud. VisitPlan legt sie mit dem
ersten Ausrollen an, damit ein Dienst wie John sie findet, bevor jemand darauf steht; „Liste anlegen“
im Reiter „Nachrückliste“ legt sie sofort an. Geben Sie sie in Nextcloud allen frei, die sie
brauchen, wie die Kalender. Auf wen jemand wartet, steht im Eintrag: In der Spalte „Behandler“ der
Liste wählen Sie einen anderen Behandler oder „Jeder Behandler“; „Rückgängig“ bleibt 30 Sekunden.

Die Nachrückliste hält sich selbst sauber: Wessen spätestes Datum vorbei ist, verschwindet beim
Öffnen aus der Liste (geschlossen, wie mit „Entfernen“). Dieselbe Person lässt sich nicht zweimal
eintragen; VisitPlan sagt, wann und wo sie schon wartet. Die Spalte „Behandler“ bietet nur Behandler
an, die die Terminart der Person anbieten; ein Warnhinweis erscheint, wenn der Behandler entfernt
wurde oder die Art nicht mehr anbietet. Wer einen Behandler entfernt, setzt dessen Nachrücker auf
„Jeder Behandler“. Eine Terminart lässt sich nicht löschen, solange jemand darauf wartet. Sagt die
Praxis Termine ab (Urlaub, reduzierte Besetzung), bietet die Terminliste bei jedem betroffenen
Patienten „Auf die Nachrückliste“ und bei mehreren „Alle auf die Nachrückliste“: Sie warten dann
dringend auf denselben Behandler und dieselbe Terminart.

Bis 0.5.29 hatten jeder Behandler und die Praxis je Jahr eine Liste. Diese werden weiter gelesen.
Stehen dort noch Nachrücker, sagt der Reiter es; „Listen zusammenführen“ bringt sie auf die eine
Liste. Die alten Listen löschen Sie in der App „Aufgaben“, sobald kein Dienst mehr hineinschreibt.

## Urlaub

Tragen Sie ein, wer abwesend ist, von wann bis wann, ganztägig oder mit Uhrzeit. „Betroffene
Termine prüfen“ listet auf, was betroffen ist. Beim Speichern wird nichts gelöscht: Freie
Termine bleiben als „ENTFÄLLT“ im Kalender, die belegten Termine, die Sie anhaken, werden zur
Absage markiert („ABSAGEN“). Hat der Absagedienst abgesagt oder drücken Sie in der Terminliste
„Absage erledigt“, steht dort „ABGESAGT“. Jeder der drei Zustände hat einen eigenen Vorsatz und
eine eigene Farbe, einstellbar unter Einstellungen → „Termine, die nicht stattfinden“. Der Grund
(Bezeichnung, Zeitraum, wer es wann eingetragen hat) steht in der Beschreibung des Termins.
Löschen Sie den Urlaub wieder, finden die Termine wieder statt. VisitPlan sagt selbst nichts ab; ein
anderer Dienst liest die Markierung. Für einen kurzfristigen Ausfall, etwa bei Krankheit, tragen
Sie heute als Beginn ein.

## Reduzierte Besetzung

Sind die Behandler da, aber weniger Unterstützungspersonal, dünnen Sie die Termine für einen Zeitraum aus: Von und Bis eintragen, „jeder n-te Termin entfällt“ wählen und bei Bedarf auf Behandler, Wochentage oder eine Terminart eingrenzen. Gezählt wird innerhalb jedes Blocks. Die Zeiten der übrigen Termine bleiben, wie sie sind.

„Betroffene Termine prüfen“ zeigt, wie viele freie Termine entfallen. Belegte Termine, die unter die Regel fallen, werden mit je einer Option aufgeführt: belassen und stattdessen den nächsten freien Termin entfallen lassen, zur Absage markieren oder ohne Ausgleich belassen. Die Regel gilt auch, wenn der Zeitraum erneut ausgerollt wird. Auch hier wird nichts gelöscht: Entfallende Termine bleiben als „ENTFÄLLT“ im Kalender. Die Bezeichnung, die Sie eintragen, erscheint als ganztägiger Eintrag über den Zeitraum und als Grund in den betroffenen Terminen. Löschen Sie die Regel, finden die Termine wieder statt. Das Speichern lässt sich im Protokoll rückgängig machen.

## Import aus einem alten Kalender

Stehen in einem alten Kalender schon Termine, kopiert der Reiter „Import“ sie als VisitPlan-Termine in den Kalender des Behandlers. Der alte Kalender wird dabei nicht geändert.

1. Den alten Kalender, den Behandler und den Zeitraum wählen. Importiert werden nur Einträge in der Zukunft.
2. Die Regeln prüfen. Eine Regel passt, wenn der Titel eines Eintrags mit ihrem Text beginnt, zum Beispiel „GYN“. Der Rest des Titels ist der Name: „GYN Müller, Anna“ oder „GYN: Anna Müller“. Text nach einem Semikolon wird zur Anmerkung. Ein Trennzeichen am Ende der Regel zählt nicht mit: Die Regel „KV:“ passt auf „KV:Müller“, „KV: Müller“ und „KV Müller“. Vorbelegt ist je Terminart eine Regel mit ihrem Kürzel.
3. Die Terminart für Einträge wählen, auf die keine Regel passt. Bei ihnen gilt der ganze Titel als Name. Die Vorschau zeigt diese Einträge alle, jeden mit einem Haken und einer Auswahl: Haken weg heißt nicht importieren; in der Auswahl steht, was daraus wird, eine Terminart oder eine „Notiz im Kalender“. Eine Notiz wird als gewöhnlicher Kalendereintrag mit dem alten Titel kopiert und ist kein Termin. Das passt für Vermerke wie „Weihnachtsferien – noch nichts eintragen“. Über der Liste lassen sich alle Haken setzen oder entfernen und alle angehakten auf einmal umstellen.
4. „Vorschau zeigen“ listet, was importiert würde, was ohne passende Regel ist und was wegbleibt, weil dort schon ein Termin steht. Geschrieben wird erst mit „Jetzt importieren“.

Ein Eintrag mit Namen wird ein belegter Termin, ein Eintrag ohne Namen ein freier. Beginn und Ende kommen vom alten Eintrag, die alte Beschreibung steht unter der Vorlage. Steht zur selben Zeit schon ein freier VisitPlan-Termin, wird dieser belegt, statt einen zweiten anzulegen. Überschneiden sich zwei Einträge des alten Kalenders, zeigt die Vorschau den zweiten in einer eigenen Liste, ebenfalls mit Haken und Auswahl. Dort ist der Haken zunächst nicht gesetzt: Der Eintrag bleibt weg, bis Sie ihn anhaken. Die Kalenderwoche zeigt Termine zur selben Zeit nebeneinander. Ganztägige und abgesagte Einträge werden übersprungen. Ein zweiter Lauf legt nichts doppelt an. Der Import lässt sich im Protokoll als Ganzes rückgängig machen. Die Regeln werden mit den Planungsdaten gespeichert.

## Protokoll

Das Protokoll zeigt, wer wann was geändert hat. Die letzten zehn Massenaktionen (Ausrollen,
Weiterrollen, Sammeländerung, Sammellöschen, Urlaub) lassen sich rückgängig machen. Termine,
die inzwischen belegt wurden oder in der Vergangenheit liegen, bleiben unberührt.
