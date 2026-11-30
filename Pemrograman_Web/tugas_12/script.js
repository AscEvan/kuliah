"use strict";

/* =============================================================
   MODUL 12 — AUTENTIKASI CLIENT-SIDE : script.js
   Melanjutkan Modul 11 dengan tambahan:
     - Profil pengguna (/auth/me): foto, nama, dan email di header (Poin 2)
     - Sembunyikan form tambah artikel & tombol Hapus artikel jika belum login (Poin 3)
     - Hitung mundur masa berlaku token (<info-sesi>) dari klaim exp (Poin 4)
   ============================================================= */

const BASE = "https://jsonplaceholder.typicode.com";
const $ = (s) => document.querySelector(s);

class HttpError extends Error {
  constructor(status) { super("Status: " + status); this.status = status; }
}

function pesanDariStatus(status) {
  if (!status) return "Tidak dapat terhubung ke server, periksa koneksi internet.";
  if (status === 404) return "Data tidak ditemukan di server.";
  if (status === 400) return "Data yang dikirim tidak valid.";
  if (status >= 500) return "Server sedang bermasalah, coba lagi nanti.";
  return "Terjadi kesalahan tidak terduga.";
}

async function request(path, opsi) {
  const res = await fetch(BASE + path, opsi);
  if (!res.ok) throw new HttpError(res.status);
  return res;
}

function baca(key, bawaan) {
  try { return JSON.parse(localStorage.getItem(key)) ?? bawaan; }
  catch { return bawaan; }
}
const tulis = (key, nilai) => localStorage.setItem(key, JSON.stringify(nilai));

/* === Tema & Aside === */
const toggleTema = () => $("tombol-tema")?.toggle();
const aside = $("aside");
const btnAside = $("#btn-toggle-aside");
function setAside(hidden) {
  aside?.classList.toggle("tersembunyi", hidden);
  if (btnAside) btnAside.textContent = hidden ? "Tampilkan Aside" : "Sembunyikan Aside";
  localStorage.setItem("asideTersembunyi", String(hidden));
}
btnAside?.addEventListener("click", () => setAside(!aside.classList.contains("tersembunyi")));
setAside(localStorage.getItem("asideTersembunyi") === "true");

/* === Autentikasi, Profil /auth/me, UX Otorisasi & Hitung Mundur Sesi === */
const salamEl = $("salam-pengguna");
const fotoProfil = $("#foto-profil");
const emailProfil = $("#email-profil");
const infoSesi = $("#info-sesi");
const btnMasuk = $("#btn-masuk");
const btnLogout = $("#btn-logout");
const formArtikel = $("#form-artikel");

async function muatProfilPengguna() {
  try {
    const res = await fetchAman(`${API}/auth/me`);
    if (!res.ok) throw new Error("Status: " + res.status);
    const user = await res.json();
    salamEl?.setAttribute("nama", user.firstName);
    if (emailProfil) emailProfil.textContent = user.email ?? "";
    if (fotoProfil && user.image) {
      fotoProfil.src = user.image;
      fotoProfil.classList.remove("tersembunyi");
    }
  } catch (error) {
    console.error("Gagal memuat profil pengguna:", error);
  }
}

function aturTampilanAutentikasi() {
  const masuk = sudahLogin();
  document.body.classList.toggle("belum-login", !masuk);
  formArtikel?.classList.toggle("tersembunyi", !masuk);
  btnLogout?.classList.toggle("tersembunyi", !masuk);
  btnMasuk?.classList.toggle("tersembunyi", masuk);

  if (!masuk) {
    salamEl?.setAttribute("nama", "Pengunjung");
    if (emailProfil) emailProfil.textContent = "";
    fotoProfil?.classList.add("tersembunyi");
    infoSesi?.classList.add("tersembunyi");
    return;
  }

  muatProfilPengguna();

  if (infoSesi) {
    const data = bacaToken(ambilToken() || "");
    if (data?.exp) {
      infoSesi.classList.remove("tersembunyi");
      infoSesi.setAttribute("exp", data.exp);
    } else {
      infoSesi.classList.add("tersembunyi");
    }
  }
}

