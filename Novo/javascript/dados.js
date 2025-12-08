// DADOS.JS - SISTEMA COMPLETO DE ANÁLISE DE DADOS AQUAFLUX - VERSÃO 2.1
// Data: 08/12/2025

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import {
  getDatabase,
  ref,
  get,
  onValue
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import {
  initializeAppCheck,
  ReCaptchaV3Provider
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js";

/* ============================================================
   CONFIGURAÇÃO FIREBASE
   ============================================================ */

const firebaseConfig = {
  apiKey: "AIzaSyBycnpeGWw-ecRDXLxdOrNAMhfQzLWwp4",
  authDomain: "aqua-flux.firebaseapp.com",
  databaseURL: "https://aqua-flux-default-rtdb.firebaseio.com",
  projectId: "aqua-flux",
  storageBucket: "aqua-flux.firebasestorage.app",
  messagingSenderId: "188013221293",
  appId: "1:188013221293:web:c98dc4ef68966f95677d24",
  measurementId: "G-1651EB8ML3"
};

const app = initializeApp(firebaseConfig);

// App Check
try {
  const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider("6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo"),
    isTokenAutoRefreshEnabled: true
  });
  console.log("✅ [INFO] App Check inicializado com sucesso");
} catch (err) {
  console.warn("⚠️ [WARN] App Check não inicializado", err);
}

const database = getDatabase(app);

/* ============================================================
   VARIÁVEIS GLOBAIS
   ============================================================ */

let currentUser = null;
let firebaseUserData = null;
let userDevices = [];
let allHistory = [];
let charts = {
  activations: null,
  time: null,
  hourly: null,
  efficiency: null
};
let statsCache = null;
let isLoading = false;
let chartsInitialized = false;

/* ============================================================
   SISTEMA DE LOGS
   ============================================================ */

