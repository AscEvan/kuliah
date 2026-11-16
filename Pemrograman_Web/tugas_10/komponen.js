"use strict";

/* =============================================================
   MODUL 10 — COMPONENT-BASED UI (Custom Elements)
   Mata Kuliah: Pemrograman Berbasis Web (PROG31W)

   Ditautkan SEBELUM script.js di index.html agar komponen sudah
   terdaftar saat script.js berjalan.

   Komponen:
     <salam-pengguna>  sapaan dari atribut "nama"
     <kartu-artikel>   atribut judul, isi, batas-like; Like & Hapus
     <kartu-komentar>  atribut nama, pesan, waktu; Edit & Hapus
     <tombol-tema>     dark mode + simpan preferensi ke localStorage

   Aturan keamanan: kerangka HTML ditulis tetap, seluruh data
   (pengguna/API) diisi lewat textContent, bukan innerHTML.
   ============================================================= */


/* ---------- <salam-pengguna> ---------- */
class SalamPengguna extends HTMLElement {
  connectedCallback() {
    const nama = this.getAttribute("nama") || "Tamu";
    this.textContent = `Halo, ${nama}! Selamat datang di blog.`;
  }
}
customElements.define("salam-pengguna", SalamPengguna);


/* ---------- <kartu-artikel> ---------- */
class KartuArtikel extends HTMLElement {
  #like = 0; // state like milik tiap kartu, bertahan antar render()

  static get observedAttributes() {
    return ["judul", "isi", "batas-like"];
  }

  connectedCallback() {
    this.render();
  }

  disconnectedCallback() {
    console.log("kartu-artikel dilepas dari halaman");
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  render() {
    // Kerangka tetap; data diisi lewat textContent
    this.innerHTML = `
      <article class="kartu">
        <h3></h3>
        <p></p>
        <button type="button" class="btn-like"></button>
        <button type="button" class="btn-hapus">Hapus</button>
      </article>`;

    this.querySelector("h3").textContent = this.getAttribute("judul") ?? "";
    this.querySelector("p").textContent = this.getAttribute("isi") ?? "";

    // batas-like (opsional): Like dinonaktifkan setelah jumlah tertentu
    const batas = Number(this.getAttribute("batas-like")) || Infinity;
    const tombolLike = this.querySelector(".btn-like");
    const segarkan = () => {
      const penuh = this.#like >= batas;
      tombolLike.textContent = penuh ? `Like penuh (${this.#like})` : `Like (${this.#like})`;
      tombolLike.disabled = penuh;
    };
    tombolLike.addEventListener("click", () => {
      this.#like++;
      segarkan();
    });
    segarkan();

    this.querySelector(".btn-hapus").addEventListener("click", () => this.remove());
  }
}
customElements.define("kartu-artikel", KartuArtikel);


/* ---------- <kartu-komentar> ---------- */
class KartuKomentar extends HTMLElement {
  static get observedAttributes() {
    return ["nama", "pesan", "waktu"];
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  render() {
    this.innerHTML = `
      <div class="komentar">
        <p><strong class="nama"></strong><span class="pesan"></span></p>
        <small></small><br>
        <button type="button" class="btn-edit">Edit</button>
        <button type="button" class="btn-hapus">Hapus</button>
      </div>`;

    const nama = this.getAttribute("nama");
    this.querySelector(".nama").textContent = nama ? `${nama}: ` : "";
    this.querySelector(".pesan").textContent = this.getAttribute("pesan") ?? "";
    this.querySelector("small").textContent = this.getAttribute("waktu") ?? "";

    // Komponen hanya melapor lewat event; operasi API/storage ditangani script.js
    const lapor = (jenis) =>
      this.dispatchEvent(new CustomEvent(jenis, { bubbles: true, detail: { key: this.dataset.key } }));
    this.querySelector(".btn-edit").addEventListener("click", () => lapor("komentar-edit"));
    this.querySelector(".btn-hapus").addEventListener("click", () => lapor("komentar-hapus"));
  }

  /* Dipakai script.js untuk mengubah keadaan tombol selama request */
  setSibuk(sibuk, teksHapus = "Hapus") {
    this.querySelectorAll("button").forEach((b) => (b.disabled = sibuk));
    const hapus = this.querySelector(".btn-hapus");
    if (hapus) {
      hapus.classList.toggle("loading", sibuk && teksHapus !== "Hapus");
      hapus.textContent = teksHapus;
    }
  }
}
customElements.define("kartu-komentar", KartuKomentar);


/* ---------- <tombol-tema> ---------- */
class TombolTema extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<button type="button" class="btn-tema"></button>`;
    this.tombol = this.querySelector("button");
    this.terapkan(localStorage.getItem("tema") === "dark"); // muat preferensi
    this.tombol.addEventListener("click", () => this.toggle());
  }

  terapkan(gelap) {
    document.body.classList.toggle("dark-mode", gelap);
    this.tombol.textContent = gelap ? "Mode Terang" : "Mode Gelap";
  }

  toggle() {
    const gelap = !document.body.classList.contains("dark-mode");
    this.terapkan(gelap);
    localStorage.setItem("tema", gelap ? "dark" : "light");
  }
}
customElements.define("tombol-tema", TombolTema);
