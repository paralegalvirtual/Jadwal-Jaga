(() => {
  const STORAGE_KEY = "posko-lebaran-2027";
  const shifts = [
    { name: "Pagi", time: "06.00–14.00", tone: "morning" },
    { name: "Sore", time: "14.00–22.00", tone: "afternoon" },
    { name: "Malam", time: "22.00–06.00", tone: "night" },
  ];
  const elements = {
    startDate: document.querySelector("#start-date"),
    dayCount: document.querySelector("#day-count"),
    scheduleForm: document.querySelector("#schedule-form"),
    guardForm: document.querySelector("#guard-form"),
    guardName: document.querySelector("#guard-name"),
    guardAddress: document.querySelector("#guard-address"),
    guardPhone: document.querySelector("#guard-phone"),
    guardList: document.querySelector("#guard-list"),
    teamEmpty: document.querySelector("#team-empty"),
    teamCount: document.querySelector("#team-count"),
    scheduleDays: document.querySelector("#schedule-days"),
    scheduleEmpty: document.querySelector("#schedule-empty"),
    printButton: document.querySelector("#print-button"),
    toast: document.querySelector("#toast"),
  };
  let state = loadState();
  let toastTimer;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        guards: Array.isArray(saved.guards) ? saved.guards : [],
        startDate: typeof saved.startDate === "string" ? saved.startDate : "2027-03-10",
        days: Number.isInteger(saved.days) && saved.days > 0 && saved.days <= 31 ? saved.days : 5,
      };
    } catch (error) {
      console.error("Gagal membaca data lokal:", error);
      return { guards: [], startDate: "2027-03-10", days: 5 };
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error("Gagal menyimpan data lokal:", error);
      showToast("Data tidak dapat disimpan di perangkat ini.", true);
    }
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
  }

  function initials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  }

  function showToast(message, isError = false) {
    elements.toast.textContent = message;
    elements.toast.classList.toggle("error", isError);
    elements.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2800);
  }

  function formatDate(date) {
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(date);
  }

  function dateFromOffset(dateString, offset) {
    const date = new Date(`${dateString}T12:00:00`);
    date.setDate(date.getDate() + offset);
    return date;
  }

  function renderGuards() {
    elements.teamCount.textContent = `${state.guards.length} orang`;
    document.querySelector("#stat-guards").textContent = state.guards.length;
    elements.teamEmpty.hidden = state.guards.length > 0;
    elements.guardList.innerHTML = state.guards.map((guard) => `
      <div class="guard-row">
        <div class="guard-avatar">${escapeHtml(initials(guard.name))}</div>
        <div class="guard-info"><strong>${escapeHtml(guard.name)}</strong><span>${escapeHtml(guard.phone)} · ${escapeHtml(guard.address)}</span></div>
        <button class="remove-guard" type="button" aria-label="Hapus ${escapeHtml(guard.name)}" data-remove="${escapeHtml(guard.id)}">×</button>
      </div>`).join("");
  }

  function renderStats() {
    const end = dateFromOffset(state.startDate, state.days - 1);
    document.querySelector("#stat-days").textContent = state.days;
    document.querySelector("#stat-days-caption").textContent = state.days;
    document.querySelector("#stat-shifts").textContent = state.days * 3;
    document.querySelector("#stat-slots").textContent = state.days * 6;
    document.querySelector("#stat-date-range").textContent = `${formatDate(new Date(`${state.startDate}T12:00:00`))} – ${formatDate(end)}`;
    document.querySelector("#schedule-caption").textContent = `${formatDate(new Date(`${state.startDate}T12:00:00`))} – ${formatDate(end)} · ${state.days} hari pengamanan`;
  }

  function generateSchedule() {
    const days = Number(elements.dayCount.value);
    const startDate = elements.startDate.value;
    if (!startDate || !Number.isInteger(days) || days < 1 || days > 31) {
      showToast("Masukkan tanggal mulai dan jumlah hari antara 1–31.", true);
      return;
    }
    state.startDate = startDate;
    state.days = days;
    persist();
    renderStats();
    if (state.guards.length < 6) {
      elements.scheduleDays.replaceChildren();
      elements.scheduleEmpty.hidden = false;
      elements.scheduleEmpty.querySelector("h3").textContent = "Petugas belum mencukupi";
      elements.scheduleEmpty.querySelector("p").textContent = `Jadwal perlu 6 petugas berbeda. Saat ini baru ada ${state.guards.length}. Tambahkan ${6 - state.guards.length} petugas lagi.`;
      elements.printButton.disabled = true;
      showToast("Tambahkan minimal 6 petugas untuk mengisi semua shift.", true);
      return;
    }
    elements.scheduleEmpty.hidden = true;
    elements.printButton.disabled = false;
    const schedule = Array.from({ length: days }, (_, dayIndex) => {
      const dayDate = dateFromOffset(startDate, dayIndex);
      const shiftMarkup = shifts.map((shift, shiftIndex) => {
        const firstIndex = (dayIndex * 6 + shiftIndex * 2) % state.guards.length;
        const secondIndex = (firstIndex + 1) % state.guards.length;
        const assigned = [state.guards[firstIndex], state.guards[secondIndex]];
        return `<div class="shift-column">
          <div class="shift-column-title"><i class="time-dot ${shift.tone}"></i>${shift.name}<small>${shift.time}</small></div>
          ${assigned.map((guard) => `<div class="assignee"><span class="assignee-avatar">${escapeHtml(initials(guard.name))}</span><span>${escapeHtml(guard.name)}</span></div>`).join("")}
        </div>`;
      }).join("");
      return `<article class="schedule-day"><div class="day-header"><strong>Hari ${dayIndex + 1}</strong><span>${formatDate(dayDate)}</span></div><div class="day-shifts">${shiftMarkup}</div></article>`;
    }).join("");
    elements.scheduleDays.innerHTML = schedule;
    showToast("Jadwal pengamanan berhasil dibuat.");
  }

  elements.guardForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = elements.guardName.value.trim();
    const address = elements.guardAddress.value.trim();
    const phone = elements.guardPhone.value.trim();
    if (!name || !address || !phone) return;
    if (state.guards.some((guard) => guard.phone.replace(/\D/g, "") === phone.replace(/\D/g, ""))) {
      showToast("Nomor telepon tersebut sudah terdaftar.", true);
      return;
    }
    state.guards.push({ id: crypto.randomUUID(), name, address, phone });
    persist();
    renderGuards();
    elements.guardForm.reset();
    showToast(`${name} ditambahkan ke regu.`);
    if (state.guards.length >= 6) generateSchedule();
  });

  elements.guardList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove]");
    if (!button) return;
    state.guards = state.guards.filter((guard) => guard.id !== button.dataset.remove);
    persist();
    renderGuards();
    if (state.guards.length < 6) {
      elements.scheduleDays.replaceChildren();
      elements.scheduleEmpty.hidden = false;
      elements.scheduleEmpty.querySelector("h3").textContent = "Petugas belum mencukupi";
      elements.scheduleEmpty.querySelector("p").textContent = `Jadwal perlu 6 petugas berbeda. Saat ini baru ada ${state.guards.length}. Tambahkan ${6 - state.guards.length} petugas lagi.`;
      elements.printButton.disabled = true;
    } else {
      generateSchedule();
    }
    showToast("Petugas dihapus dari regu.");
  });

  elements.scheduleForm.addEventListener("submit", (event) => {
    event.preventDefault();
    generateSchedule();
  });
  document.querySelector("#empty-generate").addEventListener("click", generateSchedule);
  elements.printButton.addEventListener("click", () => window.print());
  document.querySelectorAll(".nav-link").forEach((link) => link.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
  }));
  elements.startDate.value = state.startDate;
  elements.dayCount.value = state.days;
  renderGuards();
  renderStats();
  if (state.guards.length >= 6) generateSchedule();
})();
