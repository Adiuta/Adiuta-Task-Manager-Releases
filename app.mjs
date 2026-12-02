// Project Manager (dulu Task Manager) — versi HP/web (PWA). Data sama dengan aplikasi Windows, disinkronkan lewat Google Drive.
import * as C from "./core.mjs";
import { Drive, TapNeeded } from "./drive.mjs";
import { GOOGLE_CLIENT_ID, VERSION } from "./config.mjs";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => C.parseDate(C.iso(new Date()));

// ------------------------------------------------------------------ ikon (garis, seragam dengan versi Windows)
const P = {
  home: '<path d="M3 11 12 3.5 21 11"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-6h4v6"/>',
  list: '<circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/><path d="M9 6h11M9 12h11M9 18h11"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 9.5h14"/><rect x="14" y="11.5" width="7" height="4" rx="1"/>',
  archive: '<rect x="3" y="4" width="18" height="4.5" rx="1"/><path d="M5 8.5V20h14V8.5M10 12.5h4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5 10 17.5 19 7"/>', back: '<path d="M15 6l-6 6 6 6"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A3.75 3.75 0 0 1 17.5 18Z"/>',
  sync: '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9"/><path d="M18 3v4.5h-4.5M6 21v-4.5h4.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>', calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  "chevron-left": '<path d="M15 18l-6-6 6-6"/>',
  "chevron-right": '<path d="M9 18l6-6-6-6"/>',
  repeat: '<path d="M3 12v-2a5 5 0 0 1 5-5h12M16.5 1.5 20 5l-3.5 3.5M21 12v2a5 5 0 0 1-5 5H4M7.5 15.5 4 19l3.5 3.5"/>',
  pin: '<path d="M12 21.5s-6.5-6-6.5-11.5a6.5 6.5 0 0 1 13 0c0 5.5-6.5 11.5-6.5 11.5Z"/><circle cx="12" cy="10" r="2.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  note: '<path d="M6 3h8l5 5v13H6Z"/><path d="M14 3v5h5M9.5 13h6M9.5 17h6"/>', file: '<path d="M6 3h8l5 5v13H6Z"/><path d="M14 3v5h5"/>',
  subtasks: '<rect x="3" y="4" width="6" height="6" rx="1.5"/><path d="M12 7h9"/><rect x="3" y="14" width="6" height="6" rx="1.5"/><path d="M12 17h9"/>',
  pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  xcircle: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>', history: '<path d="M4.5 9A8.5 8.5 0 1 1 3.5 12"/><path d="M3.5 4.5V9H8M12 7.5V12l3 2"/>',
  edit: '<path d="M4 20l.5-4L15.5 5l3.5 3.5-11 11L4 20Z"/><path d="M13 7.5 16.5 11"/>', trash: '<path d="M4 6.5h16M9 6.5V4h6v2.5M6 6.5 7 20h10l1-13.5M10 10.5V16M14 10.5V16"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/>', download: '<path d="M12 4v11M7 10.5l5 4.5 5-4.5M5 20h14"/>',
  undo: '<path d="M4 9a8 8 0 1 1-1 4"/><path d="M3 4v5h5"/>',
};
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

// ------------------------------------------------------------------ data & sinkron
const drive = new Drive(GOOGLE_CLIENT_ID);
let doc = new C.Doc(JSON.parse(localStorage.getItem("tm-data") || "null"));
const ui = { view: "home", filter: "all", query: "", detail: null, form: null, income: null, sync: "idle", syncMsg: "", lastSync: localStorage.getItem("tm-last-sync") || "" };
let syncTimer = null, undoTimer = null;

function persist({ sync = true } = {}) {
  doc.stamp();
  localStorage.setItem("tm-data", JSON.stringify(doc.raw));
  if (sync) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 2500); }
}
async function syncNow(interactive = false) {
  if (!drive.configured || !drive.connected || !navigator.onLine || ui.sync === "run") { renderTop(); return; }
  ui.sync = "run"; renderTop();
  drive.allowPopup = interactive;  // hanya aksi dari ketukan boleh membuka login Google
  try {
    const remote = await drive.download();
    const merged = remote ? C.merge(doc.raw, remote) : doc.raw;
    doc = new C.Doc(merged);
    localStorage.setItem("tm-data", JSON.stringify(doc.raw));
    if (!remote || !C.sameContent(merged, remote)) await drive.upload(merged);
    ui.sync = "ok"; ui.syncMsg = ""; ui.lastSync = C.nowIso(); localStorage.setItem("tm-last-sync", ui.lastSync);
  } catch (e) {
    // izin 1 jam habis saat sinkron otomatis: bukan galat — tunggu ketukan pengguna
    ui.sync = e instanceof TapNeeded ? "tap" : "err"; ui.syncMsg = e.message || String(e);
  } finally { drive.allowPopup = false; }
  render();
}

// ------------------------------------------------------------------ util tampilan
const prioDot = (t) => `<span class="dot" style="background:${C.PRIORITIES[t.priority]?.[1] || "#8B8D98"}"></span>`;
function duePill(t, d) {
  if (!C.isActive(t, d)) {
    if (C.isRoutine(t) && !C.isCancelled(t) && !C.isPostponed(t, d)) return `<span class="pill">Berikutnya ${esc(C.fmtDay(C.nextDate(t, d)))}</span>`;
    return "";
  }
  const txt = C.dueText(t, d);
  if (!txt) return "";
  const cls = C.isLate(t, d) ? "late" : (C.daysLeft(t, d) ?? 9) <= 1 || C.isOverdue(t, d) ? "soon" : "";
  return `<span class="pill ${cls}">${esc(txt)}</span>`;
}
function payText(t, short = true) {
  const m = short ? C.fmtMoneyShort : C.fmtMoney;
  if (C.isCancelled(t)) return t.payment === "dp" && t.dp ? `DP ${m(t.dp)} diterima` : t.payment === "paid" ? "Lunas" : "Tidak ditagih";
  if (t.payment === "dp") {  // hanya DP -> "DP"; sudah ada tahap -> "Dibayar"
    const label = C.paymentList(t).every((p) => p.kind === "DP") ? "DP" : "Dibayar";
    return t.fee ? `${label} ${m(C.paidAmount(t))} · sisa ${m(C.remaining(t))}` : label;
  }
  const label = C.PAYMENTS[t.payment];
  return t.fee ? `${label} · ${m(t.fee)}` : label;
}
const payCls = (t) => ({ unpaid: "c-danger", dp: "c-accent", paid: "c-success" }[t.payment] || "");

const newSub = (title) => ({ title, id: C.newId(), done: false, notes: "", paths: [], dates: [], dates_done: [] });
const ring = (on, attrs, label) => `<button class="check" ${attrs} aria-label="${esc(label)}"><span class="ring ${on ? "on" : ""}">${on ? ic("check") : ""}</span></button>`;
/** Kalender pilih tanggal jadwal sub pekerjaan (hanya di form Edit pekerjaan). */
function subCalendar(sub, i, t, cal, d) {
  const picked = new Set(C.subDates(sub));
  const first = new Date(cal.y, cal.m, 1), lead = (first.getDay() + 6) % 7, last = new Date(cal.y, cal.m + 1, 0).getDate();
  const cells = [...Array(lead).fill(""), ...Array.from({ length: last }, (_, n) => n + 1)].map((n) => {
    if (!n) return `<span></span>`;
    const dt = new Date(cal.y, cal.m, n), key = C.iso(dt);
    return `<button type="button" class="day" data-fpick="${i}|${key}" aria-pressed="${picked.has(key)}" ${+dt === +d ? 'data-today="1"' : ""}>${n}</button>`;
  }).join("");
  const win = C.projectWindow(t, d);
  return `<div class="subsched"><b>Jadwal</b><div class="hint">Ketuk tanggal di kalender sebagai jadwal sub pekerjaan ini (bebas, boleh banyak). Tanpa tanggal = sub pekerjaan tunggal.</div>
    <div class="calhead"><button type="button" class="icon-btn" data-fcalnav="-1" aria-label="Bulan sebelumnya">${ic("chevron-left")}</button><b>${C.MONTHS[cal.m]} ${cal.y}</b><button type="button" class="icon-btn" data-fcalnav="1" aria-label="Bulan berikutnya">${ic("chevron-right")}</button></div>
    <div class="daygrid cal">${C.WEEKDAYS.map((w) => `<span class="dow">${w.slice(0, 3)}</span>`).join("")}${cells}</div>
    <div class="gen"><span class="hint">Isi otomatis:</span><select class="in" id="gen-day">${C.WEEKDAYS.map((w, n) => `<option value="${n}" ${n === 4 ? "selected" : ""}>${w}</option>`).join("")}</select><button type="button" class="btn" data-fgen="${i}|weekly">tiap minggu</button></div>
    <div class="gen"><span class="hint">atau tanggal</span><input class="in" id="gen-dom" type="number" min="1" max="31" value="1" inputmode="numeric"><button type="button" class="btn" data-fgen="${i}|monthly">tiap bulan</button></div>
    <div class="hint">${win ? `Isi otomatis mengikuti durasi project (${esc(C.durationText(t, d))}).` : "Isi otomatis: 12 minggu / 1 tahun ke depan (isi Durasi project agar mengikuti proyek)."}</div>
    ${sub.dates?.length ? `<button type="button" class="btn danger" data-fclear="${i}">${ic("trash")}Hapus semua tanggal</button>` : ""}</div>`;
}
const catOf = (t) => C.findCategory(doc.raw, t.category);
/** Pilihan kategori di form: milik pengguna + kategori lama/terhapus yang masih dipakai pekerjaan ini. */
const catOptions = (t) => {
  const opts = C.categoriesOf(doc.raw).map((c) => [c.id, c.name]);
  const cur = catOf(t);
  if (cur && !opts.some(([k]) => k === cur.id)) opts.push([cur.id, cur.name]);
  return opts;
};