btnLogout?.addEventListener("click", logout);
infoSesi?.addEventListener("sesi-habis", () => {
  hapusToken();
  location.replace("login.html?sesi=habis");
});

/* === Artikel, Like (localStorage), Tambah & Hapus Artikel === */
const LLIKE = "like";
const ambilLike = () => baca(LLIKE, {});
const simpanLike = (obj) => tulis(LLIKE, obj);
const wadahArtikel = $("#daftar-artikel");

function pulihkanLike() {
  const like = ambilLike();
  wadahArtikel?.querySelectorAll("kartu-artikel").forEach((kartu) => {
    const tersimpan = like[kartu.dataset.id];
    if (tersimpan) kartu.setAttribute("like", tersimpan);
  });
}

wadahArtikel?.addEventListener("suka", (e) => {
  const kartu = e.target;
  const like = ambilLike();
  like[kartu.dataset.id] = e.detail.jumlah;
  simpanLike(like);
});

wadahArtikel?.addEventListener("hapus-artikel", (e) => {
  if (!sudahLogin()) return; // Poin 3: pengunjung belum login tidak bisa menghapus
  const kartu = e.target;
  const like = ambilLike();
  delete like[kartu.dataset.id];
  simpanLike(like);
  kartu.remove();
});

wadahArtikel?.addEventListener("artikel-dimuat", pulihkanLike);
pulihkanLike();

formArtikel?.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!sudahLogin()) return;
  const judul = $("#input-judul-artikel").value.trim();
  const isi = $("#input-isi-artikel").value.trim();
  const err = $("#error-form-artikel");
  if (!judul || !isi) {
    err.textContent = "Judul dan isi artikel wajib diisi.";
    return;
  }
  err.textContent = "";
  const kartu = buatKartu({ id: Date.now(), title: judul, body: isi });
  wadahArtikel.prepend(kartu);
  formArtikel.reset();
});

/* === Penulis dari API === */
async function muatPenulis() {
  try {
    const u = await (await request("/users/1")).json();
    $("#nama-penulis").textContent = u.name;
    $("#email-penulis").textContent = u.email;
  } catch (e) {
    $("#nama-penulis").textContent = "-";
    $("#email-penulis").textContent = "-";
    console.error(e);
  }
}

/* === Portofolio (lokal) === */
const PKEY = "portofolio";
let portofolio = baca(PKEY, []);
const daftarPorto = $("#daftar-portofolio");

function renderPortofolio() {
  daftarPorto.replaceChildren();
  portofolio.forEach((p) => {
    const art = document.createElement("article");
    art.dataset.id = p.id;
    const h3 = document.createElement("h3"); h3.textContent = p.judul;
    const isi = document.createElement("p"); isi.textContent = p.isi;
    const btn = document.createElement("button");
    btn.textContent = "Hapus"; btn.className = "btn-hapus-porto";
    art.append(h3, isi, btn);
    daftarPorto.append(art);
  });
}

$("#form-portofolio").addEventListener("submit", (e) => {
  e.preventDefault();
  const judul = $("#input-judul").value.trim();
  const isi = $("#input-isi").value.trim();
  const err = $("#error-portofolio");
  if (!judul || !isi) { err.textContent = "Nama dan deskripsi portofolio wajib diisi."; return; }
  err.textContent = "";
  portofolio.push({ id: Date.now(), judul, isi });
  tulis(PKEY, portofolio);
  renderPortofolio();
  e.target.reset();
});

daftarPorto.addEventListener("click", (e) => {
  if (!e.target.classList.contains("btn-hapus-porto")) return;
  const id = Number(e.target.closest("article").dataset.id);
  portofolio = portofolio.filter((p) => p.id !== id);
  tulis(PKEY, portofolio);
  renderPortofolio();
});

