---
name: cloudinary-news
description: Workflow für das Erstellen von News-Posts mit Cloudinary-Bildern. Bilder aus uploads/ werden zu Cloudinary hochgeladen, die URL wird ausgelesen und in einen neuen Markdown-Post unter src/content/post/ eingetragen. Aktiviere diesen Skill wenn der User ein Bild hochladen und/oder einen News-Post erstellen möchte.
---

# Cloudinary + News-Post Workflow

Dieses Projekt speichert alle Bilder auf Cloudinary. Wenn ein neuer News-Post erstellt
werden soll, wird das Bild zuerst hochgeladen und die zurückgegebene URL in die
Markdown-Datei eingetragen.

## Verzeichnisstruktur

- Bilder zum Hochladen: `uploads/` (lokal, nicht in git, in .gitignore)
- Posts: `src/content/post/`
  - `news/` → allgemeine Neuigkeiten
  - `angebote/` → Veranstaltungen und Angebote
  - `impulse/` → geistliche Impulse
  - `konfi/` → Konfirmation

## Cloudinary Upload

### Script ausführen

```bash
node scripts/cloudinary-upload.js uploads/BILDNAME.jpg --folder Homepage/News
```

Das Script:
1. Liest Credentials aus `.env`
2. Lädt das Bild zu Cloudinary hoch
3. Gibt die `secure_url` aus — das ist die URL für den Post

### Ergebnis lesen

Die Ausgabe enthält:
```
✅ Erfolgreich hochgeladen!
   URL:        https://res.cloudinary.com/CLOUD_NAME/image/upload/v.../...
   Public ID:  Homepage/News/BILDNAME_xyz
   Format:     jpg | 1200×800px
```

Die `URL:` Zeile ist der Wert für das `image:`-Feld im Frontmatter.

### Mehrere Bilder gleichzeitig

```bash
node scripts/cloudinary-upload.js uploads/bild1.jpg uploads/bild2.jpg --folder Homepage/News
```

Das erste Bild kommt ins `image:`-Feld (Titelbild), weitere in den Body als `<img>`.

## Post-Format (Pflichtfelder und Optionen)

```markdown
---
title: 'Titel des Artikels'
excerpt: 'Kurze Beschreibung (1-2 Sätze, erscheint in der Vorschau)'
category: news          # news | angebote | impulse | konfi
tags:
  - news
image: https://res.cloudinary.com/dqjdjviob/image/upload/v.../...
publishDate: 2026-01-15T10:00:00.000Z
author: andreas
---

Artikeltext in Markdown...
```

### Kategorien und Dateinamen

| Kategorie | Ordner | Beispiel-Dateiname |
|-----------|--------|-------------------|
| `news` | `src/content/post/news/` | `sommerfest2027.md` |
| `angebote` | `src/content/post/angebote/` | `konzert-juni.md` |
| `impulse` | `src/content/post/impulse/` | `advent-impuls.md` |
| `konfi` | `src/content/post/konfi/` | `konfikurs-2027.md` |

Dateiname: Kleinbuchstaben, Bindestriche statt Leerzeichen, kein Umlaut, kein `.` im Namen.

### Bilder im Body

Für zusätzliche Bilder im Artikeltext (wie in `gemeindefreizeit2027.md`):

```html
<div class="relative lg:max-w-[900px] mx-auto mb-6 sm:rounded-md">
<img src="CLOUDINARY_URL" alt="Bildbeschreibung">
</div>
```

## Workflow Schritt für Schritt

1. **User gibt Bild und Info**: Bild liegt in `uploads/`, User beschreibt Inhalt des Posts
2. **Upload ausführen**: `node scripts/cloudinary-upload.js uploads/BILD.jpg --folder Homepage/News`
3. **URL aus Output lesen**: Die Zeile mit `URL:` aus der Kommandoausgabe
4. **Post erstellen**: Neue `.md`-Datei im richtigen Unterordner, URL ins `image:`-Feld
5. **Validieren**: `npx astro check` ausführen, 0 Errors bestätigen

## Credential-Setup (falls noch nicht erledigt)

```bash
cp .env.example .env
# dann .env öffnen und echte Werte eintragen
```

Cloudinary-Credentials findest du unter: https://cloudinary.com/console → Settings → API Keys

## Wichtige Sicherheitshinweise

- `.env` ist in `.gitignore` — niemals committen, niemals im Chat zeigen
- `uploads/` ist in `.gitignore` — Originalbilder werden nicht nach GitHub gepusht
- Das Repository ist **public** — keine Credentials dürfen jemals in Code-Dateien stehen
- API Secret niemals in Commits, Post-Inhalten oder Chat-Nachrichten erwähnen
