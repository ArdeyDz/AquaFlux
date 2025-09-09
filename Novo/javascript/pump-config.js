import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, update, push, remove, onValue } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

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

let currentUser = null;
let userDevices = [];

// ===== SISTEMA DE NOTIFICAÇÕES =====
class NotificationSystem {
  constructor() {
    this.container = this.createContainer();
    this.queue = [];
    this.isProcessing = false;
  }

  createContainer() {
    const container = document.createElement('div');
    container.id = 'notification-system';
    container.className = 'notification-container';
    
    // Estilos CSS inline para garantir funcionamento
    container.style.cssText = `
      position: fixed;
      top: 80px;
      right: 20px;
      z-index: 1000;
      pointer-events: none;
      width: 380px;
      max-width: 90vw;
    `;
    
    document.body.appendChild(container);
    return container;
  }

  show(message, type = 'info', duration = 5000) {
    const notification = this.createNotification(message, type, duration);
    this.container.appendChild(notification);
    
    // Trigger animation
    requestAnimationFrame(() => {
      notification.classList.add('show');
    });

    // Auto remove
    setTimeout(() => {
      this.remove(notification);
    }, duration);

    return notification;
  }

  createNotification(message, type, duration) {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    const icons = {
      success: '✓',
      error: '⚠',
      warning: '⚡',
      info: 'ℹ',
      loading: '⟳'
    };

    const colors = {
      success: { bg: '#d4edda', border: '#c3e6cb', text: '#155724', icon: '#28a745' },
      error: { bg: '#f8d7da', border: '#f5c6cb', text: '#721c24', icon: '#dc3545' },
      warning: { bg: '#fff3cd', border: '#ffeaa7', text: '#856404', icon: '#ffc107' },
      info: { bg: '#d1ecf1', border: '#bee5eb', text: '#0c5460', icon: '#17a2b8' },
      loading: { bg: '#e2e3e5', border: '#d6d8db', text: '#383d41', icon: '#6c757d' }
    };

    const color = colors[type] || colors.info;
    
    notification.style.cssText = `
      background: ${color.bg};
      border: 1px solid ${color.border};
      border-left: 4px solid ${color.icon};
      border-radius: 8px;
      padding: 16px 20px;
      margin-bottom: 12px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.1);
      color: ${color.text};
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.4;
      transform: translateX(100%);
      opacity: 0;
      transition: all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
      pointer-events: auto;
      cursor: pointer;
      position: relative;
      overflow: hidden;
    `;

    notification.innerHTML = `
      <div style="display: flex; align-items: flex-start; gap: 12px;">
        <div style="
          color: ${color.icon}; 
          font-size: 18px; 
          font-weight: bold;
          flex-shrink: 0;
          ${type === 'loading' ? 'animation: spin 1s linear infinite;' : ''}
        ">${icons[type] || icons.info}</div>
        <div style="flex: 1;">
          <div style="font-weight: 500; margin-bottom: 2px;">
            ${this.getTitle(type)}
          </div>
          <div style="opacity: 0.9;">
            ${message}
          </div>
        </div>
        <button onclick="this.parentElement.parentElement.remove()" style="
          background: none;
          border: none;
          color: ${color.text};
          opacity: 0.6;
          cursor: pointer;
          font-size: 16px;
          padding: 0;
          width: 20px;
          height: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: opacity 0.2s;
          flex-shrink: 0;
        " onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='0.6'">×</button>
      </div>
      ${duration > 0 ? `<div class="progress-bar" style="
        position: absolute;
        bottom: 0;
        left: 0;
        height: 3px;
        background: ${color.icon};
        width: 100%;
        transform-origin: left;
        animation: progressBar ${duration}ms linear;
      "></div>` : ''}
    `;

    // Click to dismiss
    notification.addEventListener('click', (e) => {
      if (e.target.tagName !== 'BUTTON') {
        this.remove(notification);
      }
    });

    return notification;
  }

  getTitle(type) {
    const titles = {
      success: 'Sucesso',
      error: 'Erro',
      warning: 'Atenção',
      info: 'Informação',
      loading: 'Processando...'
    };
    return titles[type] || 'Notificação';
  }

  remove(notification) {
    notification.style.transform = 'translateX(100%)';
    notification.style.opacity = '0';
    
    setTimeout(() => {
      if (notification.parentNode) {
        notification.parentNode.removeChild(notification);
      }
    }, 400);
  }

  success(message, duration = 4000) {
    return this.show(message, 'success', duration);
  }

  error(message, duration = 6000) {
    return this.show(message, 'error', duration);
  }

  warning(message, duration = 5000) {
    return this.show(message, 'warning', duration);
  }

  info(message, duration = 4000) {
    return this.show(message, 'info', duration);
  }

  loading(message) {
    return this.show(message, 'loading', 0); // 0 = não remove automaticamente
  }
}

// Instância global do sistema de notificações
const notify = new NotificationSystem();

// Adicionar CSS para animações
const style = document.createElement('style');
style.textContent = `
  .notification.show {
    transform: translateX(0) !important;
    opacity: 1 !important;
  }
  
  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  
  @keyframes progressBar {
    from { transform: scaleX(1); }
    to { transform: scaleX(0); }
  }
  
  .notification:hover .progress-bar {
    animation-play-state: paused;
  }
`;
document.head.appendChild(style);

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', () => {
  console.log('Iniciando sistema AquaFlux...');
  
  if (!loadUser()) {
    notify.error('Sessão expirada. Redirecionando para login...');
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 2000);
    return;
  }
  
  notify.info('Sistema iniciado com sucesso');
  setupUI();
  loadDevices();
});

// ===== CARREGAR USUÁRIO =====
function loadUser() {
  const userData = localStorage.getItem('aquaflux_user_data');
  if (!userData) return false;
  
  try {
    currentUser = JSON.parse(userData);
    document.getElementById('userName').textContent = currentUser.nome;
    return true;
  } catch (e) {
    localStorage.removeItem('aquaflux_user_data');
    return false;
  }
}

// ===== CONFIGURAR INTERFACE =====
function setupUI() {
  // Botões principais
  document.getElementById('backBtn').onclick = () => {
    notify.info('Retornando ao dashboard...');
    setTimeout(() => window.location.href = 'home.html', 1000);
  };
  
  document.getElementById('logoutBtn').onclick = logout;
  document.getElementById('addDeviceBtn').onclick = openModal;
  document.getElementById('saveConfigBtn').onclick = saveConfig;
  
  // Modal
  document.getElementById('closeDeviceModal').onclick = closeModal;
  document.getElementById('cancelDeviceBtn').onclick = closeModal;
  document.getElementById('addDeviceConfirm').onclick = addDevice;
  
  // Select
  document.getElementById('selectedDevice').onchange = loadConfig;
  
  // Fechar modal clicando fora
  document.getElementById('deviceModal').onclick = (e) => {
    if (e.target.id === 'deviceModal') closeModal();
  };
}

// ===== LOGOUT =====
function logout() {
  notify.info('Encerrando sessão...');
  localStorage.removeItem('aquaflux_user_data');
  setTimeout(() => {
    window.location.href = 'login.html';
  }, 1000);
}

// ===== MODAL =====
function openModal() {
  document.getElementById('newDeviceName').value = '';
  document.getElementById('deviceId').value = '';
  document.getElementById('deviceLocation').value = '';
  document.getElementById('deviceModal').classList.add('active');
  notify.info('Preencha os dados do seu Arduino');
}

function closeModal() {
  document.getElementById('deviceModal').classList.remove('active');
}

// ===== ADICIONAR DISPOSITIVO =====
async function addDevice() {
  const name = document.getElementById('newDeviceName').value.trim();
  const arduinoId = document.getElementById('deviceId').value.trim().toUpperCase();
  const location = document.getElementById('deviceLocation').value.trim();
  
  if (!name || !arduinoId) {
    notify.error('Nome e ID do Arduino são obrigatórios');
    return;
  }

  const btn = document.getElementById('addDeviceConfirm');
  btn.disabled = true;
  
  const loadingNotification = notify.loading(`Procurando Arduino ${arduinoId}...`);
  
  try {
    // Verificar se Arduino existe e está online
    const arduinoRef = ref(database, `arduinos/${arduinoId}`);
    const snapshot = await get(arduinoRef);
    
    if (!snapshot.exists()) {
      throw new Error(`Arduino "${arduinoId}" não foi encontrado. Verifique se está ligado e conectado à internet.`);
    }

    const arduinoData = snapshot.val();
    
    if (!arduinoData.online) {
      throw new Error(`Arduino "${arduinoId}" está offline. Verifique a conexão.`);
    }

    // Verificar se já pertence a outro usuário
    if (arduinoData.userId && arduinoData.userId !== currentUser.userId) {
      throw new Error('Este Arduino já está sendo usado por outro usuário.');
    }

    // Atualizar status
    loadingNotification.remove();
    const linkingNotification = notify.loading('Vinculando Arduino à sua conta...');

    // Salvar dispositivo para o usuário
    const deviceData = {
      name: name,
      arduinoId: arduinoId,
      location: location,
      waterFlow: 5.0,
      createdAt: new Date().toISOString()
    };
    
    const userDevicesRef = ref(database, `users/${currentUser.userId}/devices`);
    const newDeviceRef = push(userDevicesRef);
    await set(newDeviceRef, deviceData);
    
    // Vincular Arduino ao usuário
    await update(arduinoRef, {
      userId: currentUser.userId,
      deviceName: name,
      deviceLocation: location,
      lastLinked: new Date().toISOString()
    });
    
    linkingNotification.remove();
    notify.success(`Arduino "${name}" foi vinculado com sucesso! Agora você pode controlá-lo.`);
    closeModal();
    loadDevices();
    
  } catch (error) {
    console.error('Erro ao adicionar:', error);
    notify.error(error.message);
  } finally {
    btn.disabled = false;
    // Remove loading notification if still exists
    if (loadingNotification.parentNode) {
      loadingNotification.remove();
    }
  }
}

// ===== CARREGAR DISPOSITIVOS =====
async function loadDevices() {
  console.log('Carregando dispositivos...');
  
  const loadingNotification = notify.loading('Carregando seus dispositivos...');
  
  try {
    const devicesRef = ref(database, `users/${currentUser.userId}/devices`);
    const snapshot = await get(devicesRef);
    
    userDevices = [];
    const grid = document.getElementById('devicesGrid');
    const select = document.getElementById('selectedDevice');
    
    // Limpar select
    select.innerHTML = '<option value="">Selecione um dispositivo</option>';
    
    if (!snapshot.exists()) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; background: rgba(255,255,255,0.9); padding: 40px; border-radius: 15px; text-align: center; color: #666;">
          <h3>Nenhum dispositivo encontrado</h3>
          <p>Clique em "Adicionar Novo Dispositivo" para começar</p>
        </div>
      `;
      loadingNotification.remove();
      notify.info('Nenhum dispositivo encontrado. Adicione seu primeiro Arduino!');
      return;
    }

