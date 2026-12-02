// Inti logika Task Manager untuk versi HP/web — salinan persis aturan taskmanager/models.py & sync.py.
// Bekerja langsung pada objek JSON (format file sama dengan aplikasi Windows); kolom yang tidak
// dikenal tidak pernah dibuang. Diuji silang terhadap versi Python (tests/test_web_core.py).

export const PRIORITIES = {
  urgent: ["Mendesak", "#E5484D"], high: ["Tinggi", "#F76B15"], medium: ["Sedang", "#F5B800"],
  low: ["Rendah", "#30A46C"], none: ["Normal", "#8B8D98"],
};
export const PRIORITY_ORDER = ["urgent", "high", "medium", "low", "none"];
export const RECURRENCES = { daily: "Harian", weekly: "Mingguan", monthly: "Bulanan" };
export const WEEKDAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus",
  "September", "Oktober", "November", "Desember"];
// Kategori dibuat sendiri oleh pengguna (awalnya kosong), disimpan di data: raw.categories = {updated_at, items:[{id,name,subtasks}]}.
// Kunci lama di bawah hanya untuk data versi 1.5.0: pekerjaan lama tetap menampilkan namanya.
export const LEGACY_CATEGORIES = { survey: "Survey", visit: "Kunjungan", planning: "Perencanaan", supervision: "Pengawasan", report: "Laporan" };
export const DEFAULT_CATEGORY = "";
export const PAYMENTS = { none: "Tidak ada", unpaid: "Belum dibayar", dp: "DP", paid: "Lunas" };

const cleanCategory = (d) => {
  if (!d || typeof d !== "object" || Array.isArray(d) || typeof d.id !== "string" || !d.id) return null;
  const name = typeof d.name === "string" && d.name.trim() ? d.name.trim() : "(tanpa nama)";
  const subs = Array.isArray(d.subtasks) ? d.subtasks.filter((x) => typeof x === "string").map((x) => x.trim()).filter(Boolean) : [];
  return { id: d.id, name, subtasks: subs };
};
/** Daftar kategori buatan pengguna (dibersihkan seperti Store._apply di Python). */
export function categoriesOf(raw) {
  const c = raw?.categories;
  const list = c && typeof c === "object" && !Array.isArray(c) && Array.isArray(c.items) ? c.items : [];
  const seen = new Set(), out = [];
  for (const d of list) { const x = cleanCategory(d); if (x && !seen.has(x.id)) { seen.add(x.id); out.push(x); } }
  return out;
}
/** Kategori menurut id (milik pengguna, kalau tidak kunci lama tanpa template); null = tanpa kategori. */
export function findCategory(raw, key) {
  if (!key) return null;
  const mine = categoriesOf(raw).find((c) => c.id === key);
  if (mine) return mine;
  if (Object.hasOwn(LEGACY_CATEGORIES, key)) return { id: key, name: LEGACY_CATEGORIES[key], subtasks: [] };
  return null;
}
/** Ganti seluruh daftar kategori; yang terakhir diubah menang saat sinkron. */
export function setCategories(raw, items) {
  const seen = new Set(), clean = [];
  for (const c of items) {
    const name = String(c?.name ?? "").trim();
    const x = name ? cleanCategory({ ...c, name }) : null;
    if (!x || seen.has(x.id)) continue;
    seen.add(x.id); clean.push(x);
  }
  raw.categories = { updated_at: nowIso(), items: clean };
}

