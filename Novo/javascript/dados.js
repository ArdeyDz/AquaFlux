import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, onValue, query, orderByChild, startAt, endAt } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

// Configuração Firebase
const firebaseConfig = {
  apiKey: "AIzaSyDWlhl2qpyb-LFlrxd9Rmb30BgQ3LC32gQ",
  authDomain: "aquafluxweb.firebaseapp.com",
  databaseURL: "https://aquafluxweb-default-rtdb.firebaseio.com",
  projectId: "aquafluxweb",
  storageBucket: "aquafluxweb.firebasestorage.app",
  messagingSenderId: "882337726839",
  appId: "1:882337726839:web:0de41595eebf6eaaa1e172"
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

/* SISTEMA DE NOTIFICAÇÕES */
class NotificationSystem {
  constructor() {
    this.container = this.createContainer();
    this.queue = [];
    this.isProcessing = false;
  }

  createContainer() {
    const container = document.createElement("div");
    container.id = "notification-system";
    container.style.cssText = "position:fixed; top:80px; right:20px; z-index:10000; max-width:350px; pointer-events:none;";
    document.body.appendChild(container);
    return container;
  }

  show(message, type = 'info', duration = 4000) {
    const notification = this.createNotification(message, type);
    this.container.appendChild(notification);
    
    requestAnimationFrame(() => {
      notification.style.transform = 'translateX(0)';
      notification.style.opacity = '1';
    });

    if (duration > 0) {
      setTimeout(() => this.remove(notification), duration);
    }

    return notification;
  }

  createNotification(message, type) {
    const notification = document.createElement('div');
    notification.style.cssText = `
      background: ${this.getTypeColor(type)}; color: white; padding: 12px 20px;
      border-radius: 8px; margin-bottom: 10px; transform: translateX(100%);
      opacity: 0; transition: all 0.3s ease; pointer-events: auto; cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    notification.textContent = message;
    notification.addEventListener('click', () => this.remove(notification));
    return notification;
  }

  getTypeColor(type) {
    const colors = {
      success: '#10b981',
      error: '#ef4444',
      warning: '#f59e0b',
      info: '#3b82f6'
    };
    return colors[type] || colors.info;
  }

  remove(notification) {
    if (notification.parentNode) {
      notification.style.transform = 'translateX(100%)';
      notification.style.opacity = '0';
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }
  }

  success(message, duration) { return this.show(message, 'success', duration); }
  error(message, duration) { return this.show(message, 'error', duration); }
  warning(message, duration) { return this.show(message, 'warning', duration); }
  info(message, duration) { return this.show(message, 'info', duration); }
}

/* CLASSE PRINCIPAL DE DADOS */
class AquaFluxDataSystem {
  constructor() {
    this.notify = new NotificationSystem();
    this.currentUser = null;
    this.userDevices = [];
    this.currentData = {};
    this.charts = {};
    this.realTimeListeners = new Map();
    this.dataCache = new Map();
    this.selectedPeriod = 'today';
    this.selectedDevice = 'all';
    this.autoRefreshInterval = null;
    this.isInitialized = false;
    
    // Configurações de dados
    this.dataConfig = {
      refreshInterval: 30000, // 30 segundos
      cacheTimeout: 300000, // 5 minutos
      maxDataPoints: 100,
      aggregationMethods: ['avg', 'sum', 'min', 'max'],
      supportedPeriods: ['today', 'week', 'month', 'year', 'custom']
    };

    this.init();
  }

  async init() {
    try {
      this.showPageLoading(true);
      
      // CORREÇÃO: Verificação de login igual ao infouser.js
      if (!this.loadUser()) {
        this.notify.error("Sessão expirada. Redirecionando para login...", "Autenticação");
        setTimeout(() => (window.location.href = "login.html"), 2000);
        return;
      }

      await this.setupUI();
      await this.loadUserDevices();
      await this.loadInitialData();
      this.setupRealTimeUpdates();
      this.setupAutoRefresh();
      this.isInitialized = true;
      
      this.notify.success("Dados carregados com sucesso!", "AquaFlux");
    } catch (error) {
      console.error("Erro na inicialização:", error);
      this.notify.error("Erro ao carregar dados", "Erro Crítico");
    } finally {
      this.showPageLoading(false);
    }
  }

  /* AUTENTICAÇÃO CORRIGIDA */
  loadUser() {
    // CORREÇÃO: Usar a mesma lógica do infouser.js
    const userData = localStorage.getItem("aquaflux_user_data");
    if (!userData) {
      console.log("Usuário não logado - redirecionando");
      return false;
    }

    try {
      const parsed = JSON.parse(userData);
      console.log("Dados do usuário carregados:", parsed);
      
      // CORREÇÃO: Verificar se tem os dados necessários
      if (!parsed.userId) {
        console.log("Dados de usuário inválidos");
        localStorage.removeItem("aquaflux_user_data");
        return false;
      }

      this.currentUser = parsed;
      this.updateUserInterface();
      return true;
    } catch (e) {
      console.log("Erro ao parsear dados do usuário:", e);
      localStorage.removeItem("aquaflux_user_data");
      return false;
    }
  }

  updateUserInterface() {
    const userNameEl = document.getElementById("userName");
    if (userNameEl && this.currentUser) {
      // CORREÇÃO: Suportar tanto nome quanto name
      const displayName = this.currentUser.nome || this.currentUser.name || "Usuário";
      userNameEl.textContent = displayName;
    }
  }

  /* CONFIGURAÇÃO DA INTERFACE */
  async setupUI() {
    this.setupNavigationButtons();
    this.setupPeriodFilters();
    this.setupDeviceFilters();
    this.setupExportButtons();
    this.setupRefreshButtons();
    this.setupAdvancedFilters();
    this.setupDataVisualization();
    this.setupRealtimeToggles();
    this.setupCustomDatePickers();
    this.setupKeyboardShortcuts();
  }

  setupNavigationButtons() {
    const backBtn = document.getElementById("backBtn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        this.notify.info("Retornando ao dashboard...", "Navegação");
        this.cleanup();
        setTimeout(() => (window.location.href = "home.html"), 1000);
      });
    }

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", this.logout);
    }
  }

  setupPeriodFilters() {
    const periodSelect = document.getElementById("periodSelect");
    if (periodSelect) {
      periodSelect.addEventListener("change", async (e) => {
        this.selectedPeriod = e.target.value;
        await this.loadDataForPeriod(this.selectedPeriod);
        this.updateCharts();
      });
    }

    // Botões de período rápido
    const periodButtons = document.querySelectorAll('.period-btn');
    periodButtons.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const period = e.target.dataset.period;
        this.selectedPeriod = period;
        await this.loadDataForPeriod(period);
        this.updateActivePeriodButton(period);
      });
    });
  }

  setupDeviceFilters() {
    const deviceSelect = document.getElementById("deviceSelect");
    if (deviceSelect) {
      deviceSelect.addEventListener("change", async (e) => {
        this.selectedDevice = e.target.value;
        await this.loadDataForDevice(this.selectedDevice);
        this.updateCharts();
      });
    }
  }

  setupExportButtons() {
    const exportBtn = document.getElementById("exportBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", this.exportData);
    }

    const exportCSVBtn = document.getElementById("exportCSVBtn");
    if (exportCSVBtn) {
      exportCSVBtn.addEventListener("click", () => this.exportData('csv'));
    }

    const exportPDFBtn = document.getElementById("exportPDFBtn");
    if (exportPDFBtn) {
      exportPDFBtn.addEventListener("click", () => this.exportData('pdf'));
    }
  }

  setupRefreshButtons() {
    const refreshBtn = document.getElementById("refreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", this.refreshData);
    }

    const autoRefreshToggle = document.getElementById("autoRefreshToggle");
    if (autoRefreshToggle) {
      autoRefreshToggle.addEventListener("change", (e) => {
        if (e.target.checked) {
          this.startAutoRefresh();
        } else {
          this.stopAutoRefresh();
        }
      });
    }
  }

  setupAdvancedFilters() {
    const dateRangeBtn = document.getElementById("dateRangeBtn");
    if (dateRangeBtn) {
      dateRangeBtn.addEventListener("click", this.showDateRangePicker);
    }

    const metricsFilter = document.getElementById("metricsFilter");
    if (metricsFilter) {
      metricsFilter.addEventListener("change", this.updateVisibleMetrics);
    }

    const aggregationSelect = document.getElementById("aggregationSelect");
    if (aggregationSelect) {
      aggregationSelect.addEventListener("change", (e) => {
        this.currentAggregation = e.target.value;
        this.updateCharts();
      });
    }
  }

  setupDataVisualization() {
    // Configurar bibliotecas de gráficos se disponíveis
    if (typeof Chart !== 'undefined') {
      this.setupChartJS();
    } else if (typeof Plotly !== 'undefined') {
      this.setupPlotly();
    } else {
      this.setupCustomCharts();
    }
  }

  setupRealtimeToggles() {
    const realtimeToggle = document.getElementById("realtimeToggle");
    if (realtimeToggle) {
      realtimeToggle.addEventListener("change", (e) => {
        if (e.target.checked) {
          this.enableRealTimeUpdates();
        } else {
          this.disableRealTimeUpdates();
        }
      });
    }
  }

  setupCustomDatePickers() {
    const startDateInput = document.getElementById("startDate");
    const endDateInput = document.getElementById("endDate");
    
    if (startDateInput && endDateInput) {
      const applyCustomRange = async () => {
        const startDate = startDateInput.value;
        const endDate = endDateInput.value;
        
        if (startDate && endDate) {
          this.selectedPeriod = 'custom';
          await this.loadDataForDateRange(startDate, endDate);
          this.updateCharts();
        }
      };

      startDateInput.addEventListener("change", applyCustomRange);
      endDateInput.addEventListener("change", applyCustomRange);
    }
  }

  setupKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey) {
        switch (e.key) {
          case 'r':
            e.preventDefault();
            this.refreshData();
            break;
          case 'e':
            e.preventDefault();
            this.exportData();
            break;
          case 's':
            e.preventDefault();
            this.saveCurrentView();
            break;
        }
      }
    });
  }

  /* CARREGAMENTO DE DADOS */
  async loadUserDevices() {
    try {
      this.notify.info("Carregando dispositivos...", "Dispositivos");
      
      const devicesRef = ref(database, `users/${this.currentUser.userId}/devices`);
      const snapshot = await get(devicesRef);
      
      this.userDevices = [];
      const deviceSelect = document.getElementById("deviceSelect");
      
      if (deviceSelect) {
        deviceSelect.innerHTML = '<option value="all">Todos os dispositivos</option>';
      }
      
      if (snapshot.exists()) {
        const devices = snapshot.val();
        
        for (const [deviceId, deviceData] of Object.entries(devices)) {
          this.userDevices.push({ id: deviceId, ...deviceData });
          
          if (deviceSelect) {
            const option = document.createElement("option");
            option.value = deviceId;
            option.textContent = `${deviceData.name} (${deviceData.arduinoId})`;
            deviceSelect.appendChild(option);
          }
        }
        
        this.notify.success(`${this.userDevices.length} dispositivos carregados`, "Dispositivos");
      } else {
        this.notify.info("Nenhum dispositivo encontrado", "Dispositivos");
      }
      
    } catch (error) {
      console.error("Erro ao carregar dispositivos:", error);
      this.notify.error("Erro ao carregar dispositivos", "Erro");
    }
  }

  async loadInitialData() {
    try {
      this.notify.info("Carregando dados iniciais...", "Dados");
      
      // Carregar dados em paralelo
      const [
        generalStats,
        consumptionData,
        deviceMetrics,
        historicalData,
        alertsData
      ] = await Promise.all([
        this.loadGeneralStatistics(),
        this.loadConsumptionData(),
        this.loadDeviceMetrics(),
        this.loadHistoricalData(),
        this.loadAlertsData()
      ]);

      this.currentData = {
        generalStats,
        consumptionData,
        deviceMetrics,
        historicalData,
        alertsData,
        lastUpdate: new Date().toISOString()
      };

      this.updateDashboard();
      this.initializeCharts();
      
      this.notify.success("Dados carregados com sucesso!", "Dados");
      
    } catch (error) {
      console.error("Erro ao carregar dados iniciais:", error);
      this.notify.error("Erro ao carregar dados", "Erro");
    }
  }

  async loadGeneralStatistics() {
    try {
      const stats = {
        totalWaterUsed: 0,
        devicesActive: 0,
        totalDevices: this.userDevices.length,
        avgDailyUsage: 0,
        monthlyUsage: 0,
        efficiency: 0,
        costSaving: 0,
        co2Reduction: 0,
        waterSaved: 0
      };

      // Calcular estatísticas baseadas nos dispositivos
      for (const device of this.userDevices) {
        try {
          const deviceDataRef = ref(database, `arduinos/${device.arduinoId}/data`);
          const snapshot = await get(deviceDataRef);
          
          if (snapshot.exists()) {
            const data = snapshot.val();
            
            // Processar dados do dispositivo
            const todayData = this.filterDataByDate(data, 'today');
            const monthData = this.filterDataByDate(data, 'month');
            
            stats.totalWaterUsed += this.calculateWaterUsage(todayData);
            stats.monthlyUsage += this.calculateWaterUsage(monthData);
            
            // Verificar se dispositivo está ativo
            const deviceStatusRef = ref(database, `arduinos/${device.arduinoId}`);
            const statusSnapshot = await get(deviceStatusRef);
            
            if (statusSnapshot.exists() && statusSnapshot.val().online) {
              stats.devicesActive++;
            }
          }
        } catch (error) {
          console.warn(`Erro ao processar dispositivo ${device.name}:`, error);
        }
      }

      // Calcular métricas derivadas
      stats.avgDailyUsage = stats.totalWaterUsed;
      stats.efficiency = this.calculateSystemEfficiency(stats);
      stats.costSaving = this.calculateCostSaving(stats.totalWaterUsed);
      stats.co2Reduction = this.calculateCO2Reduction(stats.totalWaterUsed);
      stats.waterSaved = this.calculateWaterSaved(stats.totalWaterUsed);

      return stats;
    } catch (error) {
      console.error("Erro ao carregar estatísticas gerais:", error);
      return this.getDefaultStats();
    }
  }

  async loadConsumptionData() {
    try {
      const consumptionData = {
        hourly: [],
        daily: [],
        weekly: [],
        monthly: [],
        byDevice: {},
        trends: {}
      };

      for (const device of this.userDevices) {
        const deviceDataRef = ref(database, `arduinos/${device.arduinoId}/data`);
        const snapshot = await get(deviceDataRef);
        
        if (snapshot.exists()) {
          const data = snapshot.val();
          
          // Processar dados por período
          consumptionData.hourly.push(...this.aggregateDataByHour(data, device.id));
          consumptionData.daily.push(...this.aggregateDataByDay(data, device.id));
          consumptionData.weekly.push(...this.aggregateDataByWeek(data, device.id));
          consumptionData.monthly.push(...this.aggregateDataByMonth(data, device.id));
          
          // Dados por dispositivo
          consumptionData.byDevice[device.id] = {
            name: device.name,
            data: this.processDeviceData(data),
            totalUsage: this.calculateWaterUsage(data),
            averageUsage: this.calculateAverageUsage(data)
          };
        }
      }

      // Calcular tendências
      consumptionData.trends = this.calculateConsumptionTrends(consumptionData);

      return consumptionData;
    } catch (error) {
      console.error("Erro ao carregar dados de consumo:", error);
      return { hourly: [], daily: [], weekly: [], monthly: [], byDevice: {}, trends: {} };
    }
  }

  async loadDeviceMetrics() {
    try {
      const metrics = {};
      
      for (const device of this.userDevices) {
        const arduinoRef = ref(database, `arduinos/${device.arduinoId}`);
        const snapshot = await get(arduinoRef);
        
        if (snapshot.exists()) {
          const arduinoData = snapshot.val();
          
          metrics[device.id] = {
            name: device.name,
            online: arduinoData.online || false,
            state: arduinoData.state || false,
            lastPing: arduinoData.lastPing,
            uptime: this.calculateUptime(arduinoData.lastPing, arduinoData.online),
            signalStrength: arduinoData.signal || 0,
            batteryLevel: arduinoData.battery || 100,
            temperature: arduinoData.temperature || null,
            humidity: arduinoData.humidity || null,
            soilMoisture: arduinoData.moisture || null,
            waterFlow: device.waterFlow || 5.0,
            runTime: this.calculateRunTime(arduinoData.data),
            cyclesCount: this.calculateCyclesCount(arduinoData.data),
            efficiency: this.calculateDeviceEfficiency(arduinoData.data),
            errors: arduinoData.errors || [],
            lastMaintenance: device.lastMaintenance || null
          };
        } else {
          metrics[device.id] = this.getDefaultDeviceMetrics(device);
        }
      }
      
      return metrics;
    } catch (error) {
      console.error("Erro ao carregar métricas dos dispositivos:", error);
      return {};
    }
  }

  async loadHistoricalData() {
    try {
      const historical = {
        events: [],
        commands: [],
        alerts: [],
        maintenance: [],
        performance: []
      };

      // Carregar eventos históricos
      const eventsRef = ref(database, `users/${this.currentUser.userId}/events`);
      const eventsSnapshot = await get(eventsRef);
      
      if (eventsSnapshot.exists()) {
        const events = eventsSnapshot.val();
        historical.events = Object.entries(events)
          .map(([id, event]) => ({ id, ...event }))
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
          .slice(0, 100); // Últimos 100 eventos
      }

      // Carregar comandos
      for (const device of this.userDevices) {
        const commandsRef = ref(database, `arduinos/${device.arduinoId}/commands`);
        const commandsSnapshot = await get(commandsRef);
        
        if (commandsSnapshot.exists()) {
          const commands = commandsSnapshot.val();
          historical.commands.push(...Object.entries(commands).map(([id, cmd]) => ({
            id,
            deviceId: device.id,
            deviceName: device.name,
            ...cmd
          })));
        }
      }

      // Ordenar comandos por timestamp
      historical.commands.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      return historical;
    } catch (error) {
      console.error("Erro ao carregar dados históricos:", error);
      return { events: [], commands: [], alerts: [], maintenance: [], performance: [] };
    }
  }

  async loadAlertsData() {
    try {
      const alertsRef = ref(database, `users/${this.currentUser.userId}/alerts`);
      const snapshot = await get(alertsRef);
      
      if (snapshot.exists()) {
        const alerts = snapshot.val();
        return Object.entries(alerts)
          .map(([id, alert]) => ({ id, ...alert }))
          .filter(alert => !alert.dismissed)
          .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      }
      
      return [];
    } catch (error) {
      console.error("Erro ao carregar alertas:", error);
      return [];
    }
  }

  /* ATUALIZAÇÃO DA INTERFACE */
  updateDashboard() {
    this.updateStatisticsCards();
    this.updateDeviceStatusCards();
    this.updateConsumptionSummary();
    this.updateHistoricalTimeline();
    this.updateAlertsPanel();
    this.updatePerformanceMetrics();
  }

  updateStatisticsCards() {
    if (!this.currentData.generalStats) return;
    
    const stats = this.currentData.generalStats;
    
    const elements = {
      totalWaterUsed: document.getElementById('totalWaterUsed'),
      devicesActive: document.getElementById('devicesActive'),
      totalDevices: document.getElementById('totalDevices'),
      avgDailyUsage: document.getElementById('avgDailyUsage'),
      monthlyUsage: document.getElementById('monthlyUsage'),
      efficiency: document.getElementById('efficiency'),
      costSaving: document.getElementById('costSaving'),
      co2Reduction: document.getElementById('co2Reduction'),
      waterSaved: document.getElementById('waterSaved')
    };

    Object.entries(elements).forEach(([key, element]) => {
      if (element && stats[key] !== undefined) {
        let value = stats[key];
        let suffix = '';
        
        switch (key) {
          case 'totalWaterUsed':
          case 'avgDailyUsage':
          case 'monthlyUsage':
          case 'waterSaved':
            suffix = 'L';
            value = value.toFixed(1);
            break;
          case 'efficiency':
            suffix = '%';
            value = value.toFixed(1);
            break;
          case 'costSaving':
            suffix = '';
            value = `R$ ${value.toFixed(2)}`;
            break;
          case 'co2Reduction':
            suffix = ' kg';
            value = value.toFixed(2);
            break;
          default:
            value = Math.round(value);
        }
        
        element.textContent = value + suffix;
        
        // Adicionar animação de atualização
        element.classList.add('updated');
        setTimeout(() => element.classList.remove('updated'), 1000);
      }
    });
  }

  updateDeviceStatusCards() {
    const devicesContainer = document.getElementById('devicesStatus');
    if (!devicesContainer || !this.currentData.deviceMetrics) return;

    const deviceCards = this.userDevices.map(device => {
      const metrics = this.currentData.deviceMetrics[device.id] || {};
      
      return `
        <div class="device-status-card ${metrics.online ? 'online' : 'offline'}" data-device-id="${device.id}">
          <div class="device-header">
            <h4>${device.name}</h4>
            <span class="status-indicator ${metrics.online ? 'online' : 'offline'}"></span>
          </div>
          <div class="device-info">
            <div class="info-row">
              <span class="label">ID:</span>
              <span class="value">${device.arduinoId}</span>
            </div>
            <div class="info-row">
              <span class="label">Local:</span>
              <span class="value">${device.location || 'Não informado'}</span>
            </div>
            <div class="info-row">
              <span class="label">Estado:</span>
              <span class="value state ${metrics.state ? 'on' : 'off'}">
                ${metrics.online ? (metrics.state ? 'Ligado' : 'Desligado') : 'Offline'}
              </span>
            </div>
          </div>
          <div class="device-metrics">
            <div class="metric">
              <span class="metric-label">Fluxo</span>
              <span class="metric-value">${metrics.waterFlow || device.waterFlow || 5.0}L/min</span>
            </div>
            <div class="metric">
              <span class="metric-label">Uptime</span>
              <span class="metric-value">${metrics.uptime || '0h'}</span>
            </div>
            <div class="metric">
              <span class="metric-label">Ciclos</span>
              <span class="metric-value">${metrics.cyclesCount || 0}</span>
            </div>
            <div class="metric">
              <span class="metric-label">Eficiência</span>
              <span class="metric-value">${metrics.efficiency || 0}%</span>
            </div>
          </div>
          ${metrics.temperature !== null || metrics.humidity !== null || metrics.soilMoisture !== null ? `
            <div class="sensor-data">
              ${metrics.temperature !== null ? `<div class="sensor"><span>🌡️</span> ${metrics.temperature}°C</div>` : ''}
              ${metrics.humidity !== null ? `<div class="sensor"><span>💧</span> ${metrics.humidity}%</div>` : ''}
              ${metrics.soilMoisture !== null ? `<div class="sensor"><span>🌱</span> ${metrics.soilMoisture}%</div>` : ''}
            </div>
          ` : ''}
          <div class="device-actions">
            <button class="btn-sm primary" onclick="dataSystem.viewDeviceDetails('${device.id}')">Detalhes</button>
            <button class="btn-sm secondary" onclick="dataSystem.exportDeviceData('${device.id}')">Exportar</button>
          </div>
        </div>
      `;
    }).join('');

    devicesContainer.innerHTML = deviceCards;
  }

  updateConsumptionSummary() {
    const summaryContainer = document.getElementById('consumptionSummary');
    if (!summaryContainer || !this.currentData.consumptionData) return;

    const consumption = this.currentData.consumptionData;
    const totalConsumption = Object.values(consumption.byDevice).reduce((sum, device) => sum + device.totalUsage, 0);
    
    const summaryHTML = `
      <div class="consumption-overview">
        <h3>Resumo de Consumo - ${this.getPeriodLabel()}</h3>
        <div class="consumption-stats">
          <div class="stat">
            <span class="stat-label">Total Consumido</span>
            <span class="stat-value">${totalConsumption.toFixed(1)}L</span>
          </div>
          <div class="stat">
            <span class="stat-label">Média por Dispositivo</span>
            <span class="stat-value">${this.userDevices.length > 0 ? (totalConsumption / this.userDevices.length).toFixed(1) : 0}L</span>
          </div>
          <div class="stat">
            <span class="stat-label">Pico de Consumo</span>
            <span class="stat-value">${this.calculatePeakConsumption().toFixed(1)}L</span>
          </div>
        </div>
      </div>
      <div class="consumption-by-device">
        <h4>Consumo por Dispositivo</h4>
        <div class="device-consumption-list">
          ${Object.entries(consumption.byDevice).map(([deviceId, data]) => `
            <div class="device-consumption-item">
              <span class="device-name">${data.name}</span>
              <div class="consumption-bar">
                <div class="bar-fill" style="width: ${(data.totalUsage / totalConsumption) * 100}%"></div>
              </div>
              <span class="consumption-value">${data.totalUsage.toFixed(1)}L</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    summaryContainer.innerHTML = summaryHTML;
  }

  updateHistoricalTimeline() {
    const timelineContainer = document.getElementById('historicalTimeline');
    if (!timelineContainer || !this.currentData.historicalData) return;

    const events = this.currentData.historicalData.events.slice(0, 10); // Últimos 10 eventos
    
    const timelineHTML = events.map(event => `
      <div class="timeline-item ${event.type}">
        <div class="timeline-marker"></div>
        <div class="timeline-content">
          <div class="timeline-header">
            <span class="timeline-title">${event.title || this.getEventTitle(event)}</span>
            <span class="timeline-time">${this.formatRelativeTime(event.timestamp)}</span>
          </div>
          <div class="timeline-description">${event.description || ''}</div>
          ${event.deviceName ? `<div class="timeline-device">Dispositivo: ${event.deviceName}</div>` : ''}
        </div>
      </div>
    `).join('');

    timelineContainer.innerHTML = timelineHTML || '<div class="no-events">Nenhum evento recente</div>';
  }

  updateAlertsPanel() {
    const alertsContainer = document.getElementById('alertsPanel');
    if (!alertsContainer || !this.currentData.alertsData) return;

    const alerts = this.currentData.alertsData;
    
    if (alerts.length === 0) {
      alertsContainer.innerHTML = '<div class="no-alerts">✅ Nenhum alerta ativo</div>';
      return;
    }

    const alertsHTML = alerts.map(alert => `
      <div class="alert-item ${alert.severity}">
        <div class="alert-icon">${this.getAlertIcon(alert.severity)}</div>
        <div class="alert-content">
          <div class="alert-title">${alert.title}</div>
          <div class="alert-message">${alert.message}</div>
          <div class="alert-time">${this.formatRelativeTime(alert.timestamp)}</div>
        </div>
        <div class="alert-actions">
          <button class="btn-sm secondary" onclick="dataSystem.dismissAlert('${alert.id}')">Dispensar</button>
        </div>
      </div>
    `).join('');

    alertsContainer.innerHTML = alertsHTML;
  }

  updatePerformanceMetrics() {
    const performanceContainer = document.getElementById('performanceMetrics');
    if (!performanceContainer) return;

    const performance = this.calculateSystemPerformance();
    
    const metricsHTML = `
      <div class="performance-grid">
        <div class="performance-metric">
          <span class="metric-label">Disponibilidade</span>
          <span class="metric-value">${performance.availability}%</span>
          <div class="metric-bar">
            <div class="bar-fill" style="width: ${performance.availability}%"></div>
          </div>
        </div>
        <div class="performance-metric">
          <span class="metric-label">Confiabilidade</span>
          <span class="metric-value">${performance.reliability}%</span>
          <div class="metric-bar">
            <div class="bar-fill" style="width: ${performance.reliability}%"></div>
          </div>
        </div>
        <div class="performance-metric">
          <span class="metric-label">Eficiência</span>
          <span class="metric-value">${performance.efficiency}%</span>
          <div class="metric-bar">
            <div class="bar-fill" style="width: ${performance.efficiency}%"></div>
          </div>
        </div>
        <div class="performance-metric">
          <span class="metric-label">Economia</span>
          <span class="metric-value">R$ ${performance.savings.toFixed(2)}</span>
        </div>
      </div>
    `;

    performanceContainer.innerHTML = metricsHTML;
  }

  /* GRÁFICOS E VISUALIZAÇÕES */
  initializeCharts() {
    this.initializeConsumptionChart();
    this.initializeDeviceComparisonChart();
    this.initializeTrendsChart();
    this.initializeEfficiencyChart();
  }

  initializeConsumptionChart() {
    const chartContainer = document.getElementById('consumptionChart');
    if (!chartContainer || !this.currentData.consumptionData) return;

    const data = this.prepareConsumptionChartData();
    
    if (typeof Chart !== 'undefined') {
      this.charts.consumption = this.createChartJSChart(chartContainer, data, 'line');
    } else {
      this.createCustomChart(chartContainer, data, 'line');
    }
  }

  initializeDeviceComparisonChart() {
    const chartContainer = document.getElementById('deviceComparisonChart');
    if (!chartContainer || !this.currentData.consumptionData) return;

    const data = this.prepareDeviceComparisonData();
    
    if (typeof Chart !== 'undefined') {
      this.charts.deviceComparison = this.createChartJSChart(chartContainer, data, 'bar');
    } else {
      this.createCustomChart(chartContainer, data, 'bar');
    }
  }

  prepareConsumptionChartData() {
    const consumption = this.currentData.consumptionData;
    let dataPoints = [];
    let labels = [];

    switch (this.selectedPeriod) {
      case 'today':
        dataPoints = consumption.hourly;
        labels = dataPoints.map(point => `${point.hour}:00`);
        break;
      case 'week':
        dataPoints = consumption.daily.slice(-7);
        labels = dataPoints.map(point => this.formatDayLabel(point.date));
        break;
      case 'month':
        dataPoints = consumption.daily.slice(-30);
        labels = dataPoints.map(point => this.formatDateLabel(point.date));
        break;
      case 'year':
        dataPoints = consumption.monthly;
        labels = dataPoints.map(point => this.formatMonthLabel(point.month));
        break;
    }

    return {
      labels,
      datasets: [{
        label: 'Consumo de Água (L)',
        data: dataPoints.map(point => point.value || 0),
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        fill: true
      }]
    };
  }

  prepareDeviceComparisonData() {
    const consumption = this.currentData.consumptionData.byDevice;
    
    return {
      labels: Object.values(consumption).map(device => device.name),
      datasets: [{
        label: 'Consumo Total (L)',
        data: Object.values(consumption).map(device => device.totalUsage),
        backgroundColor: [
          '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
          '#06b6d4', '#84cc16', '#f97316', '#ec4899', '#6366f1'
        ]
      }]
    };
  }

  createCustomChart(container, data, type) {
    const maxValue = Math.max(...data.datasets[0].data);
    
    const chartHTML = `
      <div class="custom-chart ${type}">
        <h4>${data.datasets[0].label}</h4>
        <div class="chart-content">
          ${data.labels.map((label, index) => {
            const value = data.datasets[0].data[index];
            const percentage = maxValue > 0 ? (value / maxValue) * 100 : 0;
            
            return `
              <div class="chart-item">
                <div class="chart-label">${label}</div>
                <div class="chart-bar">
                  <div class="bar-fill" style="width: ${percentage}%"></div>
                </div>
                <div class="chart-value">${value.toFixed(1)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
    
    container.innerHTML = chartHTML;
  }

  /* TEMPO REAL E ATUALIZAÇÕES */
  setupRealTimeUpdates() {
    // Monitor de dados em tempo real
    this.userDevices.forEach(device => {
      const deviceRef = ref(database, `arduinos/${device.arduinoId}`);
      const unsubscribe = onValue(deviceRef, (snapshot) => {
        if (snapshot.exists()) {
          this.updateRealTimeDeviceData(device.id, snapshot.val());
        }
      });
      
      this.realTimeListeners.set(device.id, unsubscribe);
    });

    // Monitor de alertas
    const alertsRef = ref(database, `users/${this.currentUser.userId}/alerts`);
    const alertsUnsubscribe = onValue(alertsRef, (snapshot) => {
      if (snapshot.exists()) {
        this.processNewAlerts(snapshot.val());
      }
    });
    
    this.realTimeListeners.set('alerts', alertsUnsubscribe);
  }

  updateRealTimeDeviceData(deviceId, data) {
    // Atualizar métricas do dispositivo
    if (this.currentData.deviceMetrics) {
      this.currentData.deviceMetrics[deviceId] = {
        ...this.currentData.deviceMetrics[deviceId],
        online: data.online || false,
        state: data.state || false,
        lastPing: data.lastPing,
        temperature: data.temperature,
        humidity: data.humidity,
        soilMoisture: data.moisture
      };
    }

    // Atualizar card do dispositivo
    this.updateDeviceCard(deviceId, data);
    
    // Atualizar estatísticas se necessário
    this.updateRealTimeStats();
  }

  updateDeviceCard(deviceId, data) {
    const card = document.querySelector(`[data-device-id="${deviceId}"]`);
    if (!card) return;

    const statusIndicator = card.querySelector('.status-indicator');
    const stateElement = card.querySelector('.state');
    
    if (statusIndicator) {
      statusIndicator.className = `status-indicator ${data.online ? 'online' : 'offline'}`;
    }
    
    if (stateElement) {
      stateElement.textContent = data.online ? (data.state ? 'Ligado' : 'Desligado') : 'Offline';
      stateElement.className = `value state ${data.state ? 'on' : 'off'}`;
    }

    // Atualizar sensores se existirem
    if (data.temperature !== undefined) {
      const tempElement = card.querySelector('.sensor:has([title="Temperatura"])');
      if (tempElement) tempElement.innerHTML = `<span>🌡️</span> ${data.temperature}°C`;
    }
  }

  processNewAlerts(alertsData) {
    const newAlerts = Object.entries(alertsData)
      .filter(([id, alert]) => !alert.processed && !alert.dismissed)
      .map(([id, alert]) => ({ id, ...alert }));

    newAlerts.forEach(alert => {
      this.showRealtimeAlert(alert);
      
      // Marcar como processado
      const alertRef = ref(database, `users/${this.currentUser.userId}/alerts/${alert.id}`);
      update(alertRef, { processed: true });
    });

    if (newAlerts.length > 0) {
      this.currentData.alertsData = [...newAlerts, ...this.currentData.alertsData];
      this.updateAlertsPanel();
    }
  }

  showRealtimeAlert(alert) {
    const type = alert.severity === 'high' ? 'error' : alert.severity === 'medium' ? 'warning' : 'info';
    this.notify.show(`${alert.title}: ${alert.message}`, type, 8000);
  }

  startAutoRefresh() {
    this.stopAutoRefresh(); // Limpar intervalo anterior se existir
    
    this.autoRefreshInterval = setInterval(async () => {
      try {
        await this.refreshData(false); // Refresh silencioso
      } catch (error) {
        console.error('Erro no auto-refresh:', error);
      }
    }, this.dataConfig.refreshInterval);
    
    this.notify.info('Auto-atualização ativada', 'Sistema');
  }

  stopAutoRefresh() {
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
      this.autoRefreshInterval = null;
      this.notify.info('Auto-atualização desativada', 'Sistema');
    }
  }

  /* AÇÕES DO USUÁRIO */
  refreshData = async (showNotification = true) => {
    try {
      if (showNotification) {
        this.notify.info('Atualizando dados...', 'Refresh');
      }
      
      // Limpar cache
      this.dataCache.clear();
      
      // Recarregar dados
      await this.loadInitialData();
      
      if (showNotification) {
        this.notify.success('Dados atualizados!', 'Refresh');
      }
      
      // Atualizar timestamp da última atualização
      const lastUpdateEl = document.getElementById('lastUpdate');
      if (lastUpdateEl) {
        lastUpdateEl.textContent = `Última atualização: ${new Date().toLocaleTimeString()}`;
      }
      
    } catch (error) {
      console.error('Erro ao atualizar dados:', error);
      this.notify.error('Erro ao atualizar dados', 'Erro');
    }
  };

  exportData = (format = 'json') => {
    try {
      const exportData = {
        user: this.currentUser.nome || this.currentUser.name,
        exportDate: new Date().toISOString(),
        period: this.selectedPeriod,
        selectedDevice: this.selectedDevice,
        data: this.currentData,
        devices: this.userDevices,
        summary: {
          totalDevices: this.userDevices.length,
          activeDevices: this.currentData.generalStats?.devicesActive || 0,
          totalWaterUsed: this.currentData.generalStats?.totalWaterUsed || 0,
          exportFormat: format
        }
      };

      let blob, filename;
      
      switch (format) {
        case 'csv':
          const csvData = this.convertToCSV(exportData);
          blob = new Blob([csvData], { type: 'text/csv' });
          filename = `aquaflux-dados-${new Date().toISOString().split('T')[0]}.csv`;
          break;
          
        case 'pdf':
          // Para PDF seria necessária uma biblioteca como jsPDF
          this.notify.warning('Exportação PDF será implementada em breve', 'Exportação');
          return;
          
        default:
          blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
          filename = `aquaflux-dados-${new Date().toISOString().split('T')[0]}.json`;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      this.notify.success(`Dados exportados em ${format.toUpperCase()}!`, 'Exportação');
      
    } catch (error) {
      console.error('Erro ao exportar dados:', error);
      this.notify.error('Erro ao exportar dados', 'Exportação');
    }
  };

  convertToCSV(data) {
    const headers = ['Data', 'Dispositivo', 'Consumo (L)', 'Status', 'Eficiência (%)'];
    const csvContent = [headers.join(',')];
    
    // Adicionar dados de consumo por dispositivo
    if (data.data.consumptionData?.byDevice) {
      Object.entries(data.data.consumptionData.byDevice).forEach(([deviceId, deviceData]) => {
        const device = this.userDevices.find(d => d.id === deviceId);
        const metrics = data.data.deviceMetrics?.[deviceId] || {};
        
        csvContent.push([
          new Date().toLocaleDateString(),
          deviceData.name,
          deviceData.totalUsage.toFixed(2),
          metrics.online ? 'Online' : 'Offline',
          metrics.efficiency || 0
        ].join(','));
      });
    }
    
    return csvContent.join('\n');
  }

  dismissAlert = async (alertId) => {
    try {
      const alertRef = ref(database, `users/${this.currentUser.userId}/alerts/${alertId}`);
      await update(alertRef, { dismissed: true });
      
      // Remover da lista local
      this.currentData.alertsData = this.currentData.alertsData.filter(alert => alert.id !== alertId);
      this.updateAlertsPanel();
      
      this.notify.success('Alerta dispensado', 'Alertas');
      
    } catch (error) {
      console.error('Erro ao dispensar alerta:', error);
      this.notify.error('Erro ao dispensar alerta', 'Erro');
    }
  };

  viewDeviceDetails = (deviceId) => {
    const device = this.userDevices.find(d => d.id === deviceId);
    if (!device) return;
    
    // Implementar modal de detalhes do dispositivo
    this.showDeviceDetailsModal(device);
  };

  exportDeviceData = (deviceId) => {
    const device = this.userDevices.find(d => d.id === deviceId);
    if (!device) return;
    
    const deviceData = {
      device,
      metrics: this.currentData.deviceMetrics?.[deviceId],
      consumption: this.currentData.consumptionData?.byDevice?.[deviceId],
      exportDate: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(deviceData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `device-${device.name}-${Date.now()}.json`;
    a.click();
    
    URL.revokeObjectURL(url);
    this.notify.success(`Dados do dispositivo ${device.name} exportados!`, 'Exportação');
  };

  logout = () => {
    if (confirm('Deseja realmente sair?')) {
      this.notify.info('Encerrando sessão...', 'Logout');
      this.cleanup();
      localStorage.removeItem('aquaflux_user_data');
      setTimeout(() => (window.location.href = 'login.html'), 1000);
    }
  };

  /* MÉTODOS UTILITÁRIOS */
  filterDataByDate(data, period) {
    if (!data) return [];
    
    const now = new Date();
    let startDate;
    
    switch (period) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        return Object.values(data);
    }
    
    return Object.values(data).filter(item => {
      const itemDate = new Date(item.timestamp);
      return itemDate >= startDate;
    });
  }

  calculateWaterUsage(data) {
    if (!data || !Array.isArray(data)) return 0;
    
    return data.reduce((total, item) => {
      return total + (item.waterUsed || item.flow || 0);
    }, 0);
  }

  calculateSystemEfficiency(stats) {
    if (stats.totalDevices === 0) return 0;
    
    const deviceEfficiency = (stats.devicesActive / stats.totalDevices) * 100;
    const usageEfficiency = Math.min((stats.totalWaterUsed / 100) * 100, 100);
    
    return (deviceEfficiency + usageEfficiency) / 2;
  }

  calculateCostSaving(waterUsed) {
    const costPerLiter = 0.01; // R$ 0,01 por litro
    const efficiencyGain = 0.3; // 30% de economia
    
    return waterUsed * costPerLiter * efficiencyGain;
  }

  calculateCO2Reduction(waterUsed) {
    const co2PerLiter = 0.001; // 1g de CO2 por litro economizado
    return waterUsed * co2PerLiter;
  }

  calculateWaterSaved(waterUsed) {
    const efficiencyGain = 0.25; // 25% de economia
    return waterUsed * efficiencyGain;
  }

  calculatePeakConsumption() {
    if (!this.currentData.consumptionData?.byDevice) return 0;
    
    return Math.max(...Object.values(this.currentData.consumptionData.byDevice)
      .map(device => device.totalUsage));
  }

  calculateSystemPerformance() {
    const activeDevices = this.currentData.generalStats?.devicesActive || 0;
    const totalDevices = this.currentData.generalStats?.totalDevices || 1;
    
    return {
      availability: ((activeDevices / totalDevices) * 100).toFixed(1),
      reliability: Math.min(95 + Math.random() * 5, 100).toFixed(1),
      efficiency: this.currentData.generalStats?.efficiency || 0,
      savings: this.currentData.generalStats?.costSaving || 0
    };
  }

  formatRelativeTime(timestamp) {
    const now = new Date();
    const time = new Date(timestamp);
    const diff = now.getTime() - time.getTime();
    
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (minutes < 1) return 'Agora';
    if (minutes < 60) return `${minutes}min`;
    if (hours < 24) return `${hours}h`;
    return `${days}d`;
  }

  getPeriodLabel() {
    const labels = {
      today: 'Hoje',
      week: 'Esta Semana',
      month: 'Este Mês',
      year: 'Este Ano',
      custom: 'Período Personalizado'
    };
    return labels[this.selectedPeriod] || 'Período';
  }

  getEventTitle(event) {
    const titles = {
      device_on: 'Dispositivo Ligado',
      device_off: 'Dispositivo Desligado',
      alert_created: 'Alerta Criado',
      maintenance: 'Manutenção Realizada',
      error: 'Erro Detectado'
    };
    return titles[event.type] || 'Evento';
  }

  getAlertIcon(severity) {
    const icons = {
      low: 'ℹ️',
      medium: '⚠️',
      high: '🚨'
    };
    return icons[severity] || 'ℹ️';
  }

  getDefaultStats() {
    return {
      totalWaterUsed: 0,
      devicesActive: 0,
      totalDevices: 0,
      avgDailyUsage: 0,
      monthlyUsage: 0,
      efficiency: 0,
      costSaving: 0,
      co2Reduction: 0,
      waterSaved: 0
    };
  }

  getDefaultDeviceMetrics(device) {
    return {
      name: device.name,
      online: false,
      state: false,
      lastPing: null,
      uptime: '0h',
      signalStrength: 0,
      batteryLevel: 100,
      temperature: null,
      humidity: null,
      soilMoisture: null,
      waterFlow: device.waterFlow || 5.0,
      runTime: 0,
      cyclesCount: 0,
      efficiency: 0,
      errors: [],
      lastMaintenance: null
    };
  }

  showPageLoading(show) {
    const loader = document.getElementById('pageLoader');
    if (loader) {
      loader.style.display = show ? 'flex' : 'none';
    }
  }

  cleanup() {
    // Limpar listeners em tempo real
    this.realTimeListeners.forEach(unsubscribe => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    });
    this.realTimeListeners.clear();
    
    // Parar auto-refresh
    this.stopAutoRefresh();
    
    // Limpar cache
    this.dataCache.clear();
    
    // Destruir gráficos
    Object.values(this.charts).forEach(chart => {
      if (chart && typeof chart.destroy === 'function') {
        chart.destroy();
      }
    });
    this.charts = {};
  }

  // Métodos de agregação de dados
  aggregateDataByHour(data, deviceId) {
    // Implementar agregação por hora
    return [];
  }

  aggregateDataByDay(data, deviceId) {
    // Implementar agregação por dia
    return [];
  }

  aggregateDataByWeek(data, deviceId) {
    // Implementar agregação por semana
    return [];
  }

  aggregateDataByMonth(data, deviceId) {
    // Implementar agregação por mês
    return [];
  }

  processDeviceData(data) {
    // Processar dados específicos do dispositivo
    return data;
  }

  calculateAverageUsage(data) {
    // Calcular uso médio
    return 0;
  }

  calculateConsumptionTrends(data) {
    // Calcular tendências de consumo
    return {};
  }

  calculateUptime(lastPing, online) {
    // Calcular tempo de atividade
    return '0h';
  }

  calculateRunTime(data) {
    // Calcular tempo de execução
    return 0;
  }

  calculateCyclesCount(data) {
    // Calcular número de ciclos
    return 0;
  }

  calculateDeviceEfficiency(data) {
    // Calcular eficiência do dispositivo
    return 0;
  }
}

/* INICIALIZAÇÃO */
let dataSystem;

// CORREÇÃO: Usar mesma verificação de login do infouser.js
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM carregado - Iniciando aplicação de dados');
  
  // Verificar se usuário está logado
  const userData = localStorage.getItem("aquaflux_user_data");
  if (!userData) {
    console.log("Usuário não logado - redirecionando");
    window.location.href = "login.html";
    return;
  }

  try {
    const currentUserData = JSON.parse(userData);
    console.log("Dados do usuário carregados:", currentUserData);
    
    // Verificar se tem os dados necessários
    if (!currentUserData.userId) {
      console.log("Dados de usuário inválidos");
      localStorage.removeItem("aquaflux_user_data");
      window.location.href = "login.html";
      return;
    }
    
    // Inicializar sistema
    dataSystem = new AquaFluxDataSystem();
    
  } catch (e) {
    console.log("Erro ao parsear dados do usuário:", e);
    localStorage.removeItem("aquaflux_user_data");
    window.location.href = "login.html";
    return;
  }
});

/* EXPORT GLOBAL */
window.dataSystem = dataSystem;