    const devices = snapshot.val();
    grid.innerHTML = '';
    
    for (const [id, device] of Object.entries(devices)) {
      userDevices.push({ id, ...device });
      
      // Criar card
      const card = await createCard(device);
      grid.appendChild(card);
      
      // Adicionar ao select
      const option = document.createElement('option');
      option.value = id;
      option.textContent = `${device.name} (${device.arduinoId})`;
      select.appendChild(option);
      
      // Monitorar Arduino
      monitorArduino(device.arduinoId);
    }
    
    loadingNotification.remove();
    notify.success(`${userDevices.length} dispositivo(s) carregado(s) com sucesso`);
    
  } catch (error) {
    console.error('Erro ao carregar dispositivos:', error);
    loadingNotification.remove();
    notify.error('Erro ao carregar dispositivos. Tente recarregar a página.');
  }
}

// ===== CRIAR CARD DO DISPOSITIVO =====
async function createCard(device) {
  let status = 'Verificando...';
  let statusClass = 'offline';
  let state = 'Desconhecido';
  let canControl = false;
  
  try {
    const arduinoRef = ref(database, `arduinos/${device.arduinoId}`);
    const snapshot = await get(arduinoRef);
    
    if (snapshot.exists()) {
      const data = snapshot.val();
      if (data.online) {
        status = 'Online';
        statusClass = 'online';
        state = data.state ? 'Ligado' : 'Desligado';
        canControl = true;
      } else {
        status = 'Offline';
        statusClass = 'offline';
        state = 'Offline';
      }
    } else {
      status = 'Não encontrado';
      statusClass = 'offline';
    }
  } catch (error) {
    console.error('Erro ao buscar Arduino:', error);
  }
  
  const card = document.createElement('div');
  card.className = 'device-card';
  card.dataset.arduinoId = device.arduinoId;
  
  card.innerHTML = `
    <div class="device-header">
      <div class="device-name">${device.name}</div>
      <div class="device-status ${statusClass}">${status}</div>
    </div>
    <div class="device-info">
      <p><strong>ID:</strong> ${device.arduinoId}</p>
      <p><strong>Local:</strong> ${device.location || 'Não informado'}</p>
      <p><strong>Estado:</strong> <span class="device-state">${state}</span></p>
      <p><strong>Fluxo:</strong> ${device.waterFlow || 5.0} L/min</p>
    </div>
    <div class="device-actions">
      <button class="device-btn primary" onclick="selectDevice('${device.id}')">
        Configurar
      </button>
      <button class="device-btn secondary toggle-btn" onclick="toggleDevice('${device.arduinoId}')" ${!canControl ? 'disabled' : ''}>
        ${state === 'Ligado' ? 'Desligar' : 'Ligar'}
      </button>
      <button class="device-btn danger" onclick="removeDevice('${device.id}')">
        Remover
      </button>
    </div>
  `;
  
  return card;
}

