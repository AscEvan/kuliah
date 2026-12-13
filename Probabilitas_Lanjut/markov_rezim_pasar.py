import random
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.animation import FuncAnimation
from matplotlib.patches import Patch


# == (a) STATE SPACE, MATRIKS PELUANG TRANSISI P, & VALIDASI ==
REZIM = ["Bullish", "Sideways", "Bearish"]  # Daftar keadaan (state space)
WARNA = ["#2ecc71", "#95a5a6", "#e74c3c"]   # Hijau, Abu-abu, Merah

# Baris = kondisi hari ini, Kolom = peluang kondisi besok
P = np.array([
    [0.96, 0.03, 0.01],  # Hari ini Bullish
    [0.03, 0.94, 0.03],  # Hari ini Sideways
    [0.01, 0.04, 0.95],  # Hari ini Bearish
])

# Validasi: semua peluang di [0, 1] dan jumlah setiap baris harus 1
if np.any(P < 0) or np.any(P > 1):
    raise ValueError("Semua elemen matriks P harus bernilai antara 0 dan 1.")
jumlah_baris = P.sum(axis=1)
if not np.allclose(jumlah_baris, 1.0):
    raise ValueError(f"Jumlah peluang tiap baris harus 1, didapat: {jumlah_baris}")

print("=== (a) STATE SPACE & VALIDASI MATRIKS P (Hari Ini -> Besok) ===")
print("State Space:", REZIM)
for i, nama in enumerate(REZIM):
    print(f"  {nama:<9}: {P[i]}  | Jumlah baris = {jumlah_baris[i]:.2f} (VALID)")


# == (b) PELUANG LUSA (P^2), n HARI LAGI (P^n), & STASIONER ==
STATE_AWAL = 1   # Kondisi hari ini: Sideways (0=Bullish, 1=Sideways, 2=Bearish)
N_HARI = 10      # Hitung peluang untuk n = 10 hari lagi

v0 = np.zeros(3)
v0[STATE_AWAL] = 1.0

P2 = P @ P                              # Perkalian matriks untuk Lusa (2 hari lagi)
Pn = np.linalg.matrix_power(P, N_HARI)  # Perkalian matriks untuk n hari lagi
peluang_lusa = v0 @ P2
peluang_n = v0 @ Pn

# Peluang jangka panjang / stasioner (pi * P = pi) dengan iterasi berulang
pi = np.ones(3) / 3
for _ in range(1000):
    pi = pi @ P

print(f"\n=== (b) PERHITUNGAN MATRIKS (Hari Ini: {REZIM[STATE_AWAL]}) ===")
print("Matriks P^2 (Lusa):\n", np.round(P2, 4))
print("Peluang Lusa     :", [f"{REZIM[i]} {peluang_lusa[i]*100:.2f}%" for i in range(3)])
print(f"\nMatriks P^{N_HARI} ({N_HARI} hari lagi):\n", np.round(Pn, 4))
print(f"Peluang {N_HARI} hari  :", [f"{REZIM[i]} {peluang_n[i]*100:.2f}%" for i in range(3)])
print("Peluang Stasioner:", [f"{REZIM[i]} {pi[i]*100:.2f}%" for i in range(3)])


# == (c) SIMULASI MONTE CARLO & PERBANDINGAN DENGAN MATRIKS ==
ITERASI_N = 10_000          # Jumlah percobaan Monte Carlo untuk n hari lagi
ITERASI_STASIONER = 100_000 # Jumlah hari simulasi jangka panjang
P_list = P.tolist()

# 1) Monte Carlo untuk kondisi n hari lagi
hitung_n = np.zeros(3)
for _ in range(ITERASI_N):
    s = STATE_AWAL
    for _ in range(N_HARI):
        s = random.choices([0, 1, 2], weights=P_list[s])[0]
    hitung_n[s] += 1
mc_n = hitung_n / ITERASI_N

# 2) Monte Carlo jangka panjang (stasioner)
hitung_panjang = np.zeros(3)
s = STATE_AWAL
for _ in range(ITERASI_STASIONER):
    s = random.choices([0, 1, 2], weights=P_list[s])[0]
    hitung_panjang[s] += 1
mc_stasioner = hitung_panjang / ITERASI_STASIONER

