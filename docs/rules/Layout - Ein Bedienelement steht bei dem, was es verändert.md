---
dateCreated: 2026-10-02
description: "Ein Knopf, Filter oder Schalter steht in derselben Fläche wie das, was er verändert. Was eine ganze Liste betrifft, steht über ihr."
type: design-rule
scope: universal
applies-to:
  - web
  - react-native
status: active
tags:
  - design-system
  - design-rule
  - layout
---

# Ein Bedienelement steht bei dem, was es verändert

> [!TIP] Regel
> Setz jedes Bedienelement in dieselbe Fläche wie das, was es verändert. Was eine ganze Liste betrifft, steht über ihr, nie unter der letzten Zeile.

## Warum

Der Nutzer ordnet einen Knopf der Fläche zu, in der er steht. Steht „Speichern“ oben im Seitenkopf, fragt sich der Nutzer, ob es die Karte unten speichert oder die ganze Seite.

Eine Liste wächst. Was unter ihr steht, rutscht mit jeder Zeile weiter nach unten, und der Nutzer muss erst ans Ende scrollen, um etwas anzulegen.

## Woran Du den Verstoß erkennst

- Der Speichern-Knopf einer Karte steht im Seitenkopf.
- Ein Filter steht über einer anderen Liste als der, die er filtert.
- Die Sammelaktionen einer Tabelle stehen weit weg von ihr.
- Der Löschen-Knopf einer Zeile steht außerhalb der Zeile.
- „Hinzufügen“ ist die letzte Zeile einer Tabelle, die wachsen kann.
- Die Sammelaktionen einer langen Tabelle stehen an ihrem Fuß.

## Hart und weich

Hart.

## Grenzen

Handlungen, die die ganze Ansicht betreffen. Die stehen im Kopf der Ansicht.

„Mehr laden“ und Blättern stehen am Ende der Liste. In einer kurzen Liste mit fester Länge, etwa drei Antwortoptionen, darf „Hinzufügen“ unten stehen. Eine fixierte Leiste am unteren Rand wandert nicht mit und ist erlaubt.

## Quelle

Laws of UX › Law of Common Region und Law of Proximity, https://lawsofux.com/. Don Norman, The Design of Everyday Things › Mapping.

## Verwandt

- [[Layout - Erst Abstand, dann Fläche oder Linie]]
- [[Fluss - Ein Fehler steht dort, wo er entstanden ist]]
- [[Layout - Die Karte hat kein Padding]]
