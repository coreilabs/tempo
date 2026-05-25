"use strict";

const ADMIN_PASSWORD = "Amor123456";
const TODAY = toDateKey(new Date());
const DEFAULT_SETTINGS = {
  weekdayBlocks: [
    { start: "16:00", end: "18:30" },
    { start: "19:00", end: "19:30" }
  ],
  weekendBlocks: [
    { start: "09:00", end: "11:30" },
    { start: "12:00", end: "18:30" }
  ],
  sounds: true,
  notifications: false,
  darkMode: true
};

let state = {
  participantsByDate: {},
  settings: structuredClone(DEFAULT_SETTINGS),
  logs: [],
  runtime: {
    paused: false,
    pausedAt: null,
    pausedTotalMs: 0,
    skippedIds: {}
  }
};

let participantsTable = null;
let notified = new Set();
let lastActiveSlot = null;
let notificationCounter = 1;

const els = {};

document.addEventListener("DOMContentLoaded", init);

async function init() {
  cacheElements();
  const saved = await TempoStorage.load();
  state = normalizeState(saved);
  ensureToday();
  applyTheme();
  fillSettingsForm();
  bindEvents();
  renderAll();
  setInterval(tick, 1000);
  tick();
  registerServiceWorker();
}

function cacheElements() {
  [
    "clock", "todayLabel", "scheduleLabel", "currentName", "currentTime", "nextName", "nextTime",
    "timerState", "countdown", "progressBar", "pauseButton", "nextButton", "soundButton",
    "alertBanner", "participantForm", "participantName", "participantsBody", "queueList",
    "totalTime", "adminButton", "adminModal", "closeAdminButton", "adminLogin",
    "adminContent", "loginForm", "adminPassword", "settingsForm",
    "weekdayBlocks", "weekendBlocks", "addWeekdayBlock", "addWeekendBlock", "notificationsInput",
    "darkModeInput", "soundsInput", "restoreDefaultsButton",
    "exportJsonButton", "importJsonInput", "logsList"
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function bindEvents() {
  els.participantForm.addEventListener("submit", addParticipant);
  els.pauseButton.addEventListener("click", togglePause);
  els.nextButton.addEventListener("click", skipCurrentParticipant);
  els.soundButton.addEventListener("click", toggleSound);
  els.adminButton.addEventListener("click", openAdmin);
  els.closeAdminButton.addEventListener("click", closeAdmin);
  els.adminModal.addEventListener("click", closeAdminOnBackdrop);
  els.loginForm.addEventListener("submit", loginAdmin);
  els.settingsForm.addEventListener("submit", saveSettings);
  els.addWeekdayBlock.addEventListener("click", () => addScheduleBlock("weekday"));
  els.addWeekendBlock.addEventListener("click", () => addScheduleBlock("weekend"));
  els.restoreDefaultsButton.addEventListener("click", restoreDefaults);
  els.exportJsonButton.addEventListener("click", exportJson);
  els.importJsonInput.addEventListener("change", importJson);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}

function normalizeState(saved) {
  const next = saved && typeof saved === "object" ? saved : {};
  return {
    participantsByDate: next.participantsByDate || {},
    settings: {
      ...structuredClone(DEFAULT_SETTINGS),
      ...(next.settings || {})
    },
    logs: Array.isArray(next.logs) ? next.logs.slice(-80) : [],
    runtime: {
      paused: false,
      pausedAt: null,
      pausedTotalMs: Number(next.runtime?.pausedTotalMs || 0),
      skippedIds: next.runtime?.skippedIds || {}
    }
  };
}

function ensureToday() {
  if (!Array.isArray(state.participantsByDate[TODAY])) {
    state.participantsByDate[TODAY] = [];
  }
}

function getTodayParticipants() {
  return state.participantsByDate[TODAY].sort((a, b) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" })
  );
}

function saveSoon(logMessage) {
  if (logMessage) addLog(logMessage);
  TempoStorage.save(state);
}

function addLog(message) {
  state.logs.push({
    at: new Date().toISOString(),
    message
  });
  state.logs = state.logs.slice(-80);
}

function addParticipant(event) {
  event.preventDefault();
  const name = els.participantName.value.trim().replace(/\s+/g, " ");
  if (!name) return;

  const exists = getTodayParticipants().some((item) =>
    item.name.localeCompare(name, "pt-BR", { sensitivity: "base" }) === 0
  );

  if (exists) {
    showMessage("Nome já cadastrado hoje.", "warning");
    return;
  }

  state.participantsByDate[TODAY].push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name,
    createdAt: new Date().toISOString()
  });
  els.participantName.value = "";
  notified.clear();
  saveSoon(`Participante adicionado: ${name}`);
  renderAll();
}