const groupOn = () => localStorage.getItem("tm-group") !== "0";
/** Kartu dikelompokkan per kategori (urutan kategori Anda, lalu kategori lama, lalu tanpa kategori); urutan dalam grup tetap. */
function cards(list, d) {
  const mine = C.categoriesOf(doc.raw);
  if (!groupOn() || !mine.length) return list.map((t) => taskCard(t, d)).join("");
  const order = new Map(mine.map((c, i) => [c.id, i])), groups = new Map();
  for (const t of list) {
    const c = catOf(t), key = !c ? "~2" : order.has(c.id) ? `0-${String(order.get(c.id)).padStart(4, "0")}` : `1-${c.name.toLowerCase()}`;
    if (!groups.has(key)) groups.set(key, { name: c ? c.name : "Tanpa kategori", items: [] });
    groups.get(key).items.push(t);
  }
  return [...groups.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, g]) => `<div class="group">${esc(g.name)} <small>${g.items.length}</small></div>${g.items.map((t) => taskCard(t, d)).join("")}`).join("");
}
const groupChip = () => (C.categoriesOf(doc.raw).length ? `<button data-act="togglegroup" aria-pressed="${groupOn()}">${ic("list")}Per kategori</button>` : "");

function taskCard(t, d) {
  const active = C.isActive(t, d), [sd, sn] = C.subtaskProgress(t);
  const files = (t.paths || []).length + (t.subtasks || []).reduce((n, s) => n + (s.paths || []).length, 0);
  const meta = [];
  if (t.priority !== "none") meta.push(`<span>${prioDot(t)}${esc(C.PRIORITIES[t.priority][0])}</span>`);
  const cat = catOf(t);
  if (cat) meta.push(`<span>${ic("list")}${esc(cat.name)}</span>`);
  if (C.isRoutine(t)) {
    meta.push(`<span>${ic("repeat")}${esc(C.scheduleText(t).replace("Rutin · ", ""))}</span>`);
    const [got, total] = C.periodProgress(t, d);
    if (total > 1) meta.push(`<span>${ic("calendar")}${got}/${total} ${t.recurrence === "weekly" ? "minggu" : "bulan"} ini</span>`);
  }
  if (C.isCancelled(t)) meta.push(`<span class="c-danger">${ic("xcircle")}Dibatalkan</span>`);
  else if (C.isPostponed(t, d)) { const u = C.parseDate(t.postponed_until); meta.push(`<span>${ic("pause")}Ditunda${u ? " s/d " + C.fmtDate(u) : ""}</span>`); }
  if (sn) meta.push(`<span>${ic("subtasks")}${sd}/${sn}</span>`);
  if (files) meta.push(`<span>${ic("file")}${files}</span>`);
  if ((t.notes || "").trim()) meta.push(`<span>${ic("note")}Catatan</span>`);
  if (t.payment !== "none") meta.push(`<span class="${payCls(t)}">${ic("wallet")}${esc(payText(t))}</span>`);
  if ((t.revisions || []).length) meta.push(`<span class="c-accent">${ic("history")}Revisi ${t.revisions.length}</span>`);
  // tanpa lingkaran centang di kartu: checklist ada di rincian (sub pekerjaan), Selesai lewat tombol di rincian
  return `<div class="card task ${active ? "" : "done"}" data-open="${t.id}">
    <span class="strip" style="background:${C.PRIORITIES[t.priority]?.[1]}"></span>
    <div class="body"><div class="title"><span>${esc(t.title)}</span>${duePill(t, d)}</div>
    ${meta.length ? `<div class="meta">${meta.join("")}</div>` : ""}</div></div>`;
}
const emptyState = (icon, title, hint) => `<div class="empty">${ic(icon)}<b>${esc(title)}</b>${esc(hint)}</div>`;
const sorted = (list, d) => [...list].sort((a, b) => C.cmpKey(C.sortKey(a, d), C.sortKey(b, d)));

