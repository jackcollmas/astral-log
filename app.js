/* ============================================================
   Astral Log — logic
   ============================================================ */
(() => {
  "use strict";

  const STORAGE_KEY = "astral-log-entries-v1";

  const RESULTS = [
    "N/A",
    "Hypnagogia",
    "Vibrational phase",
    "Sleep paralysis",
    "OBE",
    "Lucid dream",
    "Astral projection",
  ];

  const TECHNIQUES = [
    "4Hz binaural",
    "Wim Hof",
    "Music-video method",
    "AirPods",
    "No pillow",
    "Head tilted",
    "Rope climb",
    "Roll-out",
    "Clarity now",
    "Statue rule",
  ];

  /* ---------------- state ---------------- */
  const PAGE_SIZE = 7;
  let entries = load();
  let editingId = null;
  let stars = 0;
  let sortDesc = true;
  let query = "";
  let visibleCount = PAGE_SIZE;
  const selectedResults = new Set();
  const selectedTechs = new Set();

  /* ---------------- dom ---------------- */
  const $ = (sel) => document.querySelector(sel);
  const el = {
    form: $("#logForm"),
    formTitle: $("#formTitle"),
    formHint: $("#formHint"),
    attempt: $("#attempt"),
    dateInput: $("#date"),
    dateValue: $("#dateValue"),
    datePicker: $("#datePicker"),
    dateDays: $("#dateDays"),
    dateMonthLabel: $("#dateMonthLabel"),
    sleep1Duration: $("#sleep1Duration"),
    awakeGap: $("#awakeGap"),
    sleep2Duration: $("#sleep2Duration"),
    log: $("#log"),
    resultChips: $("#resultChips"),
    techChips: $("#techChips"),
    starsInput: $("#starsInput"),
    saveBtn: $("#saveBtn"),
    resetBtn: $("#resetBtn"),
    entries: $("#entries"),
    entriesCount: $("#entriesCount"),
    viewMoreBtn: $("#viewMoreBtn"),
    emptyState: $("#emptyState"),
    stats: $("#stats"),
    search: $("#search"),
    sortBtn: $("#sortBtn"),
    exportBtn: $("#exportBtn"),
    importBtn: $("#importBtn"),
    importFile: $("#importFile"),
    installBtn: $("#installBtn"),
    formCard: $("#formCard"),
    toast: $("#toast"),
  };

  /* ---------------- storage ---------------- */
  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }

  /* ---------------- helpers ---------------- */
  const pad = (n) => String(n).padStart(2, "0");

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function toISO(d) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function fromISO(iso) {
    const [y, m, d] = String(iso).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }
  function fmt12(t) {
    if (!t) return "";
    const [hStr, m] = t.split(":");
    let h = parseInt(hStr, 10);
    const suffix = h >= 12 ? "pm" : "am";
    h = h % 12 || 12;
    return `${h}:${m}${suffix}`;
  }
  function fmt12Label(t) {
    if (!t) return "Select time";
    const [hStr, m] = t.split(":");
    let h = parseInt(hStr, 10);
    const suffix = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${h}:${m} ${suffix}`;
  }
  function parse12(s) {
    const m = String(s).trim().toLowerCase().match(/^(\d{1,2}):(\d{2})\s*(am|pm)?$/);
    if (!m) return "";
    let h = parseInt(m[1], 10);
    const ap = m[3];
    if (ap === "pm" && h !== 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    return `${pad(h)}:${m[2]}`;
  }
  function fmtDateLabel(iso) {
    if (!iso) return "Select date";
    return fromISO(iso).toLocaleDateString(undefined, {
      weekday: "short", day: "numeric", month: "short", year: "numeric",
    });
  }
  function minutesBetween(from, to) {
    if (!from || !to) return null;
    const [fh, fm] = from.split(":").map(Number);
    const [th, tm] = to.split(":").map(Number);
    let diff = th * 60 + tm - (fh * 60 + fm);
    if (diff < 0) diff += 24 * 60;
    return diff;
  }
  function fmtDuration(from, to) {
    const mins = minutesBetween(from, to);
    if (mins == null) return "";
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h && m) return `${h}h ${m}m`;
    if (h) return `${h}h`;
    return `${m}m`;
  }

  /* ---------------- popovers ---------------- */
  function closePops() {
    document.querySelectorAll(".picker-pop").forEach((p) => { p.hidden = true; });
    document.querySelectorAll('.picker-toggle[aria-expanded="true"]')
      .forEach((t) => t.setAttribute("aria-expanded", "false"));
    document.querySelectorAll(".stepper").forEach((s) => s.classList.remove("focus"));
  }
  document.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".picker-pop") || e.target.closest(".picker-toggle")) return;
    closePops();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePops();
  });

  function wirePicker(root, onOpen) {
    const toggle = root.querySelector(".picker-toggle");
    const pop = root.querySelector(".picker-pop");
    if (!toggle || !pop) return;
    toggle.addEventListener("click", () => {
      const willOpen = pop.hidden;
      closePops();
      if (willOpen) {
        pop.hidden = false;
        toggle.setAttribute("aria-expanded", "true");
        if (onOpen) requestAnimationFrame(() => onOpen());
      }
    });
  }

  /* ---------------- date picker ---------------- */
  const dateState = { value: "", view: new Date() };

  function setDate(iso) {
    dateState.value = iso || "";
    el.dateInput.value = dateState.value;
    if (dateState.value) {
      el.dateValue.textContent = fmtDateLabel(dateState.value);
      el.dateValue.classList.remove("empty");
    } else {
      el.dateValue.textContent = "Select date";
      el.dateValue.classList.add("empty");
    }
    renderDays();
  }

  function renderDays() {
    const y = dateState.view.getFullYear();
    const m = dateState.view.getMonth();
    el.dateMonthLabel.textContent = dateState.view.toLocaleDateString(undefined, {
      month: "long", year: "numeric",
    });

    const firstDow = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const prevMonthDays = new Date(y, m, 0).getDate();
    const todayIso = todayISO();

    const cells = [];
    for (let i = firstDow - 1; i >= 0; i--) {
      cells.push({ day: prevMonthDays - i, offset: -1 });
    }
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, offset: 0 });
    let next = 1;
    while (cells.length < 42) cells.push({ day: next++, offset: 1 });

    el.dateDays.innerHTML = "";
    cells.forEach((cell) => {
      const cellDate = new Date(y, m + cell.offset, cell.day);
      const iso = toISO(cellDate);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "day";
      btn.textContent = cell.day;
      if (cell.offset !== 0) btn.classList.add("out");
      if (iso === todayIso) btn.classList.add("today");
      if (iso === dateState.value) btn.classList.add("on");
      btn.addEventListener("click", () => {
        setDate(iso);
        dateState.view = new Date(cellDate.getFullYear(), cellDate.getMonth(), 1);
        closePops();
      });
      el.dateDays.appendChild(btn);
    });
  }

  function initDatePicker() {
    wirePicker(el.datePicker, () => {
      const base = dateState.value ? fromISO(dateState.value) : new Date();
      dateState.view = new Date(base.getFullYear(), base.getMonth(), 1);
      renderDays();
    });

    el.datePicker.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dir = Number(btn.dataset.nav);
        dateState.view = new Date(dateState.view.getFullYear(), dateState.view.getMonth() + dir, 1);
        renderDays();
      });
    });

    $("#dateToday").addEventListener("click", () => {
      const now = new Date();
      dateState.view = new Date(now.getFullYear(), now.getMonth(), 1);
      setDate(todayISO());
      closePops();
    });
    $("#dateClear").addEventListener("click", () => {
      setDate("");
      closePops();
    });
  }

  /* ---------------- time picker ---------------- */
  function createTimePicker(root, onChange) {
    const toggle = root.querySelector(".picker-toggle");
    const pop = root.querySelector(".picker-pop");
    const valueEl = root.querySelector(".picker-value");
    const hidden = root.querySelector('input[type="hidden"]');
    const hourCol = root.querySelector('.col-scroll[data-col="hour"]');
    const minCol = root.querySelector('.col-scroll[data-col="minute"]');
    const merBtns = [...root.querySelectorAll(".mer-btn")];

    const state = { h12: null, min: null, mer: "am", value: "" };

    function makeItem(label, kind, val) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "col-item";
      b.textContent = label;
      b.dataset.kind = kind;
      b.dataset.val = String(val);
      b.addEventListener("click", () => {
        if (kind === "h") state.h12 = val;
        else state.min = val;
        commit();
      });
      return b;
    }

    for (let i = 1; i <= 12; i++) hourCol.appendChild(makeItem(String(i), "h", i));
    for (let i = 0; i < 60; i++) minCol.appendChild(makeItem(pad(i), "m", i));

    function paint() {
      [...hourCol.children].forEach((c) => c.classList.toggle("on", Number(c.dataset.val) === state.h12));
      [...minCol.children].forEach((c) => c.classList.toggle("on", Number(c.dataset.val) === state.min));
      merBtns.forEach((b) => b.classList.toggle("on", b.dataset.mer === state.mer));
    }

    function commit() {
      if (state.h12 == null || state.min == null) { paint(); return; }
      let h = state.h12 % 12;
      if (state.mer === "pm") h += 12;
      state.value = `${pad(h)}:${pad(state.min)}`;
      hidden.value = state.value;
      valueEl.textContent = fmt12Label(state.value);
      valueEl.classList.remove("empty");
      paint();
      if (onChange) onChange();
    }

    function apply(v) {
      hidden.value = v || "";
      state.value = v || "";
      if (v) {
        const [h, mm] = v.split(":").map(Number);
        state.mer = h >= 12 ? "pm" : "am";
        state.h12 = h % 12 || 12;
        state.min = mm;
        valueEl.textContent = fmt12Label(v);
        valueEl.classList.remove("empty");
      } else {
        state.h12 = null;
        state.min = null;
        state.mer = "am";
        valueEl.textContent = "Select time";
        valueEl.classList.add("empty");
      }
      paint();
    }

    merBtns.forEach((b) =>
      b.addEventListener("click", () => {
        state.mer = b.dataset.mer;
        if (state.h12 != null && state.min != null) commit();
        else paint();
      })
    );

    wirePicker(root, () => {
      if (state.h12 == null) {
        const now = new Date();
        state.mer = now.getHours() >= 12 ? "pm" : "am";
        state.h12 = now.getHours() % 12 || 12;
        state.min = Math.round(now.getMinutes() / 5) * 5 % 60;
        paint();
      }
      const target = pop.querySelector(".col-item.on");
      if (target) target.scrollIntoView({ block: "center" });
    });

    apply("");
    return { apply, get value() { return state.value; } };
  }

  let sleepFromPicker, sleepToPicker, sleep2FromPicker, sleep2ToPicker;

  function updateDuration() {
    const d1 = fmtDuration(sleepFromPicker.value, sleepToPicker.value);
    el.sleep1Duration.textContent = d1 ? `Asleep ${d1}` : "";

    const gap = fmtDuration(sleepToPicker.value, sleep2FromPicker.value);
    el.awakeGap.textContent = gap ? `Awake ${gap}` : "";

    const d2 = fmtDuration(sleep2FromPicker.value, sleep2ToPicker.value);
    el.sleep2Duration.textContent = d2 ? `Attempt ${d2}` : "";
  }

  /* ---------------- attempt stepper ---------------- */
  function initStepper() {
    const wrap = el.attempt.closest(".stepper");
    wrap.querySelectorAll(".step").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cur = parseInt(el.attempt.value, 10) || 1;
        const next = Math.max(1, cur + Number(btn.dataset.step));
        el.attempt.value = String(next);
      });
    });
    el.attempt.addEventListener("input", () => {
      el.attempt.value = el.attempt.value.replace(/[^0-9]/g, "").slice(0, 4);
    });
    el.attempt.addEventListener("blur", () => {
      el.attempt.value = String(Math.max(1, parseInt(el.attempt.value, 10) || 1));
    });
  }

  /* ---------------- chips + stars ---------------- */
  function buildChips(container, values, selectedSet) {
    container.innerHTML = "";
    values.forEach((value) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip" + (selectedSet.has(value) ? " on" : "");
      btn.textContent = value;
      btn.setAttribute("aria-pressed", selectedSet.has(value));
      btn.addEventListener("click", () => {
        if (selectedSet.has(value)) selectedSet.delete(value);
        else selectedSet.add(value);
        btn.classList.toggle("on");
        btn.setAttribute("aria-pressed", selectedSet.has(value));
      });
      container.appendChild(btn);
    });
  }
  function renderChips() {
    buildChips(el.resultChips, RESULTS, selectedResults);
    buildChips(el.techChips, TECHNIQUES, selectedTechs);
  }
  function renderStars() {
    [...el.starsInput.children].forEach((btn) => {
      btn.classList.toggle("on", Number(btn.dataset.star) <= stars);
    });
  }

  /* ---------------- entry text (original format) ---------------- */
  function entryToText(e) {
    const starStr = e.stars ? " " + "🌟".repeat(e.stars) : "";
    const lines = [];
    lines.push(`ATTEMPT ${e.attempt}${starStr}`);
    lines.push(`Date: ${e.date}`);
    lines.push(`Sleep: ${e.sleepFrom ? fmt12(e.sleepFrom) : "Unknown"}-${e.sleepTo ? fmt12(e.sleepTo) : "Unknown"}`);
    if (e.sleep2From || e.sleep2To) {
      lines.push(`Attempt: ${e.sleep2From ? fmt12(e.sleep2From) : "Unknown"}-${e.sleep2To ? fmt12(e.sleep2To) : "Unknown"}`);
      const gap = fmtDuration(e.sleepTo, e.sleep2From);
      if (gap) lines.push(`Awake: ${gap}`);
    }
    lines.push(`Result: [${(e.results || []).join(", ")}]`);
    if (e.techniques && e.techniques.length) lines.push(`Tech: ${e.techniques.join(", ")}`);
    lines.push("LOG==");
    lines.push((e.log || "").trim());
    return lines.join("\n");
  }

  /* ---------------- form ---------------- */
  function nextAttemptNumber() {
    return entries.reduce((max, e) => Math.max(max, Number(e.attempt) || 0), 0) + 1;
  }

  function resetForm() {
    editingId = null;
    stars = 0;
    selectedResults.clear();
    selectedTechs.clear();
    el.log.value = "";
    el.attempt.value = String(nextAttemptNumber());
    setDate(todayISO());
    sleepFromPicker.apply("");
    sleepToPicker.apply("");
    sleep2FromPicker.apply("");
    sleep2ToPicker.apply("");
    updateDuration();
    el.formTitle.textContent = "New attempt";
    el.formHint.textContent = "Attempt auto-numbers itself";
    el.saveBtn.textContent = "Save attempt";
    el.resetBtn.textContent = "Clear";
    renderChips();
    renderStars();
  }

  function fillForm(entry) {
    editingId = entry.id;
    stars = entry.stars || 0;
    selectedResults.clear();
    (entry.results || []).forEach((r) => selectedResults.add(r));
    selectedTechs.clear();
    (entry.techniques || []).forEach((t) => selectedTechs.add(t));

    el.attempt.value = String(entry.attempt);
    setDate(entry.date || "");
    sleepFromPicker.apply(entry.sleepFrom || "");
    sleepToPicker.apply(entry.sleepTo || "");
    sleep2FromPicker.apply(entry.sleep2From || "");
    sleep2ToPicker.apply(entry.sleep2To || "");
    el.log.value = entry.log || "";
    updateDuration();

    el.formTitle.textContent = `Editing attempt ${entry.attempt}`;
    el.formHint.textContent = "Update, then save";
    el.saveBtn.textContent = "Update attempt";
    el.resetBtn.textContent = "Cancel";

    renderChips();
    renderStars();
    el.formCard.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleSubmit(ev) {
    ev.preventDefault();
    closePops();

    const data = {
      id: editingId || "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      attempt: Math.max(1, parseInt(el.attempt.value, 10) || nextAttemptNumber()),
      date: el.dateInput.value,
      sleepFrom: sleepFromPicker.value,
      sleepTo: sleepToPicker.value,
      sleep2From: sleep2FromPicker.value,
      sleep2To: sleep2ToPicker.value,
      results: RESULTS.filter((r) => selectedResults.has(r)),
      techniques: TECHNIQUES.filter((t) => selectedTechs.has(t)),
      stars,
      log: el.log.value,
      updatedAt: Date.now(),
    };
    if (!data.results.length) data.results = ["N/A"];

    if (editingId) {
      const i = entries.findIndex((e) => e.id === editingId);
      if (i > -1) entries[i] = { ...entries[i], ...data };
      toast("Attempt updated");
    } else {
      data.createdAt = Date.now();
      entries.push(data);
      toast("Attempt saved ✦");
    }

    persist();
    resetForm();
    renderAll();
  }

  /* ---------------- rendering ---------------- */
  function visibleEntries() {
    let list = entries.slice();
    if (query) {
      const q = query.toLowerCase();
      list = list.filter((e) =>
        [e.date, e.log, (e.results || []).join(" "), (e.techniques || []).join(" "), String(e.attempt)]
          .join(" ").toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => {
      const da = new Date(a.date || 0).getTime() + (a.attempt || 0);
      const db = new Date(b.date || 0).getTime() + (b.attempt || 0);
      return sortDesc ? db - da : da - db;
    });
    return list;
  }

  function renderStats() {
    const tiles = [
      ["Attempts", entries.length],
      ["Projections", entries.filter((e) => (e.results || []).includes("Astral projection")).length],
      ["OBE", entries.filter((e) => (e.results || []).includes("OBE")).length],
      ["Lucid", entries.filter((e) => (e.results || []).includes("Lucid dream")).length],
    ];
    el.stats.innerHTML = tiles
      .map(([label, val]) => `<div class="stat"><b>${val}</b><span>${label}</span></div>`)
      .join("");
  }

  function badgeClass(result) {
    if (result === "Astral projection") return "badge project";
    if (result === "OBE") return "badge obe";
    if (result === "N/A") return "badge na";
    return "badge";
  }

  function escapeHtml(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function renderEntries() {
    const list = visibleEntries();
    const shown = list.slice(0, visibleCount);
    el.entries.innerHTML = "";
    el.entriesCount.textContent = list.length ? `· ${list.length}` : "";
    el.emptyState.classList.toggle("hidden", list.length > 0);
    el.viewMoreBtn.classList.toggle("hidden", list.length <= visibleCount);

    shown.forEach((e) => {
      const card = document.createElement("article");
      const milestone = (e.stars || 0) > 0 || (e.results || []).includes("Astral projection");
      card.className = "entry" + (milestone ? " milestone" : "");

      const starsHtml = e.stars ? `<div class="entry-stars">${"★".repeat(e.stars)}</div>` : "";
      const badges = (e.results || []).map((r) => `<span class="${badgeClass(r)}">${r}</span>`).join("");
      const techs = e.techniques && e.techniques.length
        ? `<div class="badges">${e.techniques.map((t) => `<span class="badge">${t}</span>`).join("")}</div>`
        : "";
      const sleepText = e.sleepFrom || e.sleepTo
        ? `${e.sleepFrom ? fmt12Label(e.sleepFrom) : "?"} – ${e.sleepTo ? fmt12Label(e.sleepTo) : "?"}`
        : "—";
      const dur = fmtDuration(e.sleepFrom, e.sleepTo);
      const attemptText = e.sleep2From || e.sleep2To
        ? `${e.sleep2From ? fmt12Label(e.sleep2From) : "?"} – ${e.sleep2To ? fmt12Label(e.sleep2To) : "?"}`
        : "";
      const dur2 = fmtDuration(e.sleep2From, e.sleep2To);
      const awakeText = fmtDuration(e.sleepTo, e.sleep2From);
      const logText = (e.log || "").trim();

      card.innerHTML = `
        <div class="entry-top">
          <div class="entry-title"><span class="num">ATTEMPT ${e.attempt}</span></div>
          ${starsHtml}
        </div>
        <div class="entry-meta">
          <span><b>${e.date || "no date"}</b></span>
          <span>Sleep: ${sleepText}${dur ? ` (${dur})` : ""}</span>
          ${awakeText ? `<span>Awake: ${awakeText}</span>` : ""}
          ${attemptText ? `<span>Attempt: ${attemptText}${dur2 ? ` (${dur2})` : ""}</span>` : ""}
        </div>
        <div class="badges">${badges}</div>
        ${techs}
        <div class="entry-log clamped">${logText ? escapeHtml(logText) : "<em>No log written.</em>"}</div>
        <div class="entry-actions">
          <button class="mini-btn" data-act="toggle">Show more</button>
          <button class="mini-btn" data-act="copy">Copy</button>
          <button class="mini-btn" data-act="edit">Edit</button>
          <button class="mini-btn danger" data-act="delete">Delete</button>
        </div>
      `;

      const logEl = card.querySelector(".entry-log");
      const toggleBtn = card.querySelector('[data-act="toggle"]');
      if (!logText || logText.length < 260) toggleBtn.classList.add("hidden");
      toggleBtn.addEventListener("click", () => {
        const open = logEl.classList.toggle("open");
        logEl.classList.toggle("clamped", !open);
        toggleBtn.textContent = open ? "Show less" : "Show more";
      });

      card.querySelector('[data-act="copy"]').addEventListener("click", () => copyText(entryToText(e)));
      card.querySelector('[data-act="edit"]').addEventListener("click", () => fillForm(e));
      card.querySelector('[data-act="delete"]').addEventListener("click", () => {
        if (!confirm(`Delete attempt ${e.attempt}?`)) return;
        entries = entries.filter((x) => x.id !== e.id);
        persist();
        renderAll();
        toast("Attempt deleted");
      });

      el.entries.appendChild(card);
    });
  }

  function renderAll() {
    renderStats();
    renderEntries();
  }

  /* ---------------- export / import ---------------- */
  function exportBackup() {
    if (!entries.length) return toast("Nothing to export yet");
    const payload = {
      app: "Astral Log",
      version: 1,
      exportedAt: new Date().toISOString(),
      count: entries.length,
      entries: entries.slice().sort((a, b) => (Number(a.attempt) || 0) - (Number(b.attempt) || 0)),
    };
    download(`astral-log-backup-${todayISO()}.json`, JSON.stringify(payload, null, 2), "application/json");
    toast("Backup exported");
  }

  function download(filename, text, type) {
    const blob = new Blob([text], { type: (type || "text/plain") + ";charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function normalize(item) {
    return {
      id: item.id || "e" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      attempt: Number(item.attempt) || nextAttemptNumber(),
      date: item.date || "",
      sleepFrom: item.sleepFrom || "",
      sleepTo: item.sleepTo || "",
      sleep2From: item.sleep2From || "",
      sleep2To: item.sleep2To || "",
      results: Array.isArray(item.results) && item.results.length ? item.results : ["N/A"],
      techniques: Array.isArray(item.techniques) ? item.techniques : [],
      stars: Number(item.stars) || 0,
      log: item.log || "",
      createdAt: item.createdAt || Date.now(),
    };
  }

  function parseTxt(text) {
    const blocks = text.split(/(?=^ATTEMPT\s+\d+)/m).filter((b) => /^ATTEMPT\s+\d+/m.test(b));
    return blocks.map((block) => {
      const head = block.match(/^ATTEMPT\s+(\d+)\s*(🌟*)/m);
      const dateM = block.match(/^Date:\s*(.+)$/m);
      const sleepM = block.match(/^Sleep:\s*(.+?)\s*-\s*(.+)$/m);
      const attemptM = block.match(/^Attempt:\s*(.+?)\s*-\s*(.+)$/m);
      const resultM = block.match(/^Result:\s*\[(.*?)\]/m);
      const techM = block.match(/^Tech:\s*(.+)$/m);
      const logIdx = block.indexOf("LOG==");
      return normalize({
        attempt: head ? Number(head[1]) : undefined,
        stars: head && head[2] ? head[2].length : 0,
        date: dateM ? dateM[1].trim() : "",
        sleepFrom: sleepM ? parse12(sleepM[1]) : "",
        sleepTo: sleepM ? parse12(sleepM[2]) : "",
        sleep2From: attemptM ? parse12(attemptM[1]) : "",
        sleep2To: attemptM ? parse12(attemptM[2]) : "",
        results: resultM ? resultM[1].split(",").map((s) => s.trim()).filter(Boolean) : ["N/A"],
        techniques: techM ? techM[1].split(",").map((s) => s.trim()).filter(Boolean) : [],
        log: logIdx > -1 ? block.slice(logIdx + 5).trim() : "",
      });
    });
  }

  function handleImport(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      let imported = [];
      try {
        const json = JSON.parse(text);
        if (Array.isArray(json)) imported = json.map(normalize);
        else if (json && Array.isArray(json.entries)) imported = json.entries.map(normalize);
      } catch {
        imported = parseTxt(text);
      }

      if (!imported.length) return toast("No attempts found in that file");

      const sig = (e) => `${e.attempt}|${e.date}|${(e.log || "").trim().slice(0, 60)}`;
      const existing = new Set(entries.map(sig));
      let added = 0;
      imported.forEach((e) => {
        if (existing.has(sig(e))) return;
        existing.add(sig(e));
        entries.push(e);
        added++;
      });

      persist();
      visibleCount = PAGE_SIZE;
      renderAll();
      resetForm();
      toast(added ? `Imported ${added} attempt${added > 1 ? "s" : ""}` : "All already imported");
    };
    reader.readAsText(file);
  }

  /* ---------------- toast + clipboard ---------------- */
  let toastTimer;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 2200);
  }

  function copyText(text) {
    const done = () => toast("Copied to clipboard");
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch { toast("Copy failed"); }
    ta.remove();
  }

  /* ---------------- starfield ---------------- */
  function initStars() {
    const canvas = $("#stars");
    const ctx = canvas.getContext("2d");
    let starsArr = [];
    let w, h, dpr;
    const palette = ["255,255,255", "196,160,255", "160,220,255", "255,190,240"];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.width = innerWidth * dpr;
      h = canvas.height = innerHeight * dpr;
      canvas.style.width = innerWidth + "px";
      canvas.style.height = innerHeight + "px";
      const count = Math.min(Math.round((innerWidth * innerHeight) / 9000), 220);
      starsArr = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: (Math.random() * 1.3 + 0.3) * dpr,
        a: Math.random(),
        sp: Math.random() * 0.012 + 0.003,
        drift: (Math.random() - 0.5) * 0.05 * dpr,
      }));
    }

    function frame() {
      ctx.clearRect(0, 0, w, h);
      starsArr.forEach((s) => {
        s.a += s.sp;
        const alpha = 0.25 + Math.abs(Math.sin(s.a)) * 0.7;
        s.y += s.drift;
        if (s.y < 0) s.y = h;
        if (s.y > h) s.y = 0;
        const color = palette[Math.floor(s.a * 4) % palette.length];
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color},${alpha})`;
        ctx.fill();
      });
      requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    frame();
  }

  /* ---------------- PWA install ---------------- */
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    window.matchMedia("(display-mode: minimal-ui)").matches ||
    window.navigator.standalone === true;

  let deferredPrompt;
  const hideInstall = () => el.installBtn.classList.add("hidden");

  // If it's already running as an installed app, never show the install button.
  if (isStandalone) hideInstall();

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!isStandalone) el.installBtn.classList.remove("hidden");
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    hideInstall();
  });
  el.installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    hideInstall();
  });

  /* ---------------- wire up ---------------- */
  function init() {
    initDatePicker();
    sleepFromPicker = createTimePicker($("#sleepFromPicker"), updateDuration);
    sleepToPicker = createTimePicker($("#sleepToPicker"), updateDuration);
    sleep2FromPicker = createTimePicker($("#sleep2FromPicker"), updateDuration);
    sleep2ToPicker = createTimePicker($("#sleep2ToPicker"), updateDuration);
    initStepper();

    el.form.addEventListener("submit", handleSubmit);
    el.resetBtn.addEventListener("click", () => {
      const wasEditing = !!editingId;
      resetForm();
      toast(wasEditing ? "Edit cancelled" : "Form cleared");
    });

    [...el.starsInput.children].forEach((btn) => {
      btn.addEventListener("click", () => {
        const v = Number(btn.dataset.star);
        stars = stars === v ? 0 : v;
        renderStars();
      });
    });

    el.search.addEventListener("input", () => {
      query = el.search.value.trim();
      visibleCount = PAGE_SIZE;
      renderEntries();
    });
    el.sortBtn.addEventListener("click", () => {
      sortDesc = !sortDesc;
      el.sortBtn.textContent = sortDesc ? "Newest ▾" : "Oldest ▴";
      visibleCount = PAGE_SIZE;
      renderEntries();
    });
    el.viewMoreBtn.addEventListener("click", () => {
      visibleCount += PAGE_SIZE;
      renderEntries();
    });

    el.exportBtn.addEventListener("click", exportBackup);
    el.importBtn.addEventListener("click", () => el.importFile.click());
    el.importFile.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (file) handleImport(file);
      e.target.value = "";
    });

    renderChips();
    resetForm();
    renderAll();
    initStars();
  }

  document.addEventListener("DOMContentLoaded", init);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
})();
