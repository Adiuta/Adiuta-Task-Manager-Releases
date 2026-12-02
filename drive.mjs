// Google Drive untuk versi HP/web: login Google (Google Identity Services) + baca/tulis
// "Task Manager/tasks.json". Izin hanya `drive.file`: aplikasi hanya melihat file yang ia buat sendiri
// (termasuk yang dibuat aplikasi Windows dari proyek Google yang sama), bukan isi Drive lainnya.
import { DRIVE_FILE, DRIVE_FOLDER } from "./core.mjs";

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

export class DriveError extends Error {}
/** Izin akses (berlaku ±1 jam) habis dan Google hanya mau memberi yang baru lewat ketukan pengguna. */
export class TapNeeded extends DriveError {}

export class Drive {
  constructor(clientId) {
    this.clientId = clientId;
    this.token = null;
    this.expires = 0;
    this.allowPopup = false;  // true hanya selama aksi yang dimulai ketukan (browser memblokir popup lain)
    this.fileId = localStorage.getItem("tm-drive-file") || null;
    // Izin akses disimpan agar membuka ulang aplikasi (yang sering dimatikan HP) tidak perlu login lagi.
    try {
      const saved = JSON.parse(localStorage.getItem("tm-drive-token") || "null");
      if (saved && saved.exp > Date.now()) { this.token = saved.t; this.expires = saved.exp; }
    } catch { /* abaikan */ }
  }
  get hasToken() { return !!this.token && Date.now() < this.expires; }
  get configured() { return !!this.clientId; }

  async _gis() {
    if (window.google?.accounts?.oauth2) return;
    await new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.onload = ok; s.onerror = () => fail(new DriveError("Tidak bisa memuat login Google (periksa internet)."));
      document.head.appendChild(s);
    });
  }

  /** Minta token. interactive=false: coba diam-diam (sudah pernah mengizinkan).
   *
   *  Bila interaktif, Google SELALU diminta menampilkan pilihan akun (prompt 'select_account'; default GIS,
   *  tapi ditulis tegas agar tidak berubah bila GIS mengubah bawaannya) — bukan langsung memakai akun yang
   *  sedang login di peramban. hint hanya menandai akun yang disarankan, bukan mengunci pilihannya. */
  async signIn(interactive = true) {
    if (!this.configured) throw new DriveError("Sinkron Google belum dikonfigurasi untuk aplikasi ini.");
    await this._gis();
    const resp = await new Promise((resolve) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: this.clientId, scope: SCOPE, callback: resolve, error_callback: (e) => resolve({ error: e?.type || "gagal" }),
      });
      client.requestAccessToken({
        prompt: interactive ? "select_account" : "none",
        hint: localStorage.getItem("tm-drive-email") || localStorage.getItem("tm-drive-hint") || undefined,
      });
    });
    if (resp.error) throw new DriveError(interactive ? "Login Google dibatalkan atau gagal." : "Perlu login ulang.");
    this.token = resp.access_token;
    this.expires = Date.now() + (resp.expires_in - 60) * 1000;
    localStorage.setItem("tm-drive-token", JSON.stringify({ t: this.token, exp: this.expires }));
    localStorage.setItem("tm-drive-connected", "1");
    // catat akun yang BENAR-BENAR dipakai (bukan sekadar saran), agar saran berikutnya akurat
    try { localStorage.setItem("tm-drive-email", (await this.about()).user.emailAddress); } catch { /* opsional */ }
  }
  signOut() {
    if (this.token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(this.token, () => {});
    this.token = null; this.fileId = null;
    for (const k of ["tm-drive-connected", "tm-drive-file", "tm-drive-email", "tm-drive-token"]) localStorage.removeItem(k);
  }
  get connected() { return localStorage.getItem("tm-drive-connected") === "1"; }
  get email() { return localStorage.getItem("tm-drive-email") || ""; }

  _dropToken() { this.token = null; this.expires = 0; localStorage.removeItem("tm-drive-token"); }
  async _ensureToken() {
    if (this.hasToken) return;
    if (!this.allowPopup) throw new TapNeeded("Ketuk untuk menyambung lagi ke Google Drive.");
    await this.signIn(true);  // sudah pernah mengizinkan: Google langsung memberi izin baru tanpa ditanya lagi
  }
  async _fetch(url, opts = {}, retry = true) {
    await this._ensureToken();
    const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: `Bearer ${this.token}` } });
    if (r.status === 401 && retry) { this._dropToken(); return this._fetch(url, opts, false); }
    if (!r.ok) throw new DriveError(`Google Drive menolak permintaan (HTTP ${r.status}).`);
    return r;
  }
  async about() { return (await this._fetch(`${API}/about?fields=user(emailAddress)`)).json(); }

  async _find(q) {
    const r = await this._fetch(`${API}/files?q=${encodeURIComponent(q)}&fields=files(id,modifiedTime)&orderBy=modifiedTime desc&pageSize=10&spaces=drive`);
    return (await r.json()).files || [];
  }
  async _folderId() {
    const found = await this._find(`name='${DRIVE_FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
    if (found.length) return found[0].id;
    const r = await this._fetch(`${API}/files?fields=id`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: DRIVE_FOLDER, mimeType: "application/vnd.google-apps.folder" }),
    });
    return (await r.json()).id;
  }
  async _fileId() {
    if (this.fileId) return this.fileId;
    const folder = await this._folderId();
    const found = await this._find(`name='${DRIVE_FILE}' and '${folder}' in parents and trashed=false`);
    this.fileId = found.length ? found[0].id : null;
    if (this.fileId) localStorage.setItem("tm-drive-file", this.fileId);
    return this.fileId;
  }

  /** Data di Drive, atau null bila belum ada. */
  async download() {
    let id = await this._fileId();
    if (!id) return null;
    try {
      return await (await this._fetch(`${API}/files/${id}?alt=media`)).json();
    } catch (e) {
      if (String(e.message).includes("404")) { this.fileId = null; localStorage.removeItem("tm-drive-file"); return this.download(); }
      throw e;
    }
  }
  async upload(raw) {
    const body = JSON.stringify(raw, null, 2);
    const id = await this._fileId();
    if (id) {
      await this._fetch(`${UPLOAD}/files/${id}?uploadType=media`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body });
      return;
    }
    const folder = await this._folderId();
    const boundary = "tm" + Math.random().toString(16).slice(2);
    const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify({ name: DRIVE_FILE, parents: [folder], mimeType: "application/json" }) +
      `\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`;
    const r = await this._fetch(`${UPLOAD}/files?uploadType=multipart&fields=id`, {
      method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body: multipart,
    });
    this.fileId = (await r.json()).id;
    localStorage.setItem("tm-drive-file", this.fileId);
  }
}