/* === Komentar (Shadow DOM Slot + POST, PATCH, DELETE) === */
const daftarKomentar = $("#daftar-komentar");
const loadKomentar = $("#loading-komentar");
const errKomentar = $("#error-komentar");
const formKomentar = $("#form-komentar");
const inputKomentar = $("#input-komentar");
const pesanError = $("#pesan-error");
const btnKirim = $("#btn-kirim");
const btnBatal = $("#btn-batal");

const LKEY = "komentarLokal";
const CKEY = "koreksiApi";
let apiKomentar = [];
let lokal = baca(LKEY, []);
let koreksi = baca(CKEY, { hapus: [], edit: {} });
let editKey = null;

const idUntukPatch = (id) => (Number(id) > 500 ? 1 : id);

function semuaKomentar() {
  const dariApi = apiKomentar
    .filter((c) => !koreksi.hapus.includes(c.id))
    .map((c) => ({
      key: "api-" + c.id,
      sumber: "api",
      serverId: c.id,
      nama: c.name,
      isi: koreksi.edit[c.id] ?? c.body,
      waktu: "Komentar dari API",
    }));
  const dariLokal = lokal.map((k) => ({ ...k, sumber: "lokal", nama: "" }));
  return [...dariApi, ...dariLokal];
}

function buatKomentar(k) {
  const el = document.createElement("kartu-komentar");
  el.dataset.key = k.key;
  el.dataset.id = k.serverId;
  const nama = document.createElement("strong"); nama.slot = "nama"; nama.textContent = k.nama || "Pengunjung";
  const pesan = document.createElement("span"); pesan.textContent = k.isi;
  const waktu = document.createElement("small"); waktu.slot = "waktu"; waktu.textContent = k.waktu;
  el.append(nama, pesan, waktu);
  return el;
}

function renderKomentar() {
  daftarKomentar.replaceChildren();
  const data = semuaKomentar();
  if (data.length === 0) {
    const kosong = document.createElement("p");
    kosong.textContent = "Belum ada komentar.";
    daftarKomentar.append(kosong);
    return;
  }
  data.forEach((k) => daftarKomentar.append(buatKomentar(k)));
}

async function muatKomentar() {
  loadKomentar.classList.remove("tersembunyi");
  errKomentar.classList.add("tersembunyi");
  try {
    apiKomentar = await (await request("/posts/1/comments")).json();
  } catch (e) {
    errKomentar.textContent = "Gagal memuat komentar. " + pesanDariStatus(e.status);
    errKomentar.classList.remove("tersembunyi");
  } finally {
    loadKomentar.classList.add("tersembunyi");
    renderKomentar();
  }
}

const kirimKomentarKeServer = async (nama, pesan) =>
  (await request("/comments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nama, body: pesan, postId: 1 }),
  })).json();

