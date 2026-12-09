/* CGEB4123 Technology Entrepreneurship — Final Exam Study Guide
   Vanilla JS SPA: fetches markdown notes, renders with marked.js, client-side search,
   flashcards (from "Quick Definitions"), exam question bank, progress tracking (localStorage). */

const CHAPTERS = [
  { id: "ch01", file: "notes/ch01.md", title: "Chapter 1: The Role and Promise of Entrepreneurship", icon: "🚀" },
  { id: "ch02", file: "notes/ch02.md", title: "Chapter 2: Opportunities", icon: "💡" },
  { id: "ch03", file: "notes/ch03.md", title: "Chapter 3: Vision & Business Model (VP + BMC)", icon: "🧩" },
  { id: "ch04", file: "notes/ch04.md", title: "Chapter 4: Competitive Strategy", icon: "⚔️" },
  { id: "ch08", file: "notes/ch08.md", title: "Chapter 8: Creativity and Product Development", icon: "🎨" },
  { id: "ch09", file: "notes/ch09.md", title: "Chapter 9: Marketing and Sales", icon: "📣" },
  { id: "ch11", file: "notes/ch11.md", title: "Chapter 11: Intellectual Property (Licensing)", icon: "📜" },
  { id: "ch18", file: "notes/ch18.md", title: "Chapter 18: Sources of Capital", icon: "💰" },
];

const EXTRA_PAGES = [
  { id: "crash-course", file: "notes/crash-course.md", title: "Crash Course — Start Here", icon: "⚡" },
  { id: "answer-templates", file: "notes/answer-templates.md", title: "Section B Answer Templates", icon: "🧷" },
  { id: "exam-rapid-study", file: null, title: "Exam Rapid Study — All Chapters", icon: "🏃" },
];

const ALL_PAGES = CHAPTERS.concat(EXTRA_PAGES);

