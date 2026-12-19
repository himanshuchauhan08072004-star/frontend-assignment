// "What do I do first?" — work tracker dashboard. Vanilla JS, data from data/*.json.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const ICONS = {
  overview: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  list: '<path d="M3 6h.01M3 12h.01M3 18h.01M8 6h13M8 12h13M8 18h13"/>',
  progress: '<path d="M12 2v4M16.2 7.8l2.9-2.9M18 12h4M16.2 16.2l2.9 2.9M12 18v4M4.9 19.1l2.9-2.9M2 12h4M4.9 4.9l2.9 2.9"/>',
  blocked: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  done: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  jobs: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
  building: '<path d="M3 21h18M5 21V7l8-4v18M19 21V11l-6-4"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1Z"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
};
const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;

const STATUSES = { todo: "To do", in_progress: "In progress", client_review: "Client review", blocked: "Blocked", done: "Done" };
const PRIORITIES = { urgent: 4, high: 3, normal: 2, low: 1 };
const MODES = ["normal", "empty", "overloaded"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

const EMPTY_FILTERS = { q: "", client: "", status: "", priority: "", owner: "", overdue: false };
const state = {
  today: "", todayNum: 0, base: [], items: [], people: [], peopleMap: new Map(), clients: [],
  mode: "normal", view: "overview", sort: "smart", showAll: false, f: { ...EMPTY_FILTERS },
};

/* ---------- dates ---------- */
function dayNum(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : NaN;
}
const isoFromDay = (d) => new Date(d * 864e5).toISOString().slice(0, 10);
function fmtDate(iso) {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? `${MONTHS[+m[1] - 1]} ${+m[2]}` : "No date";
}

/* ---------- data ---------- */
async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return res.json();
}
const nameOf = (init) => state.peopleMap.get(init)?.name || init;
const firstName = (init) => nameOf(init).split(" ")[0];

function normalize(i = {}) {
  return {
    id: String(i.id ?? "—"), title: String(i.title || "Untitled job"), client: String(i.client || "Unassigned"),
    brand: String(i.brand || "—"), type: String(i.type || "—"),
    status: STATUSES[i.status] ? i.status : "todo", priority: PRIORITIES[i.priority] ? i.priority : "normal",
    owners: Array.isArray(i.owners) ? i.owners.filter(Boolean).map(String) : [], due: typeof i.due === "string" ? i.due : "",
  };
}

// Adds derived fields. Overdue = not done and due before the dataset's "today".
function annotate(it) {
  const dueNum = dayNum(it.due), diff = dueNum - state.todayNum, open = it.status !== "done";
  const overdue = open && diff < 0, dueToday = open && diff === 0, blocked = it.status === "blocked", urgent = open && it.priority === "urgent";
  const reasons = [];
  if (blocked) reasons.push(["blocked", "Blocked"]);
  if (overdue) reasons.push(["overdue", `Overdue ${-diff}d`]);
  if (dueToday) reasons.push(["today", "Due today"]);
  if (urgent) reasons.push(["urgent", "Urgent"]);
  const score = open ? (blocked ? 40 : 0) + (overdue ? 30 + Math.min(-diff, 10) : 0) + (dueToday ? 20 : 0) + (urgent ? 15 : 0) + PRIORITIES[it.priority] : -100;
  return { ...it, dueNum: isNaN(dueNum) ? Infinity : dueNum, diff, overdue, dueToday, reasons, score, attention: reasons.length > 0 };
}

// Deterministic 5x dataset: originals kept, 4 derived batches with new IDs and rotated status/priority/owners/dates.
function buildOverloaded(base) {
  const n = base.length, out = [...base], seen = new Set(base.map((b) => b.id));
  const initials = state.people.map((p) => p.initials);
  for (let k = 1; k < 5; k++) base.forEach((it, i) => {
    const a = base[(i + k * 7) % n], b = base[(i + k * 11) % n], c = base[(i + k * 13) % n];
    const m = /^(.*?)(\d+)$/.exec(it.id);
    let num = m ? +m[2] + 100 * k : 1000 * k + i, id = m ? m[1] + num : `${it.id}-${k}`;
    while (seen.has(id)) id = (m ? m[1] : it.id + "-") + (num += 1000);
    seen.add(id);
    const owners = [...new Set(it.owners.map((o) => { const x = initials.indexOf(o); return x < 0 ? o : initials[(x + k) % initials.length]; }))];
    const due = isNaN(dayNum(c.due)) ? it.due : isoFromDay(state.todayNum + dayNum(c.due) - state.todayNum);
    out.push({ ...it, id, title: `${it.title} · v${k + 1}`, status: a.status, priority: b.priority, owners, due });
  });
  return out;
}

