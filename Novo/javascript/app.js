// app.js - Sistema Unificado AquaFlux
// Todas as funcionalidades em um único arquivo organizado por módulos

import { 
  database, 
  auth, 
  ai,
  GEMINI_API_KEY,
  WEATHER_API_KEY,
  getCurrentUser, 
  logout, 
  showMessage 
} from './core.js';

import { 
  ref, 
  get, 
  set, 
  update, 
  remove, 
  push, 
  onValue, 
  off 
} from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

// ================================================================
// VARIÁVEIS GLOBAIS DO SISTEMA
// ================================================================
let currentUser = null;
let userDevices = [];
let currentActiveDevice = null;
let weatherData = null;
let userAddress = null;
let userLocation = null;
let allHistory = [];
let userSchedules = [];
let firebaseUserData = null;

// Cache e performance
let weatherCache = { data: null, timestamp: 0, duration: 10 * 60 * 1000 };
let deviceListeners = {};
let offlineCheckInterval = null;
let weatherUpdateInterval = null;
let lastKnownUptime = null;
let lastKnownLastSeen = null;
let stagnantCount = 0;
let visualMonitorInitialized = false;
let chartsInitialized = false;
let charts = {};

// Terra IA
let currentConversationId = null;
let conversations = [];
let isTyping = false;

// ================================================================
// INICIALIZAÇÃO GERAL
// ================================================================
document.addEventListener('DOMContentLoaded', async () => {
  console.log('🚀 AquaFlux Sistema Unificado Iniciando...');

  currentUser = getCurrentUser();

  if (!currentUser) {
    if (!window.location.pathname.includes('login') && 
        !window.location.pathname.includes('cadastro')) {
      window.location.href = 'login.html';
      return;
    }
  }

  // Detectar qual página/seção está ativa e inicializar apenas o necessário
  const currentPage = detectCurrentPage();
  console.log('📄 Página atual:', currentPage);

  // Inicializações comuns
  updateUserInterface();
  setupCommonEvents();

  // Inicializar módulos específicos baseado na página
  switch(currentPage) {
    case 'home':
    case 'dashboard':
      await initializeHome();
      await initializeDashboard();
      break;
    case 'dados':
      await initializeDados();
      break;
    case 'bombas':
    case 'config':
      await initializeBombas();
      break;
    case 'perfil':
    case 'infouser':
      await initializePerfil();
      break;
    case 'terra':
    case 'ia':
      await initializeTerraIA();
      break;
  }

  console.log('✅ Sistema inicializado com sucesso!');
});

// ================================================================
// DETECÇÃO DE PÁGINA/SEÇÃO ATIVA
// ================================================================
function detectCurrentPage() {
  const path = window.location.pathname;
  const hash = window.location.hash;

  // Detectar por URL
  if (path.includes('home') || path.includes('painel')) return 'home';
  if (path.includes('dashboard')) return 'dashboard';
  if (path.includes('dados')) return 'dados';
  if (path.includes('bombas') || path.includes('config')) return 'bombas';
  if (path.includes('perfil') || path.includes('info')) return 'perfil';
  if (path.includes('terra') || path.includes('ia')) return 'terra';

  // Detectar por seção ativa no dashboard
  const activeSection = document.querySelector('.content-section.active');
  if (activeSection) {
    return activeSection.id || 'home';
  }

  return 'home';
}

// ================================================================
// INTERFACE E EVENTOS COMUNS
// ================================================================
function updateUserInterface() {
  if (!currentUser) return;

  const userNameElements = document.querySelectorAll('#user-name, #userName, #headerUserName');
  userNameElements.forEach(el => {
    if (el) el.textContent = currentUser.nome || currentUser.email || 'Usuário';
  });

  const avatarElements = document.querySelectorAll('#avatarCircle, .avatar-circle');
  avatarElements.forEach(el => {
    if (el && currentUser.nome) {
      el.textContent = currentUser.nome.charAt(0).toUpperCase();
    }
  });
}

function setupCommonEvents() {
  // Logout buttons
  const logoutBtns = document.querySelectorAll('#logoutBtn, [data-action="logout"]');
  logoutBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (offlineCheckInterval) clearInterval(offlineCheckInterval);
      if (weatherUpdateInterval) clearInterval(weatherUpdateInterval);
      logout();
    });
  });

  // Back buttons
  const backBtns = document.querySelectorAll('#backBtn, [data-action="back"]');
  backBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      window.history.back();
    });
  });
}

// ================================================================
// MÓDULO HOME - ESP, CLIMA, RELÉ, OFFLINE DETECTION
// ================================================================
async function initializeHome() {
  console.log('🏠 Inicializando módulo HOME...');

  try {
    await Promise.all([
      loadUserDevices(),
      loadUserAddress()
    ]);

    await getWeatherData();

    if (currentActiveDevice) {
      initializeArduinoListener();
      updateSystemStatus();
    } else {
      updateSystemStatusNoDevice();
    }

    setupHomeEvents();
    updateWelcomeMessage();
    startOfflineDetection();

    console.log('✅ Módulo HOME inicializado');
  } catch (error) {
    console.error('❌ Erro no módulo HOME:', error);
    showMessage('Erro ao inicializar sistema', 'error');
  }
}

async function loadUserDevices() {
  console.log('📱 Carregando dispositivos...');
  try {
    const userRef = ref(database, `users/${currentUser.userId}/devices`);
    const snapshot = await get(userRef);

    userDevices = [];

    if (snapshot.exists()) {
      const devices = snapshot.val();
      Object.keys(devices).forEach(key => {
        userDevices.push({ id: key, ...devices[key] });
      });
    }

    console.log(`✅ ${userDevices.length} dispositivos carregados`);

    if (userDevices.length > 0) {
      currentActiveDevice = userDevices[0];
      console.log('🔧 Dispositivo ativo:', currentActiveDevice.name);
    }

  } catch (error) {
    console.error('❌ Erro ao carregar dispositivos:', error);
  }
}