const Logger = {
  info(message, data = null) {
    console.log(`ℹ️ [INFO] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
  },
  success(message, data = null) {
    console.log(`✅ [SUCCESS] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
  },
  warning(message, data = null) {
    console.warn(`⚠️ [WARN] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
  },
  error(message, error = null) {
    console.error(`❌ [ERROR] ${new Date().toLocaleTimeString()} - ${message}`, error || "");
  },
  debug(message, data = null) {
    console.log(`🐞 [DEBUG] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
  }
};

/* ============================================================
   SISTEMA DE NOTIFICAÇÕES (TOASTS EMBUTIDOS NO HTML)
   ============================================================ */

function createToastContainer() {
  const container = document.createElement("div");
  container.id = "toast-container";
  container.className = "toast-container";
  document.body.appendChild(container);
  return container;
}

function removeToast(toast) {
  toast.classList.remove("show");
  toast.classList.add("removing");
  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 300);
}

function showNotification(message, type = "info", duration = 5000) {
  Logger.info(`Notificação (${type}) - ${message}`);

  let container = document.getElementById("toast-container");
  if (!container) {
    container = createToastContainer();
  }

  const icons = {
    success: "✔️",
    error: "❌",
    warning: "⚠️",
    info: "ℹ️"
  };

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <div class="toast-icon">${icons[type] || icons.info}</div>
    <div class="toast-content">
      <div class="toast-message">${message}</div>
    </div>
    <button class="toast-close" aria-label="Fechar">&times;</button>
  `;

  container.appendChild(toast);

  // animação
  setTimeout(() => toast.classList.add("show"), 10);

  // fechar manual
  toast.querySelector(".toast-close").onclick = () => removeToast(toast);

  // auto fechar
  if (duration > 0) {
    setTimeout(() => removeToast(toast), duration);
  }

  return toast;
}

/* ============================================================
   AUTENTICAÇÃO / USUÁRIO
   ============================================================ */

function initializeUser() {
  Logger.info("Verificando autenticação do usuário (dados.js)...");
  const userData = localStorage.getItem("aquafluxuserdata") || localStorage.getItem("aquaflux-userdata");
  if (!userData) {
    Logger.warning("Usuário não autenticado, redirecionando para login...");
    showNotification("Sessão expirada. Redirecionando para o login...", "warning");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 2000);
    return false;
  }

  try {
    currentUser = JSON.parse(userData);
    Logger.success("Usuário autenticado", { userId: currentUser.userId, nome: currentUser.nome });
    return true;
  } catch (error) {
    Logger.error("Erro ao processar dados do usuário", error);
    localStorage.removeItem("aquafluxuserdata");
    localStorage.removeItem("aquaflux-userdata");
    window.location.href = "login.html";
    return false;
  }
}

/* ============================================================
   INICIALIZAÇÃO UI
   ============================================================ */

function initializeUI() {
  Logger.info("Inicializando UI da seção de dados...");

  // Nome do usuário no topo, se existir
  const userNameEl = document.getElementById("user-name") || document.getElementById("headerUserName");
  if (userNameEl && currentUser) {
    userNameEl.textContent = currentUser.nome || currentUser.email || "Usuário";
  }

  // Botão de logout (se existir na tela)
  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      Logger.info("Logout solicitado pela UI (dados.js)");
      localStorage.removeItem("aquafluxuserdata");
      localStorage.removeItem("aquaflux-userdata");
      showNotification("Logout realizado com sucesso.", "success");
      setTimeout(() => (window.location.href = "login.html"), 1000);
    });
  }

  Logger.success("UI de dados inicializada.");
}

/* ============================================================
   CARREGAMENTO DE DADOS PRINCIPAL
   ============================================================ */

async function loadAllData() {
  if (isLoading) {
    Logger.warning("Carregamento já em andamento, ignorando chamada duplicada.");
    return;
  }

  isLoading = true;
  Logger.info("Iniciando carregamento completo de dados (usuário, dispositivos, histórico)...");

  try {
    await loadUserData();
    await loadUserDevices();
    await loadHistoryData();
    processAndDisplayData();
    Logger.success("Todos os dados carregados e processados com sucesso.");
    showNotification("Dados atualizados com sucesso!", "success", 3000);
  } catch (error) {
    Logger.error("Erro ao carregar dados completos", error);
    showNotification("Erro ao carregar dados. Tente novamente mais tarde.", "error");
  } finally {
    isLoading = false;
  }
}

/* ------------------ USUÁRIO ------------------ */

async function loadUserData() {
  Logger.info("Carregando dados do usuário do Firebase...");
  if (!currentUser || !currentUser.userId) {
    throw new Error("Usuário não definido em currentUser.");
  }

  try {
    const userRef = ref(database, `users/${currentUser.userId}`);
    const snapshot = await get(userRef);
    if (snapshot.exists()) {
      firebaseUserData = snapshot.val();
      Logger.success("Dados do usuário carregados", {
        nome: firebaseUserData.nome,
        email: firebaseUserData.email
      });
    } else {
      Logger.error("Dados do usuário não encontrados no Firebase");
      showNotification("Dados do usuário não encontrados no servidor.", "error");
    }
  } catch (error) {
    Logger.error("Erro ao carregar dados do usuário", error);
    throw error;
  }
}

/* ------------------ DISPOSITIVOS ------------------ */

async function loadUserDevices() {
  Logger.info("Carregando dispositivos vinculados ao usuário...");
  userDevices = [];

  try {
    const arduinosRef = ref(database, "arduinos");
    const snapshot = await get(arduinosRef);
    if (snapshot.exists()) {
      const arduinos = snapshot.val();
      Object.keys(arduinos).forEach((espId) => {
        const esp = arduinos[espId];
        if (esp && esp.userId === currentUser.userId) {
          userDevices.push({
            id: espId,
            name: esp.deviceName || espId.replace("_", " "),
            online: !!esp.online,
            state: esp.state || false,
            lastSeen: esp.lastSeen || 0,
            waterFlow: esp.waterFlow || 5.0
          });
          Logger.debug("Dispositivo encontrado para o usuário", { espId, esp });
        }
      });
      Logger.success("Total de dispositivos encontrados", userDevices.length);
    } else {
      Logger.warning("Nenhum dispositivo encontrado no nó 'arduinos'");
    }

    // Preencher select de dispositivos na tela de dados
    const deviceFilter = document.getElementById("deviceFilter");
    if (deviceFilter) {
      deviceFilter.innerHTML = `<option value="all">Todos os Dispositivos</option>`;
      userDevices.forEach((d) => {
        const opt = document.createElement("option");
        opt.value = d.id;
        opt.textContent = d.name;
        deviceFilter.appendChild(opt);
      });
    }
  } catch (error) {
    Logger.error("Erro ao carregar dispositivos", error);
    throw error;
  }
}

/* ------------------ HISTÓRICO ------------------ */

async function loadHistoryData() {
  Logger.info("Carregando histórico de ativações...");
  allHistory = [];

  try {
    const historyRef = ref(database, "history");
    const snapshot = await get(historyRef);

    if (!snapshot.exists()) {
      Logger.warning("Nenhum histórico encontrado no nó 'history'");
      return;
    }

    const historyData = snapshot.val();
    Logger.debug("Dados brutos do histórico", historyData);

    Object.keys(historyData).forEach((espId) => {
      const userDevice = userDevices.find((d) => d.id === espId);
      if (!userDevice) {
        Logger.debug("Histórico ignorado (ESP não pertence a este usuário)", espId);
        return;
      }

      const espHistory = historyData[espId];
      Logger.debug("Processando histórico do ESP", espId);

      Object.keys(espHistory).forEach((activationId) => {
        const record = espHistory[activationId];

        if (!record || typeof record !== "object") {
          Logger.warning("Registro de histórico inválido", { activationId, record });
          return;
        }

        const data = record.data || "";
        const tempoLigado = record.tempoLigado || "00:00:00.00";
        const lm = parseFloat(record.lm || "0") || 0;
        const tipo = record.tipo || "manual"; // "manual" ou "automatico"
        const espIdFromRecord = record.espId || espId;

        const historyRecord = {
          id: activationId,
          espId: espIdFromRecord,
          espName: userDevice.name,
          data: data,
          tempoLigado: tempoLigado,
          lm: lm,
          tipo: tipo,
          userId: record.userId || currentUser.userId,
          timestamp: parseDateTime(data, tempoLigado)
        };

        allHistory.push(historyRecord);
        Logger.debug("Registro processado", historyRecord);
      });
    });

    // ordenar por timestamp desc
    allHistory.sort((a, b) => b.timestamp - a.timestamp);
    Logger.success("Total de registros de histórico carregados", allHistory.length);
  } catch (error) {
    Logger.error("Erro ao carregar histórico", error);
    throw error;
  }
}

/* ============================================================
   PARSE DATA / TEMPO
   ============================================================ */

function parseDateTime(dateStr, timeStr) {
  try {
    if (!dateStr || typeof dateStr !== "string") {
      Logger.warning("Data inválida recebida, usando agora()", dateStr);
      return Date.now();
    }

    // Esperado: DD/MM/AAAA
    const dateParts = dateStr.split("/");
    if (dateParts.length !== 3) {
      Logger.warning("Formato de data inválido, usando agora()", dateStr);
      return Date.now();
    }

    const [day, month, year] = dateParts.map((n) => Number(n) || 0);

    // tempo: HH:MM:SS.mm
    const cleanTime = (timeStr || "00:00:00.00").split(".")[0];
    const timeParts = cleanTime.split(":").map((n) => Number(n) || 0);
    const [hour, minute, second] = [
      timeParts[0] || 0,
      timeParts[1] || 0,
      timeParts[2] || 0
    ];

    const ts = new Date(year, month - 1, day, hour, minute, second).getTime();
    if (isNaN(ts)) {
      Logger.warning("Timestamp gerado inválido, usando agora()", { dateStr, timeStr });
      return Date.now();
    }
    return ts;
  } catch (error) {
    Logger.error("Erro ao converter data/hora, usando agora()", error);
    return Date.now();
  }
}

function parseTempoLigado(tempoStr) {
  try {
    const cleanTime = (tempoStr || "00:00:00").split(".")[0];
    const parts = cleanTime.split(":").map((n) => Number(n) || 0);
    const hours = parts[0] || 0;
    const minutes = parts[1] || 0;
    const seconds = parts[2] || 0;
    return hours * 60 + minutes + seconds / 60;
  } catch (error) {
    Logger.error("Erro ao processar tempo ligado", error);
    return 0;
  }
}

/* ============================================================
   PROCESSAMENTO / ESTATÍSTICAS
   ============================================================ */

function calculateStatistics() {
  Logger.info("Calculando estatísticas gerais...");

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisWeekStart = new Date(today);
  thisWeekStart.setDate(today.getDate() - today.getDay());
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  let stats = {
    activationsMonth: 0,
    activationsToday: 0,
    timeToday: 0,
    timeWeek: 0,
    consumptionDaily: 0,
    consumptionWeekly: 0,
    consumptionMonthly: 0,
    activationsByDay: Array(7).fill(0),
    activationsByHour: Array(24).fill(0),
    timeByDay: Array(7).fill(0),
    dailyData: {},
    manualActivations: 0,
    autoActivations: 0,
    manualConsumption: 0,
    autoConsumption: 0
  };

  allHistory.forEach((record) => {
    const recordDate = new Date(record.timestamp);
    const timeMinutes = parseTempoLigado(record.tempoLigado);
    const consumption = record.lm * timeMinutes; // L/min * min = L

    // tipo
    if (record.tipo === "automatico") {
      stats.autoActivations++;
      stats.autoConsumption += consumption;
    } else {
      stats.manualActivations++;
      stats.manualConsumption += consumption;
    }

    // Mensal
    if (recordDate >= thisMonthStart) {
      stats.activationsMonth++;
      stats.consumptionMonthly += consumption;
    }

    // Diário
    if (recordDate >= today) {
      stats.activationsToday++;
      stats.timeToday += timeMinutes;
      stats.consumptionDaily += consumption;
    }

    // Semanal
    if (recordDate >= thisWeekStart) {
      stats.timeWeek += timeMinutes;
      stats.consumptionWeekly += consumption;
    }

    // por dia da semana
    const dayOfWeek = recordDate.getDay(); // 0-6
    stats.activationsByDay[dayOfWeek]++;
    stats.timeByDay[dayOfWeek] += timeMinutes;

    // por hora
    const hour = recordDate.getHours();
    if (!isNaN(hour) && hour >= 0 && hour < 24) {
      stats.activationsByHour[hour]++;
    }

    // dados diários detalhados (para IA/relatórios futuros)
    const dateKey = recordDate.toLocaleDateString("pt-BR");
    if (!stats.dailyData[dateKey]) {
      stats.dailyData[dateKey] = {
        activations: 0,
        time: 0,
        consumption: 0
      };
    }
    stats.dailyData[dateKey].activations++;
    stats.dailyData[dateKey].time += timeMinutes;
    stats.dailyData[dateKey].consumption += consumption;
  });

  Logger.success("Estatísticas calculadas", stats);
  return stats;
}

/* ============================================================
   ATUALIZAÇÃO DE UI (CARDS / BARRAS / CÍRCULOS)
   ============================================================ */

function updateElement(id, value) {
  const el = document.getElementById(id);
  if (el) {
    el.textContent = value;
  } else {
    Logger.warning(`Elemento não encontrado para atualização: ${id}`);
  }
}

function updateProgressCircle(elementId, value, max) {
  const element = document.getElementById(elementId);
  if (!element) return;
  const percent = Math.min((value / max) * 100 || 0, 100).toFixed(1);
  element.setAttribute("stroke-dasharray", `${percent}, 100`);
}

function updateStatCards(stats) {
  Logger.info("Atualizando cards de estatísticas...");

  updateElement("totalActivationsMonth", stats.activationsMonth);
  updateElement("activationsToday", stats.activationsToday);
  updateElement("timeTodayMinutes", `${Math.round(stats.timeToday)}min`);
  updateElement("timeWeekHours", `${(stats.timeWeek / 60).toFixed(1)}h`);
  updateElement("dailyWaterConsumption", `${Math.round(stats.consumptionDaily)}L`);
  updateElement("weeklyWaterConsumption", `${Math.round(stats.consumptionWeekly)}L`);
  updateElement("monthlyWaterConsumption", `${Math.round(stats.consumptionMonthly)}L`);

  // custo estimado (R$ 3,50 / m³ => 0,0035 por L)
  const cost = (stats.consumptionMonthly / 1000) * 3.5;
  updateElement("estimatedCost", `R$ ${cost.toFixed(2)}`);

  Logger.success("Cards de estatísticas atualizados.");
}

function updateWaterConsumption(stats) {
  Logger.info("Atualizando consumo de água (manual x automático)...");

  updateElement("autoConsumption", `${Math.round(stats.autoConsumption)}L`);
  updateElement("manualConsumption", `${Math.round(stats.manualConsumption)}L`);

  const total = stats.autoConsumption + stats.manualConsumption;
  let autoPercent = 0;
  let manualPercent = 0;
  if (total > 0) {
    autoPercent = (stats.autoConsumption / total) * 100;
    manualPercent = (stats.manualConsumption / total) * 100;
  }

  const autoFill = document.getElementById("autoFill");
  const manualFill = document.getElementById("manualFill");
  if (autoFill) autoFill.style.width = `${autoPercent.toFixed(1)}%`;
  if (manualFill) manualFill.style.width = `${manualPercent.toFixed(1)}%`;

  // círculos meta (50 / 350 / 1500 L)
  updateProgressCircle("dailyProgress", stats.consumptionDaily, 50);
  updateProgressCircle("weeklyProgress", stats.consumptionWeekly, 350);
  updateProgressCircle("monthlyProgress", stats.consumptionMonthly, 1500);

  Logger.success("Consumo de água atualizado.");
}

/* ============================================================
   GRÁFICOS (Chart.js)
   ============================================================ */

function initializeCharts() {
  Logger.info("Inicializando gráficos da aba Dados...");

  // Em vez de lançar erro se o canvas não existir, só loga e sai
  const activationsCanvas = document.getElementById("activationsChart");
  if (!activationsCanvas) {
    Logger.warning("Canvas activationsChart não encontrado (aba Dados ainda não visível?)");
  }

  const timeCanvas = document.getElementById("timeChart");
  if (!timeCanvas) {
    Logger.warning("Canvas timeChart não encontrado");
  }

  const hourlyCanvas = document.getElementById("hourlyChart");
  if (!hourlyCanvas) {
    Logger.warning("Canvas hourlyChart não encontrado");
  }

  const efficiencyCanvas = document.getElementById("efficiencyChart");
  if (!efficiencyCanvas) {
    Logger.warning("Canvas efficiencyChart não encontrado");
  }

  if (!activationsCanvas && !timeCanvas && !hourlyCanvas && !efficiencyCanvas) {
    Logger.warning("Nenhum canvas de gráfico disponível no momento, adiando inicialização.");
    return;
  }

  // Configurações globais Chart.js
  if (window.Chart) {
    Chart.defaults.font.family = "Inter, sans-serif";
    Chart.defaults.color = "#6b7280";
  }

  // Ativações por dia da semana
  if (activationsCanvas) {
    charts.activations = new Chart(activationsCanvas, {
      type: "bar",
      data: {
        labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
        datasets: [
          {
            label: "Ativações",
            data: Array(7).fill(0),
            backgroundColor: "rgba(75, 129, 201, 0.8)",
            borderColor: "rgba(75, 129, 201, 1)",
            borderWidth: 2,
            borderRadius: 8
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 }
          }
        }
      }
    });
    Logger.success("Gráfico de ativações criado.");
  }

  // Tempo por dia da semana
  if (timeCanvas) {
    charts.time = new Chart(timeCanvas, {
      type: "line",
      data: {
        labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
        datasets: [
          {
            label: "Tempo (minutos)",
            data: Array(7).fill(0),
            backgroundColor: "rgba(75, 129, 201, 0.2)",
            borderColor: "rgba(75, 129, 201, 1)",
            borderWidth: 3,
            fill: true,
            tension: 0.4,
            pointRadius: 5,
            pointBackgroundColor: "rgba(75, 129, 201, 1)"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } }
      }
    });
    Logger.success("Gráfico de tempo criado.");
  }

  // Distribuição horária
  if (hourlyCanvas) {
    charts.hourly = new Chart(hourlyCanvas, {
      type: "bar",
      data: {
        labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
        datasets: [
          {
            label: "Ativações",
            data: Array(24).fill(0),
            backgroundColor: "rgba(75, 129, 201, 0.6)",
            borderColor: "rgba(75, 129, 201, 1)",
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 }
          }
        }
      }
    });
    Logger.success("Gráfico horário criado.");
  }

  // Eficiência (placeholder, 98/2 até ter métrica real)
  if (efficiencyCanvas) {
    charts.efficiency = new Chart(efficiencyCanvas, {
      type: "doughnut",
      data: {
        labels: ["Sucesso", "Falhas"],
        datasets: [
          {
            data: [98, 2],
            backgroundColor: ["rgba(34, 197, 94, 0.8)", "rgba(239, 68, 68, 0.8)"],
            borderWidth: 0
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom"
          }
        }
      }
    });
    Logger.success("Gráfico de eficiência criado (placeholder).");
  }

  chartsInitialized = true;
  Logger.success("Todos os gráficos da seção de dados inicializados.");
}

function updateCharts(stats) {
  Logger.info("Atualizando dados dos gráficos...");

  if (charts.activations) {
    charts.activations.data.datasets[0].data = stats.activationsByDay;
    charts.activations.update();
    Logger.debug("Gráfico de ativações atualizado.");
  }

  if (charts.time) {
    charts.time.data.datasets[0].data = stats.timeByDay;
    charts.time.update();
    Logger.debug("Gráfico de tempo atualizado.");
  }

  if (charts.hourly) {
    charts.hourly.data.datasets[0].data = stats.activationsByHour;
    charts.hourly.update();
    Logger.debug("Gráfico horário atualizado.");
  }

  if (charts.efficiency) {
    // aqui você pode no futuro usar taxa de sucesso real
    charts.efficiency.update();
    Logger.debug("Gráfico de eficiência atualizado.");
  }

  Logger.success("Todos os gráficos atualizados com as estatísticas atuais.");
}

/* ============================================================
   HISTÓRICO (TABELA DETALHADA)
   ============================================================ */

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function updateHistoryTable() {
  Logger.info("Atualizando tabela de histórico detalhado...");

  const tableBody = document.getElementById("historyTableBody");
  if (!tableBody) {
    Logger.warning("Elemento 'historyTableBody' não encontrado.");
    return;
  }

  tableBody.innerHTML = "";

  const recentHistory = allHistory.slice(0, 50);
  if (recentHistory.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;padding:20px;color:#6b7280;">
          Nenhum registro de histórico disponível.
        </td>
      </tr>
    `;
    Logger.info("Nenhum histórico para exibir na tabela.");
    return;
  }

  recentHistory.forEach((record) => {
    const row = document.createElement("tr");

    const timeMinutes = parseTempoLigado(record.tempoLigado);
    const consumption = Math.round(record.lm * timeMinutes);
    const tipoLabel = record.tipo === "automatico" ? "Automático" : "Manual";
    const tipoClass =
      record.tipo === "automatico" ? "action-badge-auto" : "action-badge-manual";

    row.innerHTML = `
      <td>${escapeHtml(record.data || "N/A")}</td>
      <td><span class="device-badge">${escapeHtml(record.espName || record.espId)}</span></td>
      <td><span class="${tipoClass}">${tipoLabel}</span></td>
      <td>${escapeHtml(record.tempoLigado || "00:00:00")}</td>
      <td>${consumption}L</td>
      <td><span class="origin-badge">ESP</span></td>
      <td><span class="status-badge status-success">Concluído</span></td>
    `;

    tableBody.appendChild(row);
  });

  Logger.success(`Tabela de histórico atualizada com ${recentHistory.length} registros.`);
}

/* ============================================================
   PROCESSAR E EXIBIR
   ============================================================ */

function processAndDisplayData() {
  Logger.info("Processando e exibindo dados na aba Dados...");

  const stats = calculateStatistics();
  statsCache = stats;

  updateStatCards(stats);
  updateWaterConsumption(stats);
  updateHistoryTable();

  if (chartsInitialized) {
    updateCharts(stats);
  }

  Logger.success("Dados processados e exibidos na tela de dados.");
}

/* ============================================================
   EVENT LISTENERS DA ABA DADOS
   ============================================================ */

function setupEventListeners() {
  Logger.info("Configurando event listeners da aba Dados...");

  // Botão de atualizar manual
  const refreshBtn = document.getElementById("refreshDataBtn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      Logger.info("Atualização manual de dados solicitada.");
      showNotification("Atualizando dados...", "info", 1500);
      await loadAllData();
    });
  }

  // Filtros de período e dispositivo (apenas logs por enquanto)
  const periodFilter = document.getElementById("periodFilter");
  if (periodFilter) {
    periodFilter.addEventListener("change", (e) => {
      Logger.info("Filtro de período alterado", e.target.value);
      // TODO: implementar filtragem específica se necessário
    });
  }

  const deviceFilter = document.getElementById("deviceFilter");
  if (deviceFilter) {
    deviceFilter.addEventListener("change", (e) => {
      Logger.info("Filtro de dispositivo alterado", e.target.value);
      // TODO: filtragem por ESP específico (usar statsCache / allHistory)
    });
  }

  // Exportar CSV
  const exportBtn = document.getElementById("exportBtn");
  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      Logger.info("Exportação de dados solicitada.");
      exportData();
    });
  }

  Logger.success("Event listeners da aba Dados configurados.");
}

/* ============================================================
   EXPORTAÇÃO CSV
   ============================================================ */

function generateCSV() {
  const headers = [
    "Data",
    "Hora",
    "Dispositivo",
    "Tipo",
    "Tempo Ligado",
    "Vazão (L/min)",
    "Consumo (L)"
  ];
  const rows = [headers.join(",")];

  allHistory.forEach((record) => {
    const timeMinutes = parseTempoLigado(record.tempoLigado);
    const consumption = (record.lm * timeMinutes).toFixed(2);
    const dateObj = new Date(record.timestamp);
    const date = dateObj.toLocaleDateString("pt-BR");
    const time = dateObj.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });

    const row = [
      date,
      time,
      record.espName || record.espId,
      record.tipo === "automatico" ? "Automático" : "Manual",
      record.tempoLigado || "",
      record.lm.toFixed(1),
      consumption
    ];

    rows.push(row.join(","));
  });

  return rows.join("\n");
}

function exportData() {
  try {
    const csvContent = generateCSV();
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute("download", `aquaflux-dados-${Date.now()}.csv`);
    link.style.visibility = "hidden";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    Logger.success("Dados exportados com sucesso.");
    showNotification("Dados exportados com sucesso!", "success");
  } catch (error) {
    Logger.error("Erro ao exportar dados", error);
    showNotification("Erro ao exportar dados.", "error");
  }
}

/* ============================================================
   INICIALIZAÇÃO DA SEÇÃO DE DADOS (FUNÇÃO PÚBLICA)
   ============================================================ */

async function initializeDataSection(forceReload = false) {
  try {
    Logger.info("Inicializando seção de dados (chamada externa)...");

    if (!currentUser) {
      if (!initializeUser()) return;
    }

    initializeUI();

    if (forceReload || !statsCache) {
      await loadAllData();
    }

    // Inicializar gráficos após garantir que a aba Dados está visível
    requestAnimationFrame(() => {
      initializeCharts();
      if (statsCache && chartsInitialized) {
        updateCharts(statsCache);
      }
    });

    setupEventListeners();

    Logger.success("Seção de dados inicializada com sucesso.");
  } catch (error) {
    Logger.error("Falha ao inicializar a seção de dados", error);
    showNotification("Falha ao inicializar a aba de dados.", "error");
  }
}

// expõe globalmente para o dashboard.html chamar ao abrir a aba
window.initializeDataSection = initializeDataSection;

/* ============================================================
   DOMContentLoaded – NÃO CHAMA initializeCharts DIRETO
   ============================================================ */

document.addEventListener("DOMContentLoaded", () => {
  Logger.info("DADOS.JS carregado. Aguardando abertura da aba Dados.");
  // não chama initializeDataSection aqui para evitar executar antes
  // do usuário ir para a aba de Dados; o dashboard chama quando precisa
});