// ------------------------------------------------------------------ tanggal (lokal, tanpa jam)
const pad = (n) => String(n).padStart(2, "0");
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const nowIso = () => { const d = new Date(); return `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const diffDays = (a, b) => Math.round((a - b) / 86400000);
const weekday = (d) => (d.getDay() + 6) % 7; // 0 = Senin (seperti Python)
function isoWeek(d) {
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - weekday(d)); // Kamis minggu ini
  const firstThu = new Date(t.getFullYear(), 0, 4);
  const week = 1 + Math.round((diffDays(t, firstThu) - 3 + weekday(firstThu)) / 7);
  return [t.getFullYear(), week];
}
export const fmtDate = (d, short = true) => `${d.getDate()} ${short ? MONTHS[d.getMonth()].slice(0, 3) : MONTHS[d.getMonth()]} ${d.getFullYear()}`;
export const fmtDay = (d) => `${WEEKDAYS[weekday(d)].slice(0, 3)}, ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
export const fmtLongToday = (d) => `${WEEKDAYS[weekday(d)]}, ${fmtDate(d, false)}`;

// ------------------------------------------------------------------ uang
/** 8414250 -> "8.414.250" (titik ribuan, tanpa "Rp") — dipakai kolom isian uang. */
export const fmtNum = (v) => Math.trunc(v || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const fmtMoney = (v) => "Rp " + fmtNum(v);
export function fmtMoneyShort(v) {
  v = Math.trunc(v || 0);
  for (const [unit, size] of [["M", 1e9], ["jt", 1e6], ["rb", 1e3]]) {
    if (v >= size) {
      const n = Math.round((v / size) * 10) / 10;
      return `Rp ${String(n).replace(".", ",")} ${unit}`;
    }
  }
  return `Rp ${v}`;
}
export const parseMoney = (t) => { const d = String(t ?? "").replace(/\D/g, ""); return d ? parseInt(d, 10) : 0; };

// ------------------------------------------------------------------ pekerjaan
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, "0")).join("");
export function newTask(title) {
  return {
    title, id: newId(), kind: "once", recurrence: "daily", recur_day: 0, recur_days: [], done_days: [], deadline: null, deadline_time: null,
    priority: "none", notes: "", paths: [], subtasks: [], done: false, done_at: null, last_done_period: null,
    start_date: null, end_date: null,
    history: [], created_at: nowIso(), category: DEFAULT_CATEGORY, location: "", contact: "", owner: "", payment: "none",
    fee: 0, deduct: 0, deduct_note: "", dp: 0, dp_at: null, paid_at: null, revisions: [], status: "normal", status_note: "",
    status_at: null, postponed_until: null, updated_at: null,
  };
}
export const isRoutine = (t) => t.kind === "routine";
export const isCancelled = (t) => t.status === "cancelled";