function setMode(mode) {
  state.mode = mode;
  const src = mode === "empty" ? [] : mode === "overloaded" ? buildOverloaded(state.base) : state.base;
  state.items = src.map(annotate);
  state.showAll = false;
  const url = new URL(location.href);
  mode === "normal" ? url.searchParams.delete("state") : url.searchParams.set("state", mode);
  history.replaceState(null, "", url);
  render();
}

/* ---------- filtering and sorting ---------- */
function matches(it, f) {
  if (f.client && it.client !== f.client) return false;
  if (f.status && it.status !== f.status) return false;
  if (f.priority && it.priority !== f.priority) return false;
  if (f.owner && !it.owners.includes(f.owner)) return false;
  if (f.overdue && !it.overdue) return false;
  if (f.q) {
    const hay = [it.id, it.title, it.client, it.brand, it.type, STATUSES[it.status], it.priority, ...it.owners, ...it.owners.map(nameOf)].join(" ").toLowerCase();
    return f.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w));
  }
  return true;
}
const byDue = (a, b) => (a.dueNum === b.dueNum ? 0 : a.dueNum - b.dueNum);
const SORTS = {
  smart: (a, b) => b.score - a.score || byDue(a, b) || a.id.localeCompare(b.id),
  due: (a, b) => byDue(a, b) || PRIORITIES[b.priority] - PRIORITIES[a.priority] || a.id.localeCompare(b.id),
  priority: (a, b) => PRIORITIES[b.priority] - PRIORITIES[a.priority] || byDue(a, b) || a.id.localeCompare(b.id),
  title: (a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id),
};
const hasFilters = () => Object.entries(state.f).some(([, v]) => v);

/* ---------- small view helpers ---------- */
const hue = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const avatar = (o) => `<span class="av" style="--h:${hue(o)}" title="${esc(nameOf(o))}" aria-hidden="true">${esc(o)}</span>`;
const badge = (s) => `<span class="badge s-${s}"><i class="dot"></i>${esc(STATUSES[s])}</span>`;
const prio = (p) => `<span class="prio p-${p}"><span class="bars" aria-hidden="true">${[1, 2, 3, 4].map((n) => `<i${n <= PRIORITIES[p] ? ' class="on"' : ""}></i>`).join("")}</span>${cap(p)}</span>`;
const ownersHtml = (it) => it.owners.length
  ? `<span class="owners"><span class="avatars">${it.owners.map(avatar).join("")}</span><span class="o-names"><span class="sr">Owners: </span>${esc(it.owners.map(firstName).join(", "))}</span></span>`
  : '<span class="o-names">Unassigned</span>';
function dueHtml(it) {
  if (it.status === "done") return `<span class="due"><span>${fmtDate(it.due)}</span></span>`;
  const rel = isNaN(it.diff) ? "" : it.diff < 0 ? `${-it.diff}d overdue` : it.diff === 0 ? "Today" : it.diff === 1 ? "Tomorrow" : `in ${it.diff}d`;
  return `<span class="due ${it.overdue ? "late" : it.dueToday ? "today" : ""}"><span>${fmtDate(it.due)}</span><small>${rel}</small></span>`;
}
const clChip = (c) => `<span class="cl" style="--h:${hue(c)}" aria-hidden="true">${esc(c.charAt(0).toUpperCase())}</span>`;
const open = (items) => items.filter((i) => i.status !== "done");

/* ---------- render ---------- */
const NAV = [
  ["overview", "Overview", "overview"], ["all", "All work", "list"], ["in_progress", "In progress", "progress"],
  ["blocked", "Blocked", "blocked"], ["done", "Completed", "done"],
];
const activeNav = () => (state.view === "overview" ? "overview" : ["in_progress", "blocked", "done"].includes(state.f.status) ? state.f.status : "all");