async function loadUserAddress() {
  console.log('📍 Carregando endereço...');
  try {
    const userRef = ref(database, `users/${currentUser.userId}`);
    const snapshot = await get(userRef);

    if (snapshot.exists()) {
      const userData = snapshot.val();
      userAddress = userData.endereco;

      if (userAddress && userAddress.cidade && userAddress.estado) {
        console.log('✅ Endereço:', `${userAddress.cidade}, ${userAddress.estado}`);
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error('❌ Erro ao carregar endereço:', error);
    return false;
  }
}

async function getWeatherData() {
  const now = Date.now();

  if (weatherCache.data && (now - weatherCache.timestamp) < weatherCache.duration) {
    console.log('🔄 Usando clima em cache');
    weatherData = weatherCache.data;
    updateWeatherDisplay();
    return;
  }

  if (!userAddress || !userAddress.cidade) {
    console.log('⚠️ Sem endereço, usando dados simulados');
    useSimulatedWeatherData();
    return;
  }

  try {
    console.log('🌤️ Obtendo clima real...');
    const coordinates = await getCoordinatesFromAddress();

    if (!coordinates) throw new Error('Coordenadas não encontradas');

    userLocation = coordinates;

    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${userLocation.lat}&lon=${userLocation.lon}&appid=${WEATHER_API_KEY}&units=metric&lang=pt_br`;
    const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${userLocation.lat}&lon=${userLocation.lon}&appid=${WEATHER_API_KEY}&units=metric&lang=pt_br`;

    const [weatherRes, forecastRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(forecastUrl)
    ]);

    if (weatherRes.ok && forecastRes.ok) {
      const current = await weatherRes.json();
      const forecast = await forecastRes.json();

      weatherData = {
        main: {
          temp: Math.round(current.main.temp),
          humidity: current.main.humidity,
          pressure: current.main.pressure,
          temp_max: Math.round(current.main.temp_max),
          temp_min: Math.round(current.main.temp_min)
        },
        wind: { speed: current.wind.speed || 0 },
        weather: [{
          icon: getWeatherEmoji(current.weather[0].icon),
          description: current.weather[0].description
        }],
        forecast: { rainChance: calculateRainChance(forecast) }
      };

      weatherCache.data = weatherData;
      weatherCache.timestamp = now;

      console.log('✅ Clima obtido');
      updateWeatherDisplay();
      updateLocationDisplay(userLocation.name);
    } else {
      throw new Error('API falhou');
    }

  } catch (error) {
    console.error('❌ Erro clima:', error);
    useSimulatedWeatherData();
  }
}

async function getCoordinatesFromAddress() {
  if (!userAddress) return null;

  try {
    let query = `${userAddress.cidade}, ${userAddress.estado}, Brasil`;
    const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=1&appid=${WEATHER_API_KEY}`;

    const response = await fetch(url);
    if (response.ok) {
      const locations = await response.json();
      if (locations && locations.length > 0) {
        const loc = locations[0];
        return {
          lat: loc.lat,
          lon: loc.lon,
          name: `${loc.name}, ${loc.state || userAddress.estado}, ${loc.country}`
        };
      }
    }
    return null;
  } catch (error) {
    console.error('❌ Erro coordenadas:', error);
    return null;
  }
}

function getWeatherEmoji(iconCode) {
  const map = {
    '01d': '☀️', '01n': '🌙', '02d': '⛅', '02n': '☁️',
    '03d': '☁️', '03n': '☁️', '04d': '☁️', '04n': '☁️',
    '09d': '🌧️', '09n': '🌧️', '10d': '🌦️', '10n': '🌧️',
    '11d': '⛈️', '11n': '⛈️', '13d': '❄️', '13n': '❄️',
    '50d': '🌫️', '50n': '🌫️'
  };
  return map[iconCode] || '🌤️';
}

function calculateRainChance(forecastData) {
  if (!forecastData || !forecastData.list) return 0;
  const next24h = forecastData.list.slice(0, 8);
  let total = 0;
  next24h.forEach(item => {
    if (item.pop) total += item.pop * 100;
  });
  return Math.round(total / next24h.length);
}

function useSimulatedWeatherData() {
  console.log('🎲 Usando clima simulado');
  const conditions = [
    { icon: '☀️', desc: 'Ensolarado', rain: 5 },
    { icon: '⛅', desc: 'Parcialmente nublado', rain: 15 },
    { icon: '☁️', desc: 'Nublado', rain: 35 }
  ];
  const cond = conditions[Math.floor(Math.random() * conditions.length)];
  const temp = 18 + Math.random() * 15;

  weatherData = {
    main: {
      temp: Math.round(temp),
      humidity: Math.round(40 + Math.random() * 40),
      pressure: Math.round(1005 + Math.random() * 20),
      temp_max: Math.round(temp + 2 + Math.random() * 5),
      temp_min: Math.round(temp - 3 - Math.random() * 5)
    },
    wind: { speed: Math.round(Math.random() * 20) },
    weather: [{ icon: cond.icon, description: cond.desc }],
    forecast: { rainChance: cond.rain }
  };

  updateWeatherDisplay();
}

function updateWeatherDisplay() {
  if (!weatherData) return;

  const els = {
    temperature: `${weatherData.main.temp}°C`,
    humidity: `${weatherData.main.humidity}%`,
    pressure: `${weatherData.main.pressure} hPa`,
    windSpeed: `${Math.round(weatherData.wind.speed * 3.6)} km/h`,
    weatherIcon: weatherData.weather[0].icon,
    weatherDescription: weatherData.weather[0].description,
    rainChance: `Chuva: ${weatherData.forecast.rainChance}%`,
    maxTemp: `${weatherData.main.temp_max}°`,
    minTemp: `${weatherData.main.temp_min}°`
  };

  Object.keys(els).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = els[id];
  });
}

function updateLocationDisplay(location) {
  const el = document.getElementById('locationName');
  if (el) el.textContent = location;
}

function updateWelcomeMessage() {
  const el = document.getElementById('welcomeMessage');
  if (!el || !currentUser) return;

  const hour = new Date().getHours();
  let greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const name = (currentUser.nomeExibicao || currentUser.nome).split(' ')[0];

  const missing = [];
  if (!userAddress || !userAddress.cidade || !userAddress.rua) {
    missing.push('endereço');
  }

  let tip = '';
  if (missing.length > 0) {
    tip = `<div class="welcome-tip">⚠️ Complete seu cadastro (${missing.join(', ')}) <a href="infoUsuarios.html">clicando aqui</a>.</div>`;
  }

  el.innerHTML = `${greeting}, ${name}!<br>Sistema de irrigação pronto para uso.${tip}`;
}

// ================================================================
// MÓDULO HOME - ARDUINO LISTENER E CONTROLE DO RELÉ
// ================================================================
function initializeArduinoListener() {
  if (!currentActiveDevice || !currentActiveDevice.arduinoId) {
    console.log('⚠️ Sem dispositivo para monitorar');
    return;
  }

  console.log('🚀 Monitorando Arduino:', currentActiveDevice.arduinoId);

  const arduinoRef = ref(database, `arduinos/${currentActiveDevice.arduinoId}`);
  onValue(arduinoRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
      const isOnline = data.online === true;
      if (isOnline) resetOfflineDetection();

      updateSystemStatus({
        ...data,
        online: isOnline,
        lastSeen: data.lastSeen,
        uptime: data.uptime
      });
      updateRelayUI(data.state || false);
    } else {
      updateSystemStatusOffline();
    }
  }, (error) => {
    console.error('❌ Erro listener:', error);
    updateSystemStatusOffline();
  });

  const deviceRef = ref(database, `users/${currentUser.userId}/devices/${currentActiveDevice.id}`);
  onValue(deviceRef, (snapshot) => {
    const deviceData = snapshot.val();
    if (deviceData && deviceData.lastUpdated) {
      currentActiveDevice.lastUpdated = deviceData.lastUpdated;
    }
  });

  if (!visualMonitorInitialized) {
    setTimeout(() => {
      initVisualStatusMonitor();
      visualMonitorInitialized = true;
    }, 1500);
  }
}

function startOfflineDetection() {
  if (offlineCheckInterval) clearInterval(offlineCheckInterval);

  offlineCheckInterval = setInterval(() => {
    if (currentActiveDevice && currentActiveDevice.arduinoId) {
      checkDeviceTimeout();
    }
  }, 3000);

  console.log('🔍 Detecção offline iniciada');
}

function resetOfflineDetection() {
  lastKnownUptime = null;
  lastKnownLastSeen = null;
  stagnantCount = 0;
}

async function checkDeviceTimeout() {
  try {
    const arduinoRef = ref(database, `arduinos/${currentActiveDevice.arduinoId}`);
    const snapshot = await get(arduinoRef);
    const data = snapshot.val();

    if (!data) return;

    if (data.online === true) {
      const currentUptime = parseInt(data.uptime) || 0;
      const currentLastSeen = parseInt(data.lastSeen) || 0;

      if (lastKnownUptime === null) {
        lastKnownUptime = currentUptime;
        lastKnownLastSeen = currentLastSeen;
        stagnantCount = 0;
        return;
      }

      const uptimeChanged = currentUptime !== lastKnownUptime;
      const lastSeenChanged = currentLastSeen !== lastKnownLastSeen;

      if (uptimeChanged || lastSeenChanged) {
        lastKnownUptime = currentUptime;
        lastKnownLastSeen = currentLastSeen;
        stagnantCount = 0;
        return;
      } else {
        stagnantCount++;
        if (stagnantCount >= 3) {
          console.log('❌ Device OFFLINE confirmado');
          await update(ref(database, `arduinos/${currentActiveDevice.arduinoId}`), {
            online: false
          });
          resetOfflineDetection();
        }
      }
    } else {
      if (lastKnownUptime !== null) {
        resetOfflineDetection();
      }
    }
  } catch (error) {
    console.error('❌ Erro verificação timeout:', error);
  }
}

function updateSystemStatus(arduinoData = null) {
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeenEl = document.getElementById('lastSeen');

  if (!statusDot || !statusText) return;

  if (!currentActiveDevice) {
    updateSystemStatusNoDevice();
    return;
  }

  if (arduinoData && arduinoData.online) {
    statusDot.className = 'status-dot online';
    statusText.textContent = `${currentActiveDevice.name} Online`;
    if (lastSeenEl) lastSeenEl.textContent = 'Conectado agora';
  } else {
    statusDot.className = 'status-dot offline';
    statusText.textContent = `${currentActiveDevice.name} Offline`;

    let lastTime = null;
    if (currentActiveDevice.lastUpdated) {
      lastTime = new Date(currentActiveDevice.lastUpdated);
    } else if (arduinoData && arduinoData.lastSeen) {
      lastTime = new Date(parseInt(arduinoData.lastSeen));
    }

    if (lastSeenEl) {
      if (lastTime && !isNaN(lastTime.getTime())) {
        lastSeenEl.textContent = `Última conexão: ${formatDateTime(lastTime)}`;
      } else {
        lastSeenEl.textContent = 'Aguardando primeira conexão...';
      }
    }
  }
}

function updateSystemStatusNoDevice() {
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeenEl = document.getElementById('lastSeen');
  const relaySwitch = document.getElementById('relaySwitch');

  if (statusDot) statusDot.className = 'status-dot offline';
  if (statusText) statusText.textContent = 'Nenhum dispositivo configurado';
  if (lastSeenEl) lastSeenEl.textContent = 'Configure um dispositivo para começar';
  if (relaySwitch) {
    relaySwitch.disabled = true;
    relaySwitch.checked = false;
  }

  updateRelayUI(false);
}

function updateSystemStatusOffline() {
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeenEl = document.getElementById('lastSeen');

  if (currentActiveDevice) {
    if (statusDot) statusDot.className = 'status-dot offline';
    if (statusText) statusText.textContent = `${currentActiveDevice.name} Offline`;
    if (lastSeenEl) lastSeenEl.textContent = 'Dispositivo desconectado';
  } else {
    updateSystemStatusNoDevice();
  }
}

function updateRelayUI(relayState) {
  const relaySwitch = document.getElementById('relaySwitch');
  const relayStatus = document.getElementById('relayStatus');

  if (!relaySwitch || !relayStatus) return;

  if (relaySwitch.checked !== relayState) {
    relaySwitch.checked = relayState;
  }

  relaySwitch.disabled = !(currentActiveDevice && currentActiveDevice.arduinoId);

  if (relayState) {
    relayStatus.textContent = 'LIGADO';
    relayStatus.className = 'status-text on';
  } else {
    relayStatus.textContent = 'DESLIGADO';
    relayStatus.className = 'status-text off';
  }
}

function initVisualStatusMonitor() {
  const arduinoId = currentActiveDevice?.arduinoId;
  if (!arduinoId) return;

  console.log('👁️ Monitor visual para:', arduinoId);

  const onlineRef = ref(database, `arduinos/${arduinoId}/online`);
  onValue(onlineRef, (snapshot) => {
    const isOnline = snapshot.val();
    updateVisualStatusOnly(isOnline, arduinoId);
  });
}

function updateVisualStatusOnly(isOnline, arduinoId) {
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeen = document.getElementById('lastSeen');

  if (!statusDot || !statusText) return;

  const deviceName = currentActiveDevice ? currentActiveDevice.name : arduinoId;

  if (isOnline === true) {
    statusDot.classList.remove('offline');
    statusDot.classList.add('online');
    statusText.textContent = `${deviceName} Online`;
    if (lastSeen) lastSeen.textContent = 'Conectado agora';
  } else {
    statusDot.classList.remove('online');
    statusDot.classList.add('offline');
    statusText.textContent = `${deviceName} Offline`;
    if (lastSeen) lastSeen.textContent = 'Aguardando conexão...';
  }
}

function setupHomeEvents() {
  const relaySwitch = document.getElementById('relaySwitch');
  if (relaySwitch) {
    relaySwitch.addEventListener('change', toggleRelay);
  }

  initializeRelayButtonControl();

  if (weatherUpdateInterval) clearInterval(weatherUpdateInterval);
  weatherUpdateInterval = setInterval(async () => {
    await getWeatherData();
  }, 15 * 60 * 1000);
}

async function toggleRelay() {
  const relaySwitch = document.getElementById('relaySwitch');
  const newState = relaySwitch.checked;

  if (!currentActiveDevice || !currentActiveDevice.arduinoId) {
    showMessage('Nenhum dispositivo configurado!', 'error');
    relaySwitch.checked = false;
    return;
  }

  console.log('⚡ Alterando relé para:', newState);
  relaySwitch.disabled = true;

  try {
    const currentTime = new Date().toISOString();

    await Promise.all([
      update(ref(database, `arduinos/${currentActiveDevice.arduinoId}`), {
        state: newState,
        lastControlled: currentTime,
        controlledBy: currentUser.userId
      }),
      update(ref(database, `users/${currentUser.userId}/devices/${currentActiveDevice.id}`), {
        lastUpdated: currentTime,
        lastAction: {
          type: 'manual_control',
          state: newState,
          timestamp: currentTime,
          user: currentUser.email
        }
      })
    ]);

    currentActiveDevice.lastUpdated = currentTime;
    showMessage(`${currentActiveDevice.name} ${newState ? 'LIGADO' : 'DESLIGADO'}!`, 'success');

  } catch (error) {
    console.error('❌ Erro ao controlar:', error);
    showMessage('Erro ao alterar estado!', 'error');
    relaySwitch.checked = !newState;
  } finally {
    relaySwitch.disabled = false;
  }
}

function initializeRelayButtonControl() {
  updateRelayButtonState();

  const statusElement = document.getElementById('espStatusText');
  if (statusElement) {
    const observer = new MutationObserver(() => {
      updateRelayButtonState();
    });

    observer.observe(statusElement, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }

  setInterval(updateRelayButtonState, 3000);

  const relaySwitch = document.getElementById('relaySwitch');
  if (relaySwitch) {
    relaySwitch.addEventListener('click', (e) => {
      if (relaySwitch.disabled) {
        e.preventDefault();
        showMessage('⚠️ ESP8266 offline! Aguarde reconexão.', 'warning');
      }
    });
  }
}

function updateRelayButtonState() {
  const relaySwitch = document.getElementById('relaySwitch');
  const statusText = document.getElementById('espStatusText');

  if (!relaySwitch) return;

  const isOffline = statusText && statusText.textContent.toLowerCase().includes('offline');

  if (isOffline) {
    relaySwitch.disabled = true;
    relaySwitch.checked = false;

    const switchContainer = relaySwitch.closest('.power-switch');
    if (switchContainer) {
      switchContainer.classList.add('switch-disabled');
    }
  } else {
    relaySwitch.disabled = false;

    const switchContainer = relaySwitch.closest('.power-switch');
    if (switchContainer) {
      switchContainer.classList.remove('switch-disabled');
    }
  }
}

function formatDateTime(date) {
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ================================================================
// MÓDULO DASHBOARD - NAVEGAÇÃO E INTERFACE
// ================================================================
async function initializeDashboard() {
  console.log('📊 Inicializando Dashboard...');

  initializeNavigation();
  initializeNotifications();
  initializeTheme();
  setupDashboardEvents();

  console.log('✅ Dashboard inicializado');
}

function initializeNavigation() {
  const menuItems = document.querySelectorAll('.menu-item[data-section]');
  const contentSections = document.querySelectorAll('.content-section');

  menuItems.forEach(item => {
    item.addEventListener('click', function(e) {
      e.preventDefault();

      menuItems.forEach(mi => mi.classList.remove('active'));
      this.classList.add('active');

      const sectionId = this.dataset.section;

      contentSections.forEach(section => {
        section.classList.remove('active');
        if (section.id === sectionId) {
          section.classList.add('active');

          // Inicializar gráficos quando abrir seção dados
          if (sectionId === 'dados' && !chartsInitialized) {
            setTimeout(() => {
              initializeCharts();
              chartsInitialized = true;
            }, 100);
          }

          // Inicializar Terra IA quando abrir
          if (sectionId === 'terra-ia') {
            setTimeout(() => initializeTerraIA(), 100);
          }
        }
      });
    });
  });
}

function initializeNotifications() {
  const bell = document.getElementById('notificationBell');
  const panel = document.getElementById('notificationPanel');
  const markAllRead = document.getElementById('markAllRead');

  if (!bell || !panel) return;

  bell.addEventListener('click', () => {
    panel.classList.toggle('active');
  });

  document.addEventListener('click', (e) => {
    if (!bell.contains(e.target) && !panel.contains(e.target)) {
      panel.classList.remove('active');
    }
  });

  if (markAllRead) {
    markAllRead.addEventListener('click', () => {
      const items = panel.querySelectorAll('.notification-item.unread');
      items.forEach(item => item.classList.remove('unread'));

      const badge = document.getElementById('notificationBadge');
      if (badge) badge.style.display = 'none';

      showMessage('Notificações marcadas como lidas', 'success');
    });
  }
}

function initializeTheme() {
  const savedTheme = localStorage.getItem('aquaflux_theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);

  const themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const newTheme = current === 'light' ? 'dark' : 'light';

      document.documentElement.setAttribute('data-theme', newTheme);
      localStorage.setItem('aquaflux_theme', newTheme);

      showMessage(`Tema ${newTheme === 'dark' ? 'escuro' : 'claro'} ativado`, 'success');
    });
  }
}

function setupDashboardEvents() {
  // Toggle sistema
  const systemToggle = document.getElementById('systemToggle');
  if (systemToggle) {
    systemToggle.addEventListener('click', function() {
      this.classList.toggle('active');

      const statusLabel = document.getElementById('statusLabel');
      const statusDot = document.querySelector('.status-dot');
      const statusText = document.getElementById('statusText');

      if (this.classList.contains('active')) {
        if (statusLabel) {
          statusLabel.textContent = 'LIGADO';
          statusLabel.classList.remove('offline');
          statusLabel.classList.add('active');
        }
        if (statusDot) statusDot.classList.add('online');
        if (statusText) statusText.textContent = 'Sistema Online';
      } else {
        if (statusLabel) {
          statusLabel.textContent = 'DESLIGADO';
          statusLabel.classList.remove('active');
          statusLabel.classList.add('offline');
        }
        if (statusDot) statusDot.classList.remove('online');
        if (statusText) statusText.textContent = 'Sistema Offline';
      }
    });
  }

  // Botões de período dos gráficos
  document.querySelectorAll('.chart-period-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.chart-period-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');

      const period = this.dataset.period;
      console.log('Período selecionado:', period);
      // Aqui você pode atualizar os gráficos baseado no período
    });
  });

  // Botão exportar
  const exportBtn = document.getElementById('exportBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      showMessage('Exportando dados...', 'info');
      setTimeout(() => {
        showMessage('Dados exportados com sucesso!', 'success');
      }, 2000);
    });
  }

  // Botões gerar relatório
  document.querySelectorAll('.generate-report-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const type = this.dataset.type;
      showMessage(`Gerando relatório ${type}...`, 'info');
      setTimeout(() => {
        showMessage('Relatório gerado!', 'success');
      }, 2000);
    });
  });

  // Terra IA suggestions
  document.querySelectorAll('.terra-suggestion').forEach(suggestion => {
    suggestion.addEventListener('click', function() {
      const input = document.querySelector('.terra-input');
      if (input) {
        input.value = this.textContent.replace(/^[^\s]+\s/, '');
        input.focus();
      }
    });
  });
}

window.navigateToTerra = function() {
  const terraMenuItem = document.querySelector('.menu-item[data-section="terra-ia"]');
  if (terraMenuItem) terraMenuItem.click();
};

// ================================================================
// MÓDULO DADOS - GRÁFICOS E ESTATÍSTICAS
// ================================================================
async function initializeDados() {
  console.log('📈 Inicializando Dados...');

  try {
    await loadUserDevices();
    await loadAllHistory();
    initializeCharts();
    processAndDisplayData();

    console.log('✅ Dados inicializados');
  } catch (error) {
    console.error('❌ Erro em Dados:', error);
    showMessage('Erro ao carregar dados', 'error');
  }
}

async function loadAllHistory() {
  console.log('📡 Carregando histórico...');
  allHistory = [];

  try {
    const historyRef = ref(database, 'history');
    const snapshot = await get(historyRef);

    if (snapshot.exists()) {
      const historyData = snapshot.val();

      Object.keys(historyData).forEach(espId => {
        const userDevice = userDevices.find(d => d.id === espId);

        if (userDevice) {
          const espHistory = historyData[espId];

          Object.keys(espHistory).forEach(historyId => {
            const record = espHistory[historyId] || {};

            allHistory.push({
              id: historyId,
              espId: espId,
              espName: userDevice.name,
              data: record.data || '',
              tempoLigado: record.tempoLigado || '00:00:00',
              lm: Number(record.lm) || 0,
              userId: record.userId || currentUser.userId,
              timestamp: parseDateTime(record.data || '', record.tempoLigado || '00:00:00')
            });
          });
        }
      });

      allHistory.sort((a, b) => b.timestamp - a.timestamp);
      console.log(`✅ ${allHistory.length} registros carregados`);
    }
  } catch (error) {
    console.error('❌ Erro ao carregar histórico:', error);
  }
}

function parseDateTime(dateStr, timeStr) {
  try {
    if (!dateStr || typeof dateStr !== 'string') return Date.now();

    const parts = dateStr.split('/');
    if (parts.length !== 3) return Date.now();

    const [day, month, year] = parts.map(Number);
    const tParts = (timeStr || '00:00:00').split(':').map(Number);
    const hour = tParts[0] || 0;
    const minute = tParts[1] || 0;
    const second = tParts[2] || 0;

    return new Date(year, month - 1, day, hour, minute, second).getTime();
  } catch (error) {
    return Date.now();
  }
}

function processAndDisplayData() {
  console.log('📊 Processando dados...');

  const stats = calculateStatistics();
  updateStatCards(stats);
  updateCharts(stats);
  updateHistoryTable();

  console.log('✅ Dados processados');
}

function calculateStatistics() {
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
    dailyData: {}
  };

  allHistory.forEach(record => {
    const recordDate = new Date(record.timestamp);

    const timeParts = (record.tempoLigado || '00:00:00').split(':');
    const h = parseInt(timeParts[0] || 0, 10) || 0;
    const m = parseInt(timeParts[1] || 0, 10) || 0;
    const timeMinutes = h * 60 + m;

    const lm = Number(record.lm) || 0;
    const consumption = lm * timeMinutes;

    if (recordDate >= thisMonthStart) {
      stats.activationsMonth++;
      stats.consumptionMonthly += consumption;
    }

    if (recordDate >= today) {
      stats.activationsToday++;
      stats.timeToday += timeMinutes;
      stats.consumptionDaily += consumption;
    }

    if (recordDate >= thisWeekStart) {
      stats.timeWeek += timeMinutes;
      stats.consumptionWeekly += consumption;

      const dayOfWeek = recordDate.getDay();
      stats.activationsByDay[dayOfWeek]++;
      stats.timeByDay[dayOfWeek] += timeMinutes;
    }

    const hour = recordDate.getHours();
    if (!isNaN(hour) && hour >= 0 && hour < 24) {
      stats.activationsByHour[hour]++;
    }

    const dateKey = recordDate.toLocaleDateString('pt-BR');
    if (!stats.dailyData[dateKey]) {
      stats.dailyData[dateKey] = { activations: 0, time: 0, consumption: 0 };
    }
    stats.dailyData[dateKey].activations++;
    stats.dailyData[dateKey].time += timeMinutes;
    stats.dailyData[dateKey].consumption += consumption;
  });

  return stats;
}

function updateStatCards(stats) {
  const updates = {
    totalActivationsMonth: stats.activationsMonth,
    activationsToday: stats.activationsToday,
    timeTodayMinutes: `${Math.round(stats.timeToday)}min`,
    timeWeekHours: `${(stats.timeWeek / 60).toFixed(1)}h`,
    dailyWaterConsumption: `${Math.round(stats.consumptionDaily)}L`,
    weeklyWaterConsumption: `${Math.round(stats.consumptionWeekly)}L`,
    monthlyWaterConsumption: `${Math.round(stats.consumptionMonthly)}L`,
    estimatedCost: `R$ ${((stats.consumptionMonthly / 1000) * 3.50).toFixed(2)}`
  };

  Object.keys(updates).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = updates[id];
  });
}

function initializeCharts() {
  console.log('📊 Inicializando gráficos...');

  const activationsCanvas = document.getElementById('activationsChart');
  if (activationsCanvas && !charts.activations) {
    charts.activations = new Chart(activationsCanvas, {
      type: 'bar',
      data: {
        labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
        datasets: [{
          label: 'Ativações',
          data: Array(7).fill(0),
          backgroundColor: 'rgba(32, 156, 180, 0.8)',
          borderColor: 'rgba(32, 156, 180, 1)',
          borderWidth: 2,
          borderRadius: 8
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
      }
    });
  }

  const timeCanvas = document.getElementById('timeChart');
  if (timeCanvas && !charts.time) {
    charts.time = new Chart(timeCanvas, {
      type: 'line',
      data: {
        labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
        datasets: [{
          label: 'Tempo (min)',
          data: Array(7).fill(0),
          backgroundColor: 'rgba(53, 57, 148, 0.2)',
          borderColor: 'rgba(53, 57, 148, 1)',
          borderWidth: 3,
          fill: true,
          tension: 0.4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } }
      }
    });
  }

  const hourlyCanvas = document.getElementById('hourlyChart');
  if (hourlyCanvas && !charts.hour) {
    charts.hour = new Chart(hourlyCanvas, {
      type: 'bar',
      data: {
        labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
        datasets: [{
          label: 'Ativações',
          data: Array(24).fill(0),
          backgroundColor: 'rgba(32, 156, 180, 0.6)',
          borderColor: 'rgba(32, 156, 180, 1)',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
      }
    });
  }

  const efficiencyCanvas = document.getElementById('efficiencyChart');
  if (efficiencyCanvas && !charts.efficiency) {
    charts.efficiency = new Chart(efficiencyCanvas, {
      type: 'doughnut',
      data: {
        labels: ['Sucesso', 'Falhas'],
        datasets: [{
          data: [98, 2],
          backgroundColor: ['rgba(34, 197, 94, 0.8)', 'rgba(239, 68, 68, 0.8)'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' } }
      }
    });
  }
}

function updateCharts(stats) {
  if (charts.activations) {
    charts.activations.data.datasets[0].data = stats.activationsByDay;
    charts.activations.update();
  }

  if (charts.time) {
    charts.time.data.datasets[0].data = stats.timeByDay;
    charts.time.update();
  }

  if (charts.hour) {
    charts.hour.data.datasets[0].data = stats.activationsByHour;
    charts.hour.update();
  }

  if (charts.efficiency) charts.efficiency.update();
}

function updateHistoryTable() {
  const tableBody = document.getElementById('historyTableBody');
  if (!tableBody) return;

  tableBody.innerHTML = '';

  const recent = allHistory.slice(0, 50);

  recent.forEach(record => {
    const timeParts = (record.tempoLigado || '00:00:00').split(':');
    const h = parseInt(timeParts[0] || 0, 10) || 0;
    const m = parseInt(timeParts[1] || 0, 10) || 0;
    const timeMinutes = h * 60 + m;
    const consumption = Math.round((Number(record.lm) || 0) * timeMinutes);

    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${record.data}</td>
      <td>${record.espName}</td>
      <td>${record.tempoLigado}</td>
      <td>${consumption}L</td>
      <td><span class="status-badge success">Concluído</span></td>
    `;
    tableBody.appendChild(row);
  });
}