// ------------------------------------------------------------------ layar
function viewHome(d) {
  const all = doc.all, active = doc.raw.tasks.filter((t) => C.isActive(t, d));
  if (!all.length) return emptyState("home", "Belum ada pekerjaan", "Tambahkan pekerjaan baru dengan tombol di bawah.");
  const g = C.collectReminders(doc.raw.tasks, d, +(doc.raw.settings?.remind_days ?? 3));
  const attn = [...g.overdue, ...g.today];
  const week = sorted(active.filter((t) => { const x = C.daysLeft(t, d); return x !== null && x > 0 && x <= 7; }), d);
  const owed = doc.unpaid().reduce((s, t) => s + C.remaining(t), 0);
  const routine = active.filter(C.isRoutine).length;
  const done = doc.raw.archive.filter((t) => !C.isCancelled(t)).length, cancelled = doc.all.filter(C.isCancelled).length;
  const totals = C.monthlyTotals(doc.all, d.getFullYear()), maxT = Math.max(...totals, 1), m0 = d.getMonth();
  const chart = `<div class="card section chart"><h2 data-act="income" role="button" tabindex="0">${ic("wallet")}Uang masuk ${d.getFullYear()}<span class="sum">${C.fmtMoneyShort(totals.reduce((a, b) => a + b, 0))}</span><span class="go">${ic("chevron-right")}</span></h2>
    <div class="bars">${totals.map((v, i) => `<div class="bar${i === m0 ? " cur" : ""}" title="${C.MONTHS[i]}: ${C.fmtMoney(v)}"><i style="height:${Math.round((v / maxT) * 100)}%"></i><span>${C.MONTHS[i].slice(0, 1)}</span></div>`).join("")}</div>
    <div class="hint">Bulan ini: <b>${C.fmtMoney(totals[m0])}</b> · ketuk untuk melihat sumber uangnya</div></div>`;
  const rows = (list, empty) => list.length ? list.slice(0, 6).map((t) => `<div class="row" data-open="${t.id}">${prioDot(t)}<span class="t">${esc(t.title)}</span>${duePill(t, d)}</div>`).join("") : `<div class="row muted">${empty}</div>`;
  return `<div class="kpis">
    <div class="card kpi" data-go="tasks|all" role="button" tabindex="0"><div class="lbl">${ic("list")}Pekerjaan aktif</div><div class="val">${active.length}</div><div class="note">${routine} rutin · ${active.length - routine} non-rutin</div></div>
    <div class="card kpi" data-go="tasks|today" role="button" tabindex="0"><div class="lbl">${ic("clock")}Perlu perhatian</div><div class="val">${attn.length}</div><div class="note">${g.overdue.length} terlambat · ${g.today.length} hari ini</div></div>
    <div class="card kpi" data-go="bills" role="button" tabindex="0"><div class="lbl">${ic("wallet")}Sisa tagihan</div><div class="val">${C.fmtMoneyShort(owed)}</div><div class="note">${doc.unpaid().length} belum lunas</div></div>
    <div class="card kpi" data-act="incomenow" role="button" tabindex="0"><div class="lbl">${ic("download")}Masuk bulan ini</div><div class="val">${C.fmtMoneyShort(totals[m0])}</div><div class="note">uang masuk</div></div>
    <div class="card kpi" data-go="archive|done" role="button" tabindex="0"><div class="lbl">${ic("check")}Selesai</div><div class="val">${done}</div><div class="note">pekerjaan selesai</div></div>
    <div class="card kpi" data-go="archive|cancelled" role="button" tabindex="0"><div class="lbl">${ic("xcircle")}Dibatalkan</div><div class="val">${cancelled}</div><div class="note">bisa diaktifkan lagi</div></div></div>
    <div class="card section"><h2 data-go="tasks|today" role="button">${ic("clock")}Perlu perhatian<span class="go">${ic("chevron-right")}</span></h2>${rows(attn, "Tidak ada yang terlambat atau jatuh tempo hari ini.")}</div>
    <div class="card section"><h2 data-go="tasks|all" role="button">${ic("calendar")}7 hari ke depan<span class="go">${ic("chevron-right")}</span></h2>${rows(week, "Tidak ada deadline dalam 7 hari ke depan.")}</div>
    ${chart}`;
}
const FILTERS = [["today", "Hari ini"], ["all", "Semua"], ["routine", "Rutin"], ["once", "Non-rutin"], ["postponed", "Ditunda"]];
function viewTasks(d) {
  let list;
  const src = doc.raw.tasks;
  if (ui.filter === "postponed") list = src.filter((t) => C.isPostponed(t, d));
  else {
    list = src.filter((t) => C.isActive(t, d));
    if (ui.filter === "today") list = list.filter((t) => (C.daysLeft(t, d) ?? 1) <= 0);
    if (ui.filter === "routine") list = list.filter(C.isRoutine);
    if (ui.filter === "once") list = list.filter((t) => !C.isRoutine(t));
  }
  list = sorted(list.filter((t) => C.matches(t, ui.query)), d);
  if (ui.filter === "routine") {  // rutin yang selesai tetap di sini (bukan arsip), di bawah, dengan jadwal berikutnya
    const done = src.filter((t) => C.doneThisPeriod(t, d) && C.matches(t, ui.query))
      .sort((a, b) => C.nextDate(a, d) - C.nextDate(b, d) || a.title.localeCompare(b.title));
    list = [...list, ...done];
  }
  return `<div class="chips" role="group" aria-label="Filter">${FILTERS.map(([k, l]) => `<button data-filter="${k}" aria-pressed="${ui.filter === k}">${l}</button>`).join("")}${groupChip()}</div>
    <label class="card search">${ic("search")}<input id="q" type="search" placeholder="Cari pekerjaan, catatan, lokasi…" value="${esc(ui.query)}" aria-label="Cari"></label>
    ${list.length ? cards(list, d) : emptyState(ui.query ? "search" : "check", ui.query ? "Tidak ada hasil" : "Kosong", ui.query ? "Coba kata lain." : "Tidak ada pekerjaan di sini.")}`;
}
function viewBills(d) {
  const list = sorted(doc.unpaid(), d), total = list.reduce((s, t) => s + C.remaining(t), 0);
  return `<p class="sub">Sisa tagihan <b>${C.fmtMoney(total)}</b> · ${list.length} pekerjaan</p>
    ${list.length ? cards(list, d) : emptyState("wallet", "Semua tagihan lunas", "Pekerjaan berstatus Belum dibayar atau DP muncul di sini.")}`;
}
function viewArchive(d) {
  const cancelledTab = ui.arch === "cancelled";
  const chips = `<div class="chips" role="group" aria-label="Arsip">${[["done", "Selesai"], ["cancelled", "Dibatalkan"]].map(([k, l]) => `<button data-go="archive|${k}" aria-pressed="${(ui.arch || "done") === k}">${l}</button>`).join("")}</div>`;
  if (cancelledTab) {
    const list = doc.all.filter(C.isCancelled).sort((a, b) => (b.status_at || "").localeCompare(a.status_at || ""));
    return chips + (list.length ? list.map((t) => taskCard(t, d)).join("") : emptyState("xcircle", "Tidak ada yang dibatalkan", "Pekerjaan yang dibatalkan muncul di sini dan bisa diaktifkan lagi."));
  }
  const groups = new Map();  // rutin yang selesai TIDAK diarsipkan: tetap di daftar Rutin dan berulang
  for (const t of doc.raw.archive.filter((x) => !C.isCancelled(x))) {
    const k = C.isCancelled(t) ? "Dibatalkan" : t.done_at ? `${C.MONTHS[+t.done_at.slice(5, 7) - 1]} ${t.done_at.slice(0, 4)}` : "Lainnya";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  if (!groups.size) return chips + emptyState("archive", "Arsip masih kosong", "Pekerjaan yang selesai otomatis diarsipkan di sini.");
  return chips + [...groups].map(([k, l]) => `<div class="group">${esc(k)} <small>${l.length}</small></div>${l.map((t) => taskCard(t, d)).join("")}`).join("");
}
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installed = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

/** Kartu memasang aplikasi (PWA) — tanpa QR, tanpa pasangan perangkat. */
function installCard() {
  if (installed()) return "";
  const body = installPrompt
    ? `<p class="muted">Agar bisa dibuka dari layar utama seperti aplikasi biasa.</p><button class="btn primary wide" data-act="install">${ic("download")}Pasang aplikasi</button>`
    : isIOS ? `<p class="muted">Di Safari ketuk <b>Bagikan</b> (kotak dengan panah) → <b>Tambahkan ke Layar Utama</b>.</p>`
    : `<p class="muted">Menu browser ⋮ → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</p>`;
  return `<div class="card block"><h3>Pasang di HP</h3>${body}</div>`;
}

function viewAccount() {
  let g;
  if (!drive.configured) g = `<div class="banner">${ic("cloud")}<div>Sinkron Google Drive belum dikonfigurasi pada versi ini. Data tetap tersimpan di HP ini.</div></div>`;
  else if (!drive.connected) g = `<p class="muted">Masuk dengan akun Google agar data pekerjaan muncul di sini dan sama di semua perangkat. Aplikasi hanya dapat melihat file yang ia buat sendiri di Drive Anda.</p>
      <button class="btn primary wide" data-act="connect">${ic("cloud")}Masuk dengan Google</button>`;
  else g = `<p>Terhubung${drive.email ? ` sebagai <b>${esc(drive.email)}</b>` : ""}.</p>
      <p class="muted">${ui.lastSync ? `Sinkron terakhir: ${esc(ui.lastSync.replace("T", " ").slice(0, 16))}` : "Belum pernah sinkron."}</p>
      ${ui.sync === "err" ? `<div class="banner bad">${ic("xcircle")}<div>${esc(ui.syncMsg)}</div></div>` : ""}
      <div class="btns"><button class="btn primary" data-act="sync">${ic("sync")}Sinkronkan</button><button class="btn" data-act="disconnect">Keluar</button></div>`;
  const theme = localStorage.getItem("tm-theme") || "system";
  return `${installCard()}<div class="card block"><h3>Google Drive</h3>${g}</div>
    <div class="card block"><h3>Tampilan</h3><div class="seg">${[["system", "Ikuti HP"], ["light", "Terang"], ["dark", "Gelap"]].map(([k, l]) => `<button data-theme="${k}" aria-pressed="${theme === k}">${l}</button>`).join("")}</div></div>
    <div class="card block"><h3>Aplikasi</h3>
      <div class="btns"><button class="btn" data-act="export">${ic("download")}Unduh cadangan data</button></div>
      <p class="muted">Project Manager ${esc(VERSION)} · data di HP ini: ${doc.all.length} pekerjaan. <a href="privacy.html" target="_blank" rel="noopener">Kebijakan privasi</a></p></div>`;
}

// ------------------------------------------------------------------ detail
function viewDetail(t, d) {
  const archived = doc.isArchived(t), active = C.isActive(t, d);
  const parts = [`<div class="meta" style="margin:0 0 6px">${[catOf(t)?.name, C.scheduleText(t), C.durationText(t, d)].filter(Boolean).map((x) => `<span class="pill">${esc(x)}</span>`).join("")}${duePill(t, d)}</div>`];
  if (C.isCancelled(t) || C.isPostponed(t, d)) {
    const u = C.parseDate(t.postponed_until);
    parts.push(`<div class="banner ${C.isCancelled(t) ? "bad" : ""}">${ic(C.isCancelled(t) ? "xcircle" : "pause")}<div>${C.isCancelled(t) ? "Dibatalkan" : "Ditunda" + (u ? " sampai " + C.fmtDate(u, false) : " sampai dilanjutkan")}${t.status_note ? `<br>Alasan: ${esc(t.status_note)}` : ""}</div></div>
      <button class="btn primary wide" data-act="resume">${ic("undo")}${C.isCancelled(t) ? "Aktifkan lagi" : "Lanjutkan sekarang"}</button>`);
  } else if (!active) {
    if (C.isRoutine(t)) parts.push(`<div class="banner">${ic("repeat")}<div>Selesai · berikutnya <b>${esc(C.fmtDay(C.nextDate(t, d)))}</b></div></div>`);
    parts.push(`<div class="btns"><button class="btn primary" data-act="revise">${ic("history")}Ada revisi</button><button class="btn" data-act="restore">${ic("undo")}${C.isRoutine(t) ? "Batalkan selesai" : "Kembalikan"}</button></div>`);
  }
  // kartu informasi pekerjaan: ringkasan sekilas (owner, tenggat, lokasi, status pembayaran) — informasi saja.
  // Lokasi dibuat bisa diketuk agar tetap bisa dibuka di Google Maps tanpa kartu terpisah.
  const infoRows = [
    ["Nama owner", t.owner || ""],
    ["Tenggat pekerjaan", t.deadline ? C.fmtDate(C.parseDate(t.deadline), false) : ""],
    ["Lokasi", t.location || ""],
    ["Kontak", t.contact || ""],
    ["Status pembayaran", payText(t) === C.PAYMENTS.none ? "" : payText(t)],
  ].filter(([, v]) => v);
  if (infoRows.length) parts.push(`<div class="card block"><h3>Informasi pekerjaan</h3>
    ${infoRows.map(([k, v]) => {
      if (k === "Lokasi") return `<a class="payrow" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v)}" target="_blank" rel="noopener"><span class="muted">${esc(k)}</span><b>${esc(v)} ${ic("external")}</b></a>`;
      const tel = k === "Kontak" ? v.replace(/[^\d+]/g, "") : "";
      if (tel.length >= 8) return `<a class="payrow" href="tel:${esc(tel)}"><span class="muted">${esc(k)}</span><b>${esc(v)} ${ic("phone")}</b></a>`;
      return `<div class="payrow"><span class="muted">${esc(k)}</span><b>${esc(v)}</b></div>`;
    }).join("")}</div>`);
  const subs = (t.subtasks || []).map((s, i) => {
    const done = C.subDone(s), items = C.subItems(s, d), sched = C.isScheduled(s);
    const vis = C.visibleItems(items, C.subFocus(s, d), ui.subAll?.has(s.id));
    const more = vis.hidden || ui.subAll?.has(s.id) ? `<button type="button" class="btn ghost" data-suball="${i}">${vis.hidden ? `Lihat semua (${items.length})` : "Ringkas"}</button>` : "";
    const open = ui.subOpen?.has(s.id);
    const wk = items.length && open ? `<div class="weeks">${vis.shown.map((x) => `<div class="sub-item wk ${x.done ? "done" : ""}">${ring(x.done, `data-sdate="${i}|${x.key}"`, `Centang ${x.label}`)}<span class="grow"><b>${esc(x.label)}</b></span>${x.today ? `<span class="tag">Hari ini</span>` : x.late ? `<span class="tag late">Terlewat</span>` : ""}</div>`).join("")}${more}</div>` : "";
    const lead = items.length ? `<button type="button" class="check" data-scoll="${i}" aria-expanded="${!!open}" aria-label="${open ? "Ciutkan" : "Buka"} ${esc(s.title)}"><span class="chev ${open ? "open" : ""}">${ic("chevron-right")}</span></button>` : ring(done, `data-sub="${i}"`, `Centang ${s.title}`);
    return `<div class="sub-item ${done ? "done" : ""}">${lead}<span class="grow">${esc(s.title)}${sched ? ` <small class="muted">${esc(C.subScheduleText(s))}</small>` : ""}</span></div>${wk}`;
  }).join("");
  const [sd, sn] = C.subtaskProgress(t);
  parts.push(`<div class="card block"><h3>Sub pekerjaan ${sn ? `<small class="muted">${sd} dari ${sn} selesai</small>` : ""}</h3>${subs || `<p class="muted">Belum ada sub pekerjaan.</p>`}
    <div class="hint">Menambah, mengubah, atau menjadwalkan sub pekerjaan lewat tombol Edit (pensil) di atas.</div></div>`);
  parts.push(`<div class="card block"><h3>Catatan</h3><textarea class="in" id="notes" placeholder="Tulis catatan…">${esc(t.notes || "")}</textarea><div class="hint">Tersimpan otomatis.</div></div>`);
  const files = [...(t.paths || []), ...(t.subtasks || []).flatMap((s) => s.paths || [])];
  if (files.length) parts.push(`<div class="card block"><h3>File & folder</h3><ul class="files">${files.map((p) => `<li>${esc(p.split(/[\\/]/).pop() || p)}</li>`).join("")}</ul><div class="hint">File ada di PC — buka dari aplikasi Windows.</div></div>`);
  if ((t.revisions || []).length) parts.push(`<div class="card block"><h3>Riwayat revisi</h3>${[...t.revisions].reverse().map((r, i) => `<div class="rev"><b>Revisi ${t.revisions.length - i}</b> <span class="muted">${r.at ? C.fmtDate(C.parseDate(r.at)) : ""}</span><div>${esc(r.note || "-")}</div></div>`).join("")}</div>`);
  if (t.payment !== "none") {  // paling bawah, sebelum tombol aksi. Pensil = ubah daftar pembayaran (DP, tahap, pelunasan + potongan)
    const pays = C.paymentList(t), cut = pays.reduce((a, p) => a + p.deduct, 0);
    let payInfo = "";
    if (t.payment === "paid") payInfo = `<p class="c-success">${ic("check")} Lunas${t.paid_at ? " pada " + C.fmtDate(C.parseDate(t.paid_at), false) : ""}</p>`;
    else if (C.isCancelled(t)) payInfo = '<p class="muted">Pekerjaan batal — tidak dihitung sebagai tagihan.</p>';
    else if (t.fee) payInfo = `<p class="${t.payment === "unpaid" ? "c-danger" : "c-accent"}">Sisa tagihan ${C.fmtMoney(C.remaining(t))}</p>`;
    const rows = pays.map((p) => `<div class="tx"><div class="payrow"><span><b>${esc(p.kind)}</b> <span class="muted">· ${C.fmtDate(C.parseDate(p.date), false)}</span></span><b>${C.fmtMoney(p.amount)}</b></div>
      ${p.deduct ? `<div class="payrow sub"><span class="muted">${esc(p.note || "Potongan")}</span><span>${C.fmtMoney(p.deduct)}</span></div>
      <div class="payrow sub"><span class="muted">Diterima</span><b>${C.fmtMoney(p.amount - p.deduct)}</b></div>` : ""}</div>`).join("");
    parts.push(`<div class="card block"><h3 class="h-act">Pembayaran<button class="icon-btn" data-act="payedit" aria-label="Ubah pembayaran">${ic("edit")}</button></h3>
      <div class="payrow"><span class="muted">Harga pekerjaan</span><b>${t.fee ? C.fmtMoney(t.fee) : "-"}</b></div>
      ${rows || '<p class="muted">Belum ada pembayaran. Ketuk pensil untuk mencatat DP, tahap, atau pelunasan.</p>'}
      ${pays.length > 1 ? `<div class="payrow sum"><span class="muted">Total diterima${cut ? ` (potongan ${C.fmtMoney(cut)})` : ""}</span><b>${C.fmtMoney(C.received(t))}</b></div>` : ""}
      ${payInfo}</div>`);  // tanpa tombol Lunas: pelunasan dicatat lewat pensil (transaksi "Pelunasan")
  }
  if (active) parts.push(`<button class="btn primary wide" data-act="complete">${ic("check")}${C.isRoutine(t) ? "Selesai" : "Tandai selesai"}</button>
    <div class="btns"><button class="btn" data-act="postpone">${ic("pause")}Tunda</button><button class="btn danger" data-act="cancel">${ic("xcircle")}Batalkan</button></div>`);
  parts.push(`<div class="btns"><button class="btn" data-act="copy">${ic("copy")}Salin project</button><button class="btn danger" data-act="delete">${ic("trash")}Hapus${archived ? " permanen" : ""}</button></div>`);
  return `<header class="top"><div class="top-in"><button class="icon-btn" data-act="close" aria-label="Kembali">${ic("back")}</button>
    <h1>${esc(t.title)}</h1><button class="icon-btn" data-act="edit" aria-label="Edit">${ic("edit")}</button></div></header>
    <div class="wrap">${parts.join("")}</div>`;
}

// ------------------------------------------------------------------ form tambah/edit
/** Kalender kecil: pilih hari (mingguan) / tanggal (bulanan), boleh lebih dari satu. */
function schedulePicker(t, f) {
  if (t.recurrence === "daily") return `<p class="hint">Muncul setiap hari dan perlu dicentang setiap hari.</p>`;
  const weekly = t.recurrence === "weekly", sel = new Set(f.schedTouched ? (t.recur_days || []) : C.scheduleDays(t));
  const days = weekly ? C.WEEKDAYS.map((w, i) => [i, w.slice(0, 3)]) : Array.from({ length: 31 }, (_, i) => [i + 1, String(i + 1)]);
  const chosen = [...sel].sort((a, b) => a - b);
  const quick = weekly ? [["work", "Hari kerja"], ["all", "Setiap hari"], ["none", "Hapus"]] : [["start", "Awal bulan"], ["end", "Akhir bulan"], ["none", "Hapus"]];
  return `<div class="field"><span class="lbl2">${weekly ? "Hari dikerjakan" : "Tanggal dikerjakan"} <small class="muted">(boleh lebih dari satu)</small></span>
    <div class="daygrid ${weekly ? "week" : "month"}" role="group">${days.map(([v, l]) => `<button type="button" class="day" data-day="${v}" aria-pressed="${sel.has(v)}">${l}</button>`).join("")}</div>
    <div class="quick">${quick.map(([k, l]) => `<button type="button" class="btn sm" data-quick="${k}">${l}</button>`).join("")}</div>
    <div class="hint">${chosen.length ? (weekly ? "Dikerjakan setiap " + chosen.map((d) => C.WEEKDAYS[d]).join(", ") : "Dikerjakan setiap bulan pada tanggal " + chosen.join(", ")) : ""}${!weekly && chosen.some((d) => d > 28) ? " · tanggal 29–31 jatuh di akhir bulan bila bulannya lebih pendek" : ""}</div>
    ${f.err?.sched ? `<div class="err">${f.err.sched}</div>` : ""}</div>`;
}
function viewForm(f) {
  const t = f.task, seg = (name, opts, val) => `<div class="seg" role="group">${opts.map(([k, l]) => `<button type="button" data-f="${name}" data-v="${k}" aria-pressed="${val === k}">${l}</button>`).join("")}</div>`;
  const routine = t.kind === "routine", userCat = C.categoriesOf(doc.raw).find((c) => c.id === t.category);
  return `<header class="top"><div class="top-in"><button class="icon-btn" data-act="close" aria-label="Batal">${ic("x")}</button>
    <h1>${f.isNew ? "Pekerjaan baru" : "Edit pekerjaan"}</h1><button class="btn primary" data-act="save">Simpan</button></div></header>
    <div class="wrap">
    ${field("f-title", "Nama pekerjaan", `<input class="in ${f.err?.title ? "bad" : ""}" id="f-title" data-in="title" value="${esc(t.title)}" placeholder="mis. Perencanaan Pasar">`, f.err?.title)}
    <div class="field"><span class="lbl2">Kategori (opsional)</span>${catOptions(t).length ? seg("category", catOptions(t), t.category) : ""}<div class="hint">${catOptions(t).length ? "Ketuk lagi untuk melepas kategori." : "Belum ada kategori — buat langsung di sini."}</div>
      <div class="btns"><button type="button" class="btn" data-act="formnewcat">${ic("plus")}Kategori baru</button>${userCat ? `<button type="button" class="btn" data-act="formeditcat">${ic("pencil")}Ubah "${esc(userCat.name)}"</button>` : ""}</div>
      ${f.catEd ? `<div class="subsched"><div class="field" style="margin:0"><label for="nc-name">${f.catEd.id ? "Ubah kategori" : "Nama kategori"}</label><input class="in" id="nc-name" data-fcat="name" value="${esc(f.catEd.name)}" placeholder="mis. Survey"></div>
        <div class="field" style="margin:8px 0 0"><label for="nc-text">Template sub pekerjaan (opsional, satu per baris)</label><textarea class="in" id="nc-text" data-fcat="text" rows="4">${esc(f.catEd.text)}</textarea></div>
        ${f.catEd.err ? `<div class="err">${esc(f.catEd.err)}</div>` : ""}
        <div class="btns"><button type="button" class="btn primary" data-act="formcatsave">${f.catEd.id ? "Simpan" : "Buat & pilih"}</button>${f.catEd.id ? `<button type="button" class="btn danger" data-act="formcatdel">${f.catEd.confirmDel ? "Ketuk lagi untuk menghapus" : "Hapus"}</button>` : ""}<button type="button" class="btn" data-act="formnewcat">Batal</button></div></div>` : ""}</div>
    <details class="loc" ${t.location || t.contact || t.owner ? "open" : ""}><summary>Lokasi, owner & kontak (opsional)</summary>${field("f-owner", "Nama owner", `<input class="in" id="f-owner" data-in="owner" value="${esc(t.owner)}" placeholder="mis. CV Karya Jaya">`)}${field("f-loc", "Lokasi", `<input class="in" id="f-loc" data-in="location" value="${esc(t.location)}" placeholder="mis. Pasar Desa Sukamaju">`)}${field("f-con", "Kontak", `<input class="in" id="f-con" data-in="contact" value="${esc(t.contact)}" placeholder="Nama / no. HP">`)}</details>
    <div class="field"><span class="lbl2">Jadwal</span>${seg("kind", [["once", "Non-rutin"], ["routine", "Rutin"]], t.kind)}</div>
    ${routine ? `<div class="field"><span class="lbl2">Ulangi setiap</span>${seg("recurrence", Object.entries(C.RECURRENCES), t.recurrence)}</div>
      ${schedulePicker(t, f)}`
      : field("f-dl", "Deadline (opsional)", `<input class="in" type="date" id="f-dl" data-in="deadline" value="${esc(t.deadline || "")}">`)}
    <div class="field"><span class="lbl2">Durasi project (opsional)</span><div class="row2">
      <div><label for="f-start" class="hint">Mulai</label><input class="in" type="date" id="f-start" data-in="start_date" value="${esc(t.start_date || "")}"></div>
      <div><label for="f-end" class="hint">Selesai</label><input class="in" type="date" id="f-end" data-in="end_date" value="${esc(t.end_date || "")}"></div></div>
      <div class="hint">${C.durationText({ ...t, deadline: routine ? null : t.deadline }, today()) || "Kosong: daftar mingguan mengikuti bulan berjalan."}</div>
      ${f.err?.dur ? `<div class="err">${f.err.dur}</div>` : ""}</div>
    ${field("f-time", "Jam pengingat (opsional)", `<input class="in" type="time" id="f-time" data-in="deadline_time" value="${esc(t.deadline_time || "")}">`)}
    <div class="field"><span class="lbl2">Prioritas</span><div class="prio">${C.PRIORITY_ORDER.map((k) => `<button type="button" data-f="priority" data-v="${k}" aria-pressed="${t.priority === k}" aria-label="${C.PRIORITIES[k][0]}" style="background:${C.PRIORITIES[k][1]}">${t.priority === k ? ic("check") : ""}</button>`).join("")}<span>${C.PRIORITIES[t.priority][0]}</span></div></div>
    ${field("f-fee", "Harga pekerjaan (opsional)", moneyIn("f-fee", 'data-in="fee"', t.fee, "mis. 12.500.000"))}
    <div class="field"><span class="lbl2">Pembayaran</span>${seg("payment", [["none", "Tidak ada"], ["billed", "Ada tagihan"]], t.payment === "none" ? "none" : "billed")}
      <div class="hint">Pembayaran (DP, tahap, pelunasan) beserta potongannya dicatat lewat ikon pensil di kartu Pembayaran pada detail pekerjaan.</div></div>
    <div class="field"><span class="lbl2">Sub pekerjaan</span>
      ${f.subList.map((sb, i) => `<div class="fsub"><input class="in" data-fsub="${i}" value="${esc(sb.title)}" placeholder="Nama sub pekerjaan" aria-label="Nama sub pekerjaan"><button type="button" class="icon-btn" data-fsched="${i}" aria-pressed="${f.subEdit === i}" aria-label="Atur jadwal">${ic("calendar")}</button><button type="button" class="icon-btn" data-fdel="${i}" aria-label="Hapus sub">${ic("x")}</button></div>${C.isScheduled(sb) ? `<div class="hint fsch">${esc(C.subScheduleText(sb))}</div>` : ""}${f.subEdit === i ? subCalendar(sb, i, t, f.subCal || (f.subCal = { y: today().getFullYear(), m: today().getMonth() }), today()) : ""}`).join("")}
      <div class="add-row"><input class="in" id="f-newsub" placeholder="Tambah sub pekerjaan, mis. RAB"><button type="button" class="btn" data-act="formaddsub" aria-label="Tambah">${ic("plus")}</button></div>
      ${catOf(t)?.subtasks.length ? `<button type="button" class="btn" data-act="formtpl">${ic("list")}${f.isNew ? "Muat" : "Tambahkan"} template ${esc(catOf(t).name)}</button>` : ""}
      <div class="hint">Kosongkan jadwal (tanpa tanggal) untuk sub pekerjaan tunggal.</div></div>
    </div>`;
}

// ------------------------------------------------------------------ dialog (tunda/batal/revisi/hapus)
function ask({ title, text, date = false, dateValue = "", dateRequired = false, note = true, ok, danger = false, word = "" }) {
  return new Promise((resolve) => {
    const el = document.createElement("div");
    el.className = "scrim";
    el.innerHTML = `<div class="dialog" role="dialog" aria-modal="true"><h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      ${date ? `<div class="field"><label for="d-date">${esc(date)}</label><input class="in" type="date" id="d-date" value="${esc(dateValue)}"${dateRequired ? " required" : ""}></div>` : ""}
      ${word ? `<div class="field"><label for="d-word">Ketik ${esc(word)} untuk melanjutkan</label><input class="in" id="d-word" autocomplete="off" autocapitalize="characters" placeholder="${esc(word)}"></div>` : ""}
      ${note ? `<div class="field"><label for="d-note">${esc(note === true ? "Alasan (opsional)" : note)}</label><textarea class="in" id="d-note"></textarea></div>` : ""}
      <div class="btns"><button class="btn" data-x="0">Kembali</button><button class="btn ${danger ? "danger" : "primary"}" data-x="1">${esc(ok)}</button></div></div>`;
    el.addEventListener("click", (e) => {
      const x = e.target.closest("[data-x]");
      if (e.target === el || (x && x.dataset.x === "0")) { el.remove(); resolve(null); }
      else if (x && word && $("#d-word", el).value.trim().toUpperCase() !== word) { $("#d-word", el).setAttribute("aria-invalid", "true"); $("#d-word", el).focus(); }
      else if (x && dateRequired && !$("#d-date", el).value) { $("#d-date", el).setAttribute("aria-invalid", "true"); $("#d-date", el).focus(); }
      else if (x) { const r = { date: $("#d-date", el)?.value || null, note: $("#d-note", el)?.value || "" }; el.remove(); resolve(r); }
    });
    document.body.appendChild(el);
    if (word) { const okb = $("[data-x='1']", el); okb.disabled = true; $("#d-word", el).addEventListener("input", (e) => { okb.disabled = e.target.value.trim().toUpperCase() !== word; }); }
    ($("#d-word", el) || $("#d-date", el) || $("#d-note", el) || $("[data-x='1']", el)).focus();
  });
}
function snack(text, undo) {
  document.querySelector(".snack")?.remove();
  clearTimeout(undoTimer);
  const el = document.createElement("div");
  el.className = "snack"; el.setAttribute("role", "status");
  el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Urungkan</button>' : ""}`;
  if (undo) el.querySelector("button").onclick = () => { el.remove(); undo(); };
  document.body.appendChild(el);
  undoTimer = setTimeout(() => el.remove(), 6000);
}

