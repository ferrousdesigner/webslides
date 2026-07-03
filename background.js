/*
 * WebSlides — background service worker.
 *
 * Bridges the popup and the on-page content script:
 *   - Relays "run deck" requests to the active tab.
 *   - Opens the editor page when asked.
 *   - Re-injects the content script on demand (handles pages already open
 *     before the extension was installed/reloaded).
 */

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === "OPEN_EDITOR") {
    const url = chrome.runtime.getURL(
      "editor/editor.html" + (msg.deckId ? "?deck=" + encodeURIComponent(msg.deckId) : "")
    );
    chrome.tabs.create({ url });
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "RUN_DECK") {
    runDeckOnActiveTab(msg.deck).then(
      () => sendResponse({ ok: true }),
      (err) => sendResponse({ ok: false, error: String(err) })
    );
    return true; // async response
  }
});

async function runDeckOnActiveTab(deck) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) throw new Error("No active tab.");
  if (/^(chrome|edge|about|chrome-extension):/i.test(tab.url || "")) {
    throw new Error("WebSlides can't run on browser system pages. Open a normal website.");
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "SHOW_OVERLAY", deck });
  } catch (e) {
    // Content script not present yet — inject then retry.
    await chrome.scripting.insertCSS({
      target: { tabId: tab.id },
      files: ["content/overlay.css"]
    });
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["shared/storage.js", "content/content.js"]
    });
    await chrome.tabs.sendMessage(tab.id, { type: "SHOW_OVERLAY", deck });
  }
}