// ===== MONITORAR ARDUINO EM TEMPO REAL =====
function monitorArduino(arduinoId) {
  const arduinoRef = ref(database, `arduinos/${arduinoId}`);
  
  onValue(arduinoRef, (snapshot) => {
    const card = document.querySelector(`[data-arduino-id="${arduinoId}"]`);
    if (!card) return;
    
    const statusEl = card.querySelector('.device-status');
    const stateEl = card.querySelector('.device-state');
    const toggleBtn = card.querySelector('.toggle-btn');
    
    if (snapshot.exists()) {
      const data = snapshot.val();
      
      if (data.online) {
        statusEl.textContent = 'Online';
        statusEl.className = 'device-status online';
        
        const state = data.state ? 'Ligado' : 'Desligado';
        stateEl.textContent = state;
        
        if (toggleBtn) {
          toggleBtn.disabled = false;
          toggleBtn.textContent = data.state ? 'Desligar' : 'Ligar';
        }
      } else {
        statusEl.textContent = 'Offline';
        statusEl.className = 'device-status offline';
        stateEl.textContent = 'Offline';
        
        if (toggleBtn) {
          toggleBtn.disabled = true;
          toggleBtn.textContent = 'Offline';
        }
      }
    } else {
      statusEl.textContent = 'Desconectado';
      statusEl.className = 'device-status offline';
      stateEl.textContent = 'Desconectado';
      
      if (toggleBtn) {
        toggleBtn.disabled = true;
        toggleBtn.textContent = 'Desconectado';
      }
    }
  });
}