print(f"\n=== (c) PERBANDINGAN: MATRIKS vs MONTE CARLO ===")
print(f"1) Setelah {N_HARI} Hari ({ITERASI_N:,} percobaan):")
print(f"   {'Kondisi':<10} | {'Matriks':>9} | {'Monte Carlo':>11} | {'Selisih':>8}")
for i, nama in enumerate(REZIM):
    selisih = (mc_n[i] - peluang_n[i]) * 100
    print(f"   {nama:<10} | {peluang_n[i]*100:>8.2f}% | {mc_n[i]*100:>10.2f}% | {selisih:>+7.2f}%")

print(f"\n2) Jangka Panjang / Stasioner ({ITERASI_STASIONER:,} hari):")
print(f"   {'Kondisi':<10} | {'Matriks':>9} | {'Monte Carlo':>11} | {'Selisih':>8}")
for i, nama in enumerate(REZIM):
    selisih = (mc_stasioner[i] - pi[i]) * 100
    print(f"   {nama:<10} | {pi[i]*100:>8.2f}% | {mc_stasioner[i]*100:>10.2f}% | {selisih:>+7.2f}%")


# == ANIMASI SEDERHANA HARGA SAHAM (GEOMETRIC RANDOM WALK) ==
HARI = 1_000
HARGA_AWAL = 1000.0
HARI_PER_FRAME = 10
STEP_SET = [0.99, 1.01]  # Perubahan harga harian: -1% atau +1% (selalu positif)
PROB_HARGA = [
    [0.35, 0.65],  # Bullish:  65% naik
    [0.50, 0.50],  # Sideways: 50% naik
    [0.65, 0.35],  # Bearish:  35% naik
]

# Bangkitkan lintasan rezim & harga harian
states = []
faktor_harga = []
s = STATE_AWAL
for t in range(HARI):
    if t > 0:
        s = random.choices([0, 1, 2], weights=P_list[s])[0]
    states.append(s)
    faktor_harga.append(random.choices(STEP_SET, weights=PROB_HARGA[s])[0])

harga = np.concatenate([[HARGA_AWAL], HARGA_AWAL * np.cumprod(faktor_harga)])

# Siapkan grafik animasi (gaya serupa random_walk_path2.py)
fig, ax = plt.subplots(figsize=(10, 5))
ax.set_facecolor("#f8f9fa")
ax.grid(True, linestyle="--", alpha=0.4)

# Warnai blok latar belakang sesuai rezim harian
mulai = 0
for t in range(1, HARI + 1):
    if t == HARI or states[t] != states[mulai]:
        ax.axvspan(mulai, t, color=WARNA[states[mulai]], alpha=0.16, linewidth=0)
        mulai = t

margin = max((harga.max() - harga.min()) * 0.12, 10)
ax.set_xlim(0, HARI + 15)
ax.set_ylim(harga.min() - margin, harga.max() + margin * 1.6)
ax.set_xlabel("Hari ke-t")
ax.set_ylabel("Harga")
ax.axhline(HARGA_AWAL, color="gray", linestyle=":", linewidth=1)

(garis_harga,) = ax.plot([], [], color="#1f2937", linewidth=1.6, label="Harga Saham")
(titik,) = ax.plot([], [], "o", markersize=8, markeredgecolor="black", zorder=5)

legenda = [garis_harga] + [
    Patch(facecolor=WARNA[i], alpha=0.3, label=REZIM[i]) for i in range(3)
]
ax.legend(handles=legenda, loc="upper left", ncol=4, fontsize=8.5, framealpha=0.92)
judul = ax.set_title("Simulasi Markov Chain Rezim Pasar", pad=10)

daftar_frame = np.arange(0, HARI + 1, HARI_PER_FRAME)


def update(idx):
    garis_harga.set_data(np.arange(idx + 1), harga[: idx + 1])
    rezim_idx = states[idx - 1] if idx > 0 else states[0]
    titik.set_data([idx], [harga[idx]])
    titik.set_color(WARNA[rezim_idx])

    perubahan = ((harga[idx] / HARGA_AWAL) - 1) * 100
    judul.set_text(
        f"Hari: {idx}/{HARI} | Harga: {harga[idx]:,.1f} ({perubahan:+.1f}%) | Rezim: {REZIM[rezim_idx]}"
    )
    return garis_harga, titik, judul


anim = FuncAnimation(fig, update, frames=daftar_frame, interval=30, repeat=False, blit=False)
plt.tight_layout()
plt.show()