const perbaruiKomentarKeServer = async (id, pesan) =>
  (await request(`/comments/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ body: pesan }),
  })).json();

const hapusKomentarDariServer = (id) => request(`/comments/${id}`, { method: "DELETE" });

const labelKirim = () => (editKey ? "Simpan Perubahan" : "Kirim");

function masukModeEdit(k) {
  editKey = k.key;
  inputKomentar.value = k.isi;
  pesanError.textContent = "";
  btnKirim.textContent = labelKirim();
  btnBatal.classList.remove("tersembunyi");
  inputKomentar.focus();
}

function keluarModeEdit() {
  editKey = null;
  inputKomentar.value = "";
  sessionStorage.removeItem("draftKomentar");
  btnKirim.textContent = labelKirim();
  btnBatal.classList.add("tersembunyi");
}

btnBatal.addEventListener("click", () => { pesanError.textContent = ""; keluarModeEdit(); });

formKomentar.addEventListener("submit", async (e) => {
  e.preventDefault();
  const teks = inputKomentar.value.trim();
  if (teks.length < 5) { pesanError.textContent = "Komentar minimal 5 karakter."; return; }
  pesanError.textContent = "";
  errKomentar.classList.add("tersembunyi");

  btnKirim.disabled = true; btnBatal.disabled = true;
  btnKirim.classList.add("loading"); btnKirim.textContent = "Mengirim...";

  try {
    if (editKey) {
      const k = semuaKomentar().find((x) => x.key === editKey);
      if (!k) throw new Error("Komentar tidak ada.");
      const hasil = await perbaruiKomentarKeServer(idUntukPatch(k.serverId), teks);
      const isiBaru = hasil.body ?? teks;
      if (k.sumber === "api") { koreksi.edit[k.serverId] = isiBaru; tulis(CKEY, koreksi); }
      else {
        const item = lokal.find((x) => x.key === k.key);
        item.isi = isiBaru; item.waktu = new Date().toLocaleString("id-ID") + " (diedit)";
        tulis(LKEY, lokal);
      }
    } else {
      const hasil = await kirimKomentarKeServer("Pengunjung", teks);
      lokal.push({
        key: `lokal-${hasil.id}-${Date.now()}`,
        serverId: hasil.id,
        isi: hasil.body,
        waktu: new Date().toLocaleString("id-ID"),
      });
      tulis(LKEY, lokal);
    }
    keluarModeEdit();
    renderKomentar();
  } catch (error) {
    pesanError.textContent = error instanceof HttpError ? pesanDariStatus(error.status) : pesanDariStatus(null);
  } finally {
    btnKirim.disabled = false; btnBatal.disabled = false;
    btnKirim.classList.remove("loading"); btnKirim.textContent = labelKirim();
  }
});

const cariKomentar = (e) => semuaKomentar().find((x) => x.key === e.detail.key);

daftarKomentar.addEventListener("edit-komentar", (e) => {
  const k = cariKomentar(e);
  if (k) masukModeEdit(k);
});

daftarKomentar.addEventListener("hapus-komentar", async (e) => {
  const k = cariKomentar(e);
  if (!k || !confirm("Hapus komentar ini?")) return;
  const kartu = e.target;
  errKomentar.classList.add("tersembunyi");
  kartu.setSibuk(true, "Menghapus...");

  try {
    await hapusKomentarDariServer(k.serverId);
    if (k.sumber === "api") { koreksi.hapus.push(k.serverId); tulis(CKEY, koreksi); }
    else { lokal = lokal.filter((x) => x.key !== k.key); tulis(LKEY, lokal); }
    if (editKey === k.key) keluarModeEdit();
    renderKomentar();
  } catch (error) {
    errKomentar.textContent = error instanceof HttpError ? pesanDariStatus(error.status) : pesanDariStatus(null);
    errKomentar.classList.remove("tersembunyi");
    kartu.setSibuk(false);
  }
});

$("#btn-hapus-semua").addEventListener("click", () => {
  if (!confirm("Hapus semua komentar lokal?")) return;
  lokal = []; tulis(LKEY, lokal);
  if (editKey?.startsWith("lokal-")) keluarModeEdit();
  renderKomentar();
});

inputKomentar.addEventListener("input", () => sessionStorage.setItem("draftKomentar", inputKomentar.value));
const draft = sessionStorage.getItem("draftKomentar");
if (draft !== null) inputKomentar.value = draft;

$("#btn-reset").addEventListener("click", () => {
  if (confirm("Hapus semua data tersimpan (tema, aside, like, komentar, sesi)?")) {
    localStorage.clear();
    sessionStorage.clear();
    hapusToken();
    location.reload();
  }
});

const btnAtas = $("#btn-atas");
window.addEventListener("scroll", () => btnAtas.classList.toggle("tersembunyi", window.scrollY < 300));
btnAtas.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

document.addEventListener("keydown", (e) => {
  const tag = e.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === "d") toggleTema();
});

/* === Inisialisasi === */
aturTampilanAutentikasi();
renderPortofolio();
muatPenulis();
muatKomentar();