async function editParticipant(id) {
  const participant = getTodayParticipants().find((item) => item.id === id);
  if (!participant) return;

  let nextName = null;
  if (window.Swal) {
    const result = await Swal.fire({
      title: "Editar participante",
      input: "text",
      inputValue: participant.name,
      confirmButtonText: "Salvar",
      cancelButtonText: "Cancelar",
      showCancelButton: true
    });
    nextName = result.isConfirmed ? result.value : null;
  } else {
    nextName = prompt("Novo nome:", participant.name);
  }

  nextName = String(nextName || "").trim().replace(/\s+/g, " ");
  if (!nextName) return;

  participant.name = nextName;
  saveSoon(`Participante editado: ${nextName}`);
  renderAll();
}

async function removeParticipant(id) {
  const participant = getTodayParticipants().find((item) => item.id === id);
  if (!participant) return;

  const ok = window.Swal
    ? (await Swal.fire({
        title: "Remover participante?",
        text: participant.name,
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Remover",
        cancelButtonText: "Cancelar"
      })).isConfirmed
    : confirm(`Remover ${participant.name}?`);

  if (!ok) return;

  state.participantsByDate[TODAY] = getTodayParticipants().filter((item) => item.id !== id);
  delete state.runtime.skippedIds[id];
  notified.clear();
  saveSoon(`Participante removido: ${participant.name}`);
  renderAll();
}

function togglePause() {
  if (state.runtime.paused) {
    state.runtime.pausedTotalMs += Date.now() - state.runtime.pausedAt;
    state.runtime.paused = false;
    state.runtime.pausedAt = null;
    saveSoon("Tempo retomado");
  } else {
    state.runtime.paused = true;
    state.runtime.pausedAt = Date.now();
    saveSoon("Tempo pausado");
  }
  renderAll();
  tick();
}

function skipCurrentParticipant() {
  const schedule = buildSchedule();
  const current = getCurrentSlot(schedule, getLogicalNow());
  if (!current) {
    showMessage("Não há participante ativo agora.", "info");
    return;
  }

  state.runtime.skippedIds[current.id] = TODAY;
  saveSoon(`Participante avançado: ${current.name}`);
  showMessage(`Avançado: ${current.name}`, "success");
  renderAll();
}

function toggleSound() {
  state.settings.sounds = !state.settings.sounds;
  saveSoon(`Sons ${state.settings.sounds ? "ativados" : "desativados"}`);
  renderAll();
}

function openAdmin() {
  els.adminModal.classList.add("is-open");
  els.adminModal.setAttribute("aria-hidden", "false");
  renderAdmin();
}

function closeAdmin() {
  els.adminModal.classList.remove("is-open");
  els.adminModal.setAttribute("aria-hidden", "true");
  sessionStorage.removeItem("tempoAdmin");
}

function closeAdminOnBackdrop(event) {
  if (event.target === els.adminModal) closeAdmin();
}

function loginAdmin(event) {
  event.preventDefault();
  if (els.adminPassword.value === ADMIN_PASSWORD) {
    sessionStorage.setItem("tempoAdmin", "1");
    els.adminPassword.value = "";
    renderAdmin();
    addLog("Login administrativo realizado");
    TempoStorage.save(state);
  } else {
    showMessage("Senha incorreta.", "error");
  }
}

function renderAdmin() {
  const logged = sessionStorage.getItem("tempoAdmin") === "1";
  els.adminLogin.hidden = logged;
  els.adminContent.hidden = !logged;
  if (logged) {
    fillSettingsForm();
    renderLogs();
  }
}