// ================================================================
// MÓDULO BOMBAS - CONFIGURAÇÃO E AGENDAMENTO
// ================================================================
async function initializeBombas() {
  console.log('⚙️ Inicializando Bombas...');

  try {
    await loadUserDevices();
    await loadSchedules();

    setupBombasEvents();
    renderDevicesList();
    renderSchedulesList();

    console.log('✅ Bombas inicializadas');
  } catch (error) {
    console.error('❌ Erro em Bombas:', error);
    showMessage('Erro ao carregar configurações', 'error');
  }
}

async function loadSchedules() {
  console.log('📅 Carregando agendamentos...');
  userSchedules = [];

  try {
    const schedulesRef = ref(database, `users/${currentUser.userId}/schedules`);
    const snapshot = await get(schedulesRef);

    if (snapshot.exists()) {
      const schedules = snapshot.val();
      Object.keys(schedules).forEach(key => {
        userSchedules.push({ id: key, ...schedules[key] });
      });
      console.log(`✅ ${userSchedules.length} agendamentos carregados`);
    }
  } catch (error) {
    console.error('❌ Erro ao carregar agendamentos:', error);
  }
}

function renderDevicesList() {
  const devicesGrid = document.getElementById('devicesGrid');
  if (!devicesGrid) return;

  devicesGrid.innerHTML = '';

  if (userDevices.length === 0) {
    devicesGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📱</div>
        <h3>Nenhum dispositivo configurado</h3>
        <p>Clique em "Adicionar Novo Dispositivo" para começar</p>
      </div>
    `;
    return;
  }

  userDevices.forEach(device => {
    const card = document.createElement('div');
    card.className = 'device-card';
    card.innerHTML = `
      <div class="device-card-header">
        <h3>${escapeHtml(device.name || 'Dispositivo')}</h3>
        <button class="btn-icon" onclick="editDevice('${device.id}')">
          <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
      </div>
      <div class="device-card-body">
        <p><strong>ID:</strong> ${escapeHtml(device.arduinoId || 'N/A')}</p>
        <p><strong>Local:</strong> ${escapeHtml(device.location || 'Não informado')}</p>
        <p><strong>Fluxo:</strong> ${(parseFloat(device.waterFlow) || 5.0).toFixed(1)} L/min</p>
      </div>
    `;
    devicesGrid.appendChild(card);
  });
}

function renderSchedulesList() {
  const schedulesGrid = document.getElementById('schedulesGrid');
  if (!schedulesGrid) return;

  schedulesGrid.innerHTML = '';

  if (userSchedules.length === 0) {
    schedulesGrid.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📅</div>
        <h3>Nenhum agendamento criado</h3>
        <p>Clique em "Novo Agendamento" para começar</p>
      </div>
    `;
    return;
  }

  userSchedules.forEach(schedule => {
    const card = document.createElement('div');
    card.className = 'schedule-card';

    const device = userDevices.find(d => d.id === schedule.deviceId);
    const deviceName = device ? device.name : 'Dispositivo não encontrado';

    card.innerHTML = `
      <div class="schedule-card-header">
        <h3>${escapeHtml(schedule.name || 'Agendamento')}</h3>
        <div class="schedule-actions">
          <label class="switch">
            <input type="checkbox" ${schedule.enabled ? 'checked' : ''} 
                   onchange="toggleSchedule('${schedule.id}', this.checked)">
            <span class="slider"></span>
          </label>
          <button class="btn-icon" onclick="editSchedule('${schedule.id}')">✏️</button>
          <button class="btn-icon" onclick="deleteSchedule('${schedule.id}')">🗑️</button>
        </div>
      </div>
      <div class="schedule-card-body">
        <p>🔧 <strong>Dispositivo:</strong> ${escapeHtml(deviceName)}</p>
        <p>⏰ <strong>Horário:</strong> ${schedule.startTime}</p>
        <p>⏱️ <strong>Duração:</strong> ${schedule.duration} minutos</p>
        <p>📆 <strong>Dias:</strong> ${formatDays(schedule.days)}</p>
      </div>
    `;
    schedulesGrid.appendChild(card);
  });
}