function renderNav() {
  const it = state.items, cnt = (s) => it.filter((i) => i.status === s).length, attn = it.filter((i) => i.attention).length;
  const counts = { overview: attn, all: it.length, in_progress: cnt("in_progress"), blocked: cnt("blocked"), done: cnt("done") };
  const cur = activeNav();
  $("#nav-main").innerHTML = NAV.map(([k, label, ic]) => `<button type="button" class="nav-item" data-act="nav" data-v="${k}" aria-current="${cur === k}">${icon(ic)}<span class="name">${label}</span><span class="count-pill${k === "overview" && attn ? " hot" : ""}">${counts[k]}</span></button>`).join("");
  $("#nav-clients").innerHTML = state.clients.map((c) => {
    const mine = it.filter((i) => i.client === c), late = mine.filter((i) => i.overdue || i.status === "blocked").length;
    return `<button type="button" class="nav-item" data-act="client" data-v="${esc(c)}" aria-current="${state.f.client === c}">${clChip(c)}<span class="name">${esc(c)}</span><span class="count-pill${late ? " hot" : ""}" title="${late} overdue or blocked">${late || mine.length}</span></button>`;
  }).join("");
  $("#nav-team").innerHTML = state.people.map((p) => {
    const n = open(it).filter((i) => i.owners.includes(p.initials)).length;
    return `<button type="button" class="nav-item" data-act="owner" data-v="${esc(p.initials)}" aria-current="${state.f.owner === p.initials}" title="${esc(p.role)}">${avatar(p.initials)}<span class="name">${esc(p.name)}</span><span class="count-pill" title="Open jobs">${n}</span></button>`;
  }).join("");
}

function renderHead() {
  const it = state.items, v = state.view, st = state.f.status, attn = it.filter((i) => i.attention).length;
  const names = { in_progress: "In progress", blocked: "Blocked work", done: "Completed work" };
  const title = v !== "overview" && names[st] && activeNav() === st ? names[st] : "All work";
  $("#title").textContent = title;
  $("#crumb").textContent = `Production / ${v === "overview" ? "Overview" : title}`;
  document.title = `${title} · Workspace`;
  const clients = new Set(it.map((i) => i.client)).size;
  $("#desc").textContent = !it.length ? "No jobs loaded." : v === "overview"
    ? `${plural(it.length, "job")} across ${plural(clients, "client")}. ${attn ? `${attn} need attention.` : "Nothing needs attention."}`
    : "Every job, filtered by client, status, priority or owner.";
}

function renderKpis() {
  const it = state.items, c = (fn) => it.filter(fn).length;
  const over = c((i) => i.overdue), today = c((i) => i.dueToday), blocked = c((i) => i.status === "blocked"), done = c((i) => i.status === "done");
  const act = it.length - done, clients = new Set(it.map((i) => i.client)).size;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const cards = [
    ["total", "jobs", "Total jobs", it.length, `Across ${plural(clients, "client")}`, "", pct(act, it.length)],
    ["overdue", "clock", "Overdue", over, `${today} more due today`, "danger", pct(over, act)],
    ["blocked", "blocked", "Blocked", blocked, act ? `${pct(blocked, act)}% of open jobs` : "No open jobs", "blocked", pct(blocked, act)],
    ["done", "done", "Completed", done, it.length ? `${pct(done, it.length)}% of all jobs` : "No jobs yet", "ok", pct(done, it.length)],
  ];
  $("#kpis").innerHTML = cards.map(([k, ic, label, v, sub, tone, share]) => `<button type="button" class="kpi ${tone}" data-act="kpi" data-v="${k}" aria-label="${label}: ${v}. ${sub}. Show in list"><span class="kic">${icon(ic)}</span><span class="l">${label}</span><span class="v">${v}</span><span class="s">${esc(sub)}</span><span class="kbar" aria-hidden="true"><i style="width:${share}%"></i></span></button>`).join("");
}

