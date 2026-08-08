(() => {
  "use strict";

  /* ============ Storage helpers ============ */
  const DB = {
    entries: "panenku_entries",
    commodities: "panenku_commodities",
    profile: "panenku_profile",
    settings: "panenku_settings",
  };

  const load = (key, fallback) => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  };
  const save = (key, val) => localStorage.setItem(key, JSON.stringify(val));

  const DEFAULT_COMMODITIES = ["Padi", "Jagung", "Sayuran", "Cabai", "Tomat", "Lainnya"];
  const ICONS = { Padi: "🌾", Jagung: "🌽", Sayuran: "🥬", Cabai: "🌶️", Tomat: "🍅", Lainnya: "🧺" };

  let state = {
    entries: load(DB.entries, seedEntries()),
    commodities: load(DB.commodities, DEFAULT_COMMODITIES.slice()),
    profile: load(DB.profile, { name: "Petani Rantedada", email: "petani@example.com", location: "Lembang Rantedada" }),
    settings: load(DB.settings, { dark: false, currency: "IDR" }),
  };

  function seedEntries() {
    const today = new Date();
    const iso = (d) => d.toISOString().slice(0, 10);
    const d1 = new Date(today); d1.setDate(d1.getDate() - 3);
    const d2 = new Date(today); d2.setDate(d2.getDate() - 8);
    const d3 = new Date(today); d3.setDate(d3.getDate() - 15);
    return [
      { id: cryptoId(), komoditas: "Padi", tanggal: iso(d1), lokasi: "Lembang Rantedada", luasLahan: 0.25, jumlahPanen: 100, hargaJual: 7000, foto: "", catatan: "Panen kedua musim ini.", createdAt: Date.now() - 1000 },
      { id: cryptoId(), komoditas: "Jagung", tanggal: iso(d2), lokasi: "Lembang Rantedada", luasLahan: 0.2, jumlahPanen: 80, hargaJual: 7000, foto: "", catatan: "", createdAt: Date.now() - 2000 },
      { id: cryptoId(), komoditas: "Cabai", tanggal: iso(d3), lokasi: "Kebun Belakang", luasLahan: 0.1, jumlahPanen: 15, hargaJual: 30000, foto: "", catatan: "", createdAt: Date.now() - 3000 },
    ];
  }
  function cryptoId() { return "e" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }

  function persistEntries() { save(DB.entries, state.entries); }
  function persistCommodities() { save(DB.commodities, state.commodities); }
  function persistProfile() { save(DB.profile, state.profile); }
  function persistSettings() { save(DB.settings, state.settings); }

  /* ============ Formatting ============ */
  const CURRENCY_SYMBOL = { IDR: "Rp", MYR: "RM", USD: "$" };
  function fmtMoney(n) {
    const sym = CURRENCY_SYMBOL[state.settings.currency] || "Rp";
    return sym + Math.round(n || 0).toLocaleString("id-ID");
  }
  function fmtWeight(n) {
    const v = Number(n || 0);
    return (v % 1 === 0 ? v.toFixed(0) : v.toFixed(1)) + " kg";
  }
  function fmtDate(iso) {
    if (!iso) return "-";
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
  }
  function fmtDateShort(iso) {
    if (!iso) return "-";
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  }
  function iconFor(komoditas) { return ICONS[komoditas] || "🌱"; }

  /* ============ Router ============ */
  const views = Array.from(document.querySelectorAll(".view"));
  let navStack = ["splash"];
  let editingId = null;
  let detailId = null;

  function showView(name, opts = {}) {
    views.forEach(v => v.classList.toggle("active", v.id === "view-" + name));
    if (!opts.replace) {
      if (navStack[navStack.length - 1] !== name) navStack.push(name);
    } else {
      navStack[navStack.length - 1] = name;
    }
    window.scrollTo(0, 0);
    const active = document.getElementById("view-" + name);
    const sa = active?.querySelector(".scroll-area");
    if (sa) sa.scrollTop = 0;
    renderTabbar(name);
    onEnterView(name);
  }

  function goBack() {
    if (navStack.length > 1) {
      navStack.pop();
      const prev = navStack[navStack.length - 1];
      showView(prev, { replace: true, __noPush: true });
      navStack[navStack.length - 1] = prev; // keep as-is
    } else {
      showView("home");
    }
  }

  function onEnterView(name) {
    if (name === "home") renderHome();
    if (name === "history") renderHistory();
    if (name === "detail") renderDetail();
    if (name === "report") renderReport();
    if (name === "profile") renderProfile();
    if (name === "profile-edit") fillProfileForm();
    if (name === "commodities") renderCommodities();
    if (name === "add") prepareAddForm();
    if (name === "settings") fillSettings();
  }

  document.querySelectorAll("[data-nav]").forEach(el => {
    el.addEventListener("click", () => {
      const target = el.getAttribute("data-nav");
      if (target === "add") editingId = null;
      showView(target);
    });
  });
  document.querySelectorAll("[data-back]").forEach(el => el.addEventListener("click", goBack));

  /* ============ Tabbar ============ */
  const TABS = [
    { key: "home", label: "Beranda", icon: `<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9h12v-9"/>` },
    { key: "history", label: "Riwayat", icon: `<path d="M4 6h16M4 12h10M4 18h7"/>` },
    { key: "__fab", label: "", icon: "" },
    { key: "report", label: "Laporan", icon: `<path d="M5 20V10M12 20V4M19 20v-7"/>` },
    { key: "profile", label: "Profil", icon: `<circle cx="12" cy="8" r="3.4"/><path d="M5 20c1.5-4 4.3-6 7-6s5.5 2 7 6"/>` },
  ];
  function renderTabbar(activeName) {
    document.querySelectorAll(".tabbar").forEach(bar => {
      bar.innerHTML = TABS.map(t => {
        if (t.key === "__fab") {
          return `<button class="tab-fab" data-nav="add" aria-label="Catat Panen">+</button>`;
        }
        return `<button class="tab-item ${activeName === t.key ? "active" : ""}" data-nav="${t.key}">
                  <svg viewBox="0 0 24 24">${t.icon}</svg><span>${t.label}</span>
                </button>`;
      }).join("");
      bar.querySelectorAll("[data-nav]").forEach(el => {
        el.addEventListener("click", () => {
          const target = el.getAttribute("data-nav");
          if (target === "add") editingId = null;
          showView(target);
        });
      });
    });
  }

  /* ============ Splash ============ */
  document.getElementById("btn-masuk").addEventListener("click", () => showView("home"));
  document.getElementById("btn-daftar").addEventListener("click", () => showView("home"));

  /* ============ Period filter helper ============ */
  function filterByPeriod(entries, period) {
    const now = new Date();
    return entries.filter(e => {
      const d = new Date(e.tanggal + "T00:00:00");
      if (period === "month") return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      if (period === "year") return d.getFullYear() === now.getFullYear();
      return true;
    });
  }
  function computeSummary(entries) {
    const weight = entries.reduce((s, e) => s + Number(e.jumlahPanen || 0), 0);
    const value = entries.reduce((s, e) => s + Number(e.jumlahPanen || 0) * Number(e.hargaJual || 0), 0);
    return { weight, value, count: entries.length };
  }

  /* ============ Home ============ */
  function renderHome() {
    document.getElementById("home-username").textContent = (state.profile.name || "Petani").split(" ")[0];
    const period = document.getElementById("summary-period").value;
    const filtered = filterByPeriod(state.entries, period);
    const sum = computeSummary(filtered);
    document.getElementById("sum-weight").textContent = fmtWeight(sum.weight);
    document.getElementById("sum-value").textContent = fmtMoney(sum.value);
    document.getElementById("sum-count").textContent = sum.count + " Kali";

    const recent = [...state.entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, 3);
    document.getElementById("home-recent").innerHTML = recent.length
      ? recent.map(entryCardHTML).join("")
      : `<p class="empty-state">Belum ada data panen. Ketuk "Catat Panen" untuk mulai.</p>`;
    bindEntryCards(document.getElementById("home-recent"));
  }
  document.getElementById("summary-period").addEventListener("change", renderHome);

  function entryCardHTML(e) {
    const total = Number(e.jumlahPanen || 0) * Number(e.hargaJual || 0);
    return `<button class="entry-card" data-id="${e.id}">
      <div class="entry-ico">${iconFor(e.komoditas)}</div>
      <div class="entry-main">
        <b>${escapeHTML(e.komoditas)}</b>
        <small>${escapeHTML(e.lokasi || "-")} · ${fmtDateShort(e.tanggal)}</small>
      </div>
      <div class="entry-right">
        <b>${fmtWeight(e.jumlahPanen)}</b>
        <small>${fmtMoney(total)}</small>
      </div>
    </button>`;
  }
  function bindEntryCards(container) {
    container.querySelectorAll(".entry-card").forEach(btn => {
      btn.addEventListener("click", () => { detailId = btn.getAttribute("data-id"); showView("detail"); });
    });
  }
  function escapeHTML(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  /* ============ History ============ */
  let historyFilter = "Semua";
  function renderHistoryFilters() {
    const chips = ["Semua", ...state.commodities];
    const uniq = [...new Set(chips)];
    document.getElementById("history-filters").innerHTML = uniq.map(c =>
      `<button class="chip ${historyFilter === c ? "active" : ""}" data-c="${escapeHTML(c)}">${escapeHTML(c)}</button>`
    ).join("");
    document.querySelectorAll("#history-filters .chip").forEach(btn => {
      btn.addEventListener("click", () => { historyFilter = btn.getAttribute("data-c"); renderHistory(); });
    });
  }
  function renderHistory() {
    renderHistoryFilters();
    const q = (document.getElementById("history-search").value || "").toLowerCase().trim();
    let list = [...state.entries].sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal));
    if (historyFilter !== "Semua") list = list.filter(e => e.komoditas === historyFilter);
    if (q) list = list.filter(e =>
      e.komoditas.toLowerCase().includes(q) ||
      (e.lokasi || "").toLowerCase().includes(q) ||
      fmtDate(e.tanggal).toLowerCase().includes(q)
    );
    const el = document.getElementById("history-list");
    el.innerHTML = list.map(entryCardHTML).join("");
    bindEntryCards(el);
    document.getElementById("history-empty").hidden = list.length !== 0;
  }
  document.getElementById("history-search").addEventListener("input", renderHistory);

  /* ============ Detail ============ */
  function renderDetail() {
    const e = state.entries.find(x => x.id === detailId);
    if (!e) { showView("history", { replace: true }); return; }
    const photoEl = document.getElementById("detail-photo");
    if (e.foto) {
      photoEl.style.backgroundImage = `url(${e.foto})`;
      photoEl.textContent = "";
    } else {
      photoEl.style.backgroundImage = "none";
      photoEl.textContent = iconFor(e.komoditas);
    }
    document.getElementById("detail-komoditas-tag").textContent = iconFor(e.komoditas) + " " + e.komoditas;
    document.getElementById("d-tanggal").textContent = fmtDate(e.tanggal);
    document.getElementById("d-lokasi").textContent = e.lokasi || "-";
    document.getElementById("d-luas").textContent = e.luasLahan ? e.luasLahan + " Ha" : "-";
    document.getElementById("d-jumlah").textContent = fmtWeight(e.jumlahPanen);
    document.getElementById("d-harga").textContent = fmtMoney(e.hargaJual);
    document.getElementById("d-total").textContent = fmtMoney(Number(e.jumlahPanen || 0) * Number(e.hargaJual || 0));
    document.getElementById("d-catatan").textContent = e.catatan?.trim() ? e.catatan : "—";
  }
  document.getElementById("btn-edit").addEventListener("click", () => {
    editingId = detailId;
    showView("add");
  });
  document.getElementById("btn-delete").addEventListener("click", () => {
    if (!confirm("Hapus data panen ini?")) return;
    state.entries = state.entries.filter(e => e.id !== detailId);
    persistEntries();
    toast("Data panen dihapus");
    goBack();
  });

  /* ============ Add / Edit form ============ */
  const formAdd = document.getElementById("form-add");
  const fKomoditas = document.getElementById("f-komoditas");
  const fTanggal = document.getElementById("f-tanggal");
  const fLokasi = document.getElementById("f-lokasi");
  const fLuas = document.getElementById("f-luas");
  const fJumlah = document.getElementById("f-jumlah");
  const fHarga = document.getElementById("f-harga");
  const fTotal = document.getElementById("f-total");
  const fCatatan = document.getElementById("f-catatan");
  const fFoto = document.getElementById("f-foto");
  const photoPreview = document.getElementById("photo-preview");
  const photoEmpty = document.getElementById("photo-empty");
  let currentPhoto = "";

  function fillCommoditySelect() {
    fKomoditas.innerHTML = state.commodities.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
  }

  function prepareAddForm() {
    fillCommoditySelect();
    if (editingId) {
      const e = state.entries.find(x => x.id === editingId);
      document.getElementById("add-title").textContent = "Edit Panen";
      document.getElementById("btn-save").textContent = "Simpan Perubahan";
      if (e) {
        fKomoditas.value = e.komoditas;
        fTanggal.value = e.tanggal;
        fLokasi.value = e.lokasi || "";
        fLuas.value = e.luasLahan || "";
        fJumlah.value = e.jumlahPanen || "";
        fHarga.value = e.hargaJual || "";
        fCatatan.value = e.catatan || "";
        currentPhoto = e.foto || "";
        updatePhotoPreview();
      }
    } else {
      document.getElementById("add-title").textContent = "Catat Panen";
      document.getElementById("btn-save").textContent = "Simpan";
      formAdd.reset();
      fTanggal.value = new Date().toISOString().slice(0, 10);
      fLokasi.value = state.profile.location || "";
      currentPhoto = "";
      updatePhotoPreview();
    }
    updateTotal();
  }

  function updateTotal() {
    const total = (Number(fJumlah.value) || 0) * (Number(fHarga.value) || 0);
    fTotal.textContent = fmtMoney(total);
  }
  [fJumlah, fHarga].forEach(el => el.addEventListener("input", updateTotal));

  function updatePhotoPreview() {
    if (currentPhoto) {
      photoPreview.src = currentPhoto;
      photoPreview.hidden = false;
      photoEmpty.hidden = true;
    } else {
      photoPreview.hidden = true;
      photoEmpty.hidden = false;
    }
  }
  document.getElementById("photo-picker").addEventListener("click", () => fFoto.click());
  fFoto.addEventListener("change", () => {
    const file = fFoto.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { currentPhoto = reader.result; updatePhotoPreview(); };
    reader.readAsDataURL(file);
  });

  formAdd.addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!fJumlah.value || !fTanggal.value || !fLokasi.value) return;
    const payload = {
      komoditas: fKomoditas.value,
      tanggal: fTanggal.value,
      lokasi: fLokasi.value.trim(),
      luasLahan: Number(fLuas.value) || 0,
      jumlahPanen: Number(fJumlah.value) || 0,
      hargaJual: Number(fHarga.value) || 0,
      foto: currentPhoto,
      catatan: fCatatan.value.trim(),
    };
    if (editingId) {
      const idx = state.entries.findIndex(x => x.id === editingId);
      if (idx > -1) state.entries[idx] = { ...state.entries[idx], ...payload };
      persistEntries();
      toast("Perubahan disimpan");
      detailId = editingId;
      editingId = null;
      showView("detail", { replace: true });
    } else {
      state.entries.push({ id: cryptoId(), createdAt: Date.now(), ...payload });
      persistEntries();
      toast("Data panen tersimpan");
      showView("home", { replace: true });
    }
  });

  /* ============ Report ============ */
  let reportTab = "ringkasan";
  let lineChart = null, donutChart = null;

  document.querySelectorAll("#report-tabs .seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      reportTab = btn.getAttribute("data-tab");
      document.querySelectorAll("#report-tabs .seg-btn").forEach(b => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".report-panel").forEach(p => p.hidden = p.getAttribute("data-panel") !== reportTab);
      renderReport();
    });
  });
  document.getElementById("report-period").addEventListener("change", renderReport);

  const CHART_COLORS = ["#2F6B3E", "#C08A2E", "#5CAA68", "#8E5AA6", "#4C7EA6", "#B4552F"];

  function renderReport() {
    const period = document.getElementById("report-period").value;
    const filtered = filterByPeriod(state.entries, period);
    const sum = computeSummary(filtered);
    document.getElementById("rep-weight").textContent = fmtWeight(sum.weight);
    document.getElementById("rep-value").textContent = fmtMoney(sum.value);
    document.getElementById("rep-count").textContent = sum.count + " Kali";

    if (reportTab === "ringkasan") {
      const recent = [...filtered].sort((a, b) => new Date(b.tanggal) - new Date(a.tanggal)).slice(0, 5);
      const el = document.getElementById("rep-recent");
      el.innerHTML = recent.length ? recent.map(entryCardHTML).join("") : `<p class="empty-state">Belum ada data pada periode ini.</p>`;
      bindEntryCards(el);
    }

    if (reportTab === "grafik") drawLineChart(filtered);
    if (reportTab === "komoditas") drawDonutChart(filtered);
  }

  function drawLineChart(entries) {
    const byDate = {};
    entries.forEach(e => { byDate[e.tanggal] = (byDate[e.tanggal] || 0) + Number(e.jumlahPanen || 0); });
    const dates = Object.keys(byDate).sort();
    const labels = dates.map(d => fmtDateShort(d).replace(/ \d{4}$/, ""));
    const data = dates.map(d => byDate[d]);
    const ctx = document.getElementById("chart-line");
    if (lineChart) lineChart.destroy();
    lineChart = new Chart(ctx, {
      type: "line",
      data: {
        labels: labels.length ? labels : ["-"],
        datasets: [{
          data: data.length ? data : [0],
          borderColor: "#2F6B3E",
          backgroundColor: "rgba(47,107,62,0.14)",
          fill: true,
          tension: 0.4,
          pointBackgroundColor: "#2F6B3E",
          pointRadius: 4,
        }]
      },
      options: {
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: "#E4EAE0" } },
          x: { grid: { display: false } }
        }
      }
    });
  }

  function drawDonutChart(entries) {
    const byKom = {};
    entries.forEach(e => { byKom[e.komoditas] = (byKom[e.komoditas] || 0) + Number(e.jumlahPanen || 0); });
    const labels = Object.keys(byKom);
    const data = labels.map(l => byKom[l]);
    const total = data.reduce((a, b) => a + b, 0) || 1;
    const ctx = document.getElementById("chart-donut");
    if (donutChart) donutChart.destroy();
    donutChart = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels: labels.length ? labels : ["Belum ada data"],
        datasets: [{
          data: data.length ? data : [1],
          backgroundColor: labels.length ? CHART_COLORS : ["#E4EAE0"],
          borderWidth: 0,
        }]
      },
      options: { plugins: { legend: { display: false } }, cutout: "62%" }
    });
    const legend = document.getElementById("donut-legend");
    legend.innerHTML = labels.map((l, i) => {
      const pct = Math.round((data[i] / total) * 100);
      return `<li><span class="sw" style="background:${CHART_COLORS[i % CHART_COLORS.length]}"></span>${escapeHTML(l)}<b>${pct}% (${fmtWeight(data[i])})</b></li>`;
    }).join("") || `<li>Belum ada data komoditas.</li>`;
  }

  /* ============ Profile ============ */
  function renderProfile() {
    document.getElementById("profile-name").textContent = state.profile.name;
    document.getElementById("profile-email").textContent = state.profile.email;
  }
  function fillProfileForm() {
    document.getElementById("pf-name").value = state.profile.name;
    document.getElementById("pf-email").value = state.profile.email;
    document.getElementById("pf-location").value = state.profile.location || "";
  }
  document.getElementById("form-profile").addEventListener("submit", (ev) => {
    ev.preventDefault();
    state.profile = {
      name: document.getElementById("pf-name").value.trim() || "Petani",
      email: document.getElementById("pf-email").value.trim(),
      location: document.getElementById("pf-location").value.trim(),
    };
    persistProfile();
    toast("Profil diperbarui");
    goBack();
  });
  document.getElementById("btn-logout").addEventListener("click", () => {
    navStack = ["splash"];
    showView("splash", { replace: true });
  });
  document.getElementById("btn-about").addEventListener("click", () => toast("PanenKu v1.0 — Pencatatan hasil panen"));
  document.getElementById("btn-help").addEventListener("click", () => toast("Butuh bantuan? Hubungi tim PanenKu di bantuan@panenku.app"));

  /* ============ Commodities ============ */
  function renderCommodities() {
    document.getElementById("commodity-list").innerHTML = state.commodities.map(c => {
      const isDefault = DEFAULT_COMMODITIES.includes(c);
      return `<li>
        <span>${iconFor(c)} ${escapeHTML(c)}</span>
        ${isDefault ? `<span class="default-tag">Bawaan</span>` : `<button data-c="${escapeHTML(c)}">Hapus</button>`}
      </li>`;
    }).join("");
    document.querySelectorAll("#commodity-list button[data-c]").forEach(btn => {
      btn.addEventListener("click", () => {
        const c = btn.getAttribute("data-c");
        state.commodities = state.commodities.filter(x => x !== c);
        persistCommodities();
        renderCommodities();
        toast("Komoditas dihapus");
      });
    });
  }
  document.getElementById("btn-add-commodity").addEventListener("click", () => {
    const input = document.getElementById("new-commodity");
    const val = input.value.trim();
    if (!val) return;
    if (state.commodities.includes(val)) { toast("Komoditas sudah ada"); return; }
    state.commodities.push(val);
    persistCommodities();
    input.value = "";
    renderCommodities();
    toast("Komoditas ditambahkan");
  });

  /* ============ Settings ============ */
  function fillSettings() {
    document.getElementById("toggle-dark").checked = !!state.settings.dark;
    document.getElementById("setting-currency").value = state.settings.currency;
  }
  document.getElementById("toggle-dark").addEventListener("change", (e) => {
    state.settings.dark = e.target.checked;
    document.body.classList.toggle("dark", state.settings.dark);
    persistSettings();
  });
  document.getElementById("setting-currency").addEventListener("change", (e) => {
    state.settings.currency = e.target.value;
    persistSettings();
    toast("Mata uang diperbarui");
  });
  document.getElementById("btn-reset-data").addEventListener("click", () => {
    if (!confirm("Semua data panen akan dihapus permanen. Lanjutkan?")) return;
    state.entries = [];
    persistEntries();
    toast("Semua data dihapus");
    showView("home");
  });

  /* ============ Toast ============ */
  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  /* ============ Init ============ */
  if (state.settings.dark) document.body.classList.add("dark");
  showView("splash", { replace: true });
})();