// ------------------------------------------------------------------ gerbang masuk
/** Halaman masuk: wajib sebelum aplikasi bisa dilihat/dipakai. Akun Google-lah yang memegang data,
 *  bukan perangkat — masuk di HP mana pun dengan akun yang sama akan menampilkan pekerjaan yang sama. */
function viewGate() {
  const busy = ui.sync === "run";
  if (!drive.configured) return `<div class="gate"><div class="gate-in">
      <img class="gate-logo" src="icons/icon-192.png" alt="" width="72" height="72">
      <h1>Project Manager</h1>
      <div class="banner">${ic("cloud")}<div>Sinkron Google Drive belum dikonfigurasi pada versi ini, jadi masuk belum bisa dipakai.</div></div>
      <p class="muted small"><a href="privacy.html" target="_blank" rel="noopener">Kebijakan privasi</a></p>
    </div></div>`;
  return `<div class="gate"><div class="gate-in">
    <img class="gate-logo" src="icons/icon-192.png" alt="" width="72" height="72">
    <h1>Project Manager</h1>
    <p class="muted">Masuk dengan akun Google untuk melihat dan mengelola pekerjaan Anda. Data tersimpan di Google Drive Anda sendiri, sehingga bisa dibuka dari perangkat mana pun dengan akun yang sama.</p>
    <button class="btn primary wide gate-btn" data-act="connect"${busy ? " disabled" : ""}>${ic("cloud")}${busy ? "Menghubungkan…" : "Masuk dengan Google"}</button>
    ${ui.sync === "err" ? `<div class="banner bad">${ic("xcircle")}<div>${esc(ui.syncMsg)}</div></div>` : ""}
    <p class="muted small"><a href="privacy.html" target="_blank" rel="noopener">Kebijakan privasi</a></p>
  </div></div>`;
}

