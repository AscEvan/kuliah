"use strict";

/* =============================================================
   MODUL 11 — SHADOW DOM, SLOT & CUSTOM EVENT
   Mata Kuliah: Pemrograman Berbasis Web (PROG31W)

   Ditautkan SEBELUM script.js di index.html agar komponen sudah
   terdaftar saat script.js berjalan.

   Komponen:
     <salam-pengguna>  sapaan dari atribut "nama" (tanpa Shadow DOM)
     <kartu-artikel>   Shadow DOM + <template> + <slot> + ::part()
                       + CustomEvent ("suka", "hapus-artikel")
     <daftar-artikel>  mengambil data API & menyusun <kartu-artikel>
     <kartu-komentar>  Shadow DOM + slot "nama", default & "waktu"
                       + CustomEvent ("edit-komentar", "hapus-komentar")
     <tombol-tema>     membungkus dark mode + localStorage

   Seluruh data luar (pengguna/API) diisi lewat textContent.
   ============================================================= */


/* ---------- <salam-pengguna> ---------- */
class SalamPengguna extends HTMLElement {
  connectedCallback() {
    const nama = this.getAttribute("nama") || "Tamu";
    this.textContent = `Halo, ${nama}! Selamat datang di blog.`;
  }
}
customElements.define("salam-pengguna", SalamPengguna);


/* ---------- Template & Komponen <kartu-artikel> ---------- */
const templateKartu = document.createElement("template");
templateKartu.innerHTML = `
  <style>
    :host { display: block; }
    .kartu {
      box-sizing: border-box;
      border: 1px solid var(--kartu-garis, #333);
      border-radius: var(--kartu-radius, 12px);
      padding: 16px;
      background: var(--kartu-latar, #fff);
      color: var(--kartu-teks, #1f2937);
      height: 100%;
      transition: background-color .15s ease;
    }
    .kartu:hover { background: var(--kartu-hover, #eef4fb); }
    ::slotted(h3) { margin: 0 0 8px; }
    .aksi {
      margin-top: 10px;
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    button {
      cursor: pointer;
      padding: .4rem .8rem;
      border: 1px solid var(--tombol-garis, #888);
      border-radius: 6px;
      background: var(--tombol-latar, #f2f2f2);
      color: var(--tombol-teks, inherit);
      font: inherit;
    }
    button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  </style>
  <article class="kartu">
    <slot name="judul">Tanpa judul</slot>
    <slot>Tanpa isi</slot>
    <div class="aksi">
      <button type="button" class="btn-like" part="tombol-like">Like (0)</button>
      <button type="button" class="btn-hapus" part="tombol-hapus">Hapus</button>
      <slot name="aksi"></slot>
    </div>
  </article>`;

class KartuArtikel extends HTMLElement {
  #like = 0;
  #tombolLike;

  static get observedAttributes() {
    return ["like", "batas-like"];
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.appendChild(templateKartu.content.cloneNode(true));

    this.#tombolLike = this.shadowRoot.querySelector(".btn-like");
    this.#tombolLike.addEventListener("click", () => {
      if (this.#tombolLike.disabled) return;
      this.#like++;
      this.#perbaruiTombolLike();
      this.dispatchEvent(new CustomEvent("suka", {
        detail: { jumlah: this.#like },
        bubbles: true,
        composed: true,
      }));
    });

    this.shadowRoot.querySelector(".btn-hapus").addEventListener("click", () => {
      this.dispatchEvent(new CustomEvent("hapus-artikel", {
        bubbles: true,
        composed: true,
      }));
    });
  }

  disconnectedCallback() {
    console.log("kartu-artikel dilepas dari halaman");
  }

  attributeChangedCallback(nama, _nilaiLama, nilaiBaru) {
    if (nama === "like") {
      this.#like = Number(nilaiBaru) || 0;
      this.#perbaruiTombolLike();
    } else if (nama === "batas-like") {
      this.#perbaruiTombolLike();
    }
  }

  #perbaruiTombolLike() {
    const batas = Number(this.getAttribute("batas-like")) || Infinity;
    const penuh = this.#like >= batas;
    this.#tombolLike.textContent = penuh ? `Like penuh (${this.#like})` : `Like (${this.#like})`;
    this.#tombolLike.disabled = penuh;
  }
}
customElements.define("kartu-artikel", KartuArtikel);