const state = {
  raw: {},        // id -> raw markdown text
  html: {},       // id -> rendered html string
  loaded: false,
  current: null,
  progress: loadProgress(),
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

function loadProgress(){
  try{
    const raw = localStorage.getItem("te-progress");
    return raw ? JSON.parse(raw) : {};
  }catch(e){ return {}; }
}
function saveProgress(){
  try{ localStorage.setItem("te-progress", JSON.stringify(state.progress)); }catch(e){}
}

function loadTheme(){
  try{ return localStorage.getItem("te-theme") || ""; }catch(e){ return ""; }
}
function applyTheme(t){
  if (t === "dark" || t === "light") document.documentElement.setAttribute("data-theme", t);
  else document.documentElement.removeAttribute("data-theme");
}
function toggleTheme(){
  const cur = document.documentElement.getAttribute("data-theme");
  const next = cur === "dark" ? "light" : (cur === "light" ? "" : "dark");
  if (next) { document.documentElement.setAttribute("data-theme", next); try{localStorage.setItem("te-theme", next);}catch(e){} }
  else { document.documentElement.removeAttribute("data-theme"); try{localStorage.removeItem("te-theme");}catch(e){} }
}

async function fetchAll(){
  const fetchable = ALL_PAGES.filter(c => c.file);
  const results = await Promise.all(fetchable.map(async (c) => {
    try{
      const res = await fetch(c.file);
      const text = await res.text();
      return [c.id, text];
    }catch(e){
      return [c.id, `# ${c.title}\n\n*Could not load this page's notes.*`];
    }
  }));
  for (const [id, text] of results) state.raw[id] = text;

  marked.setOptions({ gfm: true, breaks: false });
  for (const c of fetchable){
    let htmlOut = marked.parse(state.raw[c.id] || "");
    htmlOut = wrapCallouts(htmlOut);
    htmlOut = wrapQuickDefs(htmlOut);
    state.html[c.id] = htmlOut;
  }
  state.html["exam-rapid-study"] = buildExamRapidStudy();
  state.loaded = true;
}

// Combined "Exam-Focus Summary" + "Potential Exam Questions" from every chapter, back to back,
// built from the already-fetched raw markdown rather than a separately maintained file.
function buildExamRapidStudy(){
  const jumpBar = `<div class="ers-jumpbar">${CHAPTERS.map((c,idx) => {
    const shortLabel = c.title.replace(/^Chapter\s*(\d+[A-Z]?):.*$/, "$1");
    return `<button type="button" class="ers-jump" data-jump="ers-${c.id}" title="${c.title}">${c.icon} ${shortLabel}</button>`;
  }).join("")}</div>`;

  const sections = CHAPTERS.map((c, idx) => {
    const raw = state.raw[c.id] || "";
    const summaryMd = extractSection(raw, h => /exam[\s-]?focus/i.test(h));
    const questionsMd = extractSection(raw, h => /potential exam questions/i.test(h));
    const headClass = idx === 0 ? "ers-chapter-head" : "ers-chapter-head ers-chapter-head--divider";
    let out = `<h2 class="${headClass}" id="ers-${c.id}"><span>${c.icon} ${c.title}</span> <a class="ch-link ch-link--mini" href="#/chapter/${c.id}">📖 Full notes</a></h2>`;
    if (summaryMd){
      out += `<h3>Exam-Focus Summary</h3>${marked.parse(summaryMd)}`;
    }
    if (questionsMd){
      out += `<h3>Potential Exam Questions</h3>${marked.parse(questionsMd)}`;
    }
    return out;
  }).join("\n");

  let html = `<p>Every chapter's <strong>Exam-Focus Summary</strong> and <strong>Potential Exam Questions</strong>, back to back, so you can cram all 8 chapters without clicking through each one individually. Jump straight to a chapter below, or scroll through everything in order.</p>${jumpBar}${sections}`;
  html = wrapCallouts(html);
  return html;
}

// Turn "Quick Definitions" bullet lists into click-to-expand term cards (collapsed by default)
function wrapQuickDefs(html){
  const div = document.createElement("div");
  div.innerHTML = html;
  const headings = Array.from(div.querySelectorAll("h2,h3,h4"))
    .filter(h => h.textContent.trim().toLowerCase() === "quick definitions");
  headings.forEach(h => {
    const ul = h.nextElementSibling;
    if (!ul || ul.tagName !== "UL") return;
    const grid = document.createElement("div");
    grid.className = "qd-grid";
    Array.from(ul.children).forEach(li => {
      const strong = li.querySelector("strong");
      if (!strong){ grid.appendChild(li); return; }
      const term = strong.innerHTML;
      let rest = li.innerHTML.replace(strong.outerHTML, "").replace(/^\s*[—-]\s*/, "").trim();
      const details = document.createElement("details");
      details.className = "qd-item";
      details.innerHTML = `<summary>${term}</summary><div class="qd-body">${rest}</div>`;
      grid.appendChild(details);
    });
    const toolbar = document.createElement("div");
    toolbar.className = "qd-toolbar";
    toolbar.innerHTML = `<button type="button" data-qd-toggle="open">Expand all</button>`;
    h.insertAdjacentElement("afterend", grid);
    h.insertAdjacentElement("afterend", toolbar);
    ul.remove();
  });
  return div.innerHTML;
}

// Wrap "Exam-Focus Summary" / "Potential Exam Questions" sections in a .callout div
function wrapCallouts(html){
  const div = document.createElement("div");
  div.innerHTML = html;
  const nodes = Array.from(div.children);
  const isCalloutHeading = (el) => {
    if (!/^H[23]$/.test(el.tagName)) return false;
    const t = el.textContent.toLowerCase();
    return t.includes("exam-focus") || t.includes("potential exam questions") || t.includes("exam focus");
  };
  let i = 0;
  const out = [];
  while (i < nodes.length){
    const node = nodes[i];
    if (isCalloutHeading(node)){
      const headingLevel = node.tagName;
      const group = [node];
      i++;
      while (i < nodes.length && !(/^H[1-3]$/.test(nodes[i].tagName) && nodes[i].tagName <= headingLevel)){
        group.push(nodes[i]);
        i++;
      }
      const wrapper = document.createElement("div");
      wrapper.className = "callout";
      group.forEach(g => wrapper.appendChild(g));
      out.push(wrapper);
    } else {
      out.push(node);
      i++;
    }
  }
  const final = document.createElement("div");
  out.forEach(n => final.appendChild(n));
  return final.innerHTML;
}

function extractSection(markdown, headingMatcher){
  const lines = markdown.split("\n");
  let capturing = false;
  let level = null;
  const buf = [];
  for (const line of lines){
    const m = line.match(/^(#{1,6})\s+(.*)$/);
    if (m){
      if (capturing && m[1].length <= level){ break; }
      if (!capturing && headingMatcher(m[2])){
        capturing = true; level = m[1].length; continue;
      }
    }
    if (capturing) buf.push(line);
  }
  return buf.join("\n").trim();
}

function getDefinitions(id){
  const md = state.raw[id] || "";
  const defs = [];
  const re = /\*\*(.+?)\*\*\s*[—-]\s*(.+)/g;
  let m;
  while ((m = re.exec(md)) !== null){
    const term = m[1].trim();
    let def = m[2].trim();
    def = def.replace(/^\s*[-–]\s*/, "");
    if (term.length < 90 && def.length > 3) defs.push({ term, def, chapter: id });
  }
  return defs;
}

function getExamQuestions(id){
  const md = state.raw[id] || "";
  const section = extractSection(md, (h) => h.toLowerCase().includes("potential exam questions"));
  if (!section) return [];
  // Each question starts a new top-level numbered item ("N. ..."); any following
  // lines (inline answer text, or a multi-line/bulleted answer) belong to that
  // same question until the next numbered item, so only the first line's text
  // (up to "**Answer:**" if present) is the question itself.
  const lines = section.split("\n");
  const questions = [];
  let current = null;
  for (const line of lines){
    const m = line.match(/^\s*\d+\.\s+(.*)$/);
    if (m){
      if (current !== null) questions.push(current);
      current = m[1];
    }
  }
  if (current !== null) questions.push(current);
  return questions
    .map(l => l.split(/\*\*Answer:\*\*/)[0].trim())
    .filter(l => l.length > 8);
}

function chapterTitle(id){
  const c = ALL_PAGES.find(c => c.id === id);
  return c ? c.title : id;
}

/* ---------------- Rendering views ---------------- */

function renderSidebar(){
  const list = $("#nav-list");
  list.innerHTML = "";
  CHAPTERS.forEach((c, idx) => {
    const li = document.createElement("li");
    li.className = "nav-item" + (state.progress[c.id] ? " done" : "");
    li.dataset.id = c.id;
    li.innerHTML = `<a href="#/chapter/${c.id}"><span class="chk">${state.progress[c.id] ? "✓" : ""}</span><span>${c.icon} ${c.title.replace(/^Chapter\s*\d+[A-Z]?:\s*/,"")}</span></a>`;
    list.appendChild(li);
  });

  const crashList = $("#crash-list");
  if (crashList){
    crashList.innerHTML = "";
    ["crash-course", "answer-templates", "exam-rapid-study"].forEach(id => {
      const page = EXTRA_PAGES.find(p => p.id === id);
      if (!page) return;
      const li = document.createElement("li");
      li.className = "nav-item";
      li.dataset.id = page.id;
      li.innerHTML = `<a href="#/chapter/${page.id}"><span>${page.icon}</span><span>${page.title}</span></a>`;
      crashList.appendChild(li);
    });
  }

  updateProgressBar();
}

function updateProgressBar(){
  const total = CHAPTERS.length;
  const done = CHAPTERS.filter(c => state.progress[c.id]).length;
  $("#progress-fill").style.width = `${(done/total)*100}%`;
  $("#progress-label").textContent = `${done} / ${total} chapters reviewed`;
}

function setActiveNav(id){
  $$(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.id === id));
}

function renderHome(){
  setActiveNav(null);
  const total = CHAPTERS.length;
  const totalQ = CHAPTERS.reduce((sum,c) => sum + getExamQuestions(c.id).length, 0);
  const totalDefs = CHAPTERS.reduce((sum,c) => sum + getDefinitions(c.id).length, 0);
  $("#content").innerHTML = `
    <div class="home-hero">
      <h1>CGEB4123 — Technology Entrepreneurship Final Exam Study Guide</h1>
      <p>Condensed, exam-focused notes built from the Technology Ventures textbook (Byers, Dorf & Nelson), the course's own Exam Revision Guide, and lecture slides — scoped to exactly what the final covers: Chapters 1, 2, 4, 8, 9, 18 in full, plus the Business Model Canvas / Value Proposition parts of Chapter 3 and the Licensing section of Chapter 11. Each chapter page highlights definitions, frameworks, and an <strong>Exam-Focus Summary</strong>. Use Flashcards to drill definitions and the Exam Bank to self-test.</p>
      <div class="home-stats">
        <div><b>${total}</b>exam-scoped chapters</div>
        <div><b>${totalDefs}+</b>key definitions</div>
        <div><b>${totalQ}+</b>practice questions</div>
        <div><b>2</b>exam sections (A + B)</div>
      </div>
    </div>
    <div class="home-grid" style="margin-bottom:22px;">
      ${EXTRA_PAGES.map(p => `
        <div class="home-card" data-id="${p.id}" style="border-color:var(--accent);">
          <div class="num">${p.icon} ${p.id === "crash-course" ? "Haven't started yet?" : p.id === "answer-templates" ? "Section B cheat sheet" : "All-in-one cram sheet"}</div>
          <h3>${p.title}</h3>
        </div>`).join("")}
    </div>
    <div class="home-grid">
      ${CHAPTERS.map((c,idx) => `
        <div class="home-card" data-id="${c.id}">
          <div class="num">${c.icon} Chapter${state.progress[c.id] ? " · reviewed" : ""}</div>
          <h3>${c.title.replace(/^Chapter\s*\d+[A-Z]?:\s*/,"")}</h3>
        </div>`).join("")}
    </div>
  `;
  $$(".home-card").forEach(el => el.addEventListener("click", () => navigate(`/chapter/${el.dataset.id}`)));
}

function renderChapter(id){
  const group = CHAPTERS.some(c => c.id === id) ? CHAPTERS : EXTRA_PAGES;
  const idx = group.findIndex(c => c.id === id);
  if (idx === -1){ renderHome(); return; }
  setActiveNav(id);
  const c = group[idx];
  const prev = group[idx-1];
  const next = group[idx+1];
  $("#content").innerHTML = `
    <div class="chapter-card" id="chapter-body">
      ${state.html[id]}
    </div>
    <div class="chapter-nav-buttons">
      ${prev ? `<button class="icon-btn" data-nav="${prev.id}">← ${prev.title.replace(/^Chapter\s*\d+[A-Z]?:\s*/,"")}</button>` : `<span></span>`}
      <button class="icon-btn primary" id="mark-done-btn">${state.progress[id] ? "✓ Reviewed" : "Mark as Reviewed"}</button>
      ${next ? `<button class="icon-btn" data-nav="${next.id}">${next.title.replace(/^Chapter\s*\d+[A-Z]?:\s*/,"")} →</button>` : `<span></span>`}
    </div>
  `;
  $$("[data-nav]").forEach(b => b.addEventListener("click", () => navigate(`/chapter/${b.dataset.nav}`)));
  $("#mark-done-btn").addEventListener("click", () => {
    state.progress[id] = !state.progress[id];
    saveProgress();
    renderSidebar();
    renderChapter(id);
  });
  window.scrollTo(0,0);
}

let flashState = { pool: [], index: 0, flipped: false, chapterFilter: "all" };

function buildFlashPool(){
  let pool = [];
  CHAPTERS.forEach(c => {
    if (flashState.chapterFilter !== "all" && flashState.chapterFilter !== c.id) return;
    pool = pool.concat(getDefinitions(c.id));
  });
  // shuffle
  for (let i = pool.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i+1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  flashState.pool = pool;
  flashState.index = 0;
  flashState.flipped = false;
}

function renderFlashcards(){
  setActiveNav(null);
  if (flashState.pool.length === 0) buildFlashPool();
  const total = flashState.pool.length;
  const card = flashState.pool[flashState.index];
  $("#content").innerHTML = `
    <div class="flash-wrap">
      <select id="flash-chapter-filter" class="icon-btn">
        <option value="all">All chapters</option>
        ${CHAPTERS.map(c => `<option value="${c.id}" ${flashState.chapterFilter===c.id?"selected":""}>${c.title}</option>`).join("")}
      </select>
      <div class="flash-meta">Card ${total ? flashState.index+1 : 0} of ${total} ${card ? "· " + chapterTitle(card.chapter).replace(/^Chapter\s*\d+[A-Z]?:\s*/,"") : ""}</div>
      <div class="flashcard-inner">
        <div class="flashcard" id="flashcard">
          ${card ? `
            <div>
              <span class="flash-term-tag">${flashState.flipped ? "Definition" : "Term — click to flip"}</span>
              <div>${flashState.flipped ? card.def : card.term}</div>
            </div>
          ` : `<div>No definitions found for this filter.</div>`}
        </div>
      </div>
      <div class="flash-controls">
        <button class="icon-btn" id="flash-prev">← Prev</button>
        <button class="icon-btn" id="flash-shuffle">⟲ Shuffle</button>
        <button class="icon-btn primary" id="flash-next">Next →</button>
      </div>
    </div>
  `;
  $("#flashcard").addEventListener("click", () => { flashState.flipped = !flashState.flipped; renderFlashcards(); });
  $("#flash-prev").addEventListener("click", (e) => { e.stopPropagation(); flashState.index = (flashState.index - 1 + total) % total; flashState.flipped=false; renderFlashcards(); });
  $("#flash-next").addEventListener("click", (e) => { e.stopPropagation(); flashState.index = (flashState.index + 1) % total; flashState.flipped=false; renderFlashcards(); });
  $("#flash-shuffle").addEventListener("click", (e) => { e.stopPropagation(); buildFlashPool(); renderFlashcards(); });
  $("#flash-chapter-filter").addEventListener("change", (e) => {
    flashState.chapterFilter = e.target.value;
    buildFlashPool();
    renderFlashcards();
  });
}

function renderExamBank(){
  setActiveNav(null);
  const items = [];
  CHAPTERS.forEach(c => {
    getExamQuestions(c.id).forEach(q => items.push({ chapter: c.id, q }));
  });
  $("#content").innerHTML = `
    <div class="home-hero" style="padding:24px 28px;">
      <h1 style="font-size:20px;">Exam Question Bank</h1>
      <p>${items.length} practice questions collected from every chapter's "Potential Exam Questions" section. Try answering from memory, then check the chapter notes.</p>
    </div>
    ${items.map(it => `
      <div class="qbank-item">
        <div class="q-chapter">${chapterTitle(it.chapter)}</div>
        <p>${it.q}</p>
      </div>
    `).join("")}
  `;
}

/* ---------------- Search ---------------- */

function stripMd(md){
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`|-]/g, " ")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function runSearch(query){
  const q = query.trim();
  if (!q){ return null; }
  const qLower = q.toLowerCase();
  const hits = [];
  ALL_PAGES.forEach(c => {
    const plain = stripMd(state.raw[c.id] || "");
    const lower = plain.toLowerCase();
    let idx = 0;
    let count = 0;
    while (count < 3){
      const pos = lower.indexOf(qLower, idx);
      if (pos === -1) break;
      const start = Math.max(0, pos - 70);
      const end = Math.min(plain.length, pos + qLower.length + 90);
      let snippet = plain.slice(start, end);
      const re = new RegExp(escapeRegExp(q), "ig");
      snippet = (start>0?"…":"") + snippet.replace(re, (m) => `<mark>${m}</mark>`) + (end<plain.length?"…":"");
      hits.push({ chapter: c.id, snippet });
      idx = pos + qLower.length;
      count++;
    }
  });
  return hits;
}
function escapeRegExp(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

function renderSearchResults(query, hits){
  setActiveNav(null);
  $("#content").innerHTML = `
    <h2 style="margin-top:0;font-size:16px;color:var(--text-dim);">Search results for "${query}" (${hits.length})</h2>
    <div id="search-results">
      ${hits.length ? hits.map(h => `
        <div class="search-hit" data-id="${h.chapter}">
          <div class="hit-chapter">${chapterTitle(h.chapter)}</div>
          <div>${h.snippet}</div>
        </div>
      `).join("") : `<p class="loading">No matches found.</p>`}
    </div>
  `;
  $$(".search-hit").forEach(el => el.addEventListener("click", () => navigate(`/chapter/${el.dataset.id}`)));
}

/* ---------------- Router ---------------- */

function navigate(path){
  window.location.hash = "#" + path;
}

function handleRoute(){
  const hash = window.location.hash.replace(/^#/, "") || "/";
  closeSidebarMobile();
  window.scrollTo(0,0);
  if (hash === "/" || hash === ""){
    renderHome();
  } else if (hash.startsWith("/chapter/")){
    renderChapter(hash.replace("/chapter/", ""));
  } else if (hash === "/flashcards"){
    renderFlashcards();
  } else if (hash === "/exam-bank"){
    renderExamBank();
  } else {
    renderHome();
  }
}

function closeSidebarMobile(){
  $("#sidebar").classList.remove("open");
  $("#overlay").classList.remove("show");
}

/* ---------------- Init ---------------- */

async function init(){
  applyTheme(loadTheme());
  renderSidebar();
  $("#content").innerHTML = `<div class="loading">Loading study notes…</div>`;
  await fetchAll();
  handleRoute();

  window.addEventListener("hashchange", handleRoute);

  $("#theme-toggle").addEventListener("click", toggleTheme);
  $("#home-link").addEventListener("click", () => navigate("/"));
  $("#flashcards-link").addEventListener("click", () => navigate("/flashcards"));
  $("#exam-bank-link").addEventListener("click", () => navigate("/exam-bank"));
  $("#print-btn").addEventListener("click", () => window.print());

  const searchInput = $("#search-input");
  let searchTimer = null;
  searchInput.addEventListener("input", (e) => {
    clearTimeout(searchTimer);
    const val = e.target.value;
    searchTimer = setTimeout(() => {
      if (!val.trim()){ handleRoute(); return; }
      const hits = runSearch(val);
      renderSearchResults(val, hits);
    }, 180);
  });

  $("#menu-toggle").addEventListener("click", () => {
    $("#sidebar").classList.add("open");
    $("#overlay").classList.add("show");
  });
  $("#overlay").addEventListener("click", closeSidebarMobile);

  $("#content").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-qd-toggle]");
    if (!btn) return;
    const grid = btn.closest(".qd-toolbar").nextElementSibling;
    const willOpen = btn.dataset.qdToggle === "open";
    grid.querySelectorAll(".qd-item").forEach(d => { d.open = willOpen; });
    btn.textContent = willOpen ? "Collapse all" : "Expand all";
    btn.dataset.qdToggle = willOpen ? "close" : "open";
  });

  $("#content").addEventListener("click", (e) => {
    const jumpBtn = e.target.closest("[data-jump]");
    if (!jumpBtn) return;
    const target = document.getElementById(jumpBtn.dataset.jump);
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

document.addEventListener("DOMContentLoaded", init);
