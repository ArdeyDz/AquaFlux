import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, onValue, off, query, orderByChild, startAt, endAt } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js";

const firebaseConfig = {
    apiKey: "AIzaSyBycnpeGWw-ecRDXLxdOr_NAMhfQzLWwp4",
    authDomain: "aqua-flux.firebaseapp.com",
    databaseURL: "https://aqua-flux-default-rtdb.firebaseio.com",
    projectId: "aqua-flux",
    storageBucket: "aqua-flux.firebasestorage.app",
    messagingSenderId: "188013221293",
    appId: "1:188013221293:web:c98dc4ef68966f95677d24",
    measurementId: "G-1651EB8ML3"
};

const app = initializeApp(firebaseConfig);

// ✅ INICIALIZAR APP CHECK
const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider('6Lc6fPMrAAAAA0yT3_LIeh-Qa1Pnf8dV8OLKRNpP'),
    isTokenAutoRefreshEnabled: true
});

const database = getDatabase(app);

// Base de dados de tarifas por companhia/região
const WATER_TARIFFS_DATABASE = {
  'SP': {
    company: 'SABESP',
    residential: {
      basic: 25.33,
      ranges: [
        { min: 0, max: 10, price: 2.53 },
        { min: 11, max: 20, price: 4.31 },
        { min: 21, max: 30, price: 5.12 },
        { min: 31, max: 50, price: 6.85 },
        { above: 50, price: 8.45 }
      ]
    }
  },
  'RJ': {
    company: 'CEDAE/Águas do Rio',
    residential: {
      basic: 30.45,
      ranges: [
        { min: 0, max: 10, price: 3.20 },
        { min: 11, max: 20, price: 5.85 },
        { min: 21, max: 30, price: 7.10 },
        { min: 31, max: 50, price: 8.95 },
        { above: 50, price: 11.50 }
      ]
    }
  },
  'MG': {
    company: 'COPASA',
    residential: {
      basic: 22.50,
      ranges: [
        { min: 0, max: 10, price: 2.25 },
        { min: 11, max: 20, price: 3.89 },
        { min: 21, max: 30, price: 4.67 },
        { min: 31, max: 50, price: 6.23 },
        { above: 50, price: 7.78 }
      ]
    }
  },
  'RS': {
    company: 'CORSAN',
    residential: {
      basic: 28.51,
      ranges: [
        { min: 0, max: 5, price: 1.50 },
        { min: 6, max: 10, price: 1.70 },
        { min: 11, max: 15, price: 7.61 },
        { min: 16, max: 20, price: 9.67 },
        { min: 21, max: 25, price: 10.75 },
        { min: 26, max: 30, price: 11.81 },
        { above: 30, price: 13.98 }
      ]
    }
  },
  'PR': {
    company: 'SANEPAR',
    residential: {
      basic: 24.80,
      ranges: [
        { min: 0, max: 10, price: 2.48 },
        { min: 11, max: 20, price: 4.12 },
        { min: 21, max: 30, price: 4.95 },
        { min: 31, max: 50, price: 6.58 },
        { above: 50, price: 8.22 }
      ]
    }
  },
  'SC': {
    company: 'CASAN',
    residential: {
      basic: 26.75,
      ranges: [
        { min: 0, max: 10, price: 2.68 },
        { min: 11, max: 20, price: 4.45 },
        { min: 21, max: 30, price: 5.34 },
        { min: 31, max: 50, price: 7.12 },
        { above: 50, price: 8.90 }
      ]
    }
  },
  'BA': {
    company: 'EMBASA',
    residential: {
      basic: 21.30,
      ranges: [
        { min: 0, max: 10, price: 2.13 },
        { min: 11, max: 20, price: 3.62 },
        { min: 21, max: 30, price: 4.34 },
        { min: 31, max: 50, price: 5.79 },
        { above: 50, price: 7.24 }
      ]
    }
  },
  'DEFAULT': {
    company: 'Companhia Local',
    residential: {
      basic: 25.00,
      ranges: [
        { min: 0, max: 10, price: 2.50 },
        { min: 11, max: 20, price: 4.20 },
        { min: 21, max: 30, price: 5.00 },
        { min: 31, max: 50, price: 6.70 },
        { above: 50, price: 8.30 }
      ]
    }
  }
};

// Sistema de notificações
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
      background: ${this.getTypeColor(type)};
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      margin-bottom: 10px;
      transform: translateX(100%);
      opacity: 0;
      transition: all 0.3s ease;
      pointer-events: auto;
      cursor: pointer;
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