/* ---------- Komponen <daftar-artikel> ---------- */
function buatKartu(post) {
  const kartu = document.createElement("kartu-artikel");
  kartu.dataset.id = post.id;

  const judul = document.createElement("h3");
  judul.slot = "judul";
  judul.textContent = post.title;

  const isi = document.createElement("p");
  isi.textContent = post.body;

  kartu.append(judul, isi);
  return kartu;
}

class DaftarArtikel extends HTMLElement {
  #sudahMuat = false;

  connectedCallback() {
    if (this.#sudahMuat) return;
    this.#sudahMuat = true;
    this.muat();
  }

  async muat() {
    this.textContent = "Memuat artikel...";
    const batas = Number(this.getAttribute("batas")) || 6;

    try {
      const res = await fetch(`https://jsonplaceholder.typicode.com/posts?_limit=${batas}`);
      if (!res.ok) throw new Error("Status: " + res.status);
      const data = await res.json();

      this.replaceChildren(...data.map(buatKartu));

      this.dispatchEvent(new CustomEvent("artikel-dimuat", {
        detail: { jumlah: data.length },
        bubbles: true,
      }));
    } catch (error) {
      console.error(error);
      const pesan = document.createElement("p");
      pesan.textContent = "Gagal memuat artikel, silakan coba lagi.";
      const ulang = document.createElement("button");
      ulang.type = "button";
      ulang.textContent = "Coba lagi";
      ulang.addEventListener("click", () => this.muat());
      this.replaceChildren(pesan, ulang);
    }
  }
}
customElements.define("daftar-artikel", DaftarArtikel);


/* ---------- Template & Komponen <kartu-komentar> ---------- */
const templateKomentar = document.createElement("template");
templateKomentar.innerHTML = `
  <style>
    :host { display: block; }
    .komentar {
      box-sizing: border-box;
      border: 1px solid var(--kartu-garis, #333);
      border-left: 4px solid var(--komentar-aksen, #564186);
      border-radius: var(--kartu-radius, 12px);
      padding: 12px;
      margin-bottom: 10px;
      background: var(--komentar-latar, #fff);
      color: var(--kartu-teks, #1f2937);
    }
    .teks { margin: 0; }
    ::slotted([slot="nama"]) {
      font-weight: bold;
      margin-right: .35rem;
    }
    ::slotted([slot="waktu"]) {
      display: block;
      color: #777;
      font-size: .85em;
      margin-top: 4px;
    }
    .aksi {
      margin-top: 8px;
      display: flex;
      gap: 6px;
    }
    button {
      cursor: pointer;
      padding: .4rem .8rem;
      border: 1px solid var(--tombol-garis, #888);
      border-radius: 6px;
      background: var(--tombol-latar, #f2f2f2);
      color: var(--tombol-teks, inherit);
      font: inherit;
    }
    button.loading,
    button:disabled {
      cursor: not-allowed;
      opacity: 0.7;
      pointer-events: none;
    }
  </style>
  <div class="komentar">
    <p class="teks"><slot name="nama">Anonim</slot>: <slot>(kosong)</slot></p>
    <slot name="waktu"></slot>
    <div class="aksi">
      <button type="button" class="btn-edit" part="tombol-edit">Edit</button>
      <button type="button" class="btn-hapus" part="tombol-hapus">Hapus</button>
    </div>
  </div>`;

class KartuKomentar extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.appendChild(templateKomentar.content.cloneNode(true));

    const lapor = (jenis) =>
      this.dispatchEvent(new CustomEvent(jenis, {
        detail: { id: this.dataset.id, key: this.dataset.key },
        bubbles: true,
        composed: true,
      }));

    this.shadowRoot.querySelector(".btn-edit").addEventListener("click", () => lapor("edit-komentar"));
    this.shadowRoot.querySelector(".btn-hapus").addEventListener("click", () => lapor("hapus-komentar"));
  }

  /* Dipakai script.js untuk menonaktifkan tombol selama request API */
  setSibuk(sibuk, teksHapus = "Hapus") {
    this.shadowRoot.querySelectorAll("button").forEach((b) => (b.disabled = sibuk));
    const hapus = this.shadowRoot.querySelector(".btn-hapus");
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
    this.terapkan(localStorage.getItem("tema") === "dark");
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
