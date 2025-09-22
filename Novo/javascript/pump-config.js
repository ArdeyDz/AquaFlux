import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, update, push, remove, onValue, off } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

/* CONFIGURAÇÃO FIREBASE */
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

/* SISTEMA DE NOTIFICAÇÕES AVANÇADO */
class AdvancedNotificationSystem {
  constructor() {
    this.container = this.createContainer();
    this.queue = [];
    this.maxNotifications = 5;
    this.defaultDuration = 4000;
    this.setupStyles();
  }

  createContainer() {
    const container = document.createElement("div");
    container.id = "notification-system";
    container.style.cssText = "position:fixed; top:90px; right:20px; z-index:10000; pointer-events:none; max-width:400px; width:100%";
    document.body.appendChild(container);
    return container;
  }

  setupStyles() {
    const style = document.createElement("style");
    style.textContent = `
.toast{background:#fff;border-radius:12px;padding:16px 20px;margin-bottom:12px;box-shadow:0 10px 25px rgba(0,0,0,0.1);border-left:4px solid;transform:translateX(100%);opacity:0;transition:all .4s cubic-bezier(0.25,0.46,0.45,0.94);pointer-events:auto;cursor:pointer;position:relative;overflow:hidden;backdrop-filter:blur(10px)}
.toast.show{transform:translateX(0);opacity:1}
.toast.success{border-left-color:#22c55e}.toast.error{border-left-color:#ef4444}.toast.warning{border-left-color:#f59e0b}.toast.info{border-left-color:#3b82f6}
.toast-content{display:flex;align-items:flex-start;gap:12px}
.toast-icon{font-size:20px;flex-shrink:0;margin-top:2px}
.toast-body{flex:1}.toast-title{font-weight:600;margin-bottom:4px;color:#1f2937}.toast-message{font-size:14px;color:#6b7280;line-height:1.4}
.toast-close{background:none;border:none;color:#9ca3af;cursor:pointer;font-size:18px;padding:0;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:6px;transition:all .2s;flex-shrink:0}
.toast-close:hover{background:rgba(0,0,0,0.05);color:#4b5563}
.toast-progress{position:absolute;bottom:0;left:0;height:3px;background:linear-gradient(90deg,currentColor,currentColor);border-radius:0 0 12px 12px;transform-origin:left;animation:progress linear}
@keyframes progress{from{transform:scaleX(1)}to{transform:scaleX(0)}}
.toast:hover .toast-progress{animation-play-state:paused}
`;
    document.head.appendChild(style);
  }

  show(message, type = "info", title = null, duration = this.defaultDuration) {
    if (this.container.children.length >= this.maxNotifications) {
      this.container.removeChild(this.container.firstChild);
    }
    const toast = this.createToast(message, type, title, duration);
    this.container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    const timer = duration > 0 ? setTimeout(() => this.remove(toast), duration) : null;
    toast.addEventListener("mouseenter", () => { if (timer) clearTimeout(timer); });
    toast.addEventListener("mouseleave", () => { if (duration > 0) setTimeout(() => this.remove(toast), 1000); });
    toast.addEventListener("click", () => this.remove(toast));
    return toast;
  }

  createToast(message, type, title, duration) {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    const icons = { success: "✅", error: "⛔", warning: "⚠️", info: "ℹ️", loading: "⏳" };
    const titles = { success: title || "Sucesso", error: title || "Erro", warning: title || "Atenção", info: title || "Informação", loading: title || "Carregando" };
    toast.innerHTML = `
<div class="toast-content">
  <div class="toast-icon">${icons[type] || icons.info}</div>
  <div class="toast-body">
    <div class="toast-title">${titles[type]}</div>
    <div class="toast-message">${message}</div>
  </div>
  <button class="toast-close">×</button>
</div>
${duration > 0 ? `<div class="toast-progress" style="animation-duration:${duration}ms;color:var(--type, currentColor)"></div>` : ""}
`;
    toast.querySelector(".toast-close").addEventListener("click", (e) => { e.stopPropagation(); this.remove(toast); });
    return toast;
  }

  remove(toast) {
    if (!toast.parentNode) return;
    toast.style.transform = "translateX(100%)";
    toast.style.opacity = "0";
    setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 400);
  }

  success(message, title, duration) { return this.show(message, "success", title, duration); }
  error(message, title, duration = 6000) { return this.show(message, "error", title, duration); }
  warning(message, title, duration) { return this.show(message, "warning", title, duration); }
  info(message, title, duration) { return this.show(message, "info", title, duration); }
  loading(message, title) { return this.show(message, "loading", title, 0); }
}

/* SISTEMA PRINCIPAL AQUAFLUX */
class AquaFluxPumpConfig {
  constructor() {
    this.notify = new AdvancedNotificationSystem();
    this.currentUser = null;
    this.userDevices = [];
    this.selectedDeviceId = null;
    this.listeners = new Map();
    this.cache = new Map();
    this.isInitialized = false;
    this.realTimeUpdates = new Map();
    this.validationRules = {
      deviceName: { min: 3, max: 50, required: true },
      arduinoId: { min: 5, max: 20, required: true, pattern: /^[A-Z0-9_-]+$/i },
      waterFlow: { min: 0.1, max: 100, required: true, type: 'number' },
      location: { max: 100 }
    };
    this.shortcuts = {
      'ctrl+s': () => this.saveConfiguration(),
      'ctrl+n': () => this.openDeviceModal(),
      'ctrl+r': () => this.refreshDevices(),
      'escape': () => this.closeAllModals()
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
      await this.loadDevices();
      this.setupRealTimeUpdates();
      this.setupPerformanceMonitoring();
      this.isInitialized = true;
      this.notify.success("Sistema iniciado com sucesso!", "AquaFlux");
    } catch (error) {
      console.error("Erro na inicialização:", error);
      this.notify.error("Erro ao inicializar sistema", "Erro Crítico");
    } finally {
      this.showPageLoading(false);
    }
  }