export function periodKey(t, today) {
  if (t.recurrence === "weekly") { const [y, w] = isoWeek(today); return `${y}-W${pad(w)}`; }
  if (t.recurrence === "monthly") return `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  return iso(today);
}
const toInt = (v) => (typeof v === "boolean" || v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Math.trunc(Number(v)));
const uniqSorted = (a) => [...new Set(a)].sort((x, y) => x - y);
/** Hari (mingguan: 0=Senin..6) atau tanggal (bulanan: 1..31) jadwal, terurut. Harian: kosong. */
export function scheduleDays(t) {
  const list = (t.recur_days || []).map(toInt).filter((n) => n !== null);
  if (t.recurrence === "weekly") {
    const d = list.filter((n) => n >= 0 && n <= 6);
    return d.length ? uniqSorted(d) : [Math.max(0, Math.min(6, toInt(t.recur_day) || 0))];
  }
  if (t.recurrence === "monthly") {
    const d = list.filter((n) => n >= 1 && n <= 31);
    return d.length ? uniqSorted(d) : [Math.max(1, Math.min(31, toInt(t.recur_day) || 1))];
  }
  return [];
}
/** Tanggal-tanggal jadwal pada periode berjalan (terurut). */
export function occurrences(t, today) {
  if (t.recurrence === "weekly") { const monday = addDays(today, -weekday(today)); return scheduleDays(t).map((d) => addDays(monday, d)); }
  if (t.recurrence === "monthly") {
    const last = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    return uniqSorted(scheduleDays(t).map((d) => Math.min(last, d))).map((d) => new Date(today.getFullYear(), today.getMonth(), d));
  }
  return [today];
}
/** Jadwal yang sedang berlaku: yang terakhir sampai hari ini; sebelum jadwal pertama periode → jadwal pertama
 *  (tampil lebih awal). Jadwal lebih lama yang terlewat tidak ditagih lagi. */
export function currentOccurrence(t, today) {
  const occ = occurrences(t, today), past = occ.filter((d) => d <= today);
  return past.length ? past[past.length - 1] : occ[0];
}
/** Jadwal berlaku yang belum dikerjakan (kosong bila sudah; aktif lagi di jadwal berikutnya). */
export function openOccurrences(t, today) {
  if (t.last_done_period === periodKey(t, today)) return [];
  const cur = currentOccurrence(t, today);
  return (t.done_days || []).includes(iso(cur)) ? [] : [cur];
}
/** Jadwal checklist (tanggal sub pekerjaan): [terlewat & belum dicentang, berikutnya] — null bila tidak ada (sama dengan sub_schedule). */
export function subSchedule(t, today) {
  const subs = (t.subtasks || []).filter(isScheduled);
  if (!subs.length) return null;
  const late = []; let nxt = null;
  for (const s of subs) for (const it of subItems(s, today)) {
    if (it.done) continue;
    const d = parseDate(it.key), x = { ...it, date: d, sub: s.title };
    if (d < today) late.push(x);
    else if (!nxt || d < nxt.date) nxt = x;
  }
  late.sort((a, b) => a.date - b.date);
  return [late, nxt];
}
/** Checklist yang belum dicentang & menghalangi Selesai (sama dengan unchecked_for_completion). */
export function uncheckedForCompletion(t, today) {
  const out = [], key = iso(today);
  for (const s of t.subtasks || []) {
    if (isScheduled(s)) {
      const left = subItems(s, today).filter((it) => !it.done && (!isRoutine(t) || it.key <= key));
      if (left.length) out.push(`${s.title} (${left.length} tanggal)`);
    } else if (!s.done && !isRoutine(t)) out.push(s.title);
  }
  return out;
}
export function dueDate(t, today) {
  const sch = subSchedule(t, today);
  if (sch) {
    const [late, nxt] = sch;
    if (late.length) return late[0].date;
    if (nxt) return nxt.date;
    return isRoutine(t) ? null : parseDate(t.deadline);
  }
  if (!isRoutine(t)) return parseDate(t.deadline);
  return currentOccurrence(t, today);
}
/** Kapan rutin ini dikerjakan: jadwal berlaku bila belum selesai, jika sudah → jadwal berikutnya. */
export function nextDate(t, today) {
  if (!isRoutine(t)) return null;
  if (openOccurrences(t, today).length) return currentOccurrence(t, today);
  const cur = currentOccurrence(t, today), later = occurrences(t, today).filter((d) => d > cur);
  if (later.length) return later[0];
  if (t.recurrence === "weekly") return addDays(addDays(today, -weekday(today) + 7), scheduleDays(t)[0]);
  if (t.recurrence === "monthly") {
    const y = today.getMonth() === 11 ? today.getFullYear() + 1 : today.getFullYear(), m = (today.getMonth() + 1) % 12;
    return new Date(y, m, Math.min(new Date(y, m + 1, 0).getDate(), scheduleDays(t)[0]));
  }
  return addDays(today, 1);
}
/** [sudah, total] jadwal pada periode berjalan. */
export function periodProgress(t, today) {
  const occ = occurrences(t, today);
  if (t.last_done_period === periodKey(t, today)) return [occ.length, occ.length];
  const done = new Set(t.done_days || []);
  return [occ.filter((d) => done.has(iso(d))).length, occ.length];
}
export function isPostponed(t, today) {
  if (t.status !== "postponed") return false;
  const until = parseDate(t.postponed_until);
  return until === null || until > today;
}
export function isActive(t, today) {
  if (isCancelled(t) || isPostponed(t, today)) return false;
  if (isRoutine(t)) return openOccurrences(t, today).length > 0;
  return !t.done;
}
export const doneThisPeriod = (t, today) => isRoutine(t) && (t.status || "normal") === "normal" && openOccurrences(t, today).length === 0;
export function daysLeft(t, today) { const d = dueDate(t, today); return d === null ? null : diffDays(d, today); }
export function isOverdue(t, today, nowTime = null) {
  const dl = daysLeft(t, today);
  if (dl === null) return false;
  if (dl < 0) return true;
  return dl === 0 && !!t.deadline_time && !!nowTime && nowTime > t.deadline_time;
}
/** Terlambat sungguhan (merah): non-rutin yang lewat deadline; rutin yang terlewat hanya diingatkan lembut. */
export function isLate(t, today) {
  const sch = subSchedule(t, today);
  if (sch && (sch[0].length || sch[1])) return sch[0].length > 0;
  return !isRoutine(t) && isOverdue(t, today);
}
export function dueText(t, today) {
  const d = dueDate(t, today);
  if (d === null) return "";
  const dl = diffDays(d, today), sch = subSchedule(t, today), bySub = !!(sch && (sch[0].length || sch[1]));
  const tm = t.deadline_time && !bySub ? ` ${t.deadline_time}` : "";
  if (bySub && sch[0].length) return sch[0].length > 1 ? `${sch[0].length} jadwal belum dikerjakan` : `Belum dikerjakan: ${sch[0][0].label}`;
  if (dl < 0) return isRoutine(t) ? `Belum dikerjakan ${t.recurrence === "monthly" ? "bulan" : "minggu"} ini` : `Terlambat ${-dl} hari`;
  if (dl === 0) return `Hari ini${tm}`;
  if (dl === 1) return `Besok${tm}`;
  if (dl <= 7) return `${dl} hari lagi`;
  return fmtDate(d);
}
export function scheduleText(t) {
  if (!isRoutine(t)) return "Non-rutin";
  const r = RECURRENCES[t.recurrence] || "", days = scheduleDays(t);
  if (t.recurrence === "weekly") return `Rutin · ${r} (${days.length === 1 ? WEEKDAYS[days[0]] : days.map((d) => WEEKDAYS[d].slice(0, 3)).join(", ")})`;
  if (t.recurrence === "monthly") return `Rutin · ${r} (tgl ${days.join(", ")})`;
  return `Rutin · ${r}`;
}
/** [dicentang, jumlah checkbox]: tiap tanggal jadwal = satu checkbox, sub tanpa tanggal = satu (sama dengan subtask_progress). */
export function subtaskProgress(t) {
  let done = 0, total = 0;
  for (const s of t.subtasks || []) {
    if (isScheduled(s)) { const ds = new Set(subDates(s)); total += ds.size; done += doneDates(s).filter((k) => ds.has(k)).length; }
    else { total += 1; done += s.done ? 1 : 0; }
  }
  return [done, total];
}
/** Harga setelah potongan/pengurangan (pajak, fee) — jumlah yang benar-benar diterima. Sama dengan Task.net. */
export function net(t) { return Math.max(0, (+t.fee || 0) - (+t.deduct || 0)); }

// ------------------------------------------------- transaksi pembayaran (sama dengan Task.payment_list dkk.)
export const FINAL_KINDS = ["Pelunasan", "Lunas"];
/** Transaksi penuntas tagihan: "Pelunasan" / "Lunas" (jenis diketik bebas, jadi tidak peka huruf besar/kecil). */
export const isFinalKind = (k) => { const x = String(k || "").trim().toLowerCase(); return x === "lunas" || x.startsWith("pelunasan"); };
const money = (v) => parseMoney(v);
/** Satu transaksi yang rapi; rusak / tanpa tanggal dibuang (sama dengan _clean_payment). */
export function cleanPayment(x) {
  if (!x || typeof x !== "object") return null;
  const day = typeof x.date === "string" ? x.date.slice(0, 10) : null;
  if (!day || !parseDate(day)) return null;
  const kind = typeof x.kind === "string" && x.kind.trim() ? x.kind.trim() : "Pembayaran";
  const amount = money(x.amount ?? 0), deduct = money(x.deduct ?? 0);
  return { id: typeof x.id === "string" && x.id ? x.id : newId(), kind, date: day, amount, deduct: Math.min(deduct, amount),
    note: typeof x.note === "string" ? x.note.trim() : "" };
}
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);  // stabil: urutan catat dijaga
/** Transaksi pembayaran terurut; data lama (tanpa `payments`) dibaca dari DP/lunas/potongan seperti 2.6.0. */
export function paymentList(t) {
  if (Array.isArray(t.payments)) return t.payments.map(cleanPayment).filter(Boolean).sort(byDate);
  const out = [];
  if (t.payment !== "dp" && t.payment !== "paid") return out;
  const fee = money(t.fee || 0), dp = money(t.dp || 0), n = net(t);
  let dpAmount = 0;
  if (dp > 0 && typeof t.dp_at === "string" && t.dp_at) {
    dpAmount = n ? Math.min(dp, n) : dp;
    out.push({ id: "lama-dp", kind: "DP", date: t.dp_at.slice(0, 10), amount: dpAmount, deduct: 0, note: "" });
  }
  if (t.payment === "paid" && typeof t.paid_at === "string" && t.paid_at) {
    const rest = Math.max(0, fee - dpAmount);
    if (rest) {
      const cut = Math.min(money(t.deduct || 0), rest);
      out.push({ id: "lama-lunas", kind: dpAmount ? "Pelunasan" : "Lunas", date: t.paid_at.slice(0, 10), amount: rest,
        deduct: cut, note: cut ? (t.deduct_note || "") : "" });
    }
  }
  return out;
}
/** Simpan daftar transaksi lalu perbarui status & ringkasan untuk versi lama (sama dengan Task.set_payments). */
export function setPayments(t, items) {
  const clean = items.map(cleanPayment).filter(Boolean).sort(byDate);
  t.payments = clean;
  const final = clean.filter((p) => isFinalKind(p.kind)), early = clean.filter((p) => !isFinalKind(p.kind));
  const gross = clean.reduce((a, p) => a + p.amount, 0), fee = money(t.fee || 0);
  if ((t.payment || "none") !== "none" || clean.length) t.payment = final.length || (fee && gross >= fee) ? "paid" : clean.length ? "dp" : "unpaid";
  t.dp = early.reduce((a, p) => a + p.amount, 0);
  t.dp_at = early.length ? `${early[0].date}T12:00:00` : null;
  const last = t.payment === "paid" && clean.length ? (final.length ? final : clean).at(-1) : null;
  t.paid_at = last ? `${last.date}T12:00:00` : null;
  t.deduct = clean.reduce((a, p) => a + p.deduct, 0);
  t.deduct_note = [...new Set(clean.filter((p) => p.note).map((p) => p.note))].join(", ");
}
export function addPayment(t, kind, day, amount, deduct = 0, note = "") { setPayments(t, [...paymentList(t), { kind, date: day, amount, deduct, note }]); }
export const paidAmount = (t) => paymentList(t).reduce((a, p) => a + p.amount, 0);
export const received = (t) => paymentList(t).reduce((a, p) => a + Math.max(0, p.amount - p.deduct), 0);
export function nextPaymentKind(t) {
  const kinds = paymentList(t).map((p) => p.kind);
  if (!kinds.length) return "DP";
  return `Tahap ${kinds.filter((k) => k.toLowerCase().startsWith("tahap")).length + 1}`;
}
export function remaining(t) {
  if (isCancelled(t) || t.payment === "none" || t.payment === "paid" || !t.payment) return 0;
  if (!Array.isArray(t.payments)) return t.payment === "unpaid" ? net(t) : Math.max(0, net(t) - (money(t.dp || 0)));
  return Math.max(0, money(t.fee || 0) - paidAmount(t));
}
export function matches(t, q) {
  q = (q || "").trim().toLowerCase();
  if (!q) return true;
  const hay = [t.title, t.notes, t.location, t.contact, t.owner, ...(t.subtasks || []).flatMap((s) => [s.title, s.notes]),
    ...(t.revisions || []).map((r) => r.note)];
  return hay.some((h) => (h || "").toLowerCase().includes(q));
}
export function sortKey(t, today) {
  const dl = daysLeft(t, today), p = PRIORITY_ORDER.indexOf(t.priority);
  return [dl !== null && dl < 0 ? 0 : 1, p < 0 ? 9 : p, dl === null ? 10000 : dl, (t.title || "").toLowerCase()];
}
export function cmpKey(a, b) { for (let i = 0; i < a.length; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; }
export function collectReminders(tasks, today, remindDays = 3) {
  const g = { overdue: [], today: [], upcoming: [] };
  for (const t of tasks) {
    if (!isActive(t, today)) continue;
    const dl = daysLeft(t, today);
    if (dl === null) continue;
    if (dl < 0) g.overdue.push(t); else if (dl === 0) g.today.push(t); else if (dl <= remindDays) g.upcoming.push(t);
  }
  for (const k in g) g[k].sort((a, b) => cmpKey(sortKey(a, today), sortKey(b, today)));
  return g;
}

// ---- aksi (mengubah objek pekerjaan; pemanggil memindah aktif<->arsip lewat Store)
export function complete(t, today) {
  if (isRoutine(t)) {
    const open = openOccurrences(t, today);
    if (open.length) {  // kerjakan jadwal yang sedang berlaku
      t.done_days = [...(t.done_days || []), iso(open[0])].slice(-200);
      t.history = [...(t.history || []), nowIso()].slice(-100);
      const occ = occurrences(t, today);
      if (+open[0] === +occ[occ.length - 1]) t.last_done_period = periodKey(t, today);  // jadwal terakhir → periode beres
    }
    for (const s of t.subtasks || []) if (!isScheduled(s)) s.done = false;  // sub berjadwal mengikuti tanggalnya
  } else { t.done = true; t.done_at = nowIso(); }
}
// --- jadwal sub pekerjaan = tanggal pilihan pengguna (kosong = tunggal) — sama dengan Subtask di models.py
const addDaysD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayDiff = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
const cleanDates = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string" && parseDate(x)))].sort() : []);
export const subDates = (s) => cleanDates(s.dates);
export const isScheduled = (s) => subDates(s).length > 0;
const doneDates = (s) => { const all = new Set(subDates(s)); return cleanDates(s.dates_done).filter((x) => all.has(x)); };
export function subItems(s, today) {
  const done = new Set(doneDates(s)), keys = subDates(s), days = keys.map(parseDate), unit = scheduleUnit(days);
  return keys.map((iso, i) => {
    const d = days[i], year = d.getFullYear() !== today.getFullYear() ? ` ${d.getFullYear()}` : "";
    const label = unit ? `${unit} ${i + 1} - ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}${year}` : fmtDay(d) + year;  // mis. "M 1 - 6 Nov"
    return { key: iso, label, done: done.has(iso), late: d < today && !done.has(iso), today: +d === +today };
  });
}
/** Judul urutan tanggal jadwal: H (harian), M (mingguan), B (bulanan) menurut median jarak; 1 tanggal = tanpa judul (sama dengan schedule_unit). */
export function scheduleUnit(days) {
  if (days.length < 2) return "";
  const gaps = days.slice(1).map((d, i) => Math.round((d - days[i]) / 86400000)).sort((a, b) => a - b);
  const g = gaps[Math.floor(gaps.length / 2)];
  return g <= 2 ? "H" : g <= 20 ? "M" : "B";
}
export function subFocus(s, today) {
  const items = subItems(s, today), t = iso(today);
  return (items.find((i) => !i.done && i.key >= t) || items[items.length - 1] || {}).key ?? null;
}
export const subScheduleText = (s) => (isScheduled(s) ? `${doneDates(s).length}/${subDates(s).length} tanggal` : "");
export const subDone = (s) => (isScheduled(s) ? doneDates(s).length === subDates(s).length : !!s.done);
export function setSubDates(s, dates) {
  s.dates = cleanDates(dates);
  const all = new Set(s.dates);
  s.dates_done = cleanDates(s.dates_done).filter((x) => all.has(x));
  s.done = subDone(s);
}
export function setSubDateDone(s, key, on) {
  if (!subDates(s).includes(key)) return;
  const have = new Set(doneDates(s));
  if (on) have.add(key); else have.delete(key);
  s.dates_done = [...have].sort();
  s.done = subDone(s);
}
export function setSubAll(s, on) { s.dates_done = on ? subDates(s) : []; s.done = subDone(s); }
/** Isi jadwal otomatis (sama dengan generate_dates): "weekly" n = hari (0=Senin), "monthly" n = tanggal. */
export function generateDates(kind, n, win, today) {
  const out = [];
  if (kind === "weekly") {
    const [start, end] = win || [today, addDaysD(today, 7 * 12 - 1)];
    let d = addDaysD(start, (((n - ((start.getDay() + 6) % 7)) % 7) + 7) % 7);
    while (d <= end && out.length < 156) { out.push(iso(d)); d = addDaysD(d, 7); }
  } else {
    const [start, end] = win || [today, new Date(today.getFullYear() + 1, today.getMonth(), 1)];
    let y = start.getFullYear(), m = start.getMonth();
    while ((y < end.getFullYear() || (y === end.getFullYear() && m <= end.getMonth())) && out.length < 60) {
      const d = new Date(y, m, Math.min(n, new Date(y, m + 1, 0).getDate()));
      if (d >= start && d <= end) out.push(iso(d));
      m++; if (m > 11) { m = 0; y++; }
    }
  }
  return out;
}
/** Durasi project [mulai, selesai] (sama dengan Task.project_window); null = belum diatur. */
export function projectWindow(t, today = new Date()) {
  let start = t.start_date ? parseDate(t.start_date) : null, end = t.end_date ? parseDate(t.end_date) : null;
  if (!end && !isRoutine(t) && t.deadline) end = parseDate(t.deadline);
  if (!start && !end) return null;
  if (!start) start = (t.created_at && parseDate(t.created_at.slice(0, 10))) || new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!end) end = addDaysD(start, 363);
  if (end < start) [start, end] = [end, start];
  const cap = addDaysD(start, 366 * 5);
  return [start, end > cap ? cap : end];
}
export function durationText(t, today = new Date()) {
  const w = projectWindow(t, today);
  return w ? `${fmtDate(w[0])} – ${fmtDate(w[1])} · ${Math.ceil((dayDiff(w[0], w[1]) + 1) / 7)} minggu` : "";
}
/** Butir yang ditampilkan: sekitar tanggal terdekat saja bila daftar panjang (all=true: semuanya); hidden = jumlah tersembunyi. */
export function visibleItems(items, curKey, all = false) {
  if (all || items.length <= 8) return { shown: items, hidden: 0 };
  const ci = Math.max(0, items.findIndex((i) => i.key === curKey)), lo = Math.max(0, Math.min(ci - 2, items.length - 6)), shown = items.slice(lo, lo + 6);
  return { shown, hidden: items.length - shown.length };
}
/** Ubah jadwal rutin tanpa merusak status "sudah dikerjakan" periode berjalan (sama dengan Task.set_schedule). */
export function setSchedule(t, recurrence, days, today) {
  if (isRoutine(t) && t.last_done_period === periodKey(t, today)) {  // data lama: selesai per periode
    const have = new Set(t.done_days || []);
    t.done_days = [...(t.done_days || []), ...occurrences(t, today).map(iso).filter((d) => !have.has(d))].slice(-200);
  }
  t.recurrence = recurrence;
  t.recur_days = uniqSorted(days.map(Number));
  t.recur_day = t.recur_days.length ? t.recur_days[0] : 0;
  t.last_done_period = null;
  if (isRoutine(t)) {
    const occ = occurrences(t, today);
    if (+currentOccurrence(t, today) === +occ[occ.length - 1] && openOccurrences(t, today).length === 0) t.last_done_period = periodKey(t, today);
  }
}
function reopenPeriod(t, today) {
  t.last_done_period = null;
  const dd = t.done_days || [], last = dd.length ? parseDate(dd[dd.length - 1]) : null;
  if (last && periodKey(t, last) === periodKey(t, today)) dd.pop();
}
export function restore(t, today = new Date()) {
  if (isRoutine(t)) { reopenPeriod(t, today); (t.history || []).pop(); }
  else { t.done = false; t.done_at = null; }
}
export function postpone(t, until, note = "") { Object.assign(t, { status: "postponed", postponed_until: until, status_note: note.trim(), status_at: nowIso() }); }
export function cancel(t, note = "") { Object.assign(t, { status: "cancelled", postponed_until: null, status_note: note.trim(), status_at: nowIso() }); }
export function resume(t) { Object.assign(t, { status: "normal", postponed_until: null, status_note: "", status_at: null }); }
/** Setiap uang masuk = setiap transaksi pembayaran pada tanggalnya, setelah potongannya — sama dengan
 *  report.receipts (PC). */
export function receipts(tasks) {
  const out = [];
  for (const t of tasks) {
    if ((t.payment || "none") === "none") continue;
    for (const p of paymentList(t)) {
      const day = parseDate(p.date);
      if (day) out.push({ day, task: t, kind: p.kind, amount: Math.max(0, p.amount - p.deduct), gross: p.amount, deduct: p.deduct, note: p.note });
    }
  }
  return out.sort((a, b) => a.day - b.day || a.task.title.toLowerCase().localeCompare(b.task.title.toLowerCase()));
}
/** Uang masuk per bulan pada `year` (12 angka) — sama dengan report.monthly_totals (dipakai grafik Beranda). */
export function monthlyTotals(tasks, year) {
  const out = Array(12).fill(0);
  for (const r of receipts(tasks)) if (r.day.getFullYear() === year) out[r.day.getMonth()] += r.amount;
  return out;
}
/** Salin project: isi sama, sebagai pekerjaan baru (belum dicentang/selesai/dibayar) — sama dengan Task.duplicate.
 *  Owner ikut tersalin (ciri pekerjaan); transaksi pembayaran & potongannya tidak. */
export function duplicateTask(t) {
  const c = structuredClone(t);
  Object.assign(c, { id: newId(), title: `${t.title} (salinan)`, created_at: nowIso(), updated_at: null,
    done: false, done_at: null, done_days: [], last_done_period: null, history: [], revisions: [],
    status: "normal", postponed_until: null, status_note: "", status_at: null,
    payment: (t.payment || "none") === "none" ? "none" : "unpaid", dp: 0, dp_at: null, paid_at: null,
    deduct: 0, deduct_note: "", payments: [] });
  c.subtasks = (c.subtasks || []).map((s) => ({ ...s, id: newId(), done: false, dates_done: [] }));
  return c;
}
export function setPayment(t, status) {
  status = status in PAYMENTS ? status : "none";
  if (status === t.payment) return;
  t.payment = status;
  t.paid_at = status === "paid" ? nowIso() : null;
  if (status === "dp") t.dp_at = t.dp_at || nowIso();
  else if (status === "none" || status === "unpaid") t.dp_at = null;
}
export function addRevision(t, note, deadline = null, today = new Date()) {
  t.revisions = [...(t.revisions || []), { at: nowIso(), note: note.trim(), deadline }];
  if (isRoutine(t)) reopenPeriod(t, today);
  else { t.done = false; t.done_at = null; if (deadline) t.deadline = deadline; }
}

// ------------------------------------------------------------------ penggabungan (sama dengan sync.py)
function items(raw) {
  const out = new Map();
  for (const section of ["tasks", "archive"]) for (const t of raw[section] || []) if (t && t.id) out.set(t.id, [section, t]);
  return out;
}
const ts = (t) => t.updated_at || t.created_at || "";
export function merge(local, remote) {
  const deleted = { ...(remote.deleted || {}) };
  for (const [k, v] of Object.entries(local.deleted || {})) if (v > (deleted[k] || "")) deleted[k] = v;
  const mine = items(local), theirs = items(remote), chosen = new Map();
  for (const tid of new Set([...mine.keys(), ...theirs.keys()])) {
    const a = mine.get(tid), b = theirs.get(tid);
    const pick = a && b ? (ts(b[1]) > ts(a[1]) ? b : a) : (a || b);
    if (tid in deleted && deleted[tid] >= ts(pick[1])) continue;
    chosen.set(tid, pick);
  }
  for (const tid of chosen.keys()) delete deleted[tid];
  const merged = {};
  for (const [k, v] of Object.entries(remote)) if (!["tasks", "archive", "deleted", "settings"].includes(k)) merged[k] = v;
  for (const [k, v] of Object.entries(local)) if (!["tasks", "archive", "deleted"].includes(k)) merged[k] = v;
  const order = [...mine.keys(), ...[...theirs.keys()].filter((t) => !mine.has(t))];
  merged.tasks = order.filter((i) => chosen.has(i) && chosen.get(i)[0] === "tasks").map((i) => chosen.get(i)[1]);
  merged.archive = order.filter((i) => chosen.has(i) && chosen.get(i)[0] === "archive").map((i) => chosen.get(i)[1])
    .sort((x, y) => ((y.done_at || "") > (x.done_at || "") ? 1 : (y.done_at || "") < (x.done_at || "") ? -1 : 0));
  merged.deleted = deleted;
  // kategori pekerjaan (beserta template): seluruh daftar mengikuti yang terakhir diubah (seri: lokal)
  const cands = [local.categories, remote.categories].filter((t) => t && typeof t === "object" && !Array.isArray(t));
  delete merged.categories;
  if (cands.length) merged.categories = cands.length === 2 && (cands[1].updated_at || "") > (cands[0].updated_at || "") ? cands[1] : cands[0];
  return merged;
}

// ------------------------------------------------------------------ penyimpanan dokumen (aktif/arsip)
const stable = (v) => Array.isArray(v) ? `[${v.map(stable).join(",")}]`
  : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}`
  : JSON.stringify(v ?? null);