// ===== SELECIONAR DISPOSITIVO PARA CONFIGURAR =====
window.selectDevice = function(deviceId) {
  document.getElementById('selectedDevice').value = deviceId;
  loadConfig();
  document.querySelector('.config-section').scrollIntoView({ behavior: 'smooth' });
  
  const device = userDevices.find(d => d.id === deviceId);
  notify.info(`Dispositivo "${device.name}" selecionado para configuração`);
};

// ===== LIGAR/DESLIGAR ARDUINO =====
window.toggleDevice = async function(arduinoId) {
  try {
    const arduinoRef = ref(database, `arduinos/${arduinoId}`);
    const snapshot = await get(arduinoRef);
    
    if (!snapshot.exists()) {
      throw new Error('Arduino não encontrado no sistema');
    }
    
    const data = snapshot.val();
    
    if (!data.online) {
      throw new Error('Arduino está offline. Verifique a conexão.');
    }
    
    const newState = !data.state;
    await update(arduinoRef, { state: newState });
    
    const action = newState ? 'ligado' : 'desligado';
    const device = userDevices.find(d => d.arduinoId === arduinoId);
    const deviceName = device ? device.name : arduinoId;
    
    notify.success(`${deviceName} foi ${action} com sucesso!`);
    
  } catch (error) {
    console.error('Erro ao controlar Arduino:', error);
    notify.error(error.message);
  }
};