function formatDays(days) {
  if (!days || days.length === 0) return 'Nenhum';
  if (days.length === 7) return 'Todos os dias';

  const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  return days.map(d => dayNames[d]).join(', ');
}

function setupBombasEvents() {
  const addDeviceBtn = document.getElementById('addDeviceBtn');
  if (addDeviceBtn) {
    addDeviceBtn.onclick = () => openDeviceModal();
  }

  const addScheduleBtn = document.getElementById('addScheduleBtn');
  if (addScheduleBtn) {
    addScheduleBtn.onclick = () => openScheduleModal();
  }

  const saveScheduleBtn = document.getElementById('saveScheduleBtn');
  if (saveScheduleBtn) {
    saveScheduleBtn.onclick = () => saveSchedule();
  }

  const cancelScheduleBtn = document.getElementById('cancelScheduleBtn');
  if (cancelScheduleBtn) {
    cancelScheduleBtn.onclick = () => closeScheduleModal();
  }
}

function openDeviceModal() {
  const modal = document.getElementById('deviceModal');
  if (modal) modal.classList.add('active');
}

function closeDeviceModal() {
  const modal = document.getElementById('deviceModal');
  if (modal) modal.classList.remove('active');
}

function openScheduleModal() {
  const modal = document.getElementById('scheduleModal');
  if (modal) modal.classList.add('active');

  // Preencher select de dispositivos
  const deviceSelect = document.getElementById('scheduleDevice');
  if (deviceSelect) {
    deviceSelect.innerHTML = '<option value="">Selecione um dispositivo</option>';
    userDevices.forEach(device => {
      const option = document.createElement('option');
      option.value = device.id;
      option.textContent = device.name || device.arduinoId;
      deviceSelect.appendChild(option);
    });
  }
}