const DONUT = { todo: "#9aa4b8", in_progress: "#6ea0ff", client_review: "#b79bff", blocked: "#ff6ec4", done: "#4fd18b" };
function renderPipeline() {
  const it = state.items, host = $("#pipeline");
  host.hidden = state.view !== "overview" || !it.length;
  if (host.hidden) return;
  const attn = it.filter((i) => i.attention), n = it.length;
  const tally = [["blocked", "blocked"], ["overdue", "overdue"], ["today", "due today"], ["urgent", "urgent"]]
    .map(([k, l]) => [attn.filter((i) => i.reasons.some((r) => r[0] === k)).length, l]).filter(([c]) => c).map(([c, l]) => `${c} ${l}`).join("  ·  ");
  const counts = Object.keys(STATUSES).map((s) => [s, it.filter((i) => i.status === s).length]);
  let acc = 0;
  const segs = counts.filter(([, c]) => c).map(([s, c]) => { const p = (c / n) * 100, el = `<circle r="15.9155" cx="21" cy="21" fill="none" stroke="${DONUT[s]}" stroke-width="5" stroke-dasharray="${Math.max(p - 0.9, 0.1).toFixed(2)} ${(100 - p + 0.9).toFixed(2)}" stroke-dashoffset="${(25 - acc).toFixed(2)}"/>`; acc += p; return el; }).join("");
  host.innerHTML = `<div class="hero-l"><p class="hero-k"><span id="greet"></span> · <span id="hero-date"></span></p>
    <h2 id="hero-h" class="hero-h">${attn.length ? `${attn.length} ${attn.length === 1 ? "job needs" : "jobs need"} your attention` : "Nothing needs your attention"}</h2>
    <p class="hero-s">${esc(tally) || "All open work is on track."}</p>
    <div class="hero-act">${attn.length ? `<button type="button" class="btn hero-btn" data-act="toattn">Review now ${icon("arrow")}</button>` : ""}<span class="hero-note">Overdue is measured against the data date, ${esc(fmtDate(state.today))} ${state.today.slice(0, 4)}.</span></div></div>
    <div class="hero-r"><div class="donut"><svg viewBox="0 0 42 42" aria-hidden="true"><circle r="15.9155" cx="21" cy="21" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5"/>${segs}</svg><span><b>${n}</b>jobs</span></div>
    <ul class="hero-leg">${counts.map(([s, c]) => `<li><button type="button" data-act="status" data-v="${s}"><i style="background:${DONUT[s]}"></i>${STATUSES[s]}<b>${c}</b></button></li>`).join("")}</ul></div>`;
}

function renderInsights() {
  const host = $("#insights"), it = state.items;
  host.hidden = state.view !== "overview" || !it.length;
  if (host.hidden) return;
  const build = (list, act, active, onlyOpen) => {
    const data = list.map((x) => {
      const mine = it.filter(x.test).filter((i) => !onlyOpen || i.status !== "done");
      const done = mine.filter((i) => i.status === "done").length, risk = mine.filter((i) => i.status !== "done" && (i.overdue || i.status === "blocked")).length;
      return { ...x, total: mine.length, done, risk, ok: mine.length - done - risk };
    });
    const max = Math.max(1, ...data.map((d) => d.total));
    return data.map((d) => `<button type="button" class="ins-row" data-act="${act}" data-v="${esc(d.v)}" aria-pressed="${active === d.v}" aria-label="${esc(d.name)}: ${d.total} jobs, ${d.risk} overdue or blocked. Filter list">
      <span class="ins-name">${d.chip}<span>${esc(d.name)}</span></span>
      <span class="track"><span class="sbar" style="width:${(d.total / max) * 100}%"><i class="r" style="flex:${d.risk}"></i><i class="o" style="flex:${d.ok}"></i><i class="d" style="flex:${d.done}"></i></span></span>
      <span class="ins-n">${d.risk ? `<b>${d.risk}</b> at risk` : `${d.total} jobs`}</span></button>`).join("");
  };
  const legend = (done) => `<p class="legend"><span><i class="r"></i>Overdue or blocked</span><span><i class="o"></i>On track</span>${done ? '<span><i class="d"></i>Done</span>' : ""}</p>`;
  host.innerHTML = `<div class="card ins"><div class="ins-h"><h2>Clients</h2><p>Who is affected</p></div>${build(state.clients.map((c) => ({ v: c, name: c, chip: clChip(c), test: (i) => i.client === c })), "client", state.f.client, false)}${legend(true)}</div>
  <div class="card ins"><div class="ins-h"><h2>Team workload</h2><p>Open jobs per person</p></div>${build(state.people.map((p) => ({ v: p.initials, name: p.name, chip: avatar(p.initials), test: (i) => i.owners.includes(p.initials) })), "owner", state.f.owner, true)}${legend(false)}</div>`;
}

function renderAttention() {
  const host = $("#attention");
  host.hidden = state.view !== "overview" || !state.items.length;
  if (host.hidden) return;
  const { client, owner } = state.f;
  const list = state.items.filter((i) => i.attention && (!client || i.client === client) && (!owner || i.owners.includes(owner)) && matches(i, { q: state.f.q })).sort(SORTS.smart);
  const shown = state.showAll ? list : list.slice(0, 6);
  const tally = [["blocked", "blocked"], ["overdue", "overdue"], ["today", "due today"], ["urgent", "urgent"]]
    .map(([k, l]) => [list.filter((i) => i.reasons.some((r) => r[0] === k)).length, l]).filter(([n]) => n).map(([n, l]) => `${n} ${l}`).join(", ");
  const scope = [client, owner && nameOf(owner)].filter(Boolean).join(" / ");
  const head = `<div class="attn-head"><h2 id="attn-h">Needs attention</h2><span class="n">${list.length}</span><p>${list.length ? esc(tally) + ". Most pressing first." : "Overdue, blocked, urgent and due-today jobs appear here."}${scope ? ` Showing ${esc(scope)}.` : ""}</p></div>`;
  if (!list.length) { host.innerHTML = head + `<div class="clear-msg">${icon("done")}${state.f.q ? `No jobs needing attention match “${esc(state.f.q)}”. <button type="button" class="link-btn" data-act="towork">See all matches in the list</button>` : `Nothing is overdue, blocked, urgent or due today${scope ? " for this selection" : ""}.`}</div>`; return; }
  const rows = shown.map((it, idx) => {
    const sev = it.status === "blocked" ? "blocked" : it.overdue ? "overdue" : "soon";
    return `<li class="att sev-${sev}${idx === 0 ? " feat" : ""}"><div class="att-main"><div class="att-reasons">${idx === 0 ? '<span class="reason r-first">Do this first</span>' : ""}${it.reasons.map(([k, l]) => `<span class="reason r-${k}">${esc(l)}</span>`).join("")}</div>
      <p class="att-title">${esc(it.title)}</p><p class="att-meta"><span>${esc(it.id)}</span><span>${esc(it.client)} · ${esc(it.brand)}</span></p></div>
      <div class="att-side">${badge(it.status)}${prio(it.priority)}${ownersHtml(it)}${dueHtml(it)}</div>
      <button type="button" class="btn" data-act="jump" data-v="${esc(it.id)}" aria-label="Find ${esc(it.id)} in the job list">Find in list ${icon("arrow")}</button></li>`;
  }).join("");
  const more = list.length > 6 ? `<div class="attn-foot"><button type="button" class="link-btn" data-act="expand">${state.showAll ? "Show fewer" : `Show all ${list.length}`}</button></div>` : "";
  host.innerHTML = head + `<ul class="attn-list">${rows}</ul>` + more;
}

function renderChips() {
  const f = state.f, chips = [];
  if (f.q) chips.push(["q", `Search: “${f.q}”`]);
  if (f.client) chips.push(["client", f.client]);
  if (f.status) chips.push(["status", STATUSES[f.status]]);
  if (f.priority) chips.push(["priority", `${cap(f.priority)} priority`]);
  if (f.owner) chips.push(["owner", nameOf(f.owner)]);
  if (f.overdue) chips.push(["overdue", "Overdue only"]);
  $("#chips").innerHTML = chips.map(([k, l]) => `<span class="chip">${esc(l)}<button type="button" data-act="unset" data-v="${k}" aria-label="Remove filter: ${esc(l)}">${icon("x")}</button></span>`).join("")
    + (chips.length ? '<button type="button" class="link-btn" data-act="clear">Clear all filters</button>' : "");
}