// ------------------------------------------------------------------ uang masuk
/** Rincian uang masuk: dari mana saja sumbernya, per bulan. Bisa dibuka dari kartu Uang masuk di Beranda. */
function viewIncome(d) {
  const year = ui.income?.year ?? d.getFullYear();
  const month = ui.income?.month ?? null;   // null = seluruh tahun
  const all = C.receipts(doc.all).filter((r) => r.day.getFullYear() === year);
  const totals = C.monthlyTotals(doc.all, year);
  const shown = month === null ? all : all.filter((r) => r.day.getMonth() === month);
  const sum = shown.reduce((s, r) => s + r.amount, 0);
  const maxT = Math.max(...totals, 1);
  const chips = `<div class="chips" role="group" aria-label="Bulan"><button data-incomemonth="" aria-pressed="${month === null}">Semua</button>${C.MONTHS.map((m, i) => `<button data-incomemonth="${i}" aria-pressed="${month === i}">${m.slice(0, 3)}</button>`).join("")}</div>`;
  const groups = new Map();   // sumber per pekerjaan: satu baris per pekerjaan, jumlahnya digabung
  for (const r of shown) {
    const g = groups.get(r.task.id) || { task: r.task, amount: 0, deduct: 0, kinds: new Set() };
    g.amount += r.amount; g.deduct += r.deduct || 0; g.kinds.add(r.kind);
    groups.set(r.task.id, g);
  }
  const rows = [...groups.values()].sort((a, b) => b.amount - a.amount);
  const body = rows.length ? rows.map((g) => {
    const t = g.task;
    const when = shown.filter((r) => r.task.id === t.id).map((r) => C.fmtDate(r.day, false));
    return `<div class="row" data-open="${t.id}">${prioDot(t)}<span class="t"><b>${esc(t.title)}</b>
      <small class="muted">${[...g.kinds].join(" · ")}${g.deduct ? ` · potongan −${C.fmtMoney(g.deduct)}` : ""}${t.owner ? ` · ${esc(t.owner)}` : ""}${when.length ? ` · ${when.join(", ")}` : ""}</small></span>
      <b class="grow-end">${C.fmtMoney(g.amount)}</b></div>`;
  }).join("") : emptyState("wallet", "Belum ada uang masuk", month === null ? "Catat pembayaran (DP, tahap, pelunasan) lewat ikon pensil di kartu Pembayaran." : "Tidak ada uang masuk pada bulan ini.");
  const yearPicker = `<div class="chips" role="group" aria-label="Tahun">${[year - 1, year, year + 1].map((y) => `<button data-incomeyear="${y}" aria-pressed="${y === year}">${y}</button>`).join("")}</div>`;
  return `${yearPicker}
    <div class="card section chart"><h2>${ic("wallet")}Uang masuk ${year}<span class="sum">${C.fmtMoneyShort(totals.reduce((a, b) => a + b, 0))}</span></h2>
      <div class="bars">${totals.map((v, i) => `<button class="bar${i === (month ?? -1) ? " cur" : ""}" data-incomemonth="${i}" title="${C.MONTHS[i]}: ${C.fmtMoney(v)}"><i style="height:${Math.round((v / maxT) * 100)}%"></i><span>${C.MONTHS[i].slice(0, 1)}</span></button>`).join("")}</div>
      <div class="hint">Ketuk batang atau bulan untuk menyaring sumbernya.</div></div>
    ${chips}
    <p class="sub">${month === null ? `Sepanjang ${year}` : C.MONTHS[month]} · <b>${C.fmtMoney(sum)}</b> dari ${rows.length} pekerjaan</p>
    ${body}`;
}