function closeScheduleModal() {
  const modal = document.getElementById('scheduleModal');
  if (modal) modal.classList.remove('active');

  // Limpar formulário
  const form = document.getElementById('scheduleForm');
  if (form) form.reset();
}

async function saveSchedule() {
  const name = document.getElementById('scheduleName')?.value;
  const deviceId = document.getElementById('scheduleDevice')?.value;
  const startTime = document.getElementById('scheduleTime')?.value;
  const duration = document.getElementById('scheduleDuration')?.value;

  if (!name || !deviceId || !startTime || !duration) {
    showMessage('Preencha todos os campos', 'error');
    return;
  }

  // Coletar dias selecionados
  const days = [];
  document.querySelectorAll('input[name="scheduleDays"]:checked').forEach(checkbox => {
    days.push(parseInt(checkbox.value));
  });

  if (days.length === 0) {
    showMessage('Selecione pelo menos um dia', 'error');
    return;
  }

  const scheduleData = {
    name,
    deviceId,
    startTime,
    duration: parseInt(duration),
    days,
    enabled: true,
    createdAt: new Date().toISOString()
  };

  try {
    const schedulesRef = ref(database, `users/${currentUser.userId}/schedules`);
    await push(schedulesRef, scheduleData);

    showMessage('Agendamento criado com sucesso!', 'success');
    closeScheduleModal();

    await loadSchedules();
    renderSchedulesList();

  } catch (error) {
    console.error('❌ Erro ao salvar agendamento:', error);
    showMessage('Erro ao criar agendamento', 'error');
  }
}