const fingerprint = (t) => { const c = { ...t }; delete c.updated_at; return stable(c); };

const bumpIso = (s) => { const d = new Date(new Date(s).getTime() + 1000); const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };

export class Doc {
  constructor(raw) { this.load(raw || { version: 2, settings: {}, tasks: [], archive: [], deleted: {} }); }
  load(raw) {
    this.raw = raw;
    raw.tasks ??= []; raw.archive ??= []; raw.deleted ??= {}; raw.settings ??= {};
    this.prints = new Map([...raw.tasks, ...raw.archive].map((t) => [t.id, fingerprint(t)]));
  }
  get all() { return [...this.raw.tasks, ...this.raw.archive]; }
  get(id) { return this.all.find((t) => t.id === id) || null; }
  isArchived(t) { return this.raw.archive.includes(t); }
  /** Isi updated_at pada pekerjaan yang berubah (sama dengan Store._stamp_changes). */
  stamp() {
    const now = nowIso();
    for (const t of this.all) {
      const fp = fingerprint(t);
      if (this.prints.get(t.id) !== fp) {
        // Selalu lebih baru dari versi yang sedang diubah, walau jam perangkat lain lebih maju.
        t.updated_at = (t.updated_at || "") >= now ? bumpIso(t.updated_at) : now;
        this.prints.set(t.id, fp);
      }
    }
  }
  add(t) { this.raw.tasks.push(t); }
  remove(id) {
    this.raw.tasks = this.raw.tasks.filter((t) => t.id !== id);
    this.raw.archive = this.raw.archive.filter((t) => t.id !== id);
    this.raw.deleted[id] = nowIso();
  }
  toArchive(t) { if (!this.isArchived(t)) { this.raw.tasks = this.raw.tasks.filter((x) => x !== t); this.raw.archive.unshift(t); } }
  toActive(t) { if (this.isArchived(t)) { this.raw.archive = this.raw.archive.filter((x) => x !== t); this.raw.tasks.push(t); } }
  complete(t, today) { complete(t, today); if (!isRoutine(t)) this.toArchive(t); }
  restore(t) { restore(t); this.toActive(t); }
  cancel(t, note) { cancel(t, note); this.toArchive(t); }
  resume(t) { resume(t); if (isRoutine(t) || !t.done) this.toActive(t); }
  revise(t, note, deadline) { addRevision(t, note, deadline); this.toActive(t); }
  unpaid() { return this.all.filter((t) => (t.payment === "unpaid" || t.payment === "dp") && !isCancelled(t)); }
}

/** Isi pekerjaan & nisan sama? (abaikan pengaturan/urutan) — sama dengan sync.same_content. */
export function sameContent(a, b) {
  const key = (raw) => {
    const m = {};
    for (const [tid, [sec, t]] of items(raw)) m[tid] = [sec, t.updated_at ?? null];
    const tpl = raw.categories && typeof raw.categories === "object" && !Array.isArray(raw.categories) ? raw.categories.updated_at ?? null : null;
    return JSON.stringify([Object.keys(m).sort().map((k) => [k, m[k]]), Object.entries(raw.deleted || {}).sort(), tpl]);
  };
  return key(a) === key(b);
}

// Lokasi data bersama di Google Drive (aplikasi Windows memakai nama yang sama).
export const DRIVE_FOLDER = "Task Manager";
export const DRIVE_FILE = "tasks.json";
