/* WebSlides — popup: list decks, run on the current page, open the editor. */

(function () {
  "use strict";

  const listEl = document.getElementById("ws-deck-list");
  const emptyEl = document.getElementById("ws-empty");
  const toastEl = document.getElementById("ws-toast");
  let toastTimer = null;

  // Brand mark + static icons.
  document.getElementById("ws-brand-mark").innerHTML = WebSlidesIcons.get("stack");
  WebSlidesIcons.hydrate();

  document.getElementById("ws-new").addEventListener("click", newDeck);
  document.getElementById("ws-empty-new").addEventListener("click", newDeck);

  function newDeck() {
    chrome.runtime.sendMessage({ type: "OPEN_EDITOR" });
    window.close();
  }

  function editDeck(id) {
    chrome.runtime.sendMessage({ type: "OPEN_EDITOR", deckId: id });
    window.close();
  }

  function runDeck(deck) {
    chrome.runtime.sendMessage({ type: "RUN_DECK", deck }, (res) => {
      if (chrome.runtime.lastError) {
        toast(chrome.runtime.lastError.message);
        return;
      }
      if (res && res.ok) {
        window.close();
      } else {
        toast((res && res.error) || "Couldn't run on this page.");
      }
    });
  }

  async function removeDeck(deck) {
    if (!confirm('Delete deck "' + deck.name + '"? This cannot be undone.')) return;
    await WebSlides.deleteDeck(deck.id);
    render();
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastEl.hidden = true), 3200);
  }

  function fmtTimer(secs) {
    const s = Math.max(0, Math.floor(secs || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  async function render() {
    const decks = await WebSlides.getDecks();
    listEl.innerHTML = "";

    if (!decks.length) {
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;

    decks
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .forEach((deck) => listEl.appendChild(deckRow(deck)));
  }

  function deckRow(deck) {
    const li = document.createElement("li");
    li.className = "ws-deck";
    li.style.setProperty("--accent", deck.accentColor || "#2563eb");

    const count = (deck.slides || []).length;

    li.innerHTML =
      '<div class="ws-deck-top">' +
      '  <div>' +
      '    <div class="ws-deck-name"></div>' +
      '    <div class="ws-deck-meta">' +
      '      <span class="ws-meta-item"><span class="ws-ico" data-ico="stack"></span><span class="ws-count"></span></span>' +
      '      <span class="ws-meta-item"><span class="ws-ico" data-ico="clock"></span>' +
      fmtTimer(deck.timerSeconds) +
      "</span>" +
      "    </div>" +
      "  </div>" +
      '  <button class="ws-btn-icon danger" title="Delete deck"><span class="ws-ico" data-ico="trash"></span></button>' +
      "</div>" +
      '<div class="ws-deck-actions">' +
      '  <button class="ws-btn ws-btn-run"><span class="ws-ico" data-ico="play"></span> Run on this page</button>' +
      '  <button class="ws-btn ws-btn-edit"><span class="ws-ico" data-ico="edit"></span> Edit</button>' +
      "</div>";

    li.querySelector(".ws-deck-name").textContent = deck.name || "Untitled deck";
    li.querySelector(".ws-count").textContent =
      count + " slide" + (count === 1 ? "" : "s");
    WebSlidesIcons.hydrate(li);

    li.querySelector(".ws-btn-run").addEventListener("click", () => runDeck(deck));
    li.querySelector(".ws-btn-edit").addEventListener("click", () => editDeck(deck.id));
    li.querySelector(".ws-btn-icon.danger").addEventListener("click", () =>
      removeDeck(deck)
    );
    return li;
  }

  render();
})();