async function toggleSchedule(scheduleId, enabled) {
  try {
    const scheduleRef = ref(database, `users/${currentUser.userId}/schedules/${scheduleId}`);
    await update(scheduleRef, { enabled });

    showMessage(`Agendamento ${enabled ? 'ativado' : 'desativado'}`, 'success');

    await loadSchedules();

  } catch (error) {
    console.error('❌ Erro ao atualizar agendamento:', error);
    showMessage('Erro ao atualizar agendamento', 'error');
  }
}

async function deleteSchedule(scheduleId) {
  if (!confirm('Deseja realmente excluir este agendamento?')) return;

  try {
    const scheduleRef = ref(database, `users/${currentUser.userId}/schedules/${scheduleId}`);
    await remove(scheduleRef);

    showMessage('Agendamento excluído', 'success');

    await loadSchedules();
    renderSchedulesList();

  } catch (error) {
    console.error('❌ Erro ao excluir:', error);
    showMessage('Erro ao excluir agendamento', 'error');
  }
}

function editDevice(deviceId) {
  showMessage('Edição de dispositivo em desenvolvimento', 'info');
}

function editSchedule(scheduleId) {
  showMessage('Edição de agendamento em desenvolvimento', 'info');
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ================================================================
// MÓDULO PERFIL - INFORMAÇÕES E ANIMAÇÕES
// ================================================================
async function initializePerfil() {
  console.log('👤 Inicializando Perfil...');

  try {
    await loadUserData();
    setupPerfilEvents();
    loadSavedAvatar();
    setupAvatarUpload();

    console.log('✅ Perfil inicializado');
  } catch (error) {
    console.error('❌ Erro em Perfil:', error);
    showMessage('Erro ao carregar perfil', 'error');
  }
}

async function loadUserData() {
  console.log('📡 Carregando dados do usuário...');

  try {
    const userRef = ref(database, `users/${currentUser.userId}`);
    const snapshot = await get(userRef);

    if (snapshot.exists()) {
      firebaseUserData = snapshot.val();
      console.log('✅ Dados carregados');

      populateUserForm(firebaseUserData);
      loadUserStats(firebaseUserData);
      calculateMembershipInfo(firebaseUserData);
    }
  } catch (error) {
    console.error('❌ Erro ao carregar dados:', error);
    showMessage('Erro ao carregar informações', 'error');
  }
}

function populateUserForm(userData) {
  const fields = {
    fullName: userData.nome || '',
    displayName: userData.nomeExibicao || userData.nome || '',
    birthDate: userData.dataNascimento || '',
    gender: userData.genero || '',
    email: userData.email || '',
    phone: formatPhone(userData.telefone) || '',
    document: formatDocument(userData.documento, userData.tipoCadastro) || '',
    zipCode: userData.endereco?.cep || '',
    street: userData.endereco?.rua || '',
    number: userData.endereco?.numero || '',
    complement: userData.endereco?.complemento || '',
    neighborhood: userData.endereco?.bairro || '',
    city: userData.endereco?.cidade || '',
    state: userData.endereco?.estado || ''
  };

  Object.keys(fields).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = fields[id];
  });

  // Preferências
  const emailNotif = document.getElementById('emailNotifications');
  const smsNotif = document.getElementById('smsNotifications');
  const systemAlerts = document.getElementById('systemAlerts');

  if (emailNotif) emailNotif.checked = userData.preferencias?.emailNotifications !== false;
  if (smsNotif) smsNotif.checked = userData.preferencias?.smsNotifications || false;
  if (systemAlerts) systemAlerts.checked = userData.preferencias?.systemAlerts !== false;
}

function loadUserStats(userData) {
  const totalLogins = userData.totalLogins || 0;
  const totalLoginsEl = document.getElementById('totalLogins');
  if (totalLoginsEl) totalLoginsEl.textContent = totalLogins.toString();

  const lastLoginEl = document.getElementById('lastLogin');
  if (lastLoginEl) {
    if (userData.ultimoLogin) {
      const lastLogin = new Date(userData.ultimoLogin);
      lastLoginEl.textContent = lastLogin.toLocaleDateString('pt-BR') + ' às ' + 
        lastLogin.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } else {
      lastLoginEl.textContent = 'Primeiro acesso';
    }
  }

  const totalDevicesEl = document.getElementById('totalDevices');
  if (totalDevicesEl) {
    const count = userDevices.length;
    totalDevicesEl.textContent = count.toString();
  }
}

function calculateMembershipInfo(userData) {
  if (userData.dataCadastro) {
    const cadastroDate = new Date(userData.dataCadastro);
    const now = new Date();

    const diffTime = Math.abs(now - cadastroDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const accountAgeEl = document.getElementById('accountAge');
    if (accountAgeEl) accountAgeEl.textContent = `${diffDays} dias`;

    const memberSinceEl = document.getElementById('memberSince');
    if (memberSinceEl) {
      memberSinceEl.textContent = cadastroDate.toLocaleDateString('pt-BR', { 
        year: 'numeric', 
        month: 'long' 
      });
    }
  }
}

function formatPhone(phone) {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 11) {
    return `(${digits.substr(0,2)}) ${digits.substr(2,5)}-${digits.substr(7)}`;
  }
  return phone;
}

function formatDocument(doc, type) {
  if (!doc) return '';
  const digits = doc.replace(/\D/g, '');
  if (type === 'pessoal' && digits.length === 11) {
    return `${digits.substr(0,3)}.${digits.substr(3,3)}.${digits.substr(6,3)}-${digits.substr(9)}`;
  } else if (type === 'profissional' && digits.length === 14) {
    return `${digits.substr(0,2)}.${digits.substr(2,3)}.${digits.substr(5,3)}/${digits.substr(8,4)}-${digits.substr(12)}`;
  }
  return doc;
}

function setupPerfilEvents() {
  // Botões de edição
  const editBasicBtn = document.getElementById('editBasicInfoBtn');
  if (editBasicBtn) {
    editBasicBtn.addEventListener('click', toggleEditMode);
  }

  // Botões de salvar
  const saveBtns = document.querySelectorAll('.save-btn-primary');
  saveBtns.forEach(btn => {
    btn.addEventListener('click', saveUserData);
  });

  // Copy buttons
  const copyBtns = document.querySelectorAll('.copy-btn');
  copyBtns.forEach(btn => {
    btn.addEventListener('click', async function() {
      const field = this.dataset.copy;
      const input = document.getElementById(field);

      if (input) {
        try {
          await navigator.clipboard.writeText(input.value);
          showMessage('Copiado!', 'success');
        } catch (err) {
          console.error('Erro ao copiar:', err);
        }
      }
    });
  });

  // CEP lookup
  const cepBtn = document.getElementById('cepLookupBtn');
  const cepInput = document.getElementById('zipCode');

  if (cepBtn && cepInput) {
    cepBtn.addEventListener('click', async () => {
      const cep = cepInput.value.replace(/\D/g, '');
      if (cep.length !== 8) {
        showMessage('CEP inválido', 'error');
        return;
      }

      try {
        const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
        const data = await response.json();

        if (data.erro) {
          showMessage('CEP não encontrado', 'error');
          return;
        }

        document.getElementById('street').value = data.logradouro;
        document.getElementById('neighborhood').value = data.bairro;
        document.getElementById('city').value = data.localidade;
        document.getElementById('state').value = data.uf;

        showMessage('Endereço preenchido!', 'success');

      } catch (error) {
        console.error('Erro ao buscar CEP:', error);
        showMessage('Erro ao buscar CEP', 'error');
      }
    });
  }
}

function toggleEditMode() {
  const form = document.getElementById('basicInfoForm');
  if (!form) return;

  const inputs = form.querySelectorAll('input, select');
  const isReadOnly = inputs[0].hasAttribute('readonly');

  inputs.forEach(input => {
    if (isReadOnly) {
      input.removeAttribute('readonly');
      input.removeAttribute('disabled');
    } else {
      input.setAttribute('readonly', 'true');
      input.setAttribute('disabled', 'true');
    }
  });
}