function fillSettingsForm() {
  renderScheduleEditor(els.weekdayBlocks, state.settings.weekdayBlocks, "weekday");
  renderScheduleEditor(els.weekendBlocks, state.settings.weekendBlocks, "weekend");
  els.notificationsInput.checked = Boolean(state.settings.notifications);
  els.darkModeInput.checked = Boolean(state.settings.darkMode);
  els.soundsInput.checked = Boolean(state.settings.sounds);
}

async function saveSettings(event) {
  event.preventDefault();
  const weekdayBlocks = readScheduleEditor(els.weekdayBlocks);
  const weekendBlocks = readScheduleEditor(els.weekendBlocks);

  if (!weekdayBlocks.length || !weekendBlocks.length) {
    showMessage("Informe pelo menos um bloco válido para cada tipo de dia.", "warning");
    return;
  }

  if (hasOverlappingBlocks(weekdayBlocks) || hasOverlappingBlocks(weekendBlocks)) {
    showMessage("Os horarios nao podem se sobrepor.", "warning");
    return;
  }

  const wantsNotifications = els.notificationsInput.checked;
  if (wantsNotifications) {
    const allowed = await requestNotificationPermission();
    if (!allowed) {
      els.notificationsInput.checked = false;
      showMessage("Notificacoes nao foram ativadas.", "warning");
      return;
    }
  }

  state.settings.weekdayBlocks = weekdayBlocks;
  state.settings.weekendBlocks = weekendBlocks;
  state.settings.notifications = wantsNotifications;
  state.settings.darkMode = els.darkModeInput.checked;
  state.settings.sounds = els.soundsInput.checked;
  applyTheme();
  saveSoon("Configurações salvas");
  renderAll();
  showMessage("Configurações salvas.", "success");
}

function restoreDefaults() {
  state.settings.weekdayBlocks = structuredClone(DEFAULT_SETTINGS.weekdayBlocks);
  state.settings.weekendBlocks = structuredClone(DEFAULT_SETTINGS.weekendBlocks);
  fillSettingsForm();
  saveSoon("Horários padrão restaurados");
  renderAll();
}

function renderScheduleEditor(container, blocks, type) {
  container.innerHTML = "";
  const safeBlocks = Array.isArray(blocks) && blocks.length ? blocks : [{ start: "08:00", end: "09:00" }];

  safeBlocks.forEach((block) => {
    const row = document.createElement("div");
    row.className = "schedule-row";
    row.dataset.type = type;
    row.innerHTML = `
      <label>
        Inicio
        <input type="time" data-schedule-start value="${escapeHtml(block.start || "08:00")}" required>
      </label>
      <label>
        Termino
        <input type="time" data-schedule-end value="${escapeHtml(block.end || "09:00")}" required>
      </label>
      <button class="danger-button" type="button" data-remove-schedule="${type}" ${safeBlocks.length === 1 ? "disabled" : ""}>Remover</button>
    `;
    container.appendChild(row);
  });

  container.querySelectorAll("[data-remove-schedule]").forEach((button) => {
    button.addEventListener("click", () => {
      button.closest(".schedule-row")?.remove();
      if (!container.querySelector(".schedule-row")) {
        addScheduleBlock(type);
      }
      refreshScheduleRemoveButtons(container);
    });
  });

  refreshScheduleRemoveButtons(container);
}

function addScheduleBlock(type) {
  const container = type === "weekday" ? els.weekdayBlocks : els.weekendBlocks;
  const blocks = readScheduleEditor(container);
  const last = blocks[blocks.length - 1] || { start: "08:00", end: "09:00" };
  const start = last.end || "08:00";
  const end = minutesToTime(Math.min(timeToMinutes(start) + 30, 23 * 60 + 59));
  renderScheduleEditor(container, [...blocks, { start, end }], type);
}

function readScheduleEditor(container) {
  return Array.from(container.querySelectorAll(".schedule-row"))
    .map((row) => {
      const start = row.querySelector("[data-schedule-start]")?.value;
      const end = row.querySelector("[data-schedule-end]")?.value;
      if (!start || !end || timeToMinutes(end) <= timeToMinutes(start)) return null;
      return { start, end };
    })
    .filter(Boolean)
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
}