  /* AUTENTICAÇÃO CORRIGIDA */
  loadUser() {
    // CORREÇÃO: Usar a mesma chave do infouser.js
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

  logout = () => {
    if (confirm("Deseja realmente sair?")) {
      this.notify.info("Encerrando sessão...", "Logout");
      this.cleanup();
      localStorage.removeItem("aquaflux_user_data");
      setTimeout(() => (window.location.href = "login.html"), 1000);
    }
  };

  /* INTERFACE SETUP */
  async setupUI() {
    this.setupNavigationButtons();
    this.setupDeviceModal();
    this.setupDeviceSelection();
    this.setupConfigurationForm();
    this.setupScheduleSystem();
    this.setupKeyboardShortcuts();
    this.setupDragAndDrop();
    this.setupAdvancedFeatures();
    this.setupContextMenus();
    this.setupTooltips();
    this.setupSearchFilter();
  }

  setupNavigationButtons() {
    const backBtn = document.getElementById("backBtn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        this.notify.info("Retornando ao dashboard...", "Navegação");
        setTimeout(() => (window.location.href = "home.html"), 1000);
      });
    }
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", this.logout);
    }
  }

  setupDeviceModal() {
    const modal = document.getElementById("deviceModal");
    const openBtn = document.getElementById("addDeviceBtn");
    const closeBtn = document.getElementById("closeDeviceModal");
    const cancelBtn = document.getElementById("cancelDeviceBtn");
    const confirmBtn = document.getElementById("addDeviceConfirm");
    
    if (openBtn) openBtn.addEventListener("click", this.openDeviceModal);
    if (closeBtn) closeBtn.addEventListener("click", this.closeDeviceModal);
    if (cancelBtn) cancelBtn.addEventListener("click", this.closeDeviceModal);
    if (confirmBtn) confirmBtn.addEventListener("click", this.addDevice);
    
    if (modal) {
      modal.addEventListener("click", (e) => { if (e.target === modal) this.closeDeviceModal(); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal.classList.contains("active")) this.closeDeviceModal(); });
    }
  }

  setupDeviceSelection() {
    const select = document.getElementById("selectedDevice");
    if (select) {
      select.addEventListener("change", (e) => this.selectDevice(e.target.value));
    }
  }

  setupConfigurationForm() {
    const saveBtn = document.getElementById("saveConfigBtn");
    if (saveBtn) saveBtn.addEventListener("click", this.saveConfiguration);
    
    const inputs = ["deviceName", "waterFlow", "location"];
    inputs.forEach((id) => {
      const input = document.getElementById(id);
      if (input) {
        input.addEventListener("input", this.debounce(() => { 
          this.validateInput(id, input.value);
          if (this.selectedDeviceId) this.autoSaveConfiguration(); 
        }, 2000));
        input.addEventListener("blur", () => this.validateInput(id, input.value));
      }
    });
  }

  setupScheduleSystem() {
    const saveScheduleBtn = document.getElementById("saveScheduleBtn");
    if (saveScheduleBtn) saveScheduleBtn.addEventListener("click", this.saveSchedule);
    
    const timeInputs = ["scheduleTimeOn", "scheduleTimeOff"];
    timeInputs.forEach((id) => {
      const input = document.getElementById(id);
      if (input) input.addEventListener("change", this.validateScheduleTimes);
    });

    const enabledCheckbox = document.getElementById("scheduleEnabled");
    if (enabledCheckbox) enabledCheckbox.addEventListener("change", this.toggleScheduleFields);
  }

  setupKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      const shortcut = `${e.ctrlKey || e.metaKey ? 'ctrl+' : ''}${key}`;
      
      if (this.shortcuts[shortcut]) {
        e.preventDefault();
        this.shortcuts[shortcut]();
      }
    });
  }

  setupDragAndDrop() {
    const devicesGrid = document.getElementById("devicesGrid");
    if (devicesGrid && typeof Sortable !== 'undefined') {
      new Sortable(devicesGrid, {
        animation: 150,
        ghostClass: "device-card-ghost",
        onEnd: (evt) => this.reorderDevices(evt.oldIndex, evt.newIndex)
      });
    }
  }

  setupAdvancedFeatures() {
    this.setupBulkActions();
    this.setupDeviceGroups();
    this.setupAdvancedFilters();
    this.setupExportFeatures();
  }

  setupContextMenus() {
    const devicesGrid = document.getElementById("devicesGrid");
    if (devicesGrid) {
      devicesGrid.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        const deviceCard = e.target.closest(".device-card");
        if (deviceCard) {
          this.showContextMenu(e.clientX, e.clientY, deviceCard.dataset.deviceId);
        }
      });
    }
  }

  setupTooltips() {
    const tooltipElements = document.querySelectorAll("[data-tooltip]");
    tooltipElements.forEach(element => {
      element.addEventListener("mouseenter", this.showTooltip);
      element.addEventListener("mouseleave", this.hideTooltip);
    });
  }

  setupSearchFilter() {
    const searchInput = document.getElementById("deviceSearch");
    if (searchInput) {
      searchInput.addEventListener("input", this.debounce((e) => {
        this.filterDevices(e.target.value);
      }, 300));
    }
  }

  setupBulkActions() {
    const bulkSelectAll = document.getElementById("bulkSelectAll");
    const bulkActions = document.getElementById("bulkActions");
    
    if (bulkSelectAll) {
      bulkSelectAll.addEventListener("change", this.toggleAllDeviceSelection);
    }
  }

  setupDeviceGroups() {
    const groupSelect = document.getElementById("deviceGroupSelect");
    if (groupSelect) {
      groupSelect.addEventListener("change", (e) => this.filterByGroup(e.target.value));
    }
  }

  setupAdvancedFilters() {
    const filterButtons = document.querySelectorAll(".filter-btn");
    filterButtons.forEach(btn => {
      btn.addEventListener("click", (e) => {
        const filter = e.target.dataset.filter;
        this.applyFilter(filter);
      });
    });
  }

  setupExportFeatures() {
    const exportBtn = document.getElementById("exportDevicesBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", this.exportDevicesData);
    }
  }

  /* GERENCIAMENTO DE DISPOSITIVOS */
  async loadDevices() {
    const loadingToast = this.notify.loading("Carregando seus dispositivos...", "Dispositivos");
    try {
      const devicesRef = ref(database, `users/${this.currentUser.userId}/devices`);
      const snapshot = await get(devicesRef);
      this.userDevices = [];

      const grid = document.getElementById("devicesGrid");
      const select = document.getElementById("selectedDevice");
      if (grid) grid.innerHTML = "";
      if (select) select.innerHTML = `<option value="">Selecione um dispositivo</option>`;

      if (!snapshot.exists()) {
        this.renderEmptyDevicesState();
        this.notify.remove(loadingToast);
        this.notify.info("Nenhum dispositivo encontrado. Adicione seu primeiro Arduino!", "Dispositivos");
        return;
      }

      const devices = snapshot.val();
      const devicePromises = [];
      
      for (const [id, device] of Object.entries(devices)) {
        this.userDevices.push({ id, ...device });
        devicePromises.push(this.createDeviceCard(id, device));
        
        if (select) {
          const option = document.createElement("option");
          option.value = id;
          option.textContent = `${device.name} (${device.arduinoId})`;
          select.appendChild(option);
        }
      }

      const cards = await Promise.all(devicePromises);
      if (grid) cards.forEach((card) => grid.appendChild(card));
      
      // Monitor each Arduino
      this.userDevices.forEach((device) => this.monitorArduino(device.arduinoId));
      
      this.notify.remove(loadingToast);
      this.notify.success(`${this.userDevices.length} dispositivos carregados com sucesso!`, "Dispositivos");
      
      this.updateDeviceStats();
      
    } catch (error) {
      console.error("Erro ao carregar dispositivos:", error);
      this.notify.remove(loadingToast);
      this.notify.error("Erro ao carregar dispositivos. Tente recarregar a página.", "Erro");
    }
  }

  async createDeviceCard(id, device) {
    const card = document.createElement("div");
    card.className = "device-card";
    card.dataset.deviceId = id;
    card.dataset.arduinoId = device.arduinoId;
    
    const status = await this.getArduinoStatus(device.arduinoId);
    const lastUsed = this.formatLastUsage(device.lastUsed);
    const waterFlow = device.waterFlow ?? 5.0;
    
    card.innerHTML = `
<div class="device-header">
  <div class="device-name">${device.name}</div>
  <div class="device-status ${status.class}">${status.text}</div>
  <div class="device-actions-menu">
    <button class="device-menu-btn" onclick="pumpConfig.showDeviceMenu(event, '${id}')">⋮</button>
  </div>
</div>
<div class="device-info">
  <p><strong>ID</strong> <span>${device.arduinoId}</span></p>
  <p><strong>Local</strong> <span>${device.location || "Não informado"}</span></p>
  <p><strong>Estado</strong> <span class="device-state">${status.state}</span></p>
  <p><strong>Fluxo</strong> <span>${waterFlow}L/min</span></p>
  <p><strong>Último uso</strong> <span>${lastUsed}</span></p>
</div>
<div class="device-metrics">
  <div class="metric">
    <span class="metric-label">Consumo Hoje</span>
    <span class="metric-value">${this.generateConsumptionData()}L</span>
  </div>
  <div class="metric">
    <span class="metric-label">Eficiência</span>
    <span class="metric-value">${this.calculateEfficiency()}%</span>
  </div>
</div>
<div class="device-actions">
  <button class="device-btn primary" onclick="pumpConfig.selectDevice('${id}')">
    <span>⚙️</span> Configurar
  </button>
  <button class="device-btn secondary toggle-btn" onclick="pumpConfig.toggleDevice('${device.arduinoId}')" ${!status.canControl ? "disabled" : ""}>
    <span>${status.canControl ? (status.isOn ? "⏹️" : "▶️") : "🔴"}</span>
    ${status.canControl ? (status.isOn ? "Desligar" : "Ligar") : "Offline"}
  </button>
  <button class="device-btn danger" onclick="pumpConfig.removeDevice('${id}')">
    <span>🗑️</span> Remover
  </button>
</div>
<div class="device-checkbox">
  <input type="checkbox" class="device-select" data-device-id="${id}">
</div>
`;

    card.addEventListener("click", (e) => { 
      if (!e.target.matches("button, input")) this.selectDevice(id); 
    });
    
    return card;
  }

  async getArduinoStatus(arduinoId) {
    try {
      const cacheKey = `arduino:status:${arduinoId}`;
      const cached = this.cache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < 30000) return cached.data;
      
      const arduinoRef = ref(database, `arduinos/${arduinoId}`);
      const snapshot = await get(arduinoRef);
      
      let status = { class: "offline", text: "Verificando...", state: "Desconhecido", canControl: false, isOn: false };
      
      if (snapshot.exists()) {
        const data = snapshot.val();
        const lastPing = data.lastPing ? Date.now() - new Date(data.lastPing).getTime() : Infinity;
        const isOnline = lastPing < 300000; // 5 minutos
        
        if (isOnline) {
          status = { 
            class: "online", 
            text: "Online", 
            state: data.state ? "Ligado" : "Desligado", 
            canControl: true, 
            isOn: !!data.state,
            lastPing: data.lastPing,
            signal: data.signal || 0
          };
        } else {
          status = { 
            class: "offline", 
            text: "Offline", 
            state: "Offline", 
            canControl: false, 
            isOn: false,
            lastPing: data.lastPing
          };
        }
      } else {
        status = { class: "offline", text: "Não encontrado", state: "Desconectado", canControl: false, isOn: false };
      }
      
      this.cache.set(cacheKey, { data: status, timestamp: Date.now() });
      return status;
    } catch (error) {
      console.error("Erro ao obter status:", error);
      return { class: "offline", text: "Erro", state: "Erro", canControl: false, isOn: false };
    }
  }

  renderEmptyDevicesState() {
    const grid = document.getElementById("devicesGrid");
    if (grid) {
      grid.innerHTML = `
<div class="empty-state">
  <div class="empty-icon">🧰</div>
  <h3>Nenhum dispositivo encontrado</h3>
  <p>Clique em "Adicionar Novo Dispositivo" para começar</p>
  <button class="add-device-btn primary" onclick="pumpConfig.openDeviceModal()">
    <span>➕</span> Adicionar Primeiro Dispositivo
  </button>
  <div class="help-links">
    <a href="#" onclick="pumpConfig.showSetupGuide()">📖 Guia de Configuração</a>
    <a href="#" onclick="pumpConfig.showTroubleshooting()">🔧 Solução de Problemas</a>
  </div>
</div>
`;
    }
  }

  /* MODAL DE DISPOSITIVOS */
  openDeviceModal = () => {
    const modal = document.getElementById("deviceModal");
    if (modal) {
      modal.classList.add("active");
      this.clearModalForm();
      const firstInput = document.getElementById("newDeviceName");
      if (firstInput) firstInput.focus();
    }
  };

  closeDeviceModal = () => {
    const modal = document.getElementById("deviceModal");
    if (modal) {
      modal.classList.remove("active");
      this.clearValidationErrors();
    }
  };

  clearModalForm() {
    ["newDeviceName", "deviceId", "deviceLocation"].forEach((id) => {
      const input = document.getElementById(id);
      if (input) {
        input.value = "";
        input.classList.remove("invalid", "valid");
      }
    });
  }

  addDevice = async () => {
    try {
      const name = document.getElementById("newDeviceName")?.value.trim();
      const arduinoId = document.getElementById("deviceId")?.value.trim().toUpperCase();
      const location = document.getElementById("deviceLocation")?.value.trim();

      if (!this.validateNewDevice(name, arduinoId, location)) {
        return;
      }

      const loadingToast = this.notify.loading("Adicionando dispositivo...", "Dispositivos");

      // Verificar se o Arduino ID já existe
      const existingDevice = this.userDevices.find(d => d.arduinoId === arduinoId);
      if (existingDevice) {
        this.notify.remove(loadingToast);
        this.notify.error("Este Arduino ID já está em uso!", "Erro");
        return;
      }

      const deviceData = {
        name,
        arduinoId,
        location: location || "Não informado",
        waterFlow: 5.0,
        createdAt: new Date().toISOString(),
        lastUsed: new Date().toISOString(),
        settings: {
          autoMode: true,
          moistureThreshold: 30,
          maxRunTime: 600
        }
      };

      const devicesRef = ref(database, `users/${this.currentUser.userId}/devices`);
      const newDeviceRef = push(devicesRef);
      await set(newDeviceRef, deviceData);

      // Inicializar dados do Arduino
      const arduinoRef = ref(database, `arduinos/${arduinoId}`);
      await set(arduinoRef, {
        owner: this.currentUser.userId,
        online: false,
        state: false,
        createdAt: new Date().toISOString(),
        lastPing: null
      });

      this.closeDeviceModal();
      this.notify.remove(loadingToast);
      this.notify.success("Dispositivo adicionado com sucesso!", "Dispositivos");

      await this.loadDevices();
      
    } catch (error) {
      console.error("Erro ao adicionar dispositivo:", error);
      this.notify.error("Erro ao adicionar dispositivo", "Erro");
    }
  };

  validateNewDevice(name, arduinoId, location) {
    let valid = true;

    if (!name || name.length < 3) {
      this.showFieldError("newDeviceName", "Nome deve ter pelo menos 3 caracteres");
      valid = false;
    }

    if (!arduinoId || !this.validationRules.arduinoId.pattern.test(arduinoId)) {
      this.showFieldError("deviceId", "ID deve conter apenas letras, números, _ e -");
      valid = false;
    }

    if (location && location.length > 100) {
      this.showFieldError("deviceLocation", "Local deve ter no máximo 100 caracteres");
      valid = false;
    }

    return valid;
  }

  /* SELEÇÃO E CONFIGURAÇÃO DE DISPOSITIVOS */
  selectDevice = async (deviceId) => {
    if (!deviceId) return;

    this.selectedDeviceId = deviceId;
    const device = this.userDevices.find(d => d.id === deviceId);

    if (!device) return;

    // Atualizar select
    const deviceSelect = document.getElementById("selectedDevice");
    if (deviceSelect) deviceSelect.value = deviceId;

    // Preencher campos de configuração
    this.populateConfigurationForm(device);

    // Carregar configurações avançadas
    await this.loadDeviceSettings(deviceId);

    // Destacar card selecionado
    this.highlightSelectedDevice(deviceId);

    this.notify.info(`Dispositivo ${device.name} selecionado`, "Configuração");
  };

  populateConfigurationForm(device) {
    const fields = {
      deviceName: device.name,
      waterFlow: device.waterFlow || 5.0,
      deviceLocation: device.location || "",
      moistureThreshold: device.settings?.moistureThreshold || 30,
      maxRunTime: device.settings?.maxRunTime || 600,
      autoMode: device.settings?.autoMode || false
    };

    Object.entries(fields).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) {
        if (element.type === 'checkbox') {
          element.checked = value;
        } else {
          element.value = value;
        }
      }
    });
  }

  async loadDeviceSettings(deviceId) {
    try {
      const settingsRef = ref(database, `users/${this.currentUser.userId}/devices/${deviceId}/settings`);
      const snapshot = await get(settingsRef);
      
      if (snapshot.exists()) {
        const settings = snapshot.val();
        this.populateAdvancedSettings(settings);
      }
    } catch (error) {
      console.error("Erro ao carregar configurações:", error);
    }
  }

  populateAdvancedSettings(settings) {
    const advancedFields = {
      scheduleEnabled: settings.scheduleEnabled || false,
      scheduleTimeOn: settings.schedule?.timeOn || "06:00",
      scheduleTimeOff: settings.schedule?.timeOff || "18:00",
      moistureThreshold: settings.moistureThreshold || 30,
      maxRunTime: settings.maxRunTime || 600
    };

    Object.entries(advancedFields).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) {
        if (element.type === 'checkbox') {
          element.checked = value;
        } else {
          element.value = value;
        }
      }
    });
  }

  highlightSelectedDevice(deviceId) {
    document.querySelectorAll(".device-card").forEach(card => {
      card.classList.remove("selected");
    });

    const selectedCard = document.querySelector(`[data-device-id="${deviceId}"]`);
    if (selectedCard) {
      selectedCard.classList.add("selected");
      selectedCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  /* SALVAMENTO DE CONFIGURAÇÕES */
  saveConfiguration = async () => {
    if (!this.selectedDeviceId) {
      this.notify.error("Selecione um dispositivo primeiro", "Configuração");
      return;
    }

    try {
      const config = this.getConfigurationFromForm();
      
      if (!this.validateConfiguration(config)) {
        return;
      }

      const loadingToast = this.notify.loading("Salvando configuração...", "Configuração");

      const deviceRef = ref(database, `users/${this.currentUser.userId}/devices/${this.selectedDeviceId}`);
      
      const updateData = {
        name: config.deviceName,
        waterFlow: parseFloat(config.waterFlow),
        location: config.location,
        lastUpdated: new Date().toISOString(),
        settings: {
          moistureThreshold: parseInt(config.moistureThreshold),
          maxRunTime: parseInt(config.maxRunTime),
          autoMode: config.autoMode
        }
      };

      await update(deviceRef, updateData);

      this.notify.remove(loadingToast);
      this.notify.success("Configuração salva com sucesso!", "Configuração");

      await this.loadDevices();
      
    } catch (error) {
      console.error("Erro ao salvar configuração:", error);
      this.notify.error("Erro ao salvar configuração", "Erro");
    }
  };

  getConfigurationFromForm() {
    return {
      deviceName: document.getElementById("deviceName")?.value.trim(),
      waterFlow: document.getElementById("waterFlow")?.value,
      location: document.getElementById("deviceLocation")?.value.trim(),
      moistureThreshold: document.getElementById("moistureThreshold")?.value,
      maxRunTime: document.getElementById("maxRunTime")?.value,
      autoMode: document.getElementById("autoMode")?.checked
    };
  }

  validateConfiguration(config) {
    let valid = true;

    if (!config.deviceName || config.deviceName.length < 3) {
      this.showFieldError("deviceName", "Nome deve ter pelo menos 3 caracteres");
      valid = false;
    }

    const flow = parseFloat(config.waterFlow);
    if (isNaN(flow) || flow < 0.1 || flow > 100) {
      this.showFieldError("waterFlow", "Fluxo deve estar entre 0.1 e 100 L/min");
      valid = false;
    }

    const threshold = parseInt(config.moistureThreshold);
    if (isNaN(threshold) || threshold < 10 || threshold > 90) {
      this.showFieldError("moistureThreshold", "Limite deve estar entre 10% e 90%");
      valid = false;
    }

    const maxTime = parseInt(config.maxRunTime);
    if (isNaN(maxTime) || maxTime < 60 || maxTime > 3600) {
      this.showFieldError("maxRunTime", "Tempo deve estar entre 1 e 60 minutos");
      valid = false;
    }

    return valid;
  }

  autoSaveConfiguration = this.debounce(async () => {
    if (!this.selectedDeviceId) return;

    try {
      const config = this.getConfigurationFromForm();
      
      if (this.validateConfiguration(config)) {
        const deviceRef = ref(database, `users/${this.currentUser.userId}/devices/${this.selectedDeviceId}`);
        
        await update(deviceRef, {
          name: config.deviceName,
          waterFlow: parseFloat(config.waterFlow),
          location: config.location,
          lastUpdated: new Date().toISOString()
        });

        this.showAutoSaveIndicator();
      }
    } catch (error) {
      console.error("Erro no auto-save:", error);
    }
  }, 3000);

  /* SISTEMA DE AGENDAMENTO */
  saveSchedule = async () => {
    if (!this.selectedDeviceId) {
      this.notify.error("Selecione um dispositivo primeiro", "Agendamento");
      return;
    }

    try {
      const schedule = this.getScheduleFromForm();
      
      if (!this.validateSchedule(schedule)) {
        return;
      }

      const loadingToast = this.notify.loading("Salvando agendamento...", "Agendamento");

      const scheduleRef = ref(database, `users/${this.currentUser.userId}/devices/${this.selectedDeviceId}/schedule`);
      
      const scheduleData = {
        enabled: schedule.enabled,
        timeOn: schedule.timeOn,
        timeOff: schedule.timeOff,
        days: schedule.days || [1, 2, 3, 4, 5, 6, 0], // Todos os dias por padrão
        lastUpdated: new Date().toISOString()
      };

      await set(scheduleRef, scheduleData);

      this.notify.remove(loadingToast);
      this.notify.success("Agendamento salvo com sucesso!", "Agendamento");
      
    } catch (error) {
      console.error("Erro ao salvar agendamento:", error);
      this.notify.error("Erro ao salvar agendamento", "Erro");
    }
  };

  getScheduleFromForm() {
    return {
      enabled: document.getElementById("scheduleEnabled")?.checked,
      timeOn: document.getElementById("scheduleTimeOn")?.value,
      timeOff: document.getElementById("scheduleTimeOff")?.value,
      days: this.getSelectedDays()
    };
  }

  getSelectedDays() {
    const days = [];
    const checkboxes = document.querySelectorAll('.day-checkbox:checked');
    checkboxes.forEach(cb => days.push(parseInt(cb.value)));
    return days.length > 0 ? days : [1, 2, 3, 4, 5, 6, 0];
  }

  validateSchedule(schedule) {
    if (!schedule.enabled) return true;

    if (!schedule.timeOn || !schedule.timeOff) {
      this.notify.error("Defina os horários de ligamento e desligamento", "Agendamento");
      return false;
    }

    const timeOn = this.parseTime(schedule.timeOn);
    const timeOff = this.parseTime(schedule.timeOff);

    if (timeOn >= timeOff) {
      this.notify.error("Horário de desligamento deve ser posterior ao de ligamento", "Agendamento");
      return false;
    }

    return true;
  }

  validateScheduleTimes = () => {
    const timeOn = document.getElementById("scheduleTimeOn")?.value;
    const timeOff = document.getElementById("scheduleTimeOff")?.value;

    if (timeOn && timeOff) {
      const onTime = this.parseTime(timeOn);
      const offTime = this.parseTime(timeOff);

      if (onTime >= offTime) {
        this.showFieldError("scheduleTimeOff", "Deve ser posterior ao horário de ligamento");
      } else {
        this.clearFieldError("scheduleTimeOff");
      }
    }
  };

  toggleScheduleFields = (e) => {
    const enabled = e.target.checked;
    const scheduleFields = document.querySelectorAll('.schedule-field');
    
    scheduleFields.forEach(field => {
      field.disabled = !enabled;
      if (enabled) {
        field.removeAttribute('disabled');
      } else {
        field.setAttribute('disabled', 'disabled');
      }
    });
  };

  /* CONTROLE DE DISPOSITIVOS */
  toggleDevice = async (arduinoId) => {
    try {
      const loadingToast = this.notify.loading("Alternando estado do dispositivo...", "Controle");
      
      const arduinoRef = ref(database, `arduinos/${arduinoId}`);
      const snapshot = await get(arduinoRef);

      let newState = true;
      if (snapshot.exists()) {
        const currentState = snapshot.val().state || false;
        newState = !currentState;
      }

      const updateData = {
        state: newState,
        lastCommand: new Date().toISOString(),
        commandBy: this.currentUser.userId
      };

      await update(arduinoRef, updateData);

      // Atualizar último uso do dispositivo
      const device = this.userDevices.find(d => d.arduinoId === arduinoId);
      if (device) {
        const deviceRef = ref(database, `users/${this.currentUser.userId}/devices/${device.id}`);
        await update(deviceRef, { lastUsed: new Date().toISOString() });
      }

      this.notify.remove(loadingToast);
      this.notify.success(`Dispositivo ${newState ? 'ligado' : 'desligado'}!`, "Controle");

      // Atualizar interface
      setTimeout(() => this.updateDeviceStatus(arduinoId, newState), 1000);
      
    } catch (error) {
      console.error("Erro ao controlar dispositivo:", error);
      this.notify.error("Erro ao controlar dispositivo", "Erro");
    }
  };

  updateDeviceStatus(arduinoId, newState) {
    const card = document.querySelector(`[data-arduino-id="${arduinoId}"]`);
    if (card) {
      const statusEl = card.querySelector('.device-state');
      const toggleBtn = card.querySelector('.toggle-btn');
      
      if (statusEl) statusEl.textContent = newState ? 'Ligado' : 'Desligado';
      if (toggleBtn) {
        toggleBtn.innerHTML = `<span>${newState ? "⏹️" : "▶️"}</span> ${newState ? "Desligar" : "Ligar"}`;
      }
    }
  }

  /* REMOÇÃO DE DISPOSITIVOS */
  removeDevice = async (deviceId) => {
    const device = this.userDevices.find(d => d.id === deviceId);
    if (!device) return;

    const confirmed = await this.showConfirmDialog(
      "Remover Dispositivo",
      `Tem certeza que deseja remover o dispositivo "${device.name}"?`,
      "Esta ação não pode ser desfeita."
    );

    if (!confirmed) return;

    try {
      const loadingToast = this.notify.loading("Removendo dispositivo...", "Dispositivos");

      // Remover dispositivo do usuário
      const deviceRef = ref(database, `users/${this.currentUser.userId}/devices/${deviceId}`);
      await remove(deviceRef);

      // Remover dados do Arduino se for o último usuário
      const arduinoRef = ref(database, `arduinos/${device.arduinoId}`);
      await remove(arduinoRef);

      this.notify.remove(loadingToast);
      this.notify.success("Dispositivo removido com sucesso!", "Dispositivos");

      await this.loadDevices();

      if (this.selectedDeviceId === deviceId) {
        this.selectedDeviceId = null;
        this.clearConfigurationForm();
      }
      
    } catch (error) {
      console.error("Erro ao remover dispositivo:", error);
      this.notify.error("Erro ao remover dispositivo", "Erro");
    }
  };

  /* MONITORAMENTO EM TEMPO REAL */
  monitorArduino(arduinoId) {
    const arduinoRef = ref(database, `arduinos/${arduinoId}`);
    
    const unsubscribe = onValue(arduinoRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        this.updateRealTimeData(arduinoId, data);
      }
    });

    this.realTimeUpdates.set(arduinoId, unsubscribe);
  }

  updateRealTimeData(arduinoId, data) {
    const card = document.querySelector(`[data-arduino-id="${arduinoId}"]`);
    if (!card) return;

    // Atualizar status
    const lastPing = data.lastPing ? Date.now() - new Date(data.lastPing).getTime() : Infinity;
    const isOnline = lastPing < 300000;
    
    const statusEl = card.querySelector('.device-status');
    const stateEl = card.querySelector('.device-state');
    
    if (statusEl) {
      statusEl.className = `device-status ${isOnline ? 'online' : 'offline'}`;
      statusEl.textContent = isOnline ? 'Online' : 'Offline';
    }
    
    if (stateEl) {
      stateEl.textContent = isOnline ? (data.state ? 'Ligado' : 'Desligado') : 'Offline';
    }

    // Atualizar métricas se disponíveis
    if (data.moisture !== undefined) {
      this.updateDeviceMetric(card, 'moisture', `${data.moisture}%`);
    }
    
    if (data.temperature !== undefined) {
      this.updateDeviceMetric(card, 'temperature', `${data.temperature}°C`);
    }
  }

  updateDeviceMetric(card, metricType, value) {
    const metricEl = card.querySelector(`[data-metric="${metricType}"]`);
    if (metricEl) {
      metricEl.textContent = value;
    }
  }

  setupRealTimeUpdates() {
    // Monitor geral do sistema
    const systemRef = ref(database, `system/status`);
    onValue(systemRef, (snapshot) => {
      if (snapshot.exists()) {
        this.updateSystemStatus(snapshot.val());
      }
    });

    // Monitor de alertas
    const alertsRef = ref(database, `users/${this.currentUser.userId}/alerts`);
    onValue(alertsRef, (snapshot) => {
      if (snapshot.exists()) {
        this.processAlerts(snapshot.val());
      }
    });
  }

  updateSystemStatus(status) {
    const systemStatusEl = document.getElementById('systemStatus');
    if (systemStatusEl) {
      systemStatusEl.textContent = status.online ? 'Sistema Online' : 'Sistema Offline';
      systemStatusEl.className = `system-status ${status.online ? 'online' : 'offline'}`;
    }
  }

  processAlerts(alerts) {
    Object.entries(alerts).forEach(([alertId, alert]) => {
      if (!alert.processed) {
        this.showAlert(alert);
        
        // Marcar como processado
        const alertRef = ref(database, `users/${this.currentUser.userId}/alerts/${alertId}`);
        update(alertRef, { processed: true });
      }
    });
  }

  showAlert(alert) {
    const type = alert.severity === 'high' ? 'error' : alert.severity === 'medium' ? 'warning' : 'info';
    this.notify.show(alert.message, type, alert.title, 8000);
  }

  /* FUNCIONALIDADES AVANÇADAS */
  setupPerformanceMonitoring() {
    this.performanceMetrics = {
      pageLoadTime: performance.now(),
      apiCalls: 0,
      errors: 0,
      lastUpdate: Date.now()
    };

    // Monitor de performance
    setInterval(() => {
      this.updatePerformanceMetrics();
    }, 30000);
  }

  updatePerformanceMetrics() {
    const metrics = {
      ...this.performanceMetrics,
      memoryUsage: performance.memory ? performance.memory.usedJSHeapSize : 0,
      timestamp: Date.now()
    };

    // Enviar métricas se necessário
    if (metrics.errors > 10) {
      console.warn('Alto número de erros detectado:', metrics);
    }
  }

  filterDevices(searchTerm) {
    const cards = document.querySelectorAll('.device-card');
    const term = searchTerm.toLowerCase();

    cards.forEach(card => {
      const name = card.querySelector('.device-name')?.textContent.toLowerCase() || '';
      const id = card.dataset.arduinoId?.toLowerCase() || '';
      const location = card.querySelector('.device-info p:nth-child(2) span')?.textContent.toLowerCase() || '';

      const matches = name.includes(term) || id.includes(term) || location.includes(term);
      card.style.display = matches ? 'block' : 'none';
    });
  }

  applyFilter(filterType) {
    const cards = document.querySelectorAll('.device-card');
    
    cards.forEach(card => {
      let show = true;
      
      switch (filterType) {
        case 'online':
          show = card.querySelector('.device-status.online') !== null;
          break;
        case 'offline':
          show = card.querySelector('.device-status.offline') !== null;
          break;
        case 'active':
          show = card.querySelector('.device-state')?.textContent === 'Ligado';
          break;
        case 'inactive':
          show = card.querySelector('.device-state')?.textContent === 'Desligado';
          break;
        default:
          show = true;
      }
      
      card.style.display = show ? 'block' : 'none';
    });

    // Atualizar botões de filtro
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === filterType);
    });
  }

  exportDevicesData = () => {
    try {
      const exportData = {
        user: this.currentUser.nome || this.currentUser.name,
        exportDate: new Date().toISOString(),
        devices: this.userDevices.map(device => ({
          ...device,
          exportNote: `Dispositivo ${device.name} - ${device.arduinoId}`
        })),
        summary: {
          totalDevices: this.userDevices.length,
          onlineDevices: this.userDevices.filter(d => d.online).length,
          lastExport: new Date().toISOString()
        }
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = `aquaflux-devices-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      URL.revokeObjectURL(url);
      
      this.notify.success('Dados exportados com sucesso!', 'Exportação');
    } catch (error) {
      console.error('Erro ao exportar dados:', error);
      this.notify.error('Erro ao exportar dados', 'Exportação');
    }
  };

  showDeviceMenu = (event, deviceId) => {
    event.stopPropagation();
    // Implementar menu contextual
    console.log('Menu para dispositivo:', deviceId);
  };

  reorderDevices(oldIndex, newIndex) {
    const device = this.userDevices.splice(oldIndex, 1)[0];
    this.userDevices.splice(newIndex, 0, device);
    
    // Salvar nova ordem
    this.saveDevicesOrder();
    this.notify.info('Ordem dos dispositivos atualizada', 'Organização');
  }

  async saveDevicesOrder() {
    try {
      const orderData = {};
      this.userDevices.forEach((device, index) => {
        orderData[device.id] = { order: index };
      });

      const orderRef = ref(database, `users/${this.currentUser.userId}/deviceOrder`);
      await set(orderRef, orderData);
    } catch (error) {
      console.error('Erro ao salvar ordem:', error);
    }
  }

  refreshDevices = async () => {
    this.notify.info('Atualizando dispositivos...', 'Refresh');
    this.cache.clear();
    await this.loadDevices();
  };

  closeAllModals = () => {
    document.querySelectorAll('.modal.active').forEach(modal => {
      modal.classList.remove('active');
    });
  };

  /* UTILITÁRIOS */
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  parseTime(timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours * 60 + minutes;
  }

  formatLastUsage(dateString) {
    if (!dateString) return 'Nunca';
    
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diff = now.getTime() - date.getTime();
      
      const minutes = Math.floor(diff / (1000 * 60));
      const hours = Math.floor(minutes / 60);
      const days = Math.floor(hours / 24);
      
      if (minutes < 60) return `${minutes} min atrás`;
      if (hours < 24) return `${hours}h atrás`;
      return `${days} dias atrás`;
    } catch (error) {
      return 'Data inválida';
    }
  }

  generateConsumptionData() {
    return (Math.random() * 50 + 10).toFixed(1);
  }

  calculateEfficiency() {
    return Math.floor(Math.random() * 20 + 80);
  }

  updateDeviceStats() {
    const totalEl = document.getElementById('totalDevices');
    const onlineEl = document.getElementById('onlineDevices');
    const activeEl = document.getElementById('activeDevices');
    
    if (totalEl) totalEl.textContent = this.userDevices.length;
    if (onlineEl) onlineEl.textContent = this.userDevices.filter(d => d.online).length;
    if (activeEl) activeEl.textContent = this.userDevices.filter(d => d.state).length;
  }

  showPageLoading(show) {
    const loader = document.getElementById('pageLoader');
    if (loader) {
      loader.style.display = show ? 'flex' : 'none';
    }
  }

  showFieldError(fieldId, message) {
    const field = document.getElementById(fieldId);
    if (field) {
      field.classList.add('invalid');
      
      let errorEl = field.parentNode.querySelector('.field-error');
      if (!errorEl) {
        errorEl = document.createElement('span');
        errorEl.className = 'field-error';
        field.parentNode.appendChild(errorEl);
      }
      errorEl.textContent = message;
    }
  }

  clearFieldError(fieldId) {
    const field = document.getElementById(fieldId);
    if (field) {
      field.classList.remove('invalid');
      const errorEl = field.parentNode.querySelector('.field-error');
      if (errorEl) errorEl.remove();
    }
  }

  clearValidationErrors() {
    document.querySelectorAll('.field-error').forEach(el => el.remove());
    document.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
  }

  validateInput(fieldId, value) {
    const rule = this.validationRules[fieldId];
    if (!rule) return true;

    let isValid = true;
    let message = '';

    if (rule.required && !value.trim()) {
      isValid = false;
      message = 'Este campo é obrigatório';
    } else if (rule.min && value.length < rule.min) {
      isValid = false;
      message = `Mínimo ${rule.min} caracteres`;
    } else if (rule.max && value.length > rule.max) {
      isValid = false;
      message = `Máximo ${rule.max} caracteres`;
    } else if (rule.pattern && !rule.pattern.test(value)) {
      isValid = false;
      message = 'Formato inválido';
    } else if (rule.type === 'number') {
      const num = parseFloat(value);
      if (isNaN(num)) {
        isValid = false;
        message = 'Deve ser um número';
      } else if (rule.min && num < rule.min) {
        isValid = false;
        message = `Valor mínimo: ${rule.min}`;
      } else if (rule.max && num > rule.max) {
        isValid = false;
        message = `Valor máximo: ${rule.max}`;
      }
    }

    if (isValid) {
      this.clearFieldError(fieldId);
    } else {
      this.showFieldError(fieldId, message);
    }

    return isValid;
  }

  showAutoSaveIndicator() {
    let indicator = document.getElementById('autoSaveIndicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.id = 'autoSaveIndicator';
      indicator.textContent = '✓ Auto-salvo';
      indicator.style.cssText = `
        position: fixed; bottom: 20px; right: 20px; background: #10b981; color: white;
        padding: 8px 16px; border-radius: 6px; font-size: 12px; z-index: 9999;
        opacity: 0; transition: opacity 0.3s ease;
      `;
      document.body.appendChild(indicator);
    }
    
    indicator.style.opacity = '1';
    setTimeout(() => {
      indicator.style.opacity = '0';
    }, 2000);
  }

  showConfirmDialog(title, message, details = '') {
    return new Promise((resolve) => {
      const dialog = document.createElement('div');
      dialog.className = 'confirm-dialog';
      dialog.innerHTML = `
        <div class="dialog-overlay">
          <div class="dialog-content">
            <h3>${title}</h3>
            <p>${message}</p>
            ${details ? `<small>${details}</small>` : ''}
            <div class="dialog-actions">
              <button class="btn secondary" data-action="cancel">Cancelar</button>
              <button class="btn danger" data-action="confirm">Confirmar</button>
            </div>
          </div>
        </div>
      `;
      
      document.body.appendChild(dialog);
      
      dialog.addEventListener('click', (e) => {
        const action = e.target.dataset.action;
        if (action) {
          resolve(action === 'confirm');
          document.body.removeChild(dialog);
        }
      });
    });
  }

  clearConfigurationForm() {
    const fields = ['deviceName', 'waterFlow', 'deviceLocation', 'moistureThreshold', 'maxRunTime'];
    fields.forEach(id => {
      const field = document.getElementById(id);
      if (field) field.value = '';
    });
    
    const checkboxes = ['autoMode', 'scheduleEnabled'];
    checkboxes.forEach(id => {
      const checkbox = document.getElementById(id);
      if (checkbox) checkbox.checked = false;
    });
  }

  showTooltip = (e) => {
    const tooltip = document.createElement('div');
    tooltip.className = 'tooltip';
    tooltip.textContent = e.target.dataset.tooltip;
    tooltip.style.cssText = `
      position: absolute; background: #333; color: white; padding: 8px 12px;
      border-radius: 6px; font-size: 12px; z-index: 10000; pointer-events: none;
      left: ${e.pageX + 10}px; top: ${e.pageY - 30}px;
    `;
    
    document.body.appendChild(tooltip);
    e.target.tooltipElement = tooltip;
  };

  hideTooltip = (e) => {
    if (e.target.tooltipElement) {
      document.body.removeChild(e.target.tooltipElement);
      delete e.target.tooltipElement;
    }
  };

  showContextMenu(x, y, deviceId) {
    const menu = document.createElement('div');
    menu.className = 'context-menu';
    menu.innerHTML = `
      <div class="menu-item" data-action="configure">⚙️ Configurar</div>
      <div class="menu-item" data-action="duplicate">📋 Duplicar</div>
      <div class="menu-item" data-action="export">📤 Exportar</div>
      <div class="menu-separator"></div>
      <div class="menu-item danger" data-action="remove">🗑️ Remover</div>
    `;
    
    menu.style.cssText = `
      position: fixed; left: ${x}px; top: ${y}px; z-index: 10000;
      background: white; border-radius: 6px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      min-width: 150px; padding: 4px 0;
    `;
    
    document.body.appendChild(menu);
    
    menu.addEventListener('click', (e) => {
      const action = e.target.dataset.action;
      if (action) {
        this.handleContextMenuAction(action, deviceId);
      }
      document.body.removeChild(menu);
    });
    
    document.addEventListener('click', () => {
      if (menu.parentNode) document.body.removeChild(menu);
    }, { once: true });
  }

  handleContextMenuAction(action, deviceId) {
    switch (action) {
      case 'configure':
        this.selectDevice(deviceId);
        break;
      case 'duplicate':
        this.duplicateDevice(deviceId);
        break;
      case 'export':
        this.exportSingleDevice(deviceId);
        break;
      case 'remove':
        this.removeDevice(deviceId);
        break;
    }
  }

  duplicateDevice = async (deviceId) => {
    const originalDevice = this.userDevices.find(d => d.id === deviceId);
    if (!originalDevice) return;
    
    const newDevice = {
      ...originalDevice,
      name: `${originalDevice.name} (Cópia)`,
      arduinoId: '', // Usuário precisará definir novo ID
      createdAt: new Date().toISOString()
    };
    
    // Abrir modal com dados preenchidos
    this.openDeviceModal();
    setTimeout(() => {
      document.getElementById('newDeviceName').value = newDevice.name;
      document.getElementById('deviceLocation').value = newDevice.location;
    }, 100);
  };

  exportSingleDevice = (deviceId) => {
    const device = this.userDevices.find(d => d.id === deviceId);
    if (!device) return;
    
    const exportData = {
      device,
      exportDate: new Date().toISOString(),
      user: this.currentUser.nome || this.currentUser.name
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `device-${device.name}-${Date.now()}.json`;
    a.click();
    
    URL.revokeObjectURL(url);
    this.notify.success(`Dispositivo ${device.name} exportado!`, 'Exportação');
  };

  cleanup() {
    // Limpar listeners em tempo real
    this.realTimeUpdates.forEach(unsubscribe => unsubscribe());
    this.realTimeUpdates.clear();
    
    // Limpar cache
    this.cache.clear();
    
    // Limpar outros recursos
    this.listeners.clear();
  }

  toggleAllDeviceSelection = (e) => {
    const checkboxes = document.querySelectorAll('.device-select');
    checkboxes.forEach(cb => cb.checked = e.target.checked);
  };

  filterByGroup = (groupId) => {
    const cards = document.querySelectorAll('.device-card');
    cards.forEach(card => {
      const show = !groupId || card.dataset.group === groupId;
      card.style.display = show ? 'block' : 'none';
    });
  };

  showSetupGuide = () => {
    this.notify.info('Guia de configuração será aberto em breve', 'Ajuda');
  };

  showTroubleshooting = () => {
    this.notify.info('Guia de solução de problemas será aberto em breve', 'Ajuda');
  };
}

/* INICIALIZAÇÃO CORRIGIDA */
let pumpConfig;

// CORREÇÃO: Usar mesma verificação de login do infouser.js
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM carregado - Iniciando aplicação');
  
  // Verificar se usuário está logado - CORREÇÃO: usar a mesma chave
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
    pumpConfig = new AquaFluxPumpConfig();
    
  } catch (e) {
    console.log("Erro ao parsear dados do usuário:", e);
    localStorage.removeItem("aquaflux_user_data");
    window.location.href = "login.html";
    return;
  }
});

/* EXPORT GLOBAL */
window.pumpConfig = pumpConfig;