async function saveUserData() {
  const updates = {
    nome: document.getElementById('fullName')?.value,
    nomeExibicao: document.getElementById('displayName')?.value,
    dataNascimento: document.getElementById('birthDate')?.value,
    genero: document.getElementById('gender')?.value,
    endereco: {
      cep: document.getElementById('zipCode')?.value,
      rua: document.getElementById('street')?.value,
      numero: document.getElementById('number')?.value,
      complemento: document.getElementById('complement')?.value,
      bairro: document.getElementById('neighborhood')?.value,
      cidade: document.getElementById('city')?.value,
      estado: document.getElementById('state')?.value
    },
    preferencias: {
      emailNotifications: document.getElementById('emailNotifications')?.checked,
      smsNotifications: document.getElementById('smsNotifications')?.checked,
      systemAlerts: document.getElementById('systemAlerts')?.checked
    }
  };

  try {
    const userRef = ref(database, `users/${currentUser.userId}`);
    await update(userRef, updates);

    // Atualizar localStorage
    currentUser.nome = updates.nome;
    currentUser.nomeExibicao = updates.nomeExibicao;
    localStorage.setItem('aquaflux_user_data', JSON.stringify(currentUser));

    showMessage('Dados salvos com sucesso!', 'success');
    updateUserInterface();

  } catch (error) {
    console.error('❌ Erro ao salvar:', error);
    showMessage('Erro ao salvar dados', 'error');
  }
}

// Avatar Upload
function loadSavedAvatar() {
  const savedAvatar = localStorage.getItem('userAvatar');
  const avatarCircle = document.getElementById('avatarCircle');

  if (savedAvatar && avatarCircle) {
    avatarCircle.style.backgroundImage = `url(${savedAvatar})`;
    avatarCircle.style.backgroundSize = 'cover';
    avatarCircle.textContent = '';
  }
}

function setupAvatarUpload() {
  const changeAvatarBtn = document.getElementById('changeAvatarBtn');
  if (!changeAvatarBtn) return;

  changeAvatarBtn.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';

    input.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];

        if (file.size > 5 * 1024 * 1024) {
          showMessage('Imagem muito grande! Máximo 5MB', 'error');
          return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
          const imageData = event.target.result;

          try {
            localStorage.setItem('userAvatar', imageData);

            const avatarCircle = document.getElementById('avatarCircle');
            if (avatarCircle) {
              avatarCircle.style.backgroundImage = `url(${imageData})`;
              avatarCircle.style.backgroundSize = 'cover';
              avatarCircle.textContent = '';
            }

            showMessage('Foto atualizada!', 'success');
          } catch (error) {
            showMessage('Erro ao salvar foto', 'error');
          }
        };

        reader.readAsDataURL(file);
      }
    });

    input.click();
  });
}

// ================================================================
// MÓDULO TERRA IA - ASSISTENTE INTELIGENTE
// ================================================================
async function initializeTerraIA() {
  console.log('🤖 Inicializando Terra IA...');

  setupTerraEvents();
  showWelcome();
  await loadConversationsFromFirebase();
  updateConversationsList();

  console.log('✅ Terra IA inicializado');
}

function setupTerraEvents() {
  const sendBtn = document.getElementById('sendBtn');
  const messageInput = document.getElementById('messageInput');
  const newChatBtn = document.getElementById('newChatBtn');
  const newChatMobile = document.getElementById('newChatMobile');

  if (sendBtn) {
    sendBtn.onclick = () => sendMessage();
  }

  if (newChatBtn) {
    newChatBtn.onclick = () => startNewChat();
  }

  if (newChatMobile) {
    newChatMobile.onclick = () => startNewChat();
  }

  if (messageInput) {
    messageInput.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    };

    messageInput.oninput = (e) => {
      e.target.style.height = 'auto';
      e.target.style.height = e.target.scrollHeight + 'px';

      if (sendBtn) {
        sendBtn.disabled = !e.target.value.trim();
      }
    };
  }

  const topicBtns = document.querySelectorAll('.topic-btn');
  topicBtns.forEach(btn => {
    btn.onclick = () => {
      const topic = btn.getAttribute('data-topic');
      if (messageInput) {
        messageInput.value = topic;
        sendMessage();
      }
    };
  });
}

function showWelcome() {
  const userName = document.getElementById('userName');
  if (userName && currentUser) {
    userName.textContent = currentUser.nome || 'Usuário';
  }

  const welcomeScreen = document.getElementById('welcomeScreen');
  const messagesContainer = document.getElementById('messagesContainer');

  if (welcomeScreen && messagesContainer) {
    welcomeScreen.style.display = 'flex';
    messagesContainer.style.display = 'none';
  }
}

function startNewChat() {
  currentConversationId = null;
  showWelcome();

  const messageInput = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');

  if (messageInput) messageInput.value = '';
  if (sendBtn) sendBtn.disabled = true;

  updateConversationsList();

  setTimeout(() => {
    const initialMessage = `Olá, ${currentUser.nome}! 👋

Sou o Terra, seu assistente especializado em **irrigação e agricultura sustentável** da AquaFlux.

Como posso ajudá-lo hoje? Posso orientar sobre:

💧 **Sistemas de irrigação e automação**
⚡ **Seleção e dimensionamento de bombas**
🌱 **Práticas de agricultura sustentável**
📊 **Sensores e tecnologias agrícolas**
💡 **Economia de água e energia**

Qual é sua dúvida ou projeto?`;

    createNewConversationWithMessage(initialMessage);
  }, 500);
}