// ===== REMOVER DISPOSITIVO =====
window.removeDevice = async function(deviceId) {
  const device = userDevices.find(d => d.id === deviceId);
  if (!device) return;
  
  if (!confirm(`Tem certeza que deseja remover "${device.name}"?\n\nEsta ação não pode ser desfeita.`)) return;
  
  const loadingNotification = notify.loading(`Removendo ${device.name}...`);
  
  try {
    // Desvincular Arduino
    const arduinoRef = ref(database, `arduinos/${device.arduinoId}`);
    await update(arduinoRef, {
      userId: null,
      deviceName: null,
      deviceLocation: null,
      lastLinked: null,
      state: false // Garantir que desligue
    });
    
    // Remover do usuário
    const deviceRef = ref(database, `users/${currentUser.userId}/devices/${deviceId}`);
    await remove(deviceRef);
    
    loadingNotification.remove();
    notify.success(`Dispositivo "${device.name}" foi removido com sucesso`);
    loadDevices();
    
  } catch (error) {
    console.error('Erro ao remover:', error);
    loadingNotification.remove();
    notify.error('Erro ao remover dispositivo. Tente novamente.');
  }
};

// ===== CARREGAR CONFIGURAÇÕES =====
function loadConfig() {
  const deviceId = document.getElementById('selectedDevice').value;
  if (!deviceId) {
    clearConfig();
    return;
  }
  
  const device = userDevices.find(d => d.id === deviceId);
  if (!device) return;
  
  document.getElementById('deviceName').value = device.name || '';
  document.getElementById('waterFlow').value = device.waterFlow || 5.0;
}

// ===== LIMPAR CONFIGURAÇÕES =====
function clearConfig() {
  document.getElementById('deviceName').value = '';
  document.getElementById('waterFlow').value = 5.0;
}

// ===== SALVAR CONFIGURAÇÕES =====
async function saveConfig() {
  const deviceId = document.getElementById('selectedDevice').value;
  const name = document.getElementById('deviceName').value.trim();
  const flow = parseFloat(document.getElementById('waterFlow').value) || 5.0;
  
  if (!deviceId) {
    notify.warning('Selecione um dispositivo para configurar');
    return;
  }
  
  if (!name) {
    notify.error('Nome do dispositivo é obrigatório');
    return;
  }
  
  const btn = document.getElementById('saveConfigBtn');
  btn.disabled = true;
  btn.textContent = 'Salvando...';
  
  const loadingNotification = notify.loading('Salvando configurações...');
  
  try {
    const deviceRef = ref(database, `users/${currentUser.userId}/devices/${deviceId}`);
    await update(deviceRef, {
      name: name,
      waterFlow: flow,
      lastUpdated: new Date().toISOString()
    });
    
    // Atualizar nome no Arduino também
    const device = userDevices.find(d => d.id === deviceId);
    if (device) {
      const arduinoRef = ref(database, `arduinos/${device.arduinoId}`);
      await update(arduinoRef, { deviceName: name });
    }
    
    loadingNotification.remove();
    notify.success(`Configurações de "${name}" foram salvas com sucesso!`);
    loadDevices(); // Recarregar para mostrar mudanças
    
  } catch (error) {
    console.error('Erro ao salvar:', error);
    loadingNotification.remove();
    notify.error('Erro ao salvar configurações. Tente novamente.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Salvar Configurações';
  }
}

console.log('Sistema AquaFlux com notificações integradas carregado!');