function renderRows() {
  const all = state.items, rows = all.filter((i) => matches(i, state.f)).sort(SORTS[state.sort]);
  $("#search-n").textContent = state.f.q ? `${rows.length} found` : "";
  $("#count").textContent = all.length ? `Showing ${rows.length} of ${all.length} jobs` : "0 jobs";
  $("#rows").innerHTML = rows.map((it) => `<tr class="${[it.status === "done" && "is-done", it.overdue && "is-overdue", it.status === "blocked" && "is-blocked"].filter(Boolean).join(" ")}" data-id="${esc(it.id)}" tabindex="-1">
    <td class="c-id">${esc(it.id)}</td>
    <td class="c-title"><span class="t">${esc(it.title)}</span><span class="ty">${esc(it.type)}</span></td>
    <td class="c-client"><span class="cl-cell">${clChip(it.client)}${esc(it.client)}</span><span class="m-brand"> · ${esc(it.brand)}</span></td><td class="c-brand">${esc(it.brand)}</td>
    <td class="c-status">${badge(it.status)}</td><td class="c-prio">${prio(it.priority)}</td><td class="c-owners">${ownersHtml(it)}</td><td class="c-due">${dueHtml(it)}</td></tr>`).join("");
  const empty = $("#empty");
  empty.hidden = rows.length > 0;
  $(".table").hidden = rows.length === 0;
  if (rows.length) return;
  empty.className = "empty";
  empty.innerHTML = !all.length
    ? `${icon("inbox")}<h3>No work yet</h3><p>There are no jobs in the workspace. This is the empty demo state.</p><button type="button" class="btn primary" data-act="mode" data-v="normal">Load sample data</button>`
    : `${icon("search")}<h3>No jobs match</h3><p>${state.f.q ? `Nothing found for “${esc(state.f.q)}” with the current filters.` : "No jobs fit the current filters."} Try a different search or remove a filter.</p><button type="button" class="btn primary" data-act="clear">Clear all filters</button>`;
}

function renderDemo() {
  const n = state.base.length, size = { normal: n, empty: 0, overloaded: n * 5 };
  $("#demo-seg").innerHTML = MODES.map((m) => `<button type="button" data-act="mode" data-v="${m}" aria-pressed="${state.mode === m}">${cap(m)}<b>${size[m]}</b></button>`).join("");
}

function syncControls() {
  $$("[data-filter]").forEach((s) => (s.value = state.f[s.dataset.filter]));
  $("#sort").value = state.sort;
  if ($("#search").value.trim() !== state.f.q) $("#search").value = state.f.q;
}

function render() {
  renderNav(); renderHead(); renderKpis(); renderPipeline(); renderInsights(); renderAttention(); renderChips(); renderRows(); renderDemo(); syncControls(); tick();
  $("#theme").innerHTML = icon(document.documentElement.dataset.theme === "dark" ? "sun" : "moon");
}

/* ---------- actions ---------- */
function tick() {
  const n = new Date(), hr = n.getHours();
  const date = n.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const time = n.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  $("#today").textContent = `${date}, ${time}`; $("#today").dateTime = n.toISOString();
  $("#asof").textContent = state.today ? `Data as of ${fmtDate(state.today)}, ${state.today.slice(0, 4)}` : "";
  const g = $("#greet"), d = $("#hero-date");
  if (g) g.textContent = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
  if (d) d.textContent = `${date}, ${time}`;
}
const clearFilters = () => { state.f = { ...EMPTY_FILTERS }; };
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const toWork = () => $("#work").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
const findRow = (id) => $$("#rows tr").find((r) => r.dataset.id === id);

function jump(id) {
  let tr = findRow(id);
  if (!tr) { clearFilters(); render(); tr = findRow(id); }
  if (!tr) return;
  tr.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "center" });
  tr.focus({ preventScroll: true });
  tr.classList.add("flash");
  setTimeout(() => tr.classList.remove("flash"), 2000);
}

const closeNav = () => { document.body.classList.remove("nav-open"); $("#scrim").hidden = true; $("#menu-btn").setAttribute("aria-expanded", "false"); };
async function toggleTheme() {
  const root = document.documentElement, next = root.dataset.theme === "dark" ? "light" : "dark";
  const apply = () => {
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
    $("#theme").innerHTML = icon(next === "dark" ? "sun" : "moon");
  };
  if (!document.startViewTransition || reduced()) { apply(); return; }
  const r = $("#theme").getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = document.startViewTransition(apply);
  try {
    await t.ready;
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 650, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" });
  } catch {}
}