// ------------------------------------------------------------------ render
const VIEWS = [["home", "Beranda", "home"], ["tasks", "Pekerjaan", "list"], ["bills", "Tagihan", "wallet"], ["archive", "Arsip", "archive"], ["account", "Akun", "user"]];
const TITLES = { home: "Dashboard", tasks: "Pekerjaan", bills: "Belum Lunas", archive: "Arsip", account: "Akun", income: "Uang masuk" };
let installPrompt = null;

function renderTop() {
  const btn = $("#syncbtn");
  if (!btn) return;
  const st = !drive.connected ? "" : !navigator.onLine ? "Offline" : ui.sync === "run" ? "Menyinkronkan…" : ui.sync === "err" ? "Sinkron gagal — ketuk untuk detail" : ui.sync === "tap" ? "Ketuk untuk sinkron" : "Tersinkron";
  btn.className = `icon-btn ${ui.sync === "run" ? "sync-run" : ui.sync === "err" ? "sync-err" : ui.sync === "tap" ? "sync-tap" : drive.connected ? "sync-ok" : ""}`;
  btn.setAttribute("aria-label", st || "Hubungkan Google Drive"); btn.title = st || "Hubungkan Google Drive";
}
let lastView = null;
/** Menggambar ulang (mis. setelah sinkron Google selesai) tidak boleh merebut kolom yang sedang diketik:
 *  fokus, posisi kursor, dan keyboard HP dikembalikan ke kolom yang sama. */
function render() {
  const ae = document.activeElement, keep = ae && ae.id && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) ? ae.id : null;
  let sel = null;
  try { sel = keep && ae.selectionStart != null ? [ae.selectionStart, ae.selectionEnd, ae.value.length] : null; } catch { /* tipe date dll. */ }
  renderPage();
  if (!keep) return;
  const el = document.getElementById(keep);
  if (!el || el === document.activeElement) return;
  el.focus({ preventScroll: true });
  if (sel) try {  // teks bisa berubah format (mis. "Rp 8.414.250"): kursor dijaga dari ujung kanan
    const shift = el.value.length - sel[2];
    el.setSelectionRange(Math.max(0, sel[0] + shift), Math.max(0, sel[1] + shift));
  } catch { /* tipe date/select */ }
}
function renderPage() {
  // menggambar ulang tidak boleh menggeser halaman: posisi gulir lembar (form/detail) & halaman dijaga,
  // dan animasi "muncul" hanya saat lembar baru dibuka
  const d = today(), app = $("#app"), prev = $(".sheet", app);
  const key = ui.payEdit ? `pay:${ui.payEdit.id}` : ui.form ? `form:${ui.form.id || "new"}` : ui.detail ? `detail:${ui.detail}` : "";
  const same = !!prev && prev.dataset.key === key, top = same ? prev.scrollTop : 0;
  const winY = window.scrollY, sameView = lastView === ui.view;
  const sheet = (html) => `<div class="sheet${same ? "" : " anim"}" data-key="${esc(key)}">${html}</div>`;
  const after = () => {
    const sh = $(".sheet", app);
    if (sh && same) sh.scrollTop = top;
    if (sameView && !ui.form) window.scrollTo(0, winY);
    lastView = ui.view;
  };
  if (ui.payEdit && doc.get(ui.payEdit.id)) { app.innerHTML = sheet(viewPayEdit(ui.payEdit)); after(); return; }
  ui.payEdit = null;
  if (ui.form) { app.innerHTML = sheet(viewForm(ui.form)); after(); return; }
  if (!drive.connected) { app.innerHTML = viewGate(); lastView = "gate"; return; }  // wajib masuk dulu
  const t = ui.detail && doc.get(ui.detail);
  if (ui.detail && !t) ui.detail = null;
  const body = { home: viewHome, tasks: viewTasks, bills: viewBills, archive: viewArchive, account: viewAccount, income: viewIncome }[ui.view](d);
  const attn = doc.raw.tasks.filter((x) => C.isActive(x, d) && (C.daysLeft(x, d) ?? 1) <= 0).length;
  const sub = ui.view === "home" ? C.fmtLongToday(d) : "";
  const isSub = ui.view === "income";   // halaman yang dibuka dari Beranda: punya tombol kembali sendiri
  app.innerHTML = `<header class="top"><div class="top-in">${isSub ? `<button class="icon-btn" data-view="home" aria-label="Kembali">${ic("back")}</button>` : ""}<h1>${TITLES[ui.view]}</h1>
      <button class="icon-btn" id="syncbtn" data-act="${drive.connected ? "sync" : "goaccount"}">${ic(drive.connected ? "sync" : "cloud")}</button></div>
      ${sub ? `<div class="top-in"><span class="sub">${sub}</span></div>` : ""}</header>
    <main class="wrap">${ui.updateReady && !ui.form ? `<button class="tapbar" data-act="reload">${ic("sync")}<span><b>Versi baru tersedia</b><small>Ketuk untuk memperbarui aplikasi. Data Anda tetap aman.</small></span></button>` : ""}${ui.sync === "tap" && drive.connected && !ui.form ? `<button class="tapbar" data-act="sync">${ic("sync")}<span><b>Ketuk untuk sinkron</b><small>Sesi Google berakhir. Perubahan tersimpan di HP dan terkirim setelah diketuk.</small></span></button>` : ""}${body}</main>
    ${["home", "tasks"].includes(ui.view) ? `<button class="fab" data-act="new">${ic("plus")}Pekerjaan baru</button>` : ""}
    <nav class="bottom" aria-label="Menu utama"><div class="in">${VIEWS.map(([k, l, i]) => `<button data-view="${k}" ${ui.view === k ? 'aria-current="page"' : ""}>${ic(i)}${l}${k === "tasks" && attn ? `<span class="badge-n">${attn}</span>` : ""}</button>`).join("")}</div></nav>
    ${t ? sheet(viewDetail(t, d)).replace('<div class="sheet', '<div id="detail" class="sheet') : ""}`;
  renderTop();
  after();
}

// ------------------------------------------------------------------ aksi
// tombol Kembali Android menutup lembar detail/form, bukan keluar dari aplikasi
const pushSheet = () => { if (!history.state?.sheet) history.pushState({ sheet: 1 }, ""); };
function closeSheet() { if (history.state?.sheet) history.back(); else { ui.form = null; ui.detail = null; render(); } }

/** Kolom isian uang: awalan "Rp" + titik ribuan otomatis saat diketik (lihat handler input "money"). */
const moneyIn = (id, attrs, value, ph = "0") => `<div class="moneybox"><span>Rp</span><input class="in money" id="${id}" inputmode="numeric" autocomplete="off" ${attrs} value="${value ? C.fmtNum(value) : ""}" placeholder="${ph}"></div>`;
const field = (id, label, html, err = "") => `<div class="field"><label for="${id}">${label}</label>${html}${err ? `<div class="err">${err}</div>` : ""}</div>`;
/** Tambah baris pembayaran di editor: jenis berikutnya (DP → Tahap 1, 2, …), hari ini, sebesar sisa tagihan. */
function payAdd(t, kind = null) {
  const items = ui.payEdit.items, probe = { ...t, payments: items.map((p) => ({ ...p })) };
  items.push({ id: C.newId(), kind: kind || C.nextPaymentKind(probe), date: C.iso(today()), amount: C.remaining({ ...probe, payment: t.payment === "none" ? "unpaid" : "dp" }), deduct: 0, note: "" });
}
function viewPayEdit(pe) {
  const t = doc.get(pe.id), kinds = (cur) => [...new Set(["DP", ...Array.from({ length: Math.max(3, pe.items.length + 1) }, (_, i) => `Tahap ${i + 1}`), "Pelunasan", cur])];
  const rows = pe.items.map((p, i) => `<div class="card block pe">
      <div class="row2">${field(`pe-k${i}`, "Jenis", `<input class="in" id="pe-k${i}" data-pe="${i}|kind" list="pe-kinds" value="${esc(p.kind)}" placeholder="DP / Tahap 1 / Pelunasan" autocomplete="off">`)}${field(`pe-d${i}`, "Tanggal diterima", `<input class="in" type="date" id="pe-d${i}" data-pe="${i}|date" value="${esc(p.date)}">`)}</div>
      ${field(`pe-a${i}`, "Jumlah dibayar", moneyIn(`pe-a${i}`, `data-pe="${i}|amount"`, p.amount, "mis. 5.000.000"))}
      <div class="row2">${field(`pe-c${i}`, "Potongan", moneyIn(`pe-c${i}`, `data-pe="${i}|deduct"`, p.deduct))}${field(`pe-n${i}`, "Untuk apa", `<input class="in" id="pe-n${i}" data-pe="${i}|note" value="${esc(p.note)}" placeholder="Pajak / fee">`)}</div>
      <button type="button" class="btn danger" data-pedel="${i}">${ic("trash")}Hapus pembayaran ini</button></div>`).join("");
  return `<header class="top"><div class="top-in"><button class="icon-btn" data-act="close" aria-label="Batal">${ic("back")}</button>
    <h1>Pembayaran</h1><button class="btn primary" data-act="pesave">Simpan</button></div></header>
    <datalist id="pe-kinds">${kinds("").filter(Boolean).map((k) => `<option value="${esc(k)}">`).join("")}</datalist>
    <div class="wrap"><p class="sub">${esc(t.title)} · harga ${t.fee ? C.fmtMoney(t.fee) : "-"}</p>${rows || '<p class="muted">Belum ada pembayaran.</p>'}
    <button type="button" class="btn wide" data-act="peadd">${ic("plus")}Tambah pembayaran</button>
    <div class="hint">Setiap transaksi (DP, Tahap 1, …, Pelunasan) punya tanggal dan potongannya sendiri. Potongan mengurangi uang yang diterima; rekap uang masuk per bulan memakai tanggal transaksi.</div></div>`;
}

/** Selesai = semua checklist tercentang + tombol Selesai ditekan (sama dengan aplikasi Windows). */
function blockedDone(t, d) {
  const left = C.uncheckedForCompletion(t, d);
  if (!left.length) return false;
  snack(`Centang dulu semua checklist: ${left.slice(0, 3).join(", ")}${left.length > 3 ? ` +${left.length - 3} lainnya` : ""}`);
  return true;
}
const doneMsg = (t) => (C.isRoutine(t) ? `Selesai · berikutnya ${C.fmtDay(C.nextDate(t, today()))}` : "Selesai dan diarsipkan");