// Classe principal do sistema de dados
class AquaFluxDataSystem {
  constructor() {
    this.notify = new NotificationSystem();
    this.currentUser = null;
    this.userDevices = [];
    this.currentData = {};
    this.charts = {};
    this.realTimeListeners = new Map();
    this.selectedPeriod = 'today';
    this.selectedDevice = 'all';
    this.autoRefreshInterval = null;
    this.isInitialized = false;
    this.init();
  }

  async init() {
    try {
      this.showPageLoading(true);
      if (!this.loadUser()) {
        this.notify.error("Sessão expirada. Redirecionando para login...");
        setTimeout(() => (window.location.href = "login.html"), 2000);
        return;
      }
      await this.setupUI();
      await this.loadUserDevices();
      await this.loadInitialData();
      this.setupRealTimeUpdates();
      this.setupAutoRefresh();
      this.addCustomCSS();
      this.isInitialized = true;
      this.notify.success("Dados carregados com sucesso!");
    } catch (error) {
      console.error("Erro na inicialização:", error);
      this.notify.error("Erro ao carregar dados");
    } finally {
      this.showPageLoading(false);
    }
  }

  loadUser() {
    const userData = localStorage.getItem("aquaflux_user_data");
    if (!userData) return false;
    try {
      const parsed = JSON.parse(userData);
      if (!parsed.userId) {
        localStorage.removeItem("aquaflux_user_data");
        return false;
      }
      this.currentUser = parsed;
      this.updateUserInterface();
      return true;
    } catch (e) {
      localStorage.removeItem("aquaflux_user_data");
      return false;
    }
  }

  updateUserInterface() {
    const userNameEl = document.getElementById("userName");
    if (userNameEl && this.currentUser) {
      const displayName = this.currentUser.nome || this.currentUser.name || "Usuário";
      userNameEl.textContent = displayName;
    }
  }

  async setupUI() {
    this.setupNavigationButtons();
    this.setupPeriodFilters();
    this.setupDeviceFilters();
    this.setupExportButtons();
    this.setupRefreshButtons();
  }