const ACTIONS = {
  nav(v) {
    clearFilters();
    if (v === "overview" || v === "all") state.view = v; else { state.view = "all"; state.f.status = v; }
  },
  kpi(v) {
    clearFilters(); state.view = "overview";
    if (v === "overdue") state.f.overdue = true; else if (v === "blocked" || v === "done") state.f.status = v;
    render(); toWork(); return true;
  },
  status(v) { state.f.status = state.f.status === v ? "" : v; render(); toWork(); return true; },
  client(v) { state.f.client = state.f.client === v ? "" : v; },
  owner(v) { state.f.owner = state.f.owner === v ? "" : v; },
  unset(v) { state.f[v] = v === "overdue" ? false : ""; },
  clear: clearFilters,
  expand() { state.showAll = !state.showAll; },
  mode(v) { setMode(v); return true; },
  jump(v) { jump(v); return true; },
  toattn() { $("#attention").scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" }); return true; },
  towork() { toWork(); return true; },
  settings() { const d = $("#demo"); d.classList.remove("pulse"); void d.offsetWidth; d.classList.add("pulse"); $("#demo-seg button").focus(); return true; },
};

function bindEvents() {
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (el) {
      const handled = ACTIONS[el.dataset.act]?.(el.dataset.v);
      if (!handled) render();
      if (["nav", "client", "owner"].includes(el.dataset.act)) closeNav();
      return;
    }
    if (e.target.closest("#theme")) toggleTheme();
    else if (e.target.closest("#menu-btn")) { document.body.classList.add("nav-open"); $("#scrim").hidden = false; $("#menu-btn").setAttribute("aria-expanded", "true"); $("#nav-main button").focus(); }
    else if (e.target.id === "scrim") closeNav();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeNav(); });
  $$("[data-filter]").forEach((s) => s.addEventListener("change", () => { state.f[s.dataset.filter] = s.value; render(); }));
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
  $("#search").addEventListener("input", (e) => { state.f.q = e.target.value.trim(); renderNav(); renderChips(); renderRows(); renderAttention(); });
  document.addEventListener("keydown", (e) => { if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("#search").focus(); } });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
    try { if (localStorage.getItem("theme")) return; } catch {}
    document.documentElement.dataset.theme = e.matches ? "dark" : "light"; render();
  });
}

function fillStaticControls() {
  const opt = (v, l) => `<option value="${esc(v)}">${esc(l)}</option>`;
  const set = (k, all, list) => ($(`[data-filter=${k}]`).innerHTML = opt("", all) + list.map(([v, l]) => opt(v, l)).join(""));
  set("client", "All clients", state.clients.map((c) => [c, c]));
  set("status", "All statuses", Object.entries(STATUSES));
  set("priority", "All priorities", Object.keys(PRIORITIES).map((p) => [p, cap(p)]));
  set("owner", "Anyone", state.people.map((p) => [p.initials, p.name]));
  $("#menu-btn").innerHTML = icon("menu");
  $("#search-ic").innerHTML = icon("search");
  $("[data-act=settings]").innerHTML = `${icon("settings")}<span class="name">Settings</span>`;
  $("#menu-btn").setAttribute("aria-label", "Open navigation");
}

async function main() {
  try {
    const [work, pc] = await Promise.all([fetchJson("data/work-items.json"), fetchJson("data/people-and-clients.json")]);
    const today = typeof work?.today === "string" && !isNaN(dayNum(work.today)) ? work.today : new Date().toISOString().slice(0, 10);
    state.today = today; state.todayNum = dayNum(today);
    state.base = (Array.isArray(work?.items) ? work.items : []).map(normalize);
    state.people = (Array.isArray(pc?.people) ? pc.people : []).filter((p) => p?.initials).map((p) => ({ initials: String(p.initials), name: String(p.name || p.initials), role: String(p.role || "") }));
    state.peopleMap = new Map(state.people.map((p) => [p.initials, p]));
    const known = (Array.isArray(pc?.clients) ? pc.clients : []).map((c) => String(c.name));
    state.clients = [...new Set([...known, ...state.base.map((i) => i.client)])];
    fillStaticControls();
    bindEvents();
    const m = new URLSearchParams(location.search).get("state");
    setMode(MODES.includes(m) ? m : "normal");
    setInterval(tick, 30000);
    document.body.classList.add("intro"); setTimeout(() => document.body.classList.remove("intro"), 1000);
  } catch (err) {
    console.error(err);
    for (const id of ["kpis", "pipeline", "attention", "work"]) $("#" + id).hidden = true;
    const box = $("#app-error");
    box.hidden = false;
    box.className = "card empty";
    box.innerHTML = `${icon("alert")}<h3>Couldn’t load the work data</h3><p>Serve this folder over HTTP (for example <code>python3 -m http.server 8000</code>) and check that the files in <code>data/</code> exist.</p><button type="button" class="btn primary" onclick="location.reload()">Try again</button>`;
  }
}

main();
