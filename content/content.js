/*
 * WebSlides — content script.
 *
 * Renders the slide overlay on the current page and handles slide navigation.
 * Stays dormant until it receives a SHOW_OVERLAY message from the popup
 * (relayed through the background service worker).
 */

(function () {
  "use strict";

  // Guard against double-injection (manifest content script + on-demand inject).
  if (window.__webSlidesInjected) {
    // Already listening; nothing to do.
  } else {
    window.__webSlidesInjected = true;

    let state = {
      slides: [],
      index: 0,
      root: null,
      collapsed: false,
      durationMs: 0,
      endTime: 0,
      timerId: null,
      timerStarted: false
    };

    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === "SHOW_OVERLAY") {
        showOverlay(msg.deck);
      }
    });

    function showOverlay(deck) {
      const slides = deck && Array.isArray(deck.slides) ? deck.slides : [];
      if (!slides.length) return;

      destroyOverlay();
      state.slides = slides;
      state.index = 0;
      state.collapsed = false;
      state.timerStarted = false;
      const secs = Number(deck && deck.timerSeconds);
      state.durationMs = (secs > 0 ? secs : 300) * 1000;

      const root = document.createElement("div");
      root.id = "webslides-root";
      root.style.setProperty(
        "--ws-accent",
        (deck && deck.accentColor) || "#2563eb"
      );
      root.innerHTML = template();
      document.documentElement.appendChild(root);
      state.root = root;

      // Wire controls
      root.querySelector(".webslides-close").addEventListener("click", destroyOverlay);
      root.querySelector(".webslides-prev").addEventListener("click", () => go(-1));
      root.querySelector(".webslides-next").addEventListener("click", () => go(1));

      document.addEventListener("keydown", onKeydown, true);
      document.addEventListener("click", onDocumentClick, true);

      render();

      // Trigger fade-in on next frame.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => root.classList.add("webslides-visible"));
      });
    }

    function template() {
      const svg = (body) =>
        '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        body +
        "</svg>";
      const iClose = svg(
        '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'
      );
      const iLeft = svg(
        '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'
      );
      const iRight = svg(
        '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'
      );
      return [
        '<div class="webslides-veil"></div>',
        '<div class="webslides-panel">',
        '  <button class="webslides-close" title="Close (Esc)" aria-label="Close">' +
          iClose +
          "</button>",
        '  <div class="webslides-timer" title="Time remaining">',
        '    <span class="webslides-timer-dot"></span>',
        '    <span class="webslides-time">00:00</span>',
        "  </div>",
        '  <div class="webslides-body">',
        '    <h1 class="webslides-title"></h1>',
        '    <p class="webslides-desc"></p>',
        '    <div class="webslides-ctas"></div>',
        "  </div>",
        '  <div class="webslides-footer">',
        '    <button class="webslides-nav-btn webslides-prev">' +
          iLeft +
          " Previous</button>",
        '    <div class="webslides-indicator">',
        '      <div class="webslides-dots"></div>',
        '      <span class="webslides-counter"></span>',
        "    </div>",
        '    <button class="webslides-nav-btn webslides-next">Next ' +
          iRight +
          "</button>",
        "  </div>",
        "</div>",
        '<div class="webslides-handle" title="Show slides"></div>'
      ].join("");
    }

    function render() {
      const root = state.root;
      if (!root) return;
      const isCover = state.index === 0;
      root.classList.toggle("webslides-cover", isCover);

      const slide = state.slides[state.index] || {};

      root.querySelector(".webslides-title").textContent = slide.title || "";

      const desc = root.querySelector(".webslides-desc");
      desc.textContent = slide.description || "";
      desc.style.display = slide.description ? "" : "none";

      const ctaWrap = root.querySelector(".webslides-ctas");
      ctaWrap.innerHTML = "";

      if (isCover) {
        // Cover: a single "Start" button that begins the presentation.
        const label =
          (slide.ctas && slide.ctas[0] && slide.ctas[0].label) || "Start";
        const btn = document.createElement("button");
        btn.className = "webslides-cta webslides-start";
        btn.textContent = label;
        btn.addEventListener("click", startPresentation);
        ctaWrap.appendChild(btn);
        playBodyAnim();
        return; // no footer / dots / timer on the cover
      }

      // Content slide CTAs
      (slide.ctas || []).forEach((cta, i) => {
        if (!cta || !cta.label) return;
        const a = document.createElement("a");
        a.className = "webslides-cta" + (i > 0 ? " webslides-cta-secondary" : "");
        a.textContent = cta.label;
        a.href = cta.url || "#";
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        ctaWrap.appendChild(a);
      });

      // Footer — counts exclude the cover.
      const total = state.slides.length;
      const contentCount = total - 1;
      root.querySelector(".webslides-prev").disabled = state.index <= 1;
      root.querySelector(".webslides-next").disabled = state.index === total - 1;
      root.querySelector(".webslides-counter").textContent =
        state.index + " / " + contentCount;

      const dots = root.querySelector(".webslides-dots");
      dots.innerHTML = "";
      for (let i = 1; i < total; i++) {
        const d = document.createElement("span");
        d.className = "webslides-dot" + (i === state.index ? " active" : "");
        d.addEventListener("click", () => {
          state.index = i;
          render();
        });
        dots.appendChild(d);
      }

      playBodyAnim();
    }

    // Re-trigger the fade-up animation on the slide body for each render.
    function playBodyAnim() {
      const body = state.root && state.root.querySelector(".webslides-body");
      if (!body) return;
      body.style.animation = "none";
      // Force reflow so the animation restarts.
      void body.offsetWidth;
      body.style.animation = "";
    }

    function startPresentation() {
      if (state.slides.length <= 1) return; // cover only, nothing to start
      state.index = 1;
      if (!state.timerStarted) {
        state.timerStarted = true;
        startTimer();
      }
      render();
    }

    function go(delta) {
      const next = state.index + delta;
      // Content slides are 1..last; the cover (0) is only re-entered on open.
      if (next < 1 || next >= state.slides.length) return;
      state.index = next;
      render();
    }

    function startTimer() {
      stopTimer();
      state.endTime = Date.now() + state.durationMs;
      updateTimer();
      state.timerId = setInterval(updateTimer, 250);
    }

    function stopTimer() {
      if (state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
      }
    }

    function updateTimer() {
      if (!state.root) return;
      const el = state.root.querySelector(".webslides-time");
      const remaining = Math.max(0, state.endTime - Date.now());
      if (el) el.textContent = formatElapsed(remaining);
      if (remaining <= 0) {
        state.root.querySelector(".webslides-timer").classList.add("webslides-timer-done");
        stopTimer();
      }
    }

    function formatElapsed(ms) {
      const total = Math.floor(ms / 1000);
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const pad = (n) => String(n).padStart(2, "0");
      return h > 0 ? h + ":" + pad(m) + ":" + pad(s) : pad(m) + ":" + pad(s);
    }

    function onDocumentClick(e) {
      if (!state.root) return;
      const insideOverlay = state.root.contains(e.target);
      if (state.collapsed) {
        // Clicking the peeking sliver brings the panel back.
        if (insideOverlay) {
          e.preventDefault();
          e.stopPropagation();
          setCollapsed(false);
        }
      } else if (!insideOverlay) {
        // Clicking anywhere off the panel tucks it away.
        setCollapsed(true);
      }
    }

    function setCollapsed(collapsed) {
      state.collapsed = collapsed;
      if (!state.root) return;
      state.root.classList.toggle("webslides-collapsed", collapsed);
    }

    function onKeydown(e) {
      if (!state.root) return;
      if (e.key === "Escape") {
        destroyOverlay();
      } else if (e.key === "ArrowRight") {
        if (state.index === 0) startPresentation();
        else go(1);
      } else if (e.key === "ArrowLeft") {
        go(-1);
      }
    }

    function destroyOverlay() {
      stopTimer();
      document.removeEventListener("keydown", onKeydown, true);
      document.removeEventListener("click", onDocumentClick, true);
      if (state.root && state.root.parentNode) {
        const root = state.root;
        root.classList.remove("webslides-visible");
        // Remove after fade-out.
        setTimeout(() => {
          if (root.parentNode) root.parentNode.removeChild(root);
        }, 420);
      }
      state.root = null;
    }
  }
})();