  setupNavigationButtons() {
    const backBtn = document.getElementById("backBtn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        this.cleanup();
        window.location.href = "home.html";
      });
    }

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        localStorage.removeItem("aquaflux_user_data");
        window.location.href = "login.html";
      });
    }
  }

  setupPeriodFilters() {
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
        await this.updateChartsForDevice(this.selectedDevice);
      });
    }
  }

  setupExportButtons() {
    const exportBtn = document.getElementById("exportBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => this.exportData('csv'));
    }
  }

  setupRefreshButtons() {
    const refreshBtn = document.getElementById("refreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => this.refreshData());
    }
  }

  async loadUserDevices() {
    try {
      this.notify.info("Carregando dispositivos...");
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
        this.notify.success(`${this.userDevices.length} dispositivos carregados`);
      } else {
        this.notify.info("Nenhum dispositivo encontrado");
      }
    } catch (error) {
      console.error("Erro ao carregar dispositivos:", error);
      this.notify.error("Erro ao carregar dispositivos");
    }
  }

  async loadInitialData() {
    try {
      this.notify.info("Carregando dados iniciais...");
      
      const [generalStats, consumptionData, deviceMetrics] = await Promise.all([
        this.loadGeneralStatistics(),
        this.loadConsumptionData(),
        this.loadDeviceMetrics()
      ]);

      this.currentData = {
        generalStats,
        consumptionData,
        deviceMetrics,
        lastUpdate: new Date().toISOString()
      };

      this.updateDashboard();
      this.initializeCharts();
      this.notify.success("Dados carregados com sucesso!");
    } catch (error) {
      console.error("Erro ao carregar dados iniciais:", error);
      this.notify.error("Erro ao carregar dados");
    }
  }

  async loadGeneralStatistics() {
    const stats = {
      totalActivations: 0,
      activationsToday: 0,
      timeToday: 0,
      timeWeek: 0,
      totalWaterUsed: 0,
      devicesActive: 0,
      efficiency: 98,
      uptime: 99.2
    };

    for (const device of this.userDevices) {
      try {
        const deviceDataRef = ref(database, `arduinos/${device.arduinoId}/data`);
        const snapshot = await get(deviceDataRef);
        
        if (snapshot.exists()) {
          const data = snapshot.val();
          const dataArray = Object.values(data);
          
          const activations = dataArray.filter(item => item.state === true);
          stats.totalActivations += activations.length;
          
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const todayActivations = activations.filter(item => 
            new Date(item.timestamp) >= today
          );
          stats.activationsToday += todayActivations.length;
          
          stats.timeToday += this.calculatePumpActivationTime(
            dataArray.filter(item => new Date(item.timestamp) >= today)
          );
          
          const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          stats.timeWeek += this.calculatePumpActivationTime(
            dataArray.filter(item => new Date(item.timestamp) >= weekAgo)
          );
          
          stats.totalWaterUsed += this.calculateWaterUsage(dataArray);
        }
        
        const statusRef = ref(database, `arduinos/${device.arduinoId}`);
        const statusSnapshot = await get(statusRef);
        if (statusSnapshot.exists() && statusSnapshot.val().online) {
          stats.devicesActive++;
        }
      } catch (error) {
        console.warn(`Erro ao processar dispositivo ${device.name}:`, error);
      }
    }

    return stats;
  }

  async loadConsumptionData() {
    const consumptionData = {
      hourly: [],
      daily: [],
      weekly: [],
      monthly: [],
      byDevice: {},
      activations: []
    };

    for (const device of this.userDevices) {
      try {
        const deviceDataRef = ref(database, `arduinos/${device.arduinoId}/data`);
        const snapshot = await get(deviceDataRef);
        
        if (snapshot.exists()) {
          const data = snapshot.val();
          const dataArray = Object.values(data).sort((a, b) => 
            new Date(a.timestamp) - new Date(b.timestamp)
          );
          
          consumptionData.byDevice[device.id] = {
            name: device.name,
            data: dataArray,
            totalUsage: this.calculateWaterUsage(dataArray),
            activationTime: this.calculatePumpActivationTime(dataArray)
          };
          
          consumptionData.hourly.push(...this.aggregateDataByHour(dataArray, device.id));
          consumptionData.daily.push(...this.aggregateDataByDay(dataArray, device.id));
          consumptionData.activations.push(...this.getActivationsData(dataArray, device.id));
        }
      } catch (error) {
        console.warn(`Erro ao carregar dados do dispositivo ${device.name}:`, error);
      }
    }

    return consumptionData;
  }

  async loadDeviceMetrics() {
    const metrics = {};
    
    for (const device of this.userDevices) {
      try {
        const arduinoRef = ref(database, `arduinos/${device.arduinoId}`);
        const snapshot = await get(arduinoRef);
        
        if (snapshot.exists()) {
          const arduinoData = snapshot.val();
          const dataArray = arduinoData.data ? Object.values(arduinoData.data) : [];
          
          metrics[device.id] = {
            name: device.name,
            online: arduinoData.online || false,
            state: arduinoData.state || false,
            lastPing: arduinoData.lastPing,
            runTime: this.calculatePumpActivationTime(dataArray),
            cyclesCount: dataArray.filter(item => item.state === true).length,
            waterFlow: device.waterFlow || 5.0,
            efficiency: this.calculateDeviceEfficiency(dataArray)
          };
        }
      } catch (error) {
        console.warn(`Erro ao carregar métricas do dispositivo ${device.name}:`, error);
      }
    }
    
    return metrics;
  }

  // Funções de cálculo
  calculatePumpActivationTime(dataArray) {
    if (!dataArray || !Array.isArray(dataArray)) return 0;
    
    let totalTime = 0;
    let lastActivationTime = null;
    
    dataArray.forEach(item => {
      if (item.state === true && lastActivationTime === null) {
        lastActivationTime = new Date(item.timestamp);
      } else if (item.state === false && lastActivationTime !== null) {
        const deactivationTime = new Date(item.timestamp);
        totalTime += (deactivationTime - lastActivationTime) / 1000;
        lastActivationTime = null;
      }
    });
    
    if (lastActivationTime !== null) {
      totalTime += (Date.now() - lastActivationTime.getTime()) / 1000;
    }
    
    return totalTime;
  }

  calculateWaterUsage(dataArray) {
    const activationTime = this.calculatePumpActivationTime(dataArray);
    const flowRate = 5.0;
    return (activationTime / 60) * flowRate;
  }

  calculateDeviceEfficiency(dataArray) {
    if (!dataArray || dataArray.length === 0) return 100;
    
    const successfulActivations = dataArray.filter(item => 
      item.state === true && !item.error
    ).length;
    const totalActivations = dataArray.filter(item => item.state === true).length;
    
    return totalActivations > 0 ? (successfulActivations / totalActivations) * 100 : 100;
  }

  // Funções de agregação de dados
  aggregateDataByHour(dataArray, deviceId) {
    const hourlyData = {};
    
    dataArray.forEach(item => {
      const date = new Date(item.timestamp);
      const hour = date.getHours();
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${hour}`;
      
      if (!hourlyData[key]) {
        hourlyData[key] = {
          hour,
          activations: 0,
          totalTime: 0,
          waterUsage: 0,
          deviceId
        };
      }
      
      if (item.state === true) {
        hourlyData[key].activations++;
      }
    });
    
    return Object.values(hourlyData);
  }

  aggregateDataByDay(dataArray, deviceId) {
    const dailyData = {};
    
    dataArray.forEach(item => {
      const date = new Date(item.timestamp);
      const dayKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      
      if (!dailyData[dayKey]) {
        dailyData[dayKey] = {
          date: dayKey,
          activations: 0,
          totalTime: 0,
          waterUsage: 0,
          deviceId
        };
      }
      
      if (item.state === true) {
        dailyData[dayKey].activations++;
      }
    });
    
    Object.keys(dailyData).forEach(dayKey => {
      const dayData = dataArray.filter(item => {
        const itemDate = new Date(item.timestamp);
        const itemDayKey = `${itemDate.getFullYear()}-${itemDate.getMonth()}-${itemDate.getDate()}`;
        return itemDayKey === dayKey;
      });
      
      dailyData[dayKey].totalTime = this.calculatePumpActivationTime(dayData);
      dailyData[dayKey].waterUsage = this.calculateWaterUsage(dayData);
    });
    
    return Object.values(dailyData);
  }

  getActivationsData(dataArray, deviceId) {
    return dataArray
      .filter(item => item.state === true)
      .map(item => ({
        deviceId,
        timestamp: item.timestamp,
        hour: new Date(item.timestamp).getHours()
      }));
  }

  // Funções de tarifas regionais
  async getUserAddress() {
    try {
      if (!this.currentUser) return null;
      
      const userRef = ref(database, `users/${this.currentUser.userId}/endereco`);
      const snapshot = await get(userRef);
      
      if (snapshot.exists()) {
        return snapshot.val();
      }
      return null;
    } catch (error) {
      console.error('Erro ao buscar endereço do usuário:', error);
      return null;
    }
  }

  getWaterCompanyByState(state) {
    if (!state) return WATER_TARIFFS_DATABASE['DEFAULT'];
    
    const stateCode = state.toUpperCase();
    return WATER_TARIFFS_DATABASE[stateCode] || WATER_TARIFFS_DATABASE['DEFAULT'];
  }

  calculateWaterCostByRegion(waterUsageLiters, userState) {
    const waterUsageM3 = waterUsageLiters / 1000;
    const company = this.getWaterCompanyByState(userState);
    
    let totalCost = company.residential.basic;
    let remainingUsage = waterUsageM3;
    
    for (const range of company.residential.ranges) {
      if (remainingUsage <= 0) break;
      
      let rangeUsage = 0;
      
      if (range.above) {
        if (waterUsageM3 > range.above) {
          rangeUsage = waterUsageM3 - range.above;
          totalCost += rangeUsage * range.price;
        }
      } else {
        const rangeMax = range.max - range.min + 1;
        rangeUsage = Math.min(remainingUsage, rangeMax);
        
        if (waterUsageM3 > range.min) {
          totalCost += rangeUsage * range.price;
        }
      }
      
      remainingUsage -= rangeUsage;
    }
    
    return {
      totalCost: Math.round(totalCost * 100) / 100,
      company: company.company,
      usage: waterUsageM3,
      breakdown: this.getDetailedCostBreakdown(waterUsageM3, company)
    };
  }

  getDetailedCostBreakdown(waterUsageM3, company) {
    const breakdown = [];
    let remainingUsage = waterUsageM3;
    let accumulatedCost = company.residential.basic;
    
    breakdown.push({
      description: 'Taxa Básica',
      volume: '0-10m³',
      rate: `R$ ${company.residential.basic.toFixed(2)}`,
      cost: company.residential.basic
    });
    
    for (const range of company.residential.ranges) {
      if (remainingUsage <= 0) break;
      
      let rangeUsage = 0;
      let description = '';
      
      if (range.above) {
        if (waterUsageM3 > range.above) {
          rangeUsage = waterUsageM3 - range.above;
          description = `Acima de ${range.above}m³`;
        }
      } else {
        const rangeMax = range.max - range.min + 1;
        rangeUsage = Math.min(remainingUsage, rangeMax);
        description = `${range.min}-${range.max}m³`;
        
        if (waterUsageM3 <= range.min) continue;
      }
      
      if (rangeUsage > 0) {
        const rangeCost = rangeUsage * range.price;
        breakdown.push({
          description,
          volume: `${rangeUsage.toFixed(2)}m³`,
          rate: `R$ ${range.price.toFixed(2)}/m³`,
          cost: rangeCost
        });
        accumulatedCost += rangeCost;
      }
      
      remainingUsage -= rangeUsage;
    }
    
    return breakdown;
  }

  // Atualização da interface
  updateDashboard() {
    this.updateStatisticsCards();
    this.updateConsumptionSummary();
    this.updateDeviceStatus();
  }

  updateStatisticsCards() {
    if (!this.currentData.generalStats) return;
    
    const stats = this.currentData.generalStats;
    
    this.updateElement('monthlyActivations', stats.totalActivations);
    this.updateElement('todayActivations', stats.activationsToday);
    this.updateElement('timeToday', Math.round(stats.timeToday / 60), 'min');
    this.updateElement('timeWeek', Math.round(stats.timeWeek / 3600), 'h');
    this.updateElement('devicesActive', `${stats.devicesActive}/${this.userDevices.length}`);
    this.updateElement('systemEfficiency', stats.efficiency, '%');
    this.updateElement('systemUptime', stats.uptime, '%');
  }

  async updateConsumptionSummary() {
    if (!this.currentData.consumptionData) return;
    
    const consumption = this.currentData.consumptionData;
    const userAddress = await this.getUserAddress();
    const userState = userAddress?.estado || null;
    
    const todayConsumption = consumption.daily
      .filter(item => this.isToday(new Date(item.date)))
      .reduce((total, item) => total + item.waterUsage, 0);
    this.updateElement('dailyConsumption', Math.round(todayConsumption), 'L');
    
    const weekConsumption = consumption.daily
      .filter(item => this.isThisWeek(new Date(item.date)))
      .reduce((total, item) => total + item.waterUsage, 0);
    this.updateElement('weeklyConsumption', Math.round(weekConsumption), 'L');
    
    const monthConsumption = consumption.daily
      .filter(item => this.isThisMonth(new Date(item.date)))
      .reduce((total, item) => total + item.waterUsage, 0);
    this.updateElement('monthlyConsumption', Math.round(monthConsumption), 'L');
    
    const costData = this.calculateWaterCostByRegion(monthConsumption, userState);
    
    const costElement = document.getElementById('estimatedCost');
    if (costElement) {
      costElement.innerHTML = `
        <div class="cost-main">R$ ${costData.totalCost.toFixed(2)}</div>
        <div class="cost-company">${costData.company}</div>
        <div class="cost-usage">${costData.usage.toFixed(2)}m³ este mês</div>
      `;
    }
    
    this.updateCostBreakdown(costData);
    
    if (userAddress && userAddress.estado) {
      this.notify.info(
        `Cálculo baseado na ${costData.company} - ${userAddress.cidade}, ${userAddress.estado}`,
        3000
      );
    } else {
      this.notify.warning(
        'Adicione seu endereço no perfil para cálculo preciso das tarifas',
        5000
      );
    }
  }

  updateCostBreakdown(costData) {
    let breakdownContainer = document.getElementById('costBreakdownContainer');
    
    if (!breakdownContainer) {
      const summarySection = document.querySelector('.consumption-summary');
      if (summarySection) {
        breakdownContainer = document.createElement('div');
        breakdownContainer.id = 'costBreakdownContainer';
        breakdownContainer.className = 'cost-breakdown-container';
        summarySection.appendChild(breakdownContainer);
      }
    }
    
    if (breakdownContainer) {
      breakdownContainer.innerHTML = `
        <div class="cost-breakdown-header">
          <h4>💰 Detalhamento da Tarifa - ${costData.company}</h4>
        </div>
        <div class="cost-breakdown-table">
          ${costData.breakdown.map(item => `
            <div class="breakdown-row">
              <span class="breakdown-description">${item.description}</span>
              <span class="breakdown-volume">${item.volume}</span>
              <span class="breakdown-rate">${item.rate}</span>
              <span class="breakdown-cost">R$ ${item.cost.toFixed(2)}</span>
            </div>
          `).join('')}
          <div class="breakdown-row breakdown-total">
            <span class="breakdown-description"><strong>Total</strong></span>
            <span class="breakdown-volume">${costData.usage.toFixed(2)}m³</span>
            <span class="breakdown-rate">-</span>
            <span class="breakdown-cost"><strong>R$ ${costData.totalCost.toFixed(2)}</strong></span>
          </div>
        </div>
        <div class="cost-breakdown-info">
          <small>
            💡 Tarifas baseadas na companhia de saneamento da sua região. 
            <a href="infoUsuarios.html">Atualize seu endereço</a> para cálculos mais precisos.
          </small>
        </div>
      `;
    }
  }

  updateDeviceStatus() {
    if (!this.currentData.deviceMetrics) return;
    
    const statusContainer = document.getElementById('deviceStatusContainer');
    if (!statusContainer) return;
    
    statusContainer.innerHTML = '';
    
    this.userDevices.forEach(device => {
      const metrics = this.currentData.deviceMetrics[device.id];
      if (!metrics) return;
      
      const deviceCard = document.createElement('div');
      deviceCard.className = 'device-status-card';
      deviceCard.innerHTML = `
        <div class="device-header">
          <h4>${metrics.name}</h4>
          <span class="status ${metrics.online ? 'online' : 'offline'}">
            ${metrics.online ? 'Online' : 'Offline'}
          </span>
        </div>
        <div class="device-metrics">
          <div class="metric">
            <span class="label">Tempo de funcionamento:</span>
            <span class="value">${Math.round(metrics.runTime / 60)} min</span>
          </div>
          <div class="metric">
            <span class="label">Ciclos:</span>
            <span class="value">${metrics.cyclesCount}</span>
          </div>
          <div class="metric">
            <span class="label">Eficiência:</span>
            <span class="value">${metrics.efficiency.toFixed(1)}%</span>
          </div>
        </div>
      `;
      
      statusContainer.appendChild(deviceCard);
    });
  }

  // Gráficos
  initializeCharts() {
    this.createActivationChart();
    this.createTimeChart();
    this.createHourDistributionChart();
    this.createEfficiencyChart();
  }

  createActivationChart() {
    const canvas = document.getElementById('activationsChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const data = this.currentData.consumptionData.daily.slice(-7);
    
    this.drawBarChart(ctx, {
      labels: data.map(item => {
        const date = new Date(item.date);
        return date.toLocaleDateString('pt-BR', { weekday: 'short' });
      }),
      data: data.map(item => item.activations),
      color: '#3b82f6',
      title: 'Ativações por Período'
    });
  }

  createTimeChart() {
    const canvas = document.getElementById('timeChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const data = this.currentData.consumptionData.daily.slice(-7);
    
    this.drawLineChart(ctx, {
      labels: data.map(item => {
        const date = new Date(item.date);
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      }),
      datasets: [
        {
          label: 'Irrigação Automática',
          data: data.map(item => Math.round(item.totalTime / 60)),
          color: '#10b981'
        },
        {
          label: 'Irrigação Manual',
          data: data.map(item => Math.round(item.totalTime / 120)),
          color: '#f59e0b'
        }
      ],
      title: 'Tempo de Irrigação Diário'
    });
  }

  createHourDistributionChart() {
    const canvas = document.getElementById('hourDistributionChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const activations = this.currentData.consumptionData.activations;
    
    const hourlyCount = new Array(24).fill(0);
    activations.forEach(activation => {
      hourlyCount[activation.hour]++;
    });
    
    this.drawBarChart(ctx, {
      labels: Array.from({length: 24}, (_, i) => `${i}h`),
      data: hourlyCount,
      color: '#8b5cf6',
      title: 'Distribuição por Horário'
    });
  }

  createEfficiencyChart() {
    const canvas = document.getElementById('efficiencyChart');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const efficiency = this.currentData.generalStats.efficiency;
    const uptime = this.currentData.generalStats.uptime;
    
    this.drawDoughnutChart(ctx, {
      labels: ['Taxa de Sucesso', 'Uptime'],
      data: [efficiency, uptime],
      colors: ['#10b981', '#3b82f6'],
      title: 'Eficiência Semanal'
    });
  }

  // Funções de desenho
  drawBarChart(ctx, options) {
    const { labels, data, color, title } = options;
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const maxValue = Math.max(...data) || 1;
    const barWidth = width / labels.length * 0.8;
    const barSpacing = width / labels.length * 0.2;
    
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = color;
    
    data.forEach((value, index) => {
      const barHeight = (value / maxValue) * (height * 0.8);
      const x = index * (barWidth + barSpacing) + barSpacing / 2;
      const y = height - barHeight - 20;
      
      ctx.fillRect(x, y, barWidth, barHeight);
      
      ctx.fillStyle = '#666';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(labels[index], x + barWidth / 2, height - 5);
      ctx.fillText(value.toString(), x + barWidth / 2, y - 5);
      ctx.fillStyle = color;
    });
  }

  drawLineChart(ctx, options) {
    const { labels, datasets, title } = options;
    const canvas = ctx.canvas;
    const width = canvas.width;
    const height = canvas.height;
    const maxValue = Math.max(...datasets.flatMap(d => d.data)) || 1;
    const pointSpacing = width / (labels.length - 1);
    
    ctx.clearRect(0, 0, width, height);
    
    datasets.forEach(dataset => {
      ctx.strokeStyle = dataset.color;
      ctx.fillStyle = dataset.color;
      ctx.lineWidth = 2;
      
      ctx.beginPath();
      dataset.data.forEach((value, index) => {
        const x = index * pointSpacing;
        const y = height - (value / maxValue) * (height * 0.8) - 20;
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, 2 * Math.PI);
        ctx.fill();
      });
      ctx.stroke();
    });
    
    ctx.fillStyle = '#666';
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    labels.forEach((label, index) => {
      const x = index * pointSpacing;
      ctx.fillText(label, x, height - 5);
    });
  }

  drawDoughnutChart(ctx, options) {
    const { labels, data, colors, title } = options;
    const canvas = ctx.canvas;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 20;
    const total = data.reduce((sum, value) => sum + value, 0);
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    let startAngle = -Math.PI / 2;
    
    data.forEach((value, index) => {
      const endAngle = startAngle + (value / total) * 2 * Math.PI;
      
      ctx.fillStyle = colors[index];
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.arc(centerX, centerY, radius * 0.6, endAngle, startAngle, true);
      ctx.closePath();
      ctx.fill();
      
      const labelAngle = startAngle + (endAngle - startAngle) / 2;
      const labelX = centerX + Math.cos(labelAngle) * radius * 0.8;
      const labelY = centerY + Math.sin(labelAngle) * radius * 0.8;
      
      ctx.fillStyle = '#fff';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(`${value.toFixed(1)}%`, labelX, labelY);
      
      startAngle = endAngle;
    });
  }

  // Funções auxiliares
  updateElement(id, value, suffix = '') {
    const element = document.getElementById(id);
    if (element) {
      element.textContent = value + suffix;
      element.classList.add('updated');
      setTimeout(() => element.classList.remove('updated'), 1000);
    }
  }

  isToday(date) {
    const today = new Date();
    return date.getDate() === today.getDate() && 
           date.getMonth() === today.getMonth() && 
           date.getFullYear() === today.getFullYear();
  }

  isThisWeek(date) {
    const today = new Date();
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    return date >= weekAgo && date <= today;
  }

  isThisMonth(date) {
    const today = new Date();
    return date.getMonth() === today.getMonth() && 
           date.getFullYear() === today.getFullYear();
  }

  async loadDataForPeriod(period) {
    this.selectedPeriod = period;
    await this.loadInitialData();
  }

  async updateChartsForDevice(deviceId) {
    this.selectedDevice = deviceId;
    this.initializeCharts();
  }

  updateActivePeriodButton(period) {
    document.querySelectorAll('.period-btn').forEach(btn => {
      btn.classList.remove('active');
      if (btn.dataset.period === period) {
        btn.classList.add('active');
      }
    });
  }

  setupRealTimeUpdates() {
    this.userDevices.forEach(device => {
      const dataRef = ref(database, `arduinos/${device.arduinoId}/data`);
      const listener = onValue(dataRef, (snapshot) => {
        if (snapshot.exists()) {
          this.handleRealTimeUpdate(device.id, snapshot.val());
        }
      });
      this.realTimeListeners.set(device.id, listener);
    });
  }

  handleRealTimeUpdate(deviceId, newData) {
    if (this.currentData.consumptionData.byDevice[deviceId]) {
      this.currentData.consumptionData.byDevice[deviceId].data = Object.values(newData);
      this.updateDashboard();
      this.initializeCharts();
    }
  }

  setupAutoRefresh() {
    this.autoRefreshInterval = setInterval(() => {
      if (this.isInitialized) {
        this.refreshData();
      }
    }, 30000);
  }

  async refreshData() {
    try {
      this.notify.info("Atualizando dados...");
      await this.loadInitialData();
      this.notify.success("Dados atualizados!");
    } catch (error) {
      console.error("Erro ao atualizar dados:", error);
      this.notify.error("Erro ao atualizar dados");
    }
  }

  exportData(format = 'csv') {
    try {
      const data = this.prepareExportData();
      
      if (format === 'csv') {
        this.exportCSV(data);
      }
      
      this.notify.success(`Dados exportados em ${format.toUpperCase()}`);
    } catch (error) {
      console.error("Erro ao exportar dados:", error);
      this.notify.error("Erro ao exportar dados");
    }
  }

  prepareExportData() {
    const data = [];
    
    Object.values(this.currentData.consumptionData.byDevice).forEach(device => {
      device.data.forEach(item => {
        data.push({
          'Data/Hora': new Date(item.timestamp).toLocaleString('pt-BR'),
          'Dispositivo': device.name,
          'Ação': item.state ? 'Ligado' : 'Desligado',
          'Duração': item.duration || '',
          'Consumo Est.': `${this.calculateWaterUsage([item]).toFixed(1)}L`,
          'Origem': item.manual ? 'Manual' : 'Automática',
          'Status': item.error ? 'Erro' : 'Sucesso'
        });
      });
    });
    
    return data;
  }

  exportCSV(data) {
    const headers = Object.keys(data[0]);
    const csvContent = [
      headers.join(','),
      ...data.map(row => headers.map(header => `"${row[header]}"`).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    
    link.setAttribute('href', url);
    link.setAttribute('download', `aquaflux-dados-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  addCustomCSS() {
    const css = `
      .cost-breakdown-container {
        margin-top: 20px;
        background: #f8f9fa;
        border-radius: 12px;
        padding: 20px;
        border: 1px solid #e9ecef;
      }

      .cost-breakdown-header h4 {
        margin: 0 0 15px 0;
        color: #2c3e50;
        font-size: 16px;
      }

      .cost-breakdown-table {
        display: grid;
        gap: 8px;
      }

      .breakdown-row {
        display: grid;
        grid-template-columns: 2fr 1fr 1fr 1fr;
        padding: 8px 0;
        border-bottom: 1px solid #e9ecef;
        font-size: 14px;
      }

      .breakdown-total {
        border-top: 2px solid #007bff;
        border-bottom: none;
        margin-top: 10px;
        padding-top: 15px;
        background: #fff;
        border-radius: 8px;
        padding: 15px 10px;
      }

      .breakdown-description {
        color: #495057;
      }

      .breakdown-cost {
        text-align: right;
        font-weight: 600;
        color: #007bff;
      }

      .cost-breakdown-info {
        margin-top: 15px;
        padding: 10px;
        background: #e7f3ff;
        border-radius: 6px;
        border-left: 4px solid #007bff;
      }

      .cost-main {
        font-size: 24px;
        font-weight: bold;
        color: #007bff;
      }

      .cost-company {
        font-size: 12px;
        color: #6c757d;
        margin-top: 5px;
      }

      .cost-usage {
        font-size: 11px;
        color: #6c757d;
      }

      .device-status-card {
        background: white;
        border-radius: 8px;
        padding: 15px;
        margin-bottom: 15px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      }

      .device-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
      }

      .status.online {
        color: #10b981;
        font-weight: bold;
      }

      .status.offline {
        color: #ef4444;
        font-weight: bold;
      }

      .device-metrics {
        display: grid;
        gap: 8px;
      }

      .metric {
        display: flex;
        justify-content: space-between;
      }

      .metric .label {
        color: #6c757d;
      }

      .metric .value {
        font-weight: 600;
        color: #2c3e50;
      }

      .updated {
        animation: highlight 1s ease-in-out;
      }

      @keyframes highlight {
        0% { background-color: #fff3cd; }
        100% { background-color: transparent; }
      }
    `;
    
    const styleSheet = document.createElement('style');
    styleSheet.textContent = css;
    document.head.appendChild(styleSheet);
  }

  showPageLoading(show) {
    const loader = document.getElementById('pageLoader');
    if (loader) {
      loader.style.display = show ? 'flex' : 'none';
    }
  }

  cleanup() {
    this.realTimeListeners.forEach(listener => {
      if (typeof listener === 'function') listener();
    });
    this.realTimeListeners.clear();
    
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
    }
  }
}

// Inicialização
window.dataSystem = new AquaFluxDataSystem();

// Cleanup ao sair da página
window.addEventListener('beforeunload', () => {
  if (window.dataSystem) {
    window.dataSystem.cleanup();
  }
});