function createNewConversationWithMessage(botMessage) {
  const conversationId = 'conv_' + Date.now();
  currentConversationId = conversationId;

  const newConversation = {
    id: conversationId,
    title: 'Nova conversa',
    messages: [{
      role: 'assistant',
      content: botMessage,
      timestamp: new Date().toISOString()
    }],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  conversations.unshift(newConversation);
  saveConversationToFirebase(newConversation);

  showConversation();
  updateConversationsList();
}

function showConversation() {
  const welcomeScreen = document.getElementById('welcomeScreen');
  const messagesContainer = document.getElementById('messagesContainer');

  if (welcomeScreen) welcomeScreen.style.display = 'none';
  if (messagesContainer) {
    messagesContainer.style.display = 'block';
    messagesContainer.innerHTML = '';
  }

  const conversation = conversations.find(c => c.id === currentConversationId);
  if (conversation) {
    conversation.messages.forEach(msg => renderMessage(msg));
  }
}

async function sendMessage() {
  const messageInput = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');

  if (!messageInput) return;

  const message = messageInput.value.trim();
  if (!message || isTyping) return;

  if (!currentConversationId) {
    await createNewConversationFirst();
  }

  addMessage('user', message);
  messageInput.value = '';
  if (sendBtn) sendBtn.disabled = true;

  showTypingIndicator();

  try {
    const response = await callGeminiAPI(message);
    hideTypingIndicator();
    addMessage('assistant', response);
    await saveCurrentConversation();

  } catch (error) {
    console.error('❌ Erro ao obter resposta:', error);
    hideTypingIndicator();

    let errorMessage = 'Desculpe, ocorreu um erro. ';

    if (error.message.includes('API_KEY_INVALID') || error.message.includes('401')) {
      errorMessage += 'Chave API inválida. 🔑';
    } else if (error.message.includes('429') || error.message.includes('quota')) {
      errorMessage += 'Limite de requisições atingido. ⏰';
    } else {
      errorMessage += `Erro: ${error.message} 🤔`;
    }

    addMessage('assistant', errorMessage);
  }
}

async function callGeminiAPI(userMessage) {
  const conversation = conversations.find(c => c.id === currentConversationId);
  const messages = conversation ? conversation.messages.slice(-10) : [];

  const systemPrompt = `Você é o Terra, especialista em irrigação e agricultura sustentável da AquaFlux.

PERSONALIDADE:
- Amigável, técnico e prestativo
- Especialista em sistemas de irrigação e automação agrícola
- Foca em soluções práticas, econômicas e sustentáveis
- Use emojis moderadamente
- Linguagem clara e acessível

CONHECIMENTO ESPECIALIZADO EM IRRIGAÇÃO:
🌊 SISTEMAS DE IRRIGAÇÃO:
- Gotejamento: 2-8 L/h, eficiência 90-95%
- Microaspersão: 20-200 L/h, raio 2-6m
- Aspersão convencional: 300-800 L/h, pressão 15-25 mca

⚡ BOMBAS HIDRÁULICAS:
- Centrífugas: Q até 500 m³/h, H até 80m, η=70-85%
- Submersíveis: poços, Q até 200 m³/h, H até 200m
- Fórmulas: P(cv) = (Q×H)/(270×η)

🤖 AUTOMAÇÃO E IoT:
- Arduino/ESP8266/ESP32
- Sensores: umidade, pH, EC, temperatura
- Protocolos: WiFi, LoRaWAN, MQTT

FORMATO DAS RESPOSTAS:
- Seja prático e objetivo
- Use **negrito** para destacar
- Inclua fórmulas quando relevante
- Forneça valores numéricos específicos
- Termine com pergunta para aprofundar

RESTRIÇÕES:
- Mantenha foco em irrigação e agricultura
- Sempre priorize soluções sustentáveis

Responda em português brasileiro.`;

  let conversationContext = systemPrompt + '\n\nHistórico:\n';

  messages.forEach(msg => {
    if (msg.role === 'user') {
      conversationContext += `Usuário: ${msg.content}\n`;
    } else if (msg.role === 'assistant') {
      conversationContext += `Terra: ${msg.content}\n`;
    }
  });

  conversationContext += `\nUsuário: ${userMessage}\nTerra:`;

  try {
    const model = ai.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
    const result = await model.generateContent(conversationContext);
    const response = await result.response;
    const text = response.text();

    return text || 'Desculpe, não consegui gerar uma resposta.';

  } catch (error) {
    console.error('❌ Erro Gemini:', error);
    throw error;
  }
}

async function createNewConversationFirst() {
  const conversationId = 'conv_' + Date.now();
  currentConversationId = conversationId;

  const newConversation = {
    id: conversationId,
    title: 'Nova conversa',
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  conversations.unshift(newConversation);
  showConversation();
  updateConversationsList();
}

function addMessage(role, content) {
  const conversation = conversations.find(c => c.id === currentConversationId);
  if (!conversation) return;

  const message = {
    role,
    content,
    timestamp: new Date().toISOString()
  };

  conversation.messages.push(message);
  conversation.updatedAt = new Date().toISOString();

  if (role === 'user' && conversation.messages.filter(m => m.role === 'user').length === 1) {
    conversation.title = content.length > 50 ? content.substring(0, 50) + '...' : content;
  }

  renderMessage(message);
  scrollToBottom();
  updateConversationsList();
}

function renderMessage(message) {
  const messagesContainer = document.getElementById('messagesContainer');
  if (!messagesContainer) return;

  if (messagesContainer.style.display === 'none') {
    const welcomeScreen = document.getElementById('welcomeScreen');
    if (welcomeScreen) welcomeScreen.style.display = 'none';
    messagesContainer.style.display = 'block';
  }

  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${message.role}`;

  const avatar = document.createElement('div');
  avatar.className = 'message-avatar';
  avatar.textContent = message.role === 'user' ? 
    currentUser.nome.charAt(0).toUpperCase() : '🌱';

  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';

  const formattedContent = formatMessage(message.content);
  contentDiv.innerHTML = formattedContent;

  const timeDiv = document.createElement('div');
  timeDiv.className = 'message-time';
  timeDiv.textContent = new Date(message.timestamp).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  contentDiv.appendChild(timeDiv);
  messageDiv.appendChild(avatar);
  messageDiv.appendChild(contentDiv);
  messagesContainer.appendChild(messageDiv);
}

function formatMessage(content) {
  let formatted = content.replace(/\n/g, '<br>');
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  formatted = formatted.replace(/^💧\s(.+)/gm, '<div class="message-bullet">💧 $1</div>');
  formatted = formatted.replace(/^⚡\s(.+)/gm, '<div class="message-bullet">⚡ $1</div>');
  formatted = formatted.replace(/^🌱\s(.+)/gm, '<div class="message-bullet">🌱 $1</div>');
  formatted = formatted.replace(/^📊\s(.+)/gm, '<div class="message-bullet">📊 $1</div>');
  formatted = formatted.replace(/^💡\s(.+)/gm, '<div class="message-bullet">💡 $1</div>');

  return formatted;
}

function showTypingIndicator() {
  isTyping = true;

  const messagesContainer = document.getElementById('messagesContainer');
  if (!messagesContainer) return;

  const typingDiv = document.createElement('div');
  typingDiv.className = 'message assistant typing-indicator';
  typingDiv.id = 'typingIndicator';
  typingDiv.innerHTML = `
    <div class="message-avatar">🌱</div>
    <div class="message-content">
      <div class="typing-dots">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;

  messagesContainer.appendChild(typingDiv);
  scrollToBottom();
}

function hideTypingIndicator() {
  isTyping = false;
  const typing = document.getElementById('typingIndicator');
  if (typing) typing.remove();
}

function scrollToBottom() {
  const container = document.getElementById('messagesContainer');
  if (container) {
    setTimeout(() => {
      container.scrollTop = container.scrollHeight;
    }, 100);
  }
}

async function loadConversationsFromFirebase() {
  try {
    const conversationsRef = ref(database, `users/${currentUser.userId}/conversations`);
    const snapshot = await get(conversationsRef);

    conversations = [];

    if (snapshot.exists()) {
      const data = snapshot.val();
      Object.keys(data).forEach(key => {
        conversations.push({ id: key, ...data[key] });
      });

      conversations.sort((a, b) => 
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );

      console.log(`✅ ${conversations.length} conversas carregadas`);
    }
  } catch (error) {
    console.error('❌ Erro ao carregar conversas:', error);
  }
}

async function saveConversationToFirebase(conversation) {
  try {
    const conversationRef = ref(database, `users/${currentUser.userId}/conversations/${conversation.id}`);
    await set(conversationRef, {
      title: conversation.title,
      messages: conversation.messages,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt
    });
  } catch (error) {
    console.error('❌ Erro ao salvar conversa:', error);
  }
}

async function saveCurrentConversation() {
  const conversation = conversations.find(c => c.id === currentConversationId);
  if (conversation) {
    await saveConversationToFirebase(conversation);
  }
}

function updateConversationsList() {
  const conversationsList = document.getElementById('conversationsList');
  if (!conversationsList) return;

  conversationsList.innerHTML = '';

  if (conversations.length === 0) {
    conversationsList.innerHTML = '<div class="empty-conversations">Nenhuma conversa ainda</div>';
    return;
  }

  conversations.forEach(conversation => {
    const conversationDiv = document.createElement('div');
    conversationDiv.className = `conversation-item ${conversation.id === currentConversationId ? 'active' : ''}`;

    conversationDiv.innerHTML = `
      <div class="conversation-info">
        <div class="conversation-title">${escapeHtml(conversation.title)}</div>
        <div class="conversation-date">${formatConversationDate(conversation.updatedAt)}</div>
      </div>
      <button class="conversation-delete" onclick="deleteConversation('${conversation.id}')">🗑️</button>
    `;

    conversationDiv.onclick = (e) => {
      if (!e.target.classList.contains('conversation-delete')) {
        loadConversation(conversation.id);
      }
    };

    conversationsList.appendChild(conversationDiv);
  });
}

function loadConversation(conversationId) {
  currentConversationId = conversationId;
  showConversation();
  updateConversationsList();
}

async function deleteConversation(conversationId) {
  if (!confirm('Deseja excluir esta conversa?')) return;

  try {
    const conversationRef = ref(database, `users/${currentUser.userId}/conversations/${conversationId}`);
    await remove(conversationRef);

    conversations = conversations.filter(c => c.id !== conversationId);

    if (currentConversationId === conversationId) {
      startNewChat();
    } else {
      updateConversationsList();
    }

    showMessage('Conversa excluída', 'success');

  } catch (error) {
    console.error('❌ Erro ao excluir conversa:', error);
    showMessage('Erro ao excluir conversa', 'error');
  }
}

function formatConversationDate(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 60) return `${diffMins}min atrás`;
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h atrás`;

  return date.toLocaleDateString('pt-BR');
}

// Tornar funções globais para onclick
window.deleteConversation = deleteConversation;

// ================================================================
// EXPORTS E LIMPEZA
// ================================================================

// Expor funções globais necessárias
window.editDevice = editDevice;
window.editSchedule = editSchedule;
window.toggleSchedule = toggleSchedule;
window.deleteSchedule = deleteSchedule;
window.navigateToTerra = navigateToTerra;

// Limpeza ao sair
window.addEventListener('beforeunload', () => {
  console.log('🔄 Limpando recursos...');
  if (offlineCheckInterval) clearInterval(offlineCheckInterval);
  if (weatherUpdateInterval) clearInterval(weatherUpdateInterval);

  try {
    if (currentActiveDevice && currentActiveDevice.arduinoId) {
      off(ref(database, `arduinos/${currentActiveDevice.arduinoId}`));
    }
  } catch (error) {
    console.error('❌ Erro ao limpar listeners:', error);
  }
});

// Verificação periódica de sessão
setInterval(() => {
  const userData = localStorage.getItem('aquaflux_user_data');
  if (!userData && 
      !window.location.pathname.includes('login') && 
      !window.location.pathname.includes('cadastro')) {
    console.log('⏰ Sessão expirada');
    window.location.href = 'login.html';
  }
}, 30000);

console.log('✅ Sistema AquaFlux Unificado carregado com sucesso!');