function refreshScheduleRemoveButtons(container) {
  const rows = container.querySelectorAll(".schedule-row");
  rows.forEach((row) => {
    const button = row.querySelector("[data-remove-schedule]");
    if (button) button.disabled = rows.length === 1;
  });
}

function hasOverlappingBlocks(blocks) {
  return blocks.some((block, index) => {
    const next = blocks[index + 1];
    return next ? timeToMinutes(block.end) > timeToMinutes(next.start) : false;
  });
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `backup-tempo-${TODAY}.json`;
  link.click();
  URL.revokeObjectURL(url);
  saveSoon("Backup JSON exportado");
}

function importJson(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const imported = JSON.parse(reader.result);
      state = normalizeState(imported);
      ensureToday();
      applyTheme();
      saveSoon("Backup JSON importado");
      renderAll();
      showMessage("Backup importado.", "success");
    } catch (error) {
      showMessage("Arquivo JSON inválido.", "error");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

async function renderAll() {
  const schedule = buildSchedule();
  renderHeader(schedule);
  renderParticipants(schedule);
  renderQueue(schedule);
  renderLogs();
  els.pauseButton.textContent = state.runtime.paused ? "Retomar" : "Pausar";
  els.soundButton.textContent = `Som: ${state.settings.sounds ? "ligado" : "desligado"}`;
}

function renderHeader(schedule) {
  const blocks = getBlocksForDate(TODAY);
  els.todayLabel.textContent = formatDateLong(TODAY);
  els.scheduleLabel.textContent = `${isWeekend(TODAY) ? "Fim de semana" : "Dia de semana"}: ${formatBlocks(blocks)}`;
  els.totalTime.textContent = `${formatDuration(getTotalMinutes(blocks))} disponíveis`;

  if (!schedule.length) {
    els.currentName.textContent = "Nenhum participante";
    els.currentTime.textContent = "--";
    els.nextName.textContent = "--";
    els.nextTime.textContent = "--";
  }
}

function renderParticipants(schedule) {
  if (participantsTable) {
    participantsTable.destroy();
    participantsTable = null;
  }

  els.participantsBody.innerHTML = "";
  if (!schedule.length) {
    els.participantsBody.innerHTML = `
      <tr>
        <td colspan="6">Nenhum participante cadastrado</td>
      </tr>
    `;
  } else {
    const current = getCurrentSlot(schedule, getLogicalNow());
    const next = getNextSlot(schedule, getLogicalNow());
    schedule.forEach((item) => {
      const tr = document.createElement("tr");
      tr.dataset.id = item.id;
      if (current?.id === item.id) tr.classList.add("is-current");
      if (next?.id === item.id) tr.classList.add("is-next");
      tr.innerHTML = `
        <td data-label="Nome">${escapeHtml(item.name)}</td>
        <td data-label="Início">${item.start || "--"}</td>
        <td data-label="Término">${item.end || "--"}</td>
        <td data-label="Duração">${formatDuration(item.duration)}</td>
        <td data-label="Segmentos">${formatSegments(item.segments)}</td>
        <td data-label="Ações">
          <div class="row-actions">
            <button class="secondary-button" type="button" data-edit="${item.id}">Editar</button>
            <button class="danger-button" type="button" data-remove="${item.id}">Remover</button>
          </div>
        </td>
      `;
      els.participantsBody.appendChild(tr);
    });
  }

  els.participantsBody.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => editParticipant(button.dataset.edit));
  });
  els.participantsBody.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => removeParticipant(button.dataset.remove));
  });

  if (window.DataTable && schedule.length) {
    participantsTable = new DataTable("#participantsTable", {
      paging: false,
      searching: false,
      info: false,
      language: getDataTablesLanguage()
    });
  }
}

