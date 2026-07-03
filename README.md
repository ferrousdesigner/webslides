# WebSlides

A Chrome extension (Manifest V3) that shows feature slides as an **overlay on any live website**. Great for product tours, feature announcements, and guided walkthroughs.

## What it does

- Opens with a **fullscreen cover slide** (slide 1) — a title screen with a **Start** button and no gradient, navigation, or timer. Clicking Start begins the deck and kicks off the countdown.
- Injects a panel on the **right 50%** of the screen whose background **fades horizontally from transparent → white**, animating in on show.
- Each slide shows a **title, description, and call-to-action buttons**.
- **Prev / Next** controls with a **page-number indicator** and dots at the bottom (also keyboard: `←` `→`, `Esc` to close).
- A **per-deck countdown timer** (configurable as `mm:ss` in the editor) counts down in the overlay and flashes red at zero.
- A **per-deck accent color** (set in the editor) drives the overlay's buttons, dots, and handle.
- Click **outside** the panel to tuck it to the screen edge (10px peek); click the peek to bring it back.
- **Import** slides from **JSON** or **CSV** in the editor.
- Organize slides into named **decks**. Pick an existing deck or create a new one, edit each page, and **save** (persisted with `chrome.storage.local`).
- A **modern editor** (opens in its own tab) for data entry, with a **live preview** of the overlay.

## Install (unpacked)

1. Open `chrome://extensions`.
2. Toggle **Developer mode** (top right).
3. Click **Load unpacked** and select this `WebSlides` folder.
4. Pin the WebSlides icon to the toolbar.

## Usage

1. Click the WebSlides toolbar icon to open the popup.
2. **+ New deck** → the editor opens. Set a deck name, add slides, fill in title / description / CTAs, then **Save** (`⌘/Ctrl+S`).
3. Back in the popup, click **▶ Run on this page** on any deck to render the overlay on the current tab.

> Browser system pages (`chrome://`, extension pages, etc.) can't host the overlay — open a normal website first.

## Data model — `SlideData`

Defined and documented in `shared/storage.js`:

```js
/** @typedef {Object} CTA        { label, url } */
/** @typedef {Object} SlideData  { title, description, ctas: CTA[] } */
/** @typedef {Object} Deck       { id, name, slides: SlideData[], updatedAt } */
```

## Project structure

```
manifest.json          Extension manifest (MV3)
background.js          Service worker: relays "run"/"open editor", on-demand injection
shared/storage.js      SlideData/Deck interfaces + chrome.storage helpers (global `WebSlides`)
content/
  content.js          Renders the overlay + slide navigation on the page
  overlay.css         Overlay styles (scoped under #webslides-root)
popup/
  popup.html/.css/.js Deck list, run-on-page, launch editor
editor/
  editor.html/.css/.js Modern editor UI with live preview
```