function openForm(task) {
  pushSheet();
  ui.form = { isNew: !task, id: task?.id, task: structuredClone(task || C.newTask("")), subList: structuredClone(task?.subtasks || []), subEdit: null, subCal: null, subsTouched: false };
  render();
  $("#f-title")?.focus();
}
function saveForm() {
  const f = ui.form, t = f.task;
  t.title = t.title.trim();
  if (!t.title) { f.err = { title: "Nama pekerjaan wajib diisi." }; render(); $("#f-title")?.focus(); return; }
  if (t.kind === "routine") t.deadline = null;
  if (t.start_date && t.end_date && t.end_date < t.start_date) { f.err = { dur: "Tanggal selesai tidak boleh sebelum tanggal mulai." }; render(); return; }
  const routine = t.kind === "routine", rec = t.recurrence;
  if (routine && rec !== "daily" && f.schedTouched && !(t.recur_days || []).length) { f.err = { sched: "Pilih minimal satu hari/tanggal." }; render(); return; }
  const days = routine && rec !== "daily" ? C.scheduleDays(t) : [];
  t.recur_days = days; t.recur_day = days[0] ?? 0;
  t.subtasks = f.subList.map((x) => ({ ...x, title: String(x.title || "").trim() })).filter((x) => x.title);
  // tagihan: ya/tidak. Status (belum dibayar / DP / lunas) mengikuti transaksi di kartu Pembayaran
  const billed = t.payment !== "none";
  if (f.isNew) {
    t.payment = billed ? "unpaid" : "none";
    doc.add(t);
  } else {
    const cur = doc.get(f.id), prev = structuredClone(cur);
    t.payment = cur.payment;
    for (const k of ["payments", "dp", "dp_at", "paid_at", "deduct", "deduct_note"]) delete t[k];  // diatur kartu Pembayaran
    Object.assign(cur, t);
    if (!billed) cur.payment = "none";
    else if (cur.payment === "none") cur.payment = "unpaid";
    if (billed && Array.isArray(cur.payments)) C.setPayments(cur, cur.payments);  // harga berubah: status ikut
    if (C.isRoutine(cur)) {  // jadwal berubah: status "sudah dikerjakan" dijaga
      Object.assign(cur, { recurrence: prev.recurrence, recur_days: prev.recur_days, recur_day: prev.recur_day, done_days: prev.done_days, last_done_period: prev.last_done_period });
      if (rec !== prev.recurrence || JSON.stringify(days) !== JSON.stringify(C.scheduleDays(prev))) C.setSchedule(cur, rec, days, today());
    } else Object.assign(cur, { recurrence: rec, recur_days: [], recur_day: 0 });
  }
  ui.form = null; ui.detail = f.isNew ? null : f.id;
  if (f.isNew && history.state?.sheet) history.back();
  persist(); render();
  snack(f.isNew ? "Pekerjaan ditambahkan" : "Perubahan disimpan");
}

