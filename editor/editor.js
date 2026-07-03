/* WebSlides — editor: create/edit a deck's slides with a live preview. */

(function () {
  "use strict";

  const els = {
    deckName: document.getElementById("ed-deck-name"),
    timer: document.getElementById("ed-timer"),
    accent: document.getElementById("ed-accent"),
    accentSwatch: document.getElementById("ed-accent-swatch"),
    status: document.getElementById("ed-status"),
    save: document.getElementById("ed-save"),
    addSlide: document.getElementById("ed-add-slide"),
    slideList: document.getElementById("ed-slide-list"),
    formTitle: document.getElementById("ed-form-title"),
    coverHint: document.getElementById("ed-cover-hint"),
    deleteSlide: document.getElementById("ed-delete-slide"),
    previewPanel: document.querySelector(".ed-preview-panel"),
    title: document.getElementById("ed-title"),
    desc: document.getElementById("ed-desc"),
    addCta: document.getElementById("ed-add-cta"),
    ctaList: document.getElementById("ed-cta-list"),
    pvTitle: document.getElementById("pv-title"),
    pvDesc: document.getElementById("pv-desc"),
    pvCtas: document.getElementById("pv-ctas"),
    pvCounter: document.getElementById("pv-counter"),
    pvTimerText: document.getElementById("pv-timer-text"),
    // Import modal
    importBtn: document.getElementById("ed-import"),
    modal: document.getElementById("ed-import-modal"),
    importFile: document.getElementById("ed-import-file"),
    importText: document.getElementById("ed-import-text"),
    importConfirm: document.getElementById("ed-import-confirm"),
    importError: document.getElementById("ed-import-error")
  };

  /** @type {import('../shared/storage.js').Deck} */
  let deck = null;
  let current = 0; // active slide index
  let dirty = false;

  init();

  async function init() {
    const params = new URLSearchParams(location.search);
    const deckId = params.get("deck");

    if (deckId) {
      deck = await WebSlides.getDeck(deckId);
    }
    if (!deck) {
      deck = WebSlides.emptyDeck();
      deck.name = "";
    }
    if (!deck.slides.length) deck.slides.push(WebSlides.emptySlide());
    if (!(deck.timerSeconds > 0)) deck.timerSeconds = 300;
    if (!deck.accentColor) deck.accentColor = "#2563eb";

    WebSlidesIcons.hydrate();
    els.deckName.value = deck.name || "";
    els.timer.value = formatMMSS(deck.timerSeconds);
    setAccent(deck.accentColor);

    bindEvents();
    renderAll();
    setStatus("Loaded", false);
  }

  function bindEvents() {
    els.deckName.addEventListener("input", () => {
      deck.name = els.deckName.value;
      markDirty();
    });

    els.timer.addEventListener("input", () => {
      deck.timerSeconds = parseMMSS(els.timer.value);
      renderPreview();
      markDirty();
    });
    els.timer.addEventListener("blur", () => {
      els.timer.value = formatMMSS(deck.timerSeconds);
    });

    els.accent.addEventListener("input", () => {
      deck.accentColor = els.accent.value;
      setAccent(deck.accentColor);
      markDirty();
    });

    els.title.addEventListener("input", () => {
      slide().title = els.title.value;
      renderSlideList();
      renderPreview();
      markDirty();
    });

    els.desc.addEventListener("input", () => {
      slide().description = els.desc.value;
      renderPreview();
      markDirty();
    });

    els.addSlide.addEventListener("click", () => {
      deck.slides.push(WebSlides.emptySlide());
      current = deck.slides.length - 1;
      renderAll();
      markDirty();
      els.title.focus();
    });

    els.deleteSlide.addEventListener("click", () => {
      if (deck.slides.length === 1) {
        alert("A deck needs at least one slide.");
        return;
      }
      if (!confirm("Delete this slide?")) return;
      deck.slides.splice(current, 1);
      if (current >= deck.slides.length) current = deck.slides.length - 1;
      renderAll();
      markDirty();
    });

    els.addCta.addEventListener("click", () => {
      slide().ctas.push(WebSlides.emptyCTA());
      renderCtas();
      renderPreview();
      markDirty();
    });

    els.save.addEventListener("click", save);

    els.importBtn.addEventListener("click", openImport);
    els.importConfirm.addEventListener("click", runImport);
    els.modal.querySelectorAll("[data-close]").forEach((el) =>
      el.addEventListener("click", closeImport)
    );

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "s") {
        e.preventDefault();
        save();
      }
    });

    window.addEventListener("beforeunload", (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
  }

  function slide() {
    return deck.slides[current];
  }

  function renderAll() {
    renderSlideList();
    renderForm();
    renderPreview();
  }

  function renderSlideList() {
    els.slideList.innerHTML = "";
    deck.slides.forEach((s, i) => {
      const li = document.createElement("li");
      li.className = "ed-slide-item" + (i === current ? " active" : "");
      const label =
        i === 0
          ? "Cover" + (s.title ? " · " + s.title : "")
          : s.title
          ? s.title
          : "Untitled slide";
      li.innerHTML =
        '<span class="ed-slide-num">' +
        (i + 1) +
        "</span>" +
        '<span class="ed-slide-label' +
        (s.title || i === 0 ? "" : " empty") +
        '"></span>';
      li.querySelector(".ed-slide-label").textContent = label;
      li.addEventListener("click", () => {
        current = i;
        renderAll();
      });
      els.slideList.appendChild(li);
    });
  }

  function renderForm() {
    const isCover = current === 0;
    els.formTitle.textContent = isCover ? "Cover slide" : "Slide " + (current + 1);
    els.coverHint.hidden = !isCover;
    els.title.value = slide().title || "";
    els.desc.value = slide().description || "";
    renderCtas();
  }

  function renderCtas() {
    const ctas = slide().ctas || [];
    els.ctaList.innerHTML = "";

    if (!ctas.length) {
      const empty = document.createElement("div");
      empty.className = "ed-cta-empty";
      empty.textContent = "No CTAs yet. Add one to show a button on this slide.";
      els.ctaList.appendChild(empty);
      return;
    }

    ctas.forEach((cta, i) => {
      const row = document.createElement("div");
      row.className = "ed-cta-row";

      const labelInput = document.createElement("input");
      labelInput.className = "ed-input";
      labelInput.placeholder = "Button label";
      labelInput.value = cta.label || "";
      labelInput.addEventListener("input", () => {
        cta.label = labelInput.value;
        renderPreview();
        markDirty();
      });

      const urlInput = document.createElement("input");
      urlInput.className = "ed-input";
      urlInput.placeholder = "https://…";
      urlInput.value = cta.url || "";
      urlInput.addEventListener("input", () => {
        cta.url = urlInput.value;
        markDirty();
      });

      const del = document.createElement("button");
      del.className = "ed-btn-icon";
      del.title = "Remove CTA";
      del.innerHTML = '<span class="ed-ico">' + WebSlidesIcons.get("close") + "</span>";
      del.addEventListener("click", () => {
        slide().ctas.splice(i, 1);
        renderCtas();
        renderPreview();
        markDirty();
      });

      row.appendChild(labelInput);
      row.appendChild(urlInput);
      row.appendChild(del);
      els.ctaList.appendChild(row);
    });
  }

  function renderPreview() {
    const s = slide();
    const isCover = current === 0;
    els.previewPanel.classList.toggle("pv-cover", isCover);

    els.pvTitle.textContent = s.title || (isCover ? "Presentation title" : "Slide title");
    els.pvDesc.textContent = s.description || "";
    els.pvDesc.style.display = s.description ? "" : "none";

    els.pvCtas.innerHTML = "";
    if (isCover) {
      const b = document.createElement("span");
      b.className = "pv-cta";
      b.textContent = (s.ctas[0] && s.ctas[0].label) || "Start";
      els.pvCtas.appendChild(b);
    } else {
      (s.ctas || []).forEach((cta, i) => {
        if (!cta.label) return;
        const b = document.createElement("span");
        b.className = "pv-cta" + (i > 0 ? " secondary" : "");
        b.textContent = cta.label;
        els.pvCtas.appendChild(b);
      });
    }

    // Counter excludes the cover (content slides are 1..N-1).
    els.pvCounter.textContent = current + " / " + (deck.slides.length - 1);
    els.pvTimerText.textContent = formatMMSS(deck.timerSeconds);
  }

  /** Sync the accent color across the input, swatch, and live preview. */
  function setAccent(color) {
    els.accent.value = color;
    els.accentSwatch.style.background = color;
    els.previewPanel.style.setProperty("--pv-accent", color);
  }

  /** seconds → "m:ss" */
  function formatMMSS(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  /** "m:ss" (or bare minutes) → seconds */
  function parseMMSS(str) {
    str = (str || "").trim();
    if (!str) return 0;
    if (str.indexOf(":") >= 0) {
      const parts = str.split(":");
      const m = parseInt(parts[0], 10) || 0;
      const sec = Math.min(59, parseInt(parts[1], 10) || 0);
      return m * 60 + sec;
    }
    const n = parseInt(str, 10);
    return isNaN(n) ? 0 : n * 60; // bare number = minutes
  }

  function markDirty() {
    dirty = true;
    setStatus("Unsaved changes", true);
  }

  function setStatus(text, unsaved) {
    els.status.textContent = text;
    els.status.style.color = unsaved ? "#b45309" : "#6b7482";
  }

  /* ---------- Import (JSON / CSV) ---------- */

  function openImport() {
    els.importFile.value = "";
    els.importText.value = "";
    hideImportError();
    els.modal.hidden = false;
  }

  function closeImport() {
    els.modal.hidden = true;
  }

  function showImportError(msg) {
    els.importError.textContent = msg;
    els.importError.hidden = false;
  }
  function hideImportError() {
    els.importError.hidden = true;
  }

  async function runImport() {
    hideImportError();
    try {
      const file = els.importFile.files[0];
      const text = file ? await file.text() : els.importText.value;
      const fileName = file ? file.name : "";

      if (!text || !text.trim()) {
        showImportError("Choose a file or paste some data first.");
        return;
      }

      const { slides, name } = parseImport(text, fileName);
      const clean = slides
        .map(normalizeSlide)
        .filter((s) => s.title || s.description || s.ctas.length);

      if (!clean.length) {
        showImportError("No slides found in that data.");
        return;
      }

      const mode = document.querySelector('input[name="ed-import-mode"]:checked').value;
      // Appending into a pristine deck (only blank slides) would leave an empty
      // cover in front of the import — replace those blanks instead.
      const deckIsBlank = deck.slides.every(
        (s) => !s.title && !s.description && !(s.ctas && s.ctas.length)
      );
      if (mode === "replace" || deckIsBlank) {
        deck.slides = clean;
        current = 0;
      } else {
        current = deck.slides.length; // first newly-appended slide
        deck.slides = deck.slides.concat(clean);
      }

      if (name && !els.deckName.value.trim()) {
        deck.name = name;
        els.deckName.value = name;
      }

      closeImport();
      renderAll();
      markDirty();
      setStatus("Imported " + clean.length + " slide" + (clean.length === 1 ? "" : "s"), true);
    } catch (err) {
      showImportError(String(err && err.message ? err.message : err));
    }
  }

  /**
   * Decide JSON vs CSV and parse accordingly.
   * @returns {{ slides: any[], name?: string }}
   */
  function parseImport(text, fileName) {
    const trimmed = text.trim();
    let isJson;
    if (/\.json$/i.test(fileName)) isJson = true;
    else if (/\.csv$/i.test(fileName)) isJson = false;
    else isJson = trimmed[0] === "{" || trimmed[0] === "[";

    if (isJson) {
      let data;
      try {
        data = JSON.parse(trimmed);
      } catch (e) {
        throw new Error("Invalid JSON: " + e.message);
      }
      if (Array.isArray(data)) return { slides: data };
      if (data && Array.isArray(data.slides)) return { slides: data.slides, name: data.name };
      throw new Error('JSON must be an array of slides, or an object with a "slides" array.');
    }
    return { slides: csvToSlides(trimmed) };
  }

  /** Coerce arbitrary input into a valid SlideData object. */
  function normalizeSlide(raw) {
    raw = raw || {};
    const str = (v) => (v == null ? "" : String(v));
    const ctas = Array.isArray(raw.ctas)
      ? raw.ctas
          .map((c) => ({ label: str(c && c.label), url: str(c && c.url) }))
          .filter((c) => c.label || c.url)
      : [];
    return { title: str(raw.title), description: str(raw.description), ctas };
  }

  /** RFC-4180-ish CSV parser (handles quoted fields, embedded commas/newlines). */
  function parseCSVRows(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else inQuotes = false;
        } else field += c;
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field);
        field = "";
      } else if (c === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (c !== "\r") {
        field += c;
      }
    }
    if (field.length || row.length) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
  }

  function csvToSlides(text) {
    const rows = parseCSVRows(text);
    if (rows.length < 2) {
      throw new Error("CSV needs a header row and at least one data row.");
    }
    const header = rows[0].map((h) => h.trim().toLowerCase());
    const colOf = (name) => header.indexOf(name);
    const titleIdx = colOf("title");
    const descIdx = colOf("description");
    const ctasIdx = colOf("ctas");

    return rows.slice(1).map((cells) => {
      const at = (idx) => (idx >= 0 && cells[idx] != null ? cells[idx].trim() : "");
      const ctas = [];

      // ctaN_label / ctaN_url pairs
      header.forEach((h, idx) => {
        const m = h.match(/^cta(\d+)_label$/);
        if (m) {
          const label = at(idx);
          const url = at(colOf("cta" + m[1] + "_url"));
          if (label || url) ctas.push({ label, url });
        }
      });

      // single "ctas" column: "Label|url ; Label2|url2"
      if (ctasIdx >= 0) {
        at(ctasIdx)
          .split(";")
          .forEach((part) => {
            const [label, url] = part.split("|");
            if ((label && label.trim()) || (url && url.trim())) {
              ctas.push({ label: (label || "").trim(), url: (url || "").trim() });
            }
          });
      }

      return { title: at(titleIdx), description: at(descIdx), ctas };
    });
  }

  async function save() {
    deck.name = (els.deckName.value || "").trim() || "Untitled deck";
    els.deckName.value = deck.name;
    if (!(deck.timerSeconds > 0)) deck.timerSeconds = 300;
    if (!deck.accentColor) deck.accentColor = "#2563eb";
    els.timer.value = formatMMSS(deck.timerSeconds);
    await WebSlides.upsertDeck(deck);
    dirty = false;
    setStatus("Saved ✓", false);
  }
})();
