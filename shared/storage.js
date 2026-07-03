/*
 * WebSlides — shared data model + storage helpers.
 *
 * Loaded as a plain script (no build step) in:
 *   - the content script world (via manifest content_scripts)
 *   - the popup page (via <script>)
 *   - the editor page (via <script>)
 *
 * Everything is exposed on the global `WebSlides` namespace.
 */

/**
 * A single call-to-action button on a slide.
 * @typedef {Object} CTA
 * @property {string} label  Button text, e.g. "Learn more".
 * @property {string} url    Where the button navigates (opened in a new tab).
 */

/**
 * SlideData — the data for one page/slide shown in the overlay.
 * @typedef {Object} SlideData
 * @property {string} title        Headline for the slide.
 * @property {string} description  Body copy (supports plain line breaks).
 * @property {CTA[]}  ctas         Zero or more call-to-action buttons.
 */

/**
 * A named deck: an ordered collection of slides.
 * @typedef {Object} Deck
 * @property {string}      id     Stable unique id.
 * @property {string}      name   Human-friendly deck name.
 * @property {SlideData[]} slides Ordered slides shown in the overlay.
 * @property {number}      timerSeconds  Countdown duration for the overlay timer.
 * @property {string}      accentColor   Hex color for this deck's buttons/dots.
 * @property {number}      updatedAt  Last-modified epoch ms.
 */

(function (global) {
  "use strict";

  const STORAGE_KEY = "webslides_decks";

  /** @returns {CTA} */
  function emptyCTA() {
    return { label: "", url: "" };
  }

  /** @returns {SlideData} */
  function emptySlide() {
    return { title: "", description: "", ctas: [] };
  }

  /** @returns {Deck} */
  function emptyDeck() {
    return {
      id: "deck_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8),
      name: "Untitled deck",
      slides: [emptySlide()],
      timerSeconds: 300,
      accentColor: "#2563eb",
      updatedAt: Date.now()
    };
  }

  /**
   * Read all decks.
   * @returns {Promise<Deck[]>}
   */
  function getDecks() {
    return new Promise((resolve) => {
      chrome.storage.local.get(STORAGE_KEY, (res) => {
        const decks = res && Array.isArray(res[STORAGE_KEY]) ? res[STORAGE_KEY] : [];
        resolve(decks);
      });
    });
  }

  /**
   * Read a single deck by id.
   * @param {string} id
   * @returns {Promise<Deck|null>}
   */
  async function getDeck(id) {
    const decks = await getDecks();
    return decks.find((d) => d.id === id) || null;
  }

  /**
   * Persist the full list of decks.
   * @param {Deck[]} decks
   * @returns {Promise<void>}
   */
  function saveDecks(decks) {
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY]: decks }, () => resolve());
    });
  }

  /**
   * Insert or update a single deck (matched by id).
   * @param {Deck} deck
   * @returns {Promise<Deck>}
   */
  async function upsertDeck(deck) {
    const decks = await getDecks();
    deck.updatedAt = Date.now();
    const idx = decks.findIndex((d) => d.id === deck.id);
    if (idx >= 0) decks[idx] = deck;
    else decks.push(deck);
    await saveDecks(decks);
    return deck;
  }

  /**
   * Delete a deck by id.
   * @param {string} id
   * @returns {Promise<void>}
   */
  async function deleteDeck(id) {
    const decks = await getDecks();
    await saveDecks(decks.filter((d) => d.id !== id));
  }

  global.WebSlides = {
    STORAGE_KEY,
    emptyCTA,
    emptySlide,
    emptyDeck,
    getDecks,
    getDeck,
    saveDecks,
    upsertDeck,
    deleteDeck
  };
})(typeof window !== "undefined" ? window : globalThis);