async function act(name, el) {
  const d = today(), t = ui.detail && doc.get(ui.detail);
  switch (name) {
    case "close": if (ui.payEdit) { ui.payEdit = null; render(); } else if (ui.form && ui.detail) { ui.form = null; render(); } else closeSheet(); break;
    case "payedit": ui.payEdit = { id: t.id, items: C.paymentList(t).map((p) => ({ ...p })) }; if (!ui.payEdit.items.length) payAdd(t); render(); break;
    case "peadd": payAdd(doc.get(ui.payEdit.id), el?.dataset.kind || null); render(); break;
    case "pesave": { const x = doc.get(ui.payEdit.id), prev = structuredClone(x);
      C.setPayments(x, ui.payEdit.items); ui.payEdit = null; persist(); render();
      snack("Pembayaran disimpan", () => { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, prev); persist(); render(); }); break; }
    case "incomenow": ui.income = { year: today().getFullYear(), month: today().getMonth() }; ui.view = "income"; ui.detail = null; render(); window.scrollTo(0, 0); break;
    case "income": ui.view = "income"; ui.detail = null; ui.income = ui.income || { year: today().getFullYear(), month: today().getMonth() }; render(); window.scrollTo(0, 0); break;
    case "new": openForm(null); break;
    case "edit": openForm(t); break;
    case "save": saveForm(); break;
    case "goaccount": ui.view = "account"; render(); break;
    case "connect": try { await drive.signIn(true); await syncNow(); } catch (e) { ui.sync = "err"; ui.syncMsg = e.message; render(); } break;
    case "sync": await syncNow(true); break;
    case "disconnect": drive.signOut(); ui.sync = "idle"; render(); break;
    case "install": installPrompt?.prompt(); installPrompt = null; render(); break;
    case "export": {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(doc.raw, null, 2)], { type: "application/json" }));
      a.download = `project-manager-cadangan-${C.iso(new Date())}.json`; a.click(); break;
    }
    case "complete": if (blockedDone(t, d)) break; doc.complete(t, d); persist(); ui.detail = null; render();
      snack(doneMsg(t), () => { doc.restore(t); persist(); render(); }); break;
    case "restore": doc.restore(t); persist(); render(); break;
    case "resume": doc.resume(t); persist(); render(); break;
    case "postpone": { const r = await ask({ title: "Tunda pekerjaan", text: "Disembunyikan dari daftar aktif sampai dilanjutkan.", date: "Tunda sampai (opsional)", ok: "Tunda" });
      if (r) { C.postpone(t, r.date, r.note); persist(); ui.detail = null; render(); snack("Pekerjaan ditunda", () => { doc.resume(t); persist(); render(); }); } break; }
    case "cancel": { const r = await ask({ title: "Batalkan pekerjaan", text: "Dipindah ke Arsip dan tidak ditagih lagi. DP yang sudah diterima tetap tercatat.", ok: "Batalkan pekerjaan", danger: true });
      if (r) { doc.cancel(t, r.note); persist(); ui.detail = null; render(); snack("Pekerjaan dibatalkan", () => { doc.resume(t); persist(); render(); }); } break; }
    case "revise": { const r = await ask({ title: "Ada revisi", text: `Aktif lagi sebagai revisi ke-${(t.revisions || []).length + 1}.`, date: C.isRoutine(t) ? false : "Deadline revisi (opsional)", note: "Apa yang perlu direvisi?", ok: "Aktifkan lagi" });
      if (r) { doc.revise(t, r.note || "Revisi", r.date); persist(); render(); } break; }
    case "copy": { const ok = await ask({ title: "Salin project?", text: `Buat pekerjaan baru "${t.title} (salinan)" dengan isi yang sama (kategori, jadwal, sub pekerjaan, harga, catatan). Centang, status selesai, dan pembayaran tidak ikut disalin.`, note: false, ok: "Salin project" });
      if (!ok) break;
      const c = C.duplicateTask(t); doc.add(c); persist(); ui.detail = c.id; render();
      snack(`"${t.title}" disalin`, () => { doc.remove(c.id); ui.detail = t.id; persist(); render(); }); break; }
    case "delete": { const r = await ask({ title: "Hapus pekerjaan?", text: `"${t.title}" dihapus permanen dari semua perangkat yang tersinkron. Tindakan ini tidak bisa dibatalkan.`, note: false, ok: "Hapus pekerjaan", danger: true, word: "HAPUS" });
      if (r) { doc.remove(t.id); ui.detail = null; persist(); render(); } break; }
    case "formnewcat": { const f = ui.form; f.catEd = f.catEd ? null : { id: null, name: "", text: "", err: "" }; render(); $("#nc-name")?.focus(); break; }
    case "formeditcat": { const f = ui.form, c = C.categoriesOf(doc.raw).find((x) => x.id === f.task.category);
      if (c) { f.catEd = { id: c.id, name: c.name, text: c.subtasks.join("\n"), err: "" }; render(); $("#nc-name")?.focus(); } break; }
    case "formcatsave": { const f = ui.form, v = f.catEd, name = v.name.trim(), list = C.categoriesOf(doc.raw);
      if (!name) { v.err = "Nama kategori wajib diisi."; render(); break; }
      if (list.some((c) => c.id !== v.id && c.name.toLowerCase() === name.toLowerCase())) { v.err = "Sudah ada kategori dengan nama itu."; render(); break; }
      const item = { id: v.id || C.newId(), name, subtasks: v.text.split("\n") };
      C.setCategories(doc.raw, v.id ? list.map((c) => (c.id === v.id ? item : c)) : [...list, item]); persist();
      f.task.category = item.id; f.catEd = null;
      if (!v.id && f.isNew && !f.subsTouched) f.subList = (catOf(f.task)?.subtasks || []).map(newSub);
      render(); snack(v.id ? "Kategori disimpan" : "Kategori dibuat"); break; }
    case "formcatdel": { const f = ui.form, v = f.catEd;
      if (!v.confirmDel) { v.confirmDel = true; render(); break; }
      C.setCategories(doc.raw, C.categoriesOf(doc.raw).filter((c) => c.id !== v.id)); persist();
      if (f.task.category === v.id) f.task.category = "";
      f.catEd = null; render(); snack("Kategori dihapus"); break; }
    case "formtpl": { const f = ui.form, names = catOf(f.task)?.subtasks || [];
      if (f.isNew) { f.subList = names.map(newSub); f.subsTouched = false; }
      else { const have = new Set(f.subList.map((x) => x.title.trim().toLowerCase())); names.filter((n) => !have.has(n.trim().toLowerCase())).forEach((n) => f.subList.push(newSub(n))); }
      render(); break; }
    case "formaddsub": { const f = ui.form, inp = $("#f-newsub"), title = inp.value.trim();
      if (title) { f.subList.push(newSub(title)); f.subsTouched = true; render(); $("#f-newsub")?.focus(); } break; }
    case "reload": persist(); location.reload(); break;
    case "togglegroup": localStorage.setItem("tm-group", groupOn() ? "0" : "1"); render(); break;
  }
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act],[data-view],[data-open],[data-filter],[data-theme],[data-sub],[data-fsched],[data-fdel],[data-fpick],[data-fcalnav],[data-fgen],[data-fclear],[data-day],[data-quick],[data-f],[data-sdate],[data-suball],[data-scoll],[data-go],[data-incomemonth],[data-incomeyear],[data-pedel]");
  if (!el) return;
  const d = today(), t = ui.detail && doc.get(ui.detail);
  if (el.dataset.sdate && t) { const [i, key] = el.dataset.sdate.split("|"), sub = t.subtasks[+i]; if (sub) { C.setSubDateDone(sub, key, !C.subItems(sub, d).find((x) => x.key === key)?.done); persist(); render(); } return; }
  if (el.dataset.scoll != null && t) { const sub = t.subtasks[+el.dataset.scoll]; (ui.subOpen ||= new Set()); ui.subOpen.has(sub.id) ? ui.subOpen.delete(sub.id) : ui.subOpen.add(sub.id); render(); return; }
  if (el.dataset.suball != null && t) { const sub = t.subtasks[+el.dataset.suball]; (ui.subAll ||= new Set()); ui.subAll.has(sub.id) ? ui.subAll.delete(sub.id) : ui.subAll.add(sub.id); render(); return; }
  if (el.dataset.fsched != null && ui.form) { const f = ui.form, i = +el.dataset.fsched; f.subEdit = f.subEdit === i ? null : i; f.subCal = null; render(); return; }
  if (el.dataset.fdel != null && ui.form) { const f = ui.form, i = +el.dataset.fdel; f.subList.splice(i, 1); f.subsTouched = true; f.subEdit = null; render(); return; }
  if (el.dataset.fpick && ui.form) {
    const f = ui.form, [i, key] = el.dataset.fpick.split("|"), sub = f.subList[+i], cur = new Set(C.subDates(sub));
    cur.has(key) ? cur.delete(key) : cur.add(key);
    C.setSubDates(sub, [...cur]); render(); return;
  }
  if (el.dataset.fcalnav && ui.form?.subCal) { const f = ui.form, m = f.subCal.m + +el.dataset.fcalnav; f.subCal = { y: f.subCal.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 }; render(); return; }
  if (el.dataset.fgen && ui.form) {
    const f = ui.form, [i, kind] = el.dataset.fgen.split("|"), sub = f.subList[+i], n = kind === "weekly" ? +$("#gen-day").value : Math.max(1, Math.min(31, +$("#gen-dom").value || 1));
    C.setSubDates(sub, [...C.subDates(sub), ...C.generateDates(kind, n, C.projectWindow(f.task, d), d)]); render(); return;
  }
  if (el.dataset.fclear != null && ui.form) { C.setSubDates(ui.form.subList[+el.dataset.fclear], []); render(); return; }
  if (el.dataset.act) return act(el.dataset.act, el);
  if (el.dataset.pedel != null && ui.payEdit) { ui.payEdit.items.splice(+el.dataset.pedel, 1); render(); return; }
  if (el.dataset.incomeyear) { ui.income = { year: +el.dataset.incomeyear, month: null }; render(); return; }
  if (el.dataset.incomemonth !== undefined) {  // "" = semua bulan
    const m = el.dataset.incomemonth === "" ? null : +el.dataset.incomemonth;
    ui.income = { year: ui.income?.year ?? today().getFullYear(), month: m };
    render(); return;
  }
  if (el.dataset.go) {  // kartu & judul di Beranda: buka daftarnya
    const [view, filter] = el.dataset.go.split("|");
    ui.view = view; ui.detail = null;
    if (filter) view === "archive" ? (ui.arch = filter) : (ui.filter = filter);
    render(); window.scrollTo(0, 0); return;
  }
  if (el.dataset.view) { ui.view = el.dataset.view; ui.detail = null; render(); window.scrollTo(0, 0); return; }
  if (el.dataset.open) { pushSheet(); ui.detail = el.dataset.open; render(); return; }
  if (el.dataset.filter) { ui.filter = el.dataset.filter; render(); return; }
  if (el.dataset.theme) { localStorage.setItem("tm-theme", el.dataset.theme); applyTheme(); render(); return; }
  if (el.dataset.sub && t) { const s = t.subtasks[+el.dataset.sub]; if (C.isScheduled(s)) C.setSubAll(s, !C.subDone(s)); else s.done = !s.done; persist(); render(); return; }
  if ((el.dataset.day || el.dataset.quick) && ui.form) {
    const f = ui.form, t = f.task;
    const cur = new Set(f.schedTouched ? (t.recur_days || []) : C.scheduleDays(t));
    let next;
    if (el.dataset.day) { const v = +el.dataset.day; cur.has(v) ? cur.delete(v) : cur.add(v); next = cur; }
    else next = new Set({ work: [0, 1, 2, 3, 4], all: [0, 1, 2, 3, 4, 5, 6], start: [1], end: [31], none: [] }[el.dataset.quick]);
    f.schedTouched = true; f.err = null;
    t.recur_days = [...next].sort((a, b) => a - b); t.recur_day = t.recur_days[0] ?? 0;
    render(); return;
  }
  if (el.dataset.f && ui.form) {
    const f = ui.form, k = el.dataset.f, v = el.dataset.v;
    f.task[k] = k === "category" && f.task.category === v ? "" : v;  // ketuk kategori aktif = lepas
    if (k === "category" && f.isNew && !f.subsTouched) f.subList = (catOf(f.task)?.subtasks || []).map(newSub);
    if (k === "recurrence") {  // jadwal baru: mulai dari hari/tanggal hari ini
      const now = today();
      f.task.recur_days = v === "weekly" ? [(now.getDay() + 6) % 7] : v === "monthly" ? [now.getDate()] : [];
      f.task.recur_day = f.task.recur_days[0] ?? 0; f.schedTouched = true;
    }
    render(); return;
  }
});
let notesTimer = null;
document.addEventListener("focusin", (e) => { if (e.target.classList?.contains("money")) e.target._digits = e.target.value.replace(/\D/g, ""); });
document.addEventListener("input", (e) => {
  const el = e.target, t = ui.detail && doc.get(ui.detail);
  if (el.classList?.contains("money")) {  // titik ribuan otomatis; kursor tetap di antara angka yang sama
    const v = el.value, pos = el.selectionStart ?? v.length, right = v.slice(pos).replace(/\D/g, "").length;
    let digits = v.replace(/\D/g, "");
    if (e.inputType === "deleteContentBackward" && digits === el._digits && pos > 0) {  // hapus titik = hapus angka di kirinya
      const left = digits.length - right;
      if (left > 0) digits = digits.slice(0, left - 1) + digits.slice(left);
    }
    digits = digits.replace(/^0+(?=\d)/, "");
    const out = digits ? C.fmtNum(+digits) : "";
    el._digits = digits;
    if (out !== v) {
      el.value = out;
      let i = out.length, n = 0;
      while (i > 0 && n < right) { i -= 1; if (/\d/.test(out[i])) n += 1; }
      try { el.setSelectionRange(i, i); } catch { /* abaikan */ }
    }
  }
  if (el.id === "q") { ui.query = el.value; const pos = el.selectionStart; render(); const q = $("#q"); q.focus(); q.setSelectionRange(pos, pos); return; }
  if (el.dataset.fsub != null && ui.form && el.dataset.fsub !== "") { const sb = ui.form.subList[+el.dataset.fsub]; if (sb) { sb.title = el.value; ui.form.subsTouched = true; } return; }
  if (el.dataset.fcat && ui.form?.catEd) { const k = el.dataset.fcat; ui.form.catEd[k] = el.value; ui.form.catEd.confirmDel = false; if (ui.form.catEd.err) ui.form.catEd.err = ""; return; }
  if (el.id === "notes" && t) { t.notes = el.value; clearTimeout(notesTimer); notesTimer = setTimeout(() => persist(), 700); return; }
  if (el.dataset.pe && ui.payEdit) {  // editor pembayaran: perbarui baris tanpa menggambar ulang (ketikan tetap)
    const [i, k] = el.dataset.pe.split("|"), p = ui.payEdit.items[+i];
    if (p) p[k] = ["amount", "deduct"].includes(k) ? C.parseMoney(el.value) : el.value;
    return;
  }
  if (el.dataset.in && ui.form) {
    const k = el.dataset.in;
    if (k === "_subs") { /* usang */ }
    else if (k === "dp_at") ui.form.task.dp_at = el.value ? `${el.value}T12:00:00` : null;
    else ui.form.task[k] = ["fee", "dp"].includes(k) ? C.parseMoney(el.value) : (el.value || (["deadline", "deadline_time", "start_date", "end_date"].includes(k) ? null : ""));
    if (k === "title" && ui.form.err) ui.form.err = null;
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "f-newsub") { e.preventDefault(); act("formaddsub"); }
  if (e.key === "Escape" && (ui.form || ui.detail) && !document.querySelector(".scrim")) act("close");
});
window.addEventListener("popstate", () => {
  if (ui.payEdit) { ui.payEdit = null; history.pushState({ sheet: 1 }, ""); render(); return; }  // editor pembayaran -> kembali ke detail
  if (ui.form && ui.detail) { ui.form = null; history.pushState({ sheet: 1 }, ""); render(); return; }  // form edit -> kembali ke detail
  if (ui.form || ui.detail) { ui.form = null; ui.detail = null; render(); }
});
window.addEventListener("online", () => syncNow());
window.addEventListener("offline", renderTop);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { render(); syncNow(); } });
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; if (ui.view === "account") render(); });

function applyTheme() {
  const th = localStorage.getItem("tm-theme") || "system";
  if (th === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.dataset.theme = th;
}
applyTheme();
render();
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  // versi baru terbit: cek tiap kali aplikasi dibuka lagi dari latar belakang, lalu muat ulang otomatis
  // (atau tampilkan tombol bila pengguna sedang mengisi form, agar ketikan tidak hilang)
  let hadSw = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadSw) { hadSw = true; return; }  // pemasangan pertama, bukan pembaruan
    const typing = ui.form || ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
    if (typing) { ui.updateReady = true; render(); } else { persist(); location.reload(); }
  });
  navigator.serviceWorker.register("sw.js").then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
}
if (drive.connected) {
  // muat skrip login Google lebih dulu: saat pengguna mengetuk "sinkron", jendela login bisa langsung dibuka
  // (browser hanya mengizinkan popup sesaat setelah ketukan)
  drive._gis().catch(() => {});
  syncNow();
}
