// Gerakan geser untuk sidebar (mouse, sentuh, pena).
// - Tarik jari/mouse melintasi menu: lensa kaca mengikuti dengan gerak pegas, lepas = pindah ke menu itu.
// - HP: geser dari tepi kiri untuk membuka sidebar, geser ke kiri untuk menutup.
// - Mematikan "drag and drop" bawaan browser pada tautan sidebar.
// Tidak mengubah komponen Sidebar: hanya memakai elemen <aside> dan tautan menu yang ada.

const PILIH_LINK = "aside .sb3-link, aside nav a";
const AMBANG = 8; // piksel sebelum dianggap menggeser, bukan mengetuk
const LAYAR_HP = 768;

// Fisika lensa (piksel dan detik)
const KEKAKUAN = 420; // makin besar, makin cepat menempel ke menu
const REDAMAN = 28; // makin kecil, makin banyak pantulan
const TARIK_JARI = 0.32; // seberapa condong lensa ke arah jari
const TARIK_MAKS = 14; // batas condong (piksel)
const REGANG_MAKS = 0.2; // batas melar saat bergerak cepat
const SKALA_TEKAN = 1.045; // lensa sedikit membesar saat disentuh

export function pasangGeserMenu(ambil) {
  // ambil() mengembalikan { terbuka, onBuka, onTutup } terbaru
  let s = null; // gerakan yang sedang berjalan
  let L = null; // lensa kaca (hidup sedikit lebih lama dari gerakan supaya bisa memudar)

  const batas = (n, min, max) => Math.max(min, Math.min(max, n));

  function semuaLink(aside) {
    return Array.from(aside.querySelectorAll(PILIH_LINK));
  }

  function terdekat(aside, y) {
    let terbaik = null;
    let jarak = Infinity;
    for (const el of semuaLink(aside)) {
      const r = el.getBoundingClientRect();
      const d = Math.abs(y - (r.top + r.height / 2));
      if (d < jarak) {
        jarak = d;
        terbaik = el;
      }
    }
    return terbaik;
  }

  // ---------- Lensa ----------
  function targetDari(link, yJari) {
    if (!L) return;
    const a = L.aside.getBoundingClientRect();
    const r = link.getBoundingClientRect();
    const tengah = r.top + r.height / 2;
    const tarik = yJari == null ? 0 : batas((yJari - tengah) * TARIK_JARI, -TARIK_MAKS, TARIK_MAKS);
    L.ty = r.top - a.top + tarik;
    L.th = r.height;
  }

  function langkah(t) {
    if (!L) return;
    const dt = Math.min((t - L.t0) / 1000, 0.032) || 0.016;
    L.t0 = t;
    // pegas vertikal
    L.vy += (KEKAKUAN * (L.ty - L.y) - REDAMAN * L.vy) * dt;
    L.y += L.vy * dt;
    // tinggi dan skala menyusul halus
    L.h += (L.th - L.h) * Math.min(1, dt * 16);
    L.skala += ((L.menekan ? SKALA_TEKAN : 1) - L.skala) * Math.min(1, dt * 14);
    // melar searah gerak, menyempit ke samping (volume terjaga)
    const regang = Math.min(Math.abs(L.vy) / 2600, REGANG_MAKS);
    const sy = (1 + regang) * L.skala;
    const sx = (1 - regang * 0.5) * L.skala;
    L.el.style.height = `${L.h}px`;
    L.el.style.transform = `translate3d(0, ${L.y}px, 0) scale(${sx}, ${sy})`;
    L.raf = requestAnimationFrame(langkah);
  }

  function hapusLensa() {
    if (!L) return;
    cancelAnimationFrame(L.raf);
    clearTimeout(L.timer);
    clearTimeout(L.tundaLepas);
    L.el.remove();
    L = null;
  }

  function lepasLensa(lensa) {
    if (!lensa || lensa !== L) return;
    lensa.menekan = false;
    lensa.el.classList.remove("aktif");
    lensa.el.classList.add("keluar");
    lensa.timer = setTimeout(() => {
      if (L === lensa) hapusLensa();
    }, 360);
  }

  function buatLensa(aside, link, yJari) {
    hapusLensa();
    const el = document.createElement("div");
    el.className = "geser-lensa";
    aside.appendChild(el);
    const a = aside.getBoundingClientRect();
    const r = link.getBoundingClientRect();
    const mula = r.top - a.top;
    L = {
      el, aside, y: mula, vy: 0, ty: mula, h: r.height, th: r.height,
      skala: 1, menekan: true, raf: 0, t0: performance.now(), timer: 0, tundaLepas: 0,
    };
    targetDari(link, yJari);
    el.style.height = `${L.h}px`;
    el.style.transform = `translate3d(0, ${L.y}px, 0)`;
    requestAnimationFrame(() => el.classList.add("aktif"));
    L.raf = requestAnimationFrame(langkah);
  }

  // ---------- Pembersihan ----------
  function pulihkanSeleksi() {
    if (s && s.geser) document.body.style.userSelect = s.userSelectLama ?? "";
  }

  function batalkan() {
    pulihkanSeleksi();
    hapusLensa();
    s = null;
  }

  // ---------- Peristiwa ----------
  function saatDragStart(e) {
    if (e.target && e.target.closest && e.target.closest("aside")) e.preventDefault();
  }

  function saatBawah(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const { terbuka } = ambil();
    const link = e.target.closest ? e.target.closest(PILIH_LINK) : null;
    if (link) {
      s = { mode: "menu", id: e.pointerId, x0: e.clientX, y0: e.clientY, link, target: link,
            aside: link.closest("aside"), geser: false };
    } else if (
      e.pointerType !== "mouse" &&
      window.innerWidth < LAYAR_HP &&
      !terbuka &&
      e.clientX <= 24
    ) {
      s = { mode: "tepi", id: e.pointerId, x0: e.clientX, y0: e.clientY };
    }
  }

  function saatGerak(e) {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x0;
    const dy = e.clientY - s.y0;

    if (s.mode === "tepi") {
      if (dx > 50 && Math.abs(dy) < Math.abs(dx)) {
        ambil().onBuka();
        s = null;
      }
      return;
    }

    if (!s.geser) {
      if (Math.hypot(dx, dy) < AMBANG) return;
      const { terbuka, onTutup } = ambil();
      // Geser mendatar ke kiri saat sidebar (HP) terbuka: tutup
      if (terbuka && window.innerWidth < LAYAR_HP && dx < -40 && Math.abs(dy) < Math.abs(dx)) {
        onTutup();
        s = null;
        return;
      }
      // Mulai mode memilih menu
      s.geser = true;
      s.userSelectLama = document.body.style.userSelect;
      document.body.style.userSelect = "none";
      if (getComputedStyle(s.aside).position === "static") s.aside.style.position = "relative";
      try { s.aside.setPointerCapture(e.pointerId); } catch { /* abaikan */ }
      buatLensa(s.aside, s.link, e.clientY);
    }

    const el = terdekat(s.aside, e.clientY);
    if (el && L) {
      if (el !== s.target) {
        s.target = el;
        if (navigator.vibrate) navigator.vibrate(6);
      }
      targetDari(el, e.clientY);
    }
  }

  function saatLepas(e) {
    if (!s || e.pointerId !== s.id) return;
    if (s.mode === "menu" && s.geser) {
      const tujuan = s.target;
      const lensa = L;
      if (lensa) {
        // menempel tepat di menu tujuan, lalu memudar
        targetDari(tujuan, null);
        lensa.menekan = false;
        lensa.tundaLepas = setTimeout(() => lepasLensa(lensa), 150);
      }
      // Klik bawaan setelah lepas harus diabaikan; pindah halaman lewat klik kita sendiri
      tujuan.click();
      const blokir = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      document.addEventListener("click", blokir, true);
      setTimeout(() => document.removeEventListener("click", blokir, true), 350);
      pulihkanSeleksi();
      s = null;
      return;
    }
    s = null;
  }

  function saatBatal(e) {
    if (s && e.pointerId === s.id) batalkan();
  }

  document.addEventListener("dragstart", saatDragStart);
  document.addEventListener("pointerdown", saatBawah, { passive: true });
  document.addEventListener("pointermove", saatGerak, { passive: true });
  document.addEventListener("pointerup", saatLepas);
  document.addEventListener("pointercancel", saatBatal);

  return () => {
    document.removeEventListener("dragstart", saatDragStart);
    document.removeEventListener("pointerdown", saatBawah);
    document.removeEventListener("pointermove", saatGerak);
    document.removeEventListener("pointerup", saatLepas);
    document.removeEventListener("pointercancel", saatBatal);
    batalkan();
  };
}