// ============================================================
// DADOS.JS - SISTEMA COMPLETO DE ANÁLISE AQUAFLUX v4.0 FINAL
// Data: 08/12/2025
// SOLUÇÃO DEFINITIVA PARA DUPLICAÇÃO DE CANVAS
// ============================================================

(function() {
  'use strict';

  console.log("🚀 [DADOS.JS] v4.0 - Carregando...");

  // ============================================================
  // CONFIGURAÇÃO FIREBASE
  // ============================================================
  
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

  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  const database = firebase.database();

  // ============================================================
  // VARIÁVEIS GLOBAIS
  // ============================================================
  
  let currentUser = null;
  let firebaseUserData = null;
  let userDevices = [];
  let allHistory = [];
  let statsCache = null;
  let selectedPeriod = "7d";
  let dataLoaded = false; // Controle de dados carregados
  let chartsCreated = false; // Controle de criação de gráficos

  let charts = {
    activations: null,
    time: null,
    hourly: null,
    efficiency: null
  };

  const WATER_TARIFFS = {
    'São Paulo': { company: 'SABESP', pricePerM3: 6.40, state: 'SP' },
    'SP': { company: 'SABESP', pricePerM3: 6.40, state: 'SP' },
    'Rio de Janeiro': { company: 'CEDAE', pricePerM3: 7.50, state: 'RJ' },
    'RJ': { company: 'CEDAE', pricePerM3: 7.50, state: 'RJ' },
    'Minas Gerais': { company: 'COPASA', pricePerM3: 5.80, state: 'MG' },
    'MG': { company: 'COPASA', pricePerM3: 5.80, state: 'MG' },
    'Brasília': { company: 'CAESB', pricePerM3: 6.20, state: 'DF' },
    'DF': { company: 'CAESB', pricePerM3: 6.20, state: 'DF' },
    'default': { company: 'Média Nacional', pricePerM3: 6.50, state: 'BR' }
  };

  // ============================================================
  // LOGGER
  // ============================================================
  
  const Logger = {
    info(msg, data = null) { console.log(`ℹ️ ${msg}`, data || ""); },
    success(msg, data = null) { console.log(`✅ ${msg}`, data || ""); },
    warning(msg, data = null) { console.warn(`⚠️ ${msg}`, data || ""); },
    error(msg, err = null) { console.error(`❌ ${msg}`, err || ""); }
  };

  // ============================================================
  // NOTIFICAÇÕES
  // ============================================================
  
  function showNotification(message, type = "info", duration = 3000) {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.style.cssText = "position:fixed;top:20px;right:20px;z-index:9999;max-width:400px;";
      document.body.appendChild(container);
    }

    const icons = { success: "✔️", error: "❌", warning: "⚠️", info: "ℹ️" };
    const colors = { success: '#10b981', error: '#ef4444', warning: '#f59e0b', info: '#3b82f6' };

    const toast = document.createElement("div");
    toast.style.cssText = `background:${colors[type]};color:white;padding:16px 20px;border-radius:8px;margin-bottom:10px;box-shadow:0 4px 12px rgba(0,0,0,0.15);display:flex;align-items:center;gap:12px;font-size:14px;opacity:0;transform:translateX(100%);transition:all 0.3s ease;`;
    toast.innerHTML = `<div style="font-size:20px;">${icons[type]}</div><div style="flex:1;">${message}</div><button class="toast-close" style="background:none;border:none;color:white;font-size:20px;cursor:pointer;">&times;</button>`;

    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '1'; toast.style.transform = 'translateX(0)'; }, 10);

    toast.querySelector(".toast-close").onclick = () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => toast.remove(), 300);
    };

    if (duration > 0) {
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
      }, duration);
    }
  }

  // ============================================================
  // AUTENTICAÇÃO
  // ============================================================
  
  function initializeUser() {
    const userData = localStorage.getItem("aquafluxuserdata") || localStorage.getItem("aquaflux-userdata");
    if (!userData) {
      showNotification("Sessão expirada. Faça login.", "warning");
      setTimeout(() => window.location.href = "login.html", 2000);
      return false;
    }
    try {
      currentUser = JSON.parse(userData);
      Logger.success("Usuário autenticado: " + currentUser.nome);
      return true;
    } catch (error) {
      Logger.error("Erro ao processar usuário", error);
      window.location.href = "login.html";
      return false;
    }
  }

  // ============================================================
  // CARREGAR DADOS
  // ============================================================
  
  async function loadUserData() {
    if (!currentUser?.userId) throw new Error("Usuário não definido");
    const snapshot = await database.ref(`users/${currentUser.userId}`).once('value');
    if (snapshot.exists()) {
      firebaseUserData = snapshot.val();
      Logger.success("Dados do usuário carregados");
    }
  }

  async function loadUserDevices() {
    userDevices = [];
    const snapshot = await database.ref("arduinos").once('value');
    if (snapshot.exists()) {
      const arduinos = snapshot.val();
      Object.keys(arduinos).forEach((espId) => {
        const esp = arduinos[espId];
        if (esp?.userId === currentUser.userId) {
          userDevices.push({
            id: espId,
            name: esp.deviceName || espId.replace("_", " "),
            online: !!esp.online,
            waterFlow: esp.waterFlow || 5.0
          });
        }
      });
    }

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
    Logger.success(`${userDevices.length} dispositivos carregados`);
  }

  async function loadHistoryData() {
    allHistory = [];
    const snapshot = await database.ref("history").once('value');
    if (!snapshot.exists()) return;

    const historyData = snapshot.val();
    Object.keys(historyData).forEach((espId) => {
      const userDevice = userDevices.find((d) => d.id === espId);
      if (!userDevice) return;

      const espHistory = historyData[espId];
      Object.keys(espHistory).forEach((activationId) => {
        const record = espHistory[activationId];
        if (!record || typeof record !== "object") return;

        allHistory.push({
          id: activationId,
          espId: record.espId || espId,
          espName: userDevice.name,
          data: record.data || "",
          tempoLigado: record.tempoLigado || "00:00:00",
          lm: parseFloat(record.lm || "0") || 0,
          tipo: record.tipo || "manual",
          timestamp: parseDateTime(record.data, record.tempoLigado)
        });
      });
    });

    allHistory.sort((a, b) => b.timestamp - a.timestamp);
    Logger.success(`${allHistory.length} registros carregados`);
  }

  function parseDateTime(dateStr, timeStr) {
    try {
      if (!dateStr || typeof dateStr !== "string") return Date.now();
      const [day, month, year] = dateStr.split("/").map(n => Number(n) || 0);
      const [hour, minute, second] = (timeStr || "00:00:00").split(".")[0].split(":").map(n => Number(n) || 0);
      const ts = new Date(year, month - 1, day, hour, minute, second).getTime();
      return isNaN(ts) ? Date.now() : ts;
    } catch { return Date.now(); }
  }

  function parseTempoLigado(tempoStr) {
    try {
      const [h, m, s] = (tempoStr || "00:00:00").split(".")[0].split(":").map(n => Number(n) || 0);
      return h * 60 + m + s / 60;
    } catch { return 0; }
  }

  // ============================================================
  // ESTATÍSTICAS
  // ============================================================
  
  function calculateStatistics() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - today.getDay());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let stats = {
      activationsMonth: 0, activationsToday: 0, timeToday: 0, timeWeek: 0,
      consumptionDaily: 0, consumptionWeekly: 0, consumptionMonthly: 0,
      activationsByDay: Array(7).fill(0), activationsByHour: Array(24).fill(0),
      manualActivations: 0, autoActivations: 0, manualConsumption: 0, autoConsumption: 0,
      peakHour: 0, peakHourActivations: 0
    };

    allHistory.forEach((record) => {
      const recordDate = new Date(record.timestamp);
      const timeMinutes = parseTempoLigado(record.tempoLigado);
      const consumption = record.lm * timeMinutes;

      if (record.tipo === "automatico") {
        stats.autoActivations++;
        stats.autoConsumption += consumption;
      } else {
        stats.manualActivations++;
        stats.manualConsumption += consumption;
      }

      if (recordDate >= monthStart) {
        stats.activationsMonth++;
        stats.consumptionMonthly += consumption;
      }
      if (recordDate >= today) {
        stats.activationsToday++;
        stats.timeToday += timeMinutes;
        stats.consumptionDaily += consumption;
      }
      if (recordDate >= weekStart) {
        stats.timeWeek += timeMinutes;
        stats.consumptionWeekly += consumption;
      }

      stats.activationsByDay[recordDate.getDay()]++;
      const hour = recordDate.getHours();
      if (hour >= 0 && hour < 24) {
        stats.activationsByHour[hour]++;
        if (stats.activationsByHour[hour] > stats.peakHourActivations) {
          stats.peakHourActivations = stats.activationsByHour[hour];
          stats.peakHour = hour;
        }
      }
    });

    return stats;
  }

  function calculateStatisticsByPeriod(days) {
    const now = new Date();
    const periodStart = new Date(now);
    periodStart.setDate(now.getDate() - days);

    const dateMap = {};
    const labels = [];
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(now.getDate() - i);
      const key = date.toLocaleDateString("pt-BR");
      dateMap[key] = 0;
      labels.push(days === 7 ? date.toLocaleDateString("pt-BR", { weekday: 'short' }) : date.toLocaleDateString("pt-BR", { day: '2-digit', month: '2-digit' }));
    }

    let totalActivations = 0;
    allHistory.forEach((record) => {
      const recordDate = new Date(record.timestamp);
      if (recordDate >= periodStart) {
        const key = recordDate.toLocaleDateString("pt-BR");
        if (dateMap.hasOwnProperty(key)) {
          dateMap[key]++;
          totalActivations++;
        }
      }
    });

    return {
      activationsByDate: Object.values(dateMap),
      labels,
      totalActivations,
      avgPerDay: totalActivations > 0 ? (totalActivations / days).toFixed(1) : "0"
    };
  }

  function calculateWaterCost(liters) {
    let tariff = WATER_TARIFFS.default;
    if (firebaseUserData?.endereco) {
      const { cidade, estado } = firebaseUserData.endereco;
      tariff = WATER_TARIFFS[cidade] || WATER_TARIFFS[estado] || tariff;
    }
    const m3 = liters / 1000;
    return { cost: m3 * tariff.pricePerM3, company: tariff.company, pricePerM3: tariff.pricePerM3, state: tariff.state };
  }

  // ============================================================
  // UI
  // ============================================================
  
  function updateElement(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function updateProgressCircle(id, value, max) {
    const el = document.getElementById(id);
    if (el) el.setAttribute("stroke-dasharray", `${Math.min((value / max) * 100 || 0, 100).toFixed(1)}, 100`);
  }

  function updateStatCards(stats) {
    updateElement("totalActivationsMonth", stats.activationsMonth);
    updateElement("activationsToday", stats.activationsToday);
    updateElement("timeTodayMinutes", Math.round(stats.timeToday));
    updateElement("timeWeekHours", (stats.timeWeek / 60).toFixed(1));
    updateElement("dailyWaterConsumption", `${Math.round(stats.consumptionDaily)}L`);
    updateElement("weeklyWaterConsumption", `${Math.round(stats.consumptionWeekly)}L`);
    updateElement("monthlyWaterConsumption", `${Math.round(stats.consumptionMonthly)}L`);

    const cost = calculateWaterCost(stats.consumptionMonthly);
    updateElement("estimatedCost", `R$ ${cost.cost.toFixed(2)}`);

    const costEl = document.getElementById("estimatedCost");
    if (costEl?.parentElement) {
      let info = costEl.parentElement.querySelector(".cost-company-info");
      if (!info) {
        info = document.createElement("small");
        info.className = "cost-company-info";
        info.style.cssText = "display:block;font-size:0.75rem;color:#6b7280;margin-top:4px;";
        costEl.parentElement.appendChild(info);
      }
      info.textContent = `${cost.company} - ${cost.state} | R$ ${cost.pricePerM3.toFixed(2)}/m³`;
    }

    updateElement("peakHour", `${String(stats.peakHour).padStart(2, '0')}:00 - ${String(stats.peakHour + 1).padStart(2, '0')}:00`);
    updateElement("chartTotalActivations", stats.activationsMonth);
    updateElement("chartAvgPerDay", stats.activationsMonth > 0 ? (stats.activationsMonth / 30).toFixed(1) : "0");

    updateElement("autoConsumption", `${Math.round(stats.autoConsumption)}L`);
    updateElement("manualConsumption", `${Math.round(stats.manualConsumption)}L`);

    const total = stats.autoConsumption + stats.manualConsumption;
    const autoPercent = total > 0 ? (stats.autoConsumption / total) * 100 : 0;
    const manualPercent = total > 0 ? (stats.manualConsumption / total) * 100 : 0;

    const autoFill = document.getElementById("autoFill");
    const manualFill = document.getElementById("manualFill");
    if (autoFill) autoFill.style.width = `${autoPercent.toFixed(1)}%`;
    if (manualFill) manualFill.style.width = `${manualPercent.toFixed(1)}%`;

    updateProgressCircle("dailyProgress", stats.consumptionDaily, 50);
    updateProgressCircle("weeklyProgress", stats.consumptionWeekly, 350);
    updateProgressCircle("monthlyProgress", stats.consumptionMonthly, 1500);
  }

  function updateHistoryTable() {
    const tbody = document.getElementById("historyTableBody");
    if (!tbody) return;

    tbody.innerHTML = "";
    const recent = allHistory.slice(0, 50);

    if (recent.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:20px;color:#6b7280;">Nenhum registro</td></tr>`;
      return;
    }

    recent.forEach((r) => {
      const time = parseTempoLigado(r.tempoLigado);
      const consumption = Math.round(r.lm * time);
      const tipo = r.tipo === "automatico" ? "Automático" : "Manual";
      const tipoClass = r.tipo === "automatico" ? "action-badge-auto" : "action-badge-manual";

      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${r.data || "N/A"}</td>
        <td><span class="device-badge">${r.espName || r.espId}</span></td>
        <td><span class="${tipoClass}">${tipo}</span></td>
        <td>${r.tempoLigado}</td>
        <td>${consumption}L</td>
        <td><span class="origin-badge">ESP</span></td>
        <td><span class="status-badge status-success">✓ Concluído</span></td>
      `;
      tbody.appendChild(row);
    });

    updateElement("historyCount", `${allHistory.length} registros`);
  }

  function setupHistoryToggle() {
    const toggle = document.getElementById('historyToggle');
    const content = document.getElementById('historyContent');
    const btn = document.getElementById('historyToggleBtn');
    
    if (toggle && content) {
      toggle.onclick = () => {
        const isOpen = content.style.maxHeight && content.style.maxHeight !== '0px';
        content.style.maxHeight = isOpen ? '0px' : content.scrollHeight + 'px';
        content.style.opacity = isOpen ? '0' : '1';
        if (btn) btn.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
      };

      if (allHistory.length > 0) {
        setTimeout(() => {
          content.style.maxHeight = content.scrollHeight + 'px';
          content.style.opacity = '1';
          if (btn) btn.style.transform = 'rotate(180deg)';
        }, 500);
      }
    }
  }

  // ============================================================
  // GRÁFICOS - DESTRUIÇÃO FORÇADA E RECRIAÇÃO
  // ============================================================
  
  function destroyAllCharts() {
    Logger.info("🗑️ Destruindo gráficos existentes...");
    
    // Destruir instâncias Chart.js
    if (charts.activations) {
      charts.activations.destroy();
      charts.activations = null;
    }
    if (charts.time) {
      charts.time.destroy();
      charts.time = null;
    }
    if (charts.hourly) {
      charts.hourly.destroy();
      charts.hourly = null;
    }
    if (charts.efficiency) {
      charts.efficiency.destroy();
      charts.efficiency = null;
    }

    // Limpar TODOS os gráficos Chart.js globalmente
    if (window.Chart && Chart.instances) {
      Object.keys(Chart.instances).forEach(key => {
        Chart.instances[key].destroy();
        delete Chart.instances[key];
      });
    }

    chartsCreated = false;
    Logger.success("✅ Gráficos destruídos");
  }

  function createCharts() {
    if (chartsCreated) {
      Logger.warning("⚠️ Gráficos já existem, destruindo primeiro...");
      destroyAllCharts();
    }

    Logger.info("🎨 Criando gráficos...");

    const activationsCanvas = document.getElementById("activationsChart");
    const timeCanvas = document.getElementById("timeChart");
    const hourlyCanvas = document.getElementById("hourlyChart");
    const efficiencyCanvas = document.getElementById("efficiencyChart");

    if (!activationsCanvas) {
      Logger.error("Canvas não encontrado!");
      return;
    }

    if (window.Chart) {
      Chart.defaults.font.family = "Inter, sans-serif";
      Chart.defaults.color = "#6b7280";
    }

    // 1. Ativações por Período
    const stats7d = calculateStatisticsByPeriod(7);
    charts.activations = new Chart(activationsCanvas.getContext('2d'), {
      type: "bar",
      data: {
        labels: stats7d.labels,
        datasets: [{
          label: "Ativações",
          data: stats7d.activationsByDate,
          backgroundColor: "rgba(59, 130, 246, 0.8)",
          borderColor: "rgba(59, 130, 246, 1)",
          borderWidth: 2,
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => `Ativações: ${ctx.parsed.y}` } }
        },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1, callback: v => Number.isInteger(v) ? v : null } },
          x: { ticks: { maxRotation: 45, minRotation: 45 } }
        }
      }
    });

    // 2. Tempo (Manual vs Automático)
    const timeByDayAuto = Array(7).fill(0);
    const timeByDayManual = Array(7).fill(0);
    allHistory.forEach(r => {
      const day = new Date(r.timestamp).getDay();
      const time = parseTempoLigado(r.tempoLigado);
      if (r.tipo === "automatico") timeByDayAuto[day] += time;
      else timeByDayManual[day] += time;
    });

    charts.time = new Chart(timeCanvas.getContext('2d'), {
      type: "line",
      data: {
        labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
        datasets: [
          { label: "Automático", data: timeByDayAuto, backgroundColor: "rgba(59,130,246,0.2)", borderColor: "rgba(59,130,246,1)", borderWidth: 3, fill: true, tension: 0.4, pointRadius: 5 },
          { label: "Manual", data: timeByDayManual, backgroundColor: "rgba(16,185,129,0.2)", borderColor: "rgba(16,185,129,1)", borderWidth: 3, fill: true, tension: 0.4, pointRadius: 5 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true, position: 'bottom' } },
        scales: { y: { beginAtZero: true } }
      }
    });

    // 3. Distribuição Horária
    const hourlyData = Array(24).fill(0);
    allHistory.forEach(r => {
      const hour = new Date(r.timestamp).getHours();
      if (hour >= 0 && hour < 24) hourlyData[hour]++;
    });

    charts.hourly = new Chart(hourlyCanvas.getContext('2d'), {
      type: "bar",
      data: {
        labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
        datasets: [{ label: "Ativações", data: hourlyData, backgroundColor: "rgba(59,130,246,0.6)", borderColor: "rgba(59,130,246,1)", borderWidth: 2 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1, callback: v => Number.isInteger(v) ? v : null } } }
      }
    });

    // 4. Eficiência
    charts.efficiency = new Chart(efficiencyCanvas.getContext('2d'), {
      type: "doughnut",
      data: {
        labels: ["Sucesso", "Falhas"],
        datasets: [{ data: [98, 2], backgroundColor: ["rgba(34,197,94,0.8)", "rgba(239,68,68,0.8)"], borderWidth: 0 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
    });

    chartsCreated = true;
    Logger.success("✅ Gráficos criados");
  }

  function updateActivationsChartByPeriod(period) {
    selectedPeriod = period;
    const days = period === "7d" ? 7 : period === "30d" ? 30 : 90;
    const stats = calculateStatisticsByPeriod(days);

    if (charts.activations) {
      charts.activations.data.labels = stats.labels;
      charts.activations.data.datasets[0].data = stats.activationsByDate;
      charts.activations.update();
    }

    updateElement("chartTotalActivations", stats.totalActivations);
    updateElement("chartAvgPerDay", stats.avgPerDay);
    updateElement("chartTrend", "0%"); // Simplificado
  }

  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  
  function setupEventListeners() {
    Logger.info("🔧 Configurando listeners...");

    // Botões 7D/30D/90D
    document.querySelectorAll(".period-tab").forEach(tab => {
      tab.addEventListener("click", (e) => {
        const period = e.target.getAttribute("data-period");
        document.querySelectorAll(".period-tab").forEach(t => t.classList.remove("active"));
        e.target.classList.add("active");
        updateActivationsChartByPeriod(period);
        Logger.info(`📊 Período: ${period}`);
      });
    });

    // Exportar
    const exportBtn = document.getElementById("exportBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        try {
          const headers = ["Data", "Hora", "Dispositivo", "Tipo", "Tempo", "Vazão", "Consumo"];
          const rows = [headers.join(",")];
          allHistory.forEach(r => {
            const time = parseTempoLigado(r.tempoLigado);
            const consumption = (r.lm * time).toFixed(2);
            const date = new Date(r.timestamp);
            rows.push([
              date.toLocaleDateString("pt-BR"),
              date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
              r.espName || r.espId,
              r.tipo === "automatico" ? "Automático" : "Manual",
              r.tempoLigado,
              r.lm.toFixed(1),
              consumption
            ].join(","));
          });
          const blob = new Blob([rows.join("\n")], { type: "text/csv" });
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = `aquaflux-${Date.now()}.csv`;
          link.click();
          showNotification("Exportado com sucesso!", "success");
        } catch {
          showNotification("Erro ao exportar", "error");
        }
      });
    }

    Logger.success("✅ Listeners configurados");
  }

  // ============================================================
  // INICIALIZAÇÃO PRINCIPAL
  // ============================================================
  
  async function initializeDataSection(forceReload = false) {
    try {
      Logger.info("============================================");
      Logger.info("📊 INICIANDO DADOS v4.0");
      Logger.info("============================================");

      if (!currentUser && !initializeUser()) return;

      // CARREGAR DADOS (apenas uma vez ou forçado)
      if (!dataLoaded || forceReload) {
        showNotification("Carregando dados...", "info", 2000);
        await loadUserData();
        await loadUserDevices();
        await loadHistoryData();
        dataLoaded = true;
      }

      // ATUALIZAR UI
      const stats = calculateStatistics();
      statsCache = stats;
      updateStatCards(stats);
      updateHistoryTable();
      setupHistoryToggle();

      // CRIAR GRÁFICOS (apenas se não existirem)
      if (!chartsCreated) {
        setTimeout(() => {
          createCharts();
          setupEventListeners();
        }, 300);
      }

      Logger.success("✅ DADOS PRONTOS!");
      showNotification("Dados carregados!", "success", 2000);
    } catch (error) {
      Logger.error("Erro crítico", error);
      showNotification("Erro ao carregar dados", "error");
    }
  }

  // Exportar
  window.initializeDataSection = initializeDataSection;

  // Listener global para limpar gráficos ao trocar de aba
  document.addEventListener("DOMContentLoaded", () => {
    Logger.success("📊 dados.js v4.0 CARREGADO! 🚀");
    
    // Detectar mudança de aba
    const menuItems = document.querySelectorAll(".menu-item");
    menuItems.forEach(item => {
      item.addEventListener("click", (e) => {
        const section = e.currentTarget.getAttribute("data-section");
        // Se sair da aba "dados", destruir gráficos para liberar canvas
        if (section !== "dados" && chartsCreated) {
          Logger.info("🔄 Saindo da aba Dados, limpando gráficos...");
          destroyAllCharts();
        }
      });
    });
  });

})();
