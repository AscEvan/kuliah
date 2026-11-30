"use strict";

/* =============================================================
   MODUL 12 — AUTENTIKASI CLIENT-SIDE : auth.js
   API latihan: DummyJSON (akun uji: emilys / emilyspass)
   ============================================================= */

const API = "https://dummyjson.com";
const KUNCI = "token-blog";

/* Poin 1 ("Ingat saya"): dicentang -> localStorage, tidak -> sessionStorage */
function simpanToken(token, ingat = false) {
  hapusToken();
  (ingat ? localStorage : sessionStorage).setItem(KUNCI, token);
}
function ambilToken() {
  return sessionStorage.getItem(KUNCI) ?? localStorage.getItem(KUNCI);
}
function hapusToken() {
  sessionStorage.removeItem(KUNCI);
  localStorage.removeItem(KUNCI);
}
function sudahLogin() {
  return ambilToken() !== null;
}

/* Membaca payload JWT (Base64URL) untuk informasi tampilan (mis. klaim exp) */
function bacaToken(token) {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload));
  } catch {
    return null;
  }
}

/* Login: POST kredensial ke /auth/login lalu simpan accessToken */
async function login(username, password, ingat = false) {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Login gagal");
  simpanToken(data.accessToken, ingat);
  return data;
}

/* Logout: hapus token dari storage lalu kembali ke halaman login */
function logout() {
  hapusToken();
  location.href = "login.html";
}

/* Penjaga halaman penuh (opsional bila seluruh halaman wajib login) */
function wajibLogin(tujuan = "login.html") {
  if (!sudahLogin()) {
    document.documentElement.style.visibility = "hidden";
    location.replace(tujuan);
    return false;
  }
  return true;
}

/* Fetch dengan header Authorization: Bearer <token> & penanganan 401 */
async function fetchAman(url, opsi = {}) {
  const token = ambilToken();
  if (!token) {
    location.replace("login.html");
    throw new Error("Belum login");
  }
  const res = await fetch(url, {
    ...opsi,
    headers: { ...opsi.headers, Authorization: `Bearer ${token}` },
  });
  if (res.status === 401 || res.status === 403) {
    hapusToken();
    location.replace("login.html?sesi=habis");
    throw new Error("Sesi berakhir");
  }
  return res;
}
