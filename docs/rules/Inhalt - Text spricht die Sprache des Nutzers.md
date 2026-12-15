---
dateCreated: 2026-12-15
description: "Jeder Text sagt, was für den Nutzer passiert, und nennt die Sache beim Namen. Interne Namen, Codes und fremdsprachige Systemtexte erscheinen nie."
type: design-rule
scope: universal
applies-to:
  - web
  - react-native
status: active
tags:
  - design-system
  - design-rule
  - inhalt
---

# Text spricht die Sprache des Nutzers

> [!TIP] Regel
> Schreib, was für den Nutzer passiert, nicht was das System tut. Nenn die Sache beim Namen. Interne Namen, Codes und fremdsprachige Systemtexte erscheinen nie.

## Warum

Der Nutzer will wissen, was passiert ist und was er jetzt tun kann. „Das Foto wurde nicht gespeichert“ sagt ihm das. „Error 422“ muss er erst übersetzen, und meistens kann er es nicht.

Das gilt für jeden Text der Oberfläche: Knöpfe, Hinweise, Dialoge, leere Listen und Fehler.

## Woran Du den Verstoß erkennst

- Ein Fehlercode oder eine Meldung aus dem System steht in der Oberfläche.
- „Speichern fehlgeschlagen“ steht da, ohne zu sagen, was nicht gespeichert wurde.
- Der Name eines Dienstes, einer Bibliothek oder einer Tabelle taucht auf.
- In einem Dialog stehen zwei Sprachen.
- Ein Text steht fest im Code statt in den Übersetzungsdateien.
- Ein Satz enthält mehr als eine Aussage.

## Hart und weich

Hart. Weich: Satzlänge. Vorgabe: kurze, aktive Sätze mit einer Aussage.

## Grenzen

Fachwörter, die der Nutzer selbst verwendet. Eine Fehlernummer für den Support darf klein dabeistehen, aber nie allein.

Welche Sprache die Oberfläche hat und ob sie duzt oder siezt, legt das Projekt fest.

## Quelle

Nielsen Norman Group, [10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) (Match Between the System and the Real World) und [Error-Message Guidelines](https://www.nngroup.com/articles/error-message-guidelines/). WCAG 3.1.5 Reading Level.

## Verwandt

- [[Fluss - Ein Fehler steht dort, wo er entstanden ist]]
- [[Zustand - Eine Bedeutung, überall gleich]]
- [[Fluss - Die Sprache kommt aus der Einstellung, nicht aus dem Ort]]