function renderQueue(schedule) {
  const now = getLogicalNow();
  const upcoming = schedule.filter((item) => getItemEndMinute(item) > minuteOfDay(now));
  els.queueList.innerHTML = "";

  if (!upcoming.length) {
    els.queueList.innerHTML = "<li>Nenhum próximo horário.</li>";
    return;
  }

  upcoming.slice(0, 8).forEach((item) => {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${escapeHtml(item.name)}</strong><small>${formatSegments(item.segments)}</small>`;
    els.queueList.appendChild(li);
  });
}

function renderLogs() {
  if (!els.logsList) return;
  els.logsList.innerHTML = "";
  state.logs.slice(-8).reverse().forEach((log) => {
    const li = document.createElement("li");
    li.textContent = `${formatDateTime(log.at)} - ${log.message}`;
    els.logsList.appendChild(li);
  });
}

function tick() {
  const now = getLogicalNow();
  els.clock.textContent = new Date().toLocaleTimeString("pt-BR");

  const schedule = buildSchedule();
  const current = state.runtime.paused ? getCurrentSlot(schedule, now) : getCurrentSlot(schedule, now);
  const next = getNextSlot(schedule, now);

  if (!schedule.length) {
    lastActiveSlot = null;
    updateNoParticipant();
    return;
  }

  if (!state.runtime.paused) {
    handleSlotTransition(schedule, current, next, now);
  }

  if (state.runtime.paused) {
    els.timerState.textContent = "Pausado";
    els.countdown.textContent = "Cronômetro pausado";
    els.progressBar.style.width = "0%";
  } else {
    els.timerState.textContent = "Em acompanhamento";
  }

  if (current && !state.runtime.paused) {
    const remaining = getRemainingMinutes(current, now);
    const progress = getProgressPercent(current, now);
    els.currentName.textContent = current.name;
    els.currentTime.textContent = formatSegments(current.segments);
    els.countdown.textContent = humanCountdown(remaining);
    els.progressBar.style.width = `${progress}%`;
    maybeAlert(current, remaining);
  } else if (!state.runtime.paused) {
    els.currentName.textContent = "Aguardando horário";
    els.currentTime.textContent = getNextAvailableMessage(schedule, now);
    els.countdown.textContent = getNextAvailableMessage(schedule, now);
    els.progressBar.style.width = "0%";
    els.alertBanner.hidden = true;
  }

  els.nextName.textContent = next?.name || "--";
  els.nextTime.textContent = next ? formatSegments(next.segments) : "--";
  updateLiveHighlights(schedule, current, next);
}

function updateNoParticipant() {
  els.currentName.textContent = "Nenhum participante";
  els.currentTime.textContent = "--";
  els.nextName.textContent = "--";
  els.nextTime.textContent = "--";
  els.timerState.textContent = state.runtime.paused ? "Pausado" : "Em acompanhamento";
  els.countdown.textContent = "Nenhum participante cadastrado";
  els.progressBar.style.width = "0%";
  els.alertBanner.hidden = true;
}

function updateLiveHighlights(schedule, current, next) {
  els.participantsBody.querySelectorAll("tr").forEach((row) => {
    row.classList.toggle("is-current", row.dataset.id === current?.id);
    row.classList.toggle("is-next", row.dataset.id === next?.id);
  });
  renderQueue(schedule);
}

function buildSchedule() {
  const participants = getTodayParticipants().filter((item) => state.runtime.skippedIds[item.id] !== TODAY);
  const blocks = getBlocksForDate(TODAY);
  const total = getTotalMinutes(blocks);
  const count = participants.length;
  if (!count || !total) return [];

  const base = Math.floor(total / count);
  let remainder = total % count;
  let cursor = 0;

  return participants.map((participant) => {
    const duration = base + (remainder > 0 ? 1 : 0);
    remainder -= 1;
    const segments = sliceBlocks(blocks, cursor, duration);
    cursor += duration;
    return {
      ...participant,
      duration,
      segments,
      start: segments[0]?.start || "",
      end: segments[segments.length - 1]?.end || ""
    };
  });
}

function getBlocksForDate(dateKey) {
  const source = isWeekend(dateKey) ? state.settings.weekendBlocks : state.settings.weekdayBlocks;
  return source
    .map((block) => ({
      start: block.start,
      end: block.end,
      startMinute: timeToMinutes(block.start),
      endMinute: timeToMinutes(block.end)
    }))
    .filter((block) => block.endMinute > block.startMinute)
    .sort((a, b) => a.startMinute - b.startMinute);
}

function sliceBlocks(blocks, offset, duration) {
  let remainingOffset = offset;
  let remainingDuration = duration;
  const segments = [];

  for (const block of blocks) {
    const blockDuration = block.endMinute - block.startMinute;
    if (remainingOffset >= blockDuration) {
      remainingOffset -= blockDuration;
      continue;
    }

    const startMinute = block.startMinute + remainingOffset;
    const available = block.endMinute - startMinute;
    const used = Math.min(available, remainingDuration);
    segments.push({
      start: minutesToTime(startMinute),
      end: minutesToTime(startMinute + used),
      startMinute,
      endMinute: startMinute + used
    });
    remainingDuration -= used;
    remainingOffset = 0;
    if (remainingDuration <= 0) break;
  }

  return segments;
}

function getCurrentSlot(schedule, now) {
  const minute = minuteOfDay(now);
  return schedule.find((item) =>
    item.segments.some((segment) => minute >= segment.startMinute && minute < segment.endMinute)
  );
}

function getNextSlot(schedule, now) {
  const minute = minuteOfDay(now);
  return schedule.find((item) => item.segments.some((segment) => segment.startMinute > minute)) || null;
}

function getRemainingMinutes(item, now) {
  const minute = minuteOfDay(now);
  return item.segments.reduce((total, segment) => {
    if (minute < segment.startMinute) return total + (segment.endMinute - segment.startMinute);
    if (minute >= segment.startMinute && minute < segment.endMinute) return total + (segment.endMinute - minute);
    return total;
  }, 0);
}

function getProgressPercent(item, now) {
  const remaining = getRemainingMinutes(item, now);
  return Math.min(100, Math.max(0, ((item.duration - remaining) / item.duration) * 100));
}

function getItemEndMinute(item) {
  return item.segments[item.segments.length - 1]?.endMinute || 0;
}

function getNextAvailableMessage(schedule, now) {
  const next = getNextSlot(schedule, now);
  if (next) return `Próximo horário: ${next.start}`;
  return "Tempo disponível encerrado";
}

function handleSlotTransition(schedule, current, next, now) {
  const minute = minuteOfDay(now);

  if (!lastActiveSlot) {
    lastActiveSlot = current || null;
    return;
  }

  if (current?.id === lastActiveSlot.id) return;

  const previous = schedule.find((item) => item.id === lastActiveSlot.id) || lastActiveSlot;
  if (getItemEndMinute(previous) <= minute) {
    notifySlotEnded(previous, current || next);
  }

  lastActiveSlot = current || null;
}

function notifySlotEnded(previous, next) {
  const key = `${previous.id}-ended`;
  if (notified.has(key)) return;
  notified.add(key);

  const body = next
    ? `Tempo de ${previous.name} acabou. Agora e a vez de ${next.name}, das ${next.start} as ${next.end}.`
    : `Tempo de ${previous.name} acabou. Nao ha proximo participante programado.`;

  els.alertBanner.textContent = body;
  els.alertBanner.hidden = false;
  if (state.settings.sounds) playBeep();
  sendNotification("Controle de tempo", body);
}

function maybeAlert(item, remaining) {
  const keys = [
    { key: "5", limit: 5, text: `Faltam 5 minutos para ${item.name}.` },
    { key: "1", limit: 1, text: `Falta 1 minuto para ${item.name}.` },
    { key: "0", limit: 0, text: `Tempo encerrando para ${item.name}.` }
  ];

  const alert = keys.find((entry) => remaining <= entry.limit && !notified.has(`${item.id}-${entry.key}`));
  if (!alert) {
    els.alertBanner.hidden = remaining > 5;
    return;
  }

  notified.add(`${item.id}-${alert.key}`);
  els.alertBanner.textContent = alert.text;
  els.alertBanner.hidden = false;
  if (state.settings.sounds) playBeep();
  sendNotification("Controle de tempo", alert.text);
}

async function sendNotification(title, body) {
  if (!state.settings.notifications) return;

  const localNotifications = getLocalNotificationsPlugin();
  if (localNotifications) {
    const allowed = await requestNotificationPermission();
    if (!allowed) return;
    await localNotifications.schedule({
      notifications: [{
        id: notificationCounter++,
        title,
        body,
        schedule: { at: new Date(Date.now() + 250) },
        sound: state.settings.sounds ? "default" : undefined
      }]
    });
    return;
  }

  sendBrowserNotification(title, body);
}

async function requestNotificationPermission() {
  const localNotifications = getLocalNotificationsPlugin();

  if (localNotifications) {
    const current = await localNotifications.checkPermissions();
    if (current.display === "granted") return true;
    const requested = await localNotifications.requestPermissions();
    return requested.display === "granted";
  }

  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  return (await Notification.requestPermission()) === "granted";
}

function getLocalNotificationsPlugin() {
  return window.Capacitor?.Plugins?.LocalNotifications || null;
}

function sendBrowserNotification(title, body) {
  if ("Notification" in window && Notification.permission === "granted") {
    new Notification(title, { body });
  }
}

function playBeep() {
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = 740;
    gain.gain.value = 0.05;
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.18);
  } catch (error) {
    console.warn("Som indisponível.", error);
  }
}

function applyTheme() {
  document.body.classList.toggle("dark", Boolean(state.settings.darkMode));
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("service-worker.js").catch(console.warn);
  }
}

function getTotalMinutes(blocks) {
  return blocks.reduce((total, block) => total + (block.endMinute - block.startMinute), 0);
}

function isWeekend(dateKey) {
  const date = new Date(`${dateKey}T12:00:00`);
  const day = date.getDay();
  return day === 0 || day === 6;
}

function getLogicalNow() {
  const now = Date.now();
  const pausedExtra = state.runtime.paused ? now - state.runtime.pausedAt : 0;
  return new Date(now - state.runtime.pausedTotalMs - pausedExtra);
}

function timeToMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function minuteOfDay(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateLong(dateKey) {
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

function formatDateShort(dateKey) {
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString("pt-BR");
}

function formatDateTime(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatDuration(minutes) {
  if (!minutes) return "0 min";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (!hours) return `${mins} min`;
  if (!mins) return `${hours}h`;
  return `${hours}h ${mins}min`;
}

function formatBlocks(blocks) {
  return blocks.map((block) => `${block.start} às ${block.end}`).join(" e ");
}

function formatSegments(segments) {
  if (!segments.length) return "--";
  return segments.map((segment) => `${segment.start} às ${segment.end}`).join(" / ");
}

function humanCountdown(minutes) {
  if (minutes <= 0) return "tempo encerrando";
  if (minutes <= 1) return "falta 1 minuto";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (!hours) return `faltam ${mins} minutos`;
  if (!mins) return `faltam ${hours} ${hours === 1 ? "hora" : "horas"}`;
  return `faltam ${hours} ${hours === 1 ? "hora" : "horas"} e ${mins} minutos`;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function showMessage(text, icon = "info") {
  if (window.Swal) {
    Swal.fire({
      toast: true,
      position: "top-end",
      timer: 2200,
      showConfirmButton: false,
      icon,
      title: text
    });
  } else {
    alert(text);
  }
}

function getDataTablesLanguage() {
  return {
    emptyTable: "Nenhum registro encontrado",
    info: "Mostrando _START_ até _END_ de _TOTAL_ registros",
    infoEmpty: "Mostrando 0 até 0 de 0 registros",
    infoFiltered: "(filtrado de _MAX_ registros no total)",
    lengthMenu: "Mostrar _MENU_ registros",
    loadingRecords: "Carregando...",
    processing: "Processando...",
    search: "Pesquisar:",
    zeroRecords: "Nenhum registro encontrado",
    paginate: {
      first: "Primeiro",
      last: "Último",
      next: "Próximo",
      previous: "Anterior"
    },
    aria: {
      sortAscending: ": ativar para ordenar a coluna de forma crescente",
      sortDescending: ": ativar para ordenar a coluna de forma decrescente"
    }
  };
}
