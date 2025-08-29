import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, onValue, off, push } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

// Configuração do Firebase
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

// Estado global da aplicação
let currentUser = null;
let espStatus = 'offline';
let relayState = false;
let lastUpdate = null;
let weatherData = null;
let userLocation = null;

// Inicialização quando o DOM estiver carregado
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Dashboard carregando...');
  
  await initializeUser();
  await getUserLocation();
  await getWeatherData();
  initializeFirebaseListeners();
  initializeEventListeners();
  updateWelcomeMessage();
});

// Inicialização e verificação do usuário
async function initializeUser() {
  const userData = localStorage.getItem('aquaflux_user_data');
  
  if (!userData) {
    redirectToLogin();
    return;
  }

  try {
    currentUser = JSON.parse(userData);
    
    if (!validateUser(currentUser)) {
      throw new Error('Dados de usuário inválidos');
    }

    // Verificar se usuário ainda existe no Firebase
    const userRef = ref(database, 'users/' + currentUser.userId);
    const userSnapshot = await get(userRef);
    
    if (!userSnapshot.exists() || !userSnapshot.val().ativo) {
      throw new Error('Usuário não encontrado ou inativo');
    }

    updateUserInterface();
    
  } catch (error) {
    console.error('Erro na verificação do usuário:', error);
    localStorage.removeItem('aquaflux_user_data');
    redirectToLogin();
  }
}

// Validação dos dados do usuário
function validateUser(user) {
  return user && 
         user.nome && 
         user.email && 
         user.isLoggedIn && 
         user.userId;
}

// Atualizar interface com dados do usuário
function updateUserInterface() {
  const userNameElement = document.getElementById('userName');
  const userEmailElement = document.getElementById('userEmail');
  
  if (userNameElement) userNameElement.textContent = currentUser.nome;
  if (userEmailElement) userEmailElement.textContent = currentUser.email;
}

// Mensagem de boas-vindas personalizada
function updateWelcomeMessage() {
  const welcomeElement = document.getElementById('welcomeMessage');
  if (!welcomeElement || !currentUser) return;
  
  const currentHour = new Date().getHours();
  let greeting;
  
  if (currentHour < 12) greeting = 'Bom dia';
  else if (currentHour < 18) greeting = 'Boa tarde';
  else greeting = 'Boa noite';
  
  const firstName = currentUser.nome.split(' ')[0];
  welcomeElement.textContent = `${greeting}, ${firstName}! Obrigado por retornar ao sistema.`;
}

// Obter localização do usuário
async function getUserLocation() {
  if (!navigator.geolocation) {
    updateLocationDisplay('Localização não disponível');
    return;
  }

  try {
    const position = await getCurrentPosition();
    userLocation = {
      lat: position.coords.latitude,
      lon: position.coords.longitude
    };
    
    // Obter nome da cidade usando reverse geocoding
    await getCityName();
    
  } catch (error) {
    console.error('Erro ao obter localização:', error);
    updateLocationDisplay('Localização não permitida');
  }
}

// Promise wrapper para geolocalização
function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 600000 // 10 minutos
    });
  });
}

// Obter nome da cidade
async function getCityName() {
  if (!userLocation) return;
  
  try {
    const response = await fetch(
      `https://api.openweathermap.org/geo/1.0/reverse?lat=${userLocation.lat}&lon=${userLocation.lon}&limit=1&appid=YOUR_API_KEY`
    );
    
    if (response.ok) {
      const data = await response.json();
      if (data.length > 0) {
        const cityName = `${data[0].name}, ${data[0].country}`;
        updateLocationDisplay(cityName);
      }
    }
  } catch (error) {
    console.error('Erro ao obter nome da cidade:', error);
    updateLocationDisplay(`${userLocation.lat.toFixed(2)}, ${userLocation.lon.toFixed(2)}`);
  }
}

// Obter dados meteorológicos e previsão
async function getWeatherData() {
  if (!userLocation) return;
  
  try {
    // API gratuita OpenWeatherMap (requer chave API)
    const API_KEY = 'demo_key'; // Substitua por sua chave real
    const currentWeatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${userLocation.lat}&lon=${userLocation.lon}&appid=${API_KEY}&units=metric&lang=pt_br`;
    const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${userLocation.lat}&lon=${userLocation.lon}&appid=${API_KEY}&units=metric&lang=pt_br`;
    
    // Como a API pode não estar disponível, vamos simular dados
    useSimulatedWeatherData();
    
    // Código para API real (descomente quando tiver a chave):
    /*
    const [weatherResponse, forecastResponse] = await Promise.all([
      fetch(currentWeatherUrl),
      fetch(forecastUrl)
    ]);
    
    if (weatherResponse.ok && forecastResponse.ok) {
      weatherData = await weatherResponse.json();
      const forecastData = await forecastResponse.json();
      updateWeatherDisplay();
      updateForecastDisplay(forecastData);
    } else {
      useSimulatedWeatherData();
    }
    */
    
  } catch (error) {
    console.error('Erro ao obter dados meteorológicos:', error);
    useSimulatedWeatherData();
  }
}

// Usar dados meteorológicos simulados realistas
function useSimulatedWeatherData() {
  const conditions = [
    { icon: '☀️', desc: 'Ensolarado', rain: 5 },
    { icon: '⛅', desc: 'Parcialmente nublado', rain: 15 },
    { icon: '☁️', desc: 'Nublado', rain: 35 },
    { icon: '🌧️', desc: 'Chuva leve', rain: 70 },
    { icon: '⛈️', desc: 'Tempestade', rain: 85 }
  ];
  
  const randomCondition = conditions[Math.floor(Math.random() * conditions.length)];
  const baseTemp = 18 + Math.random() * 15; // 18-33°C
  
  weatherData = {
    main: {
      temp: Math.round(baseTemp),
      humidity: Math.round(40 + Math.random() * 40), // 40-80%
      pressure: Math.round(1005 + Math.random() * 20), // 1005-1025 hPa
      temp_max: Math.round(baseTemp + 2 + Math.random() * 5),
      temp_min: Math.round(baseTemp - 3 - Math.random() * 5)
    },
    wind: {
      speed: Math.round(Math.random() * 20) // 0-20 km/h
    },
    weather: [{
      icon: randomCondition.icon,
      description: randomCondition.desc
    }],
    forecast: {
      rainChance: randomCondition.rain
    }
  };
  
  updateWeatherDisplay();
  updateForecastDisplay();
}

// Atualizar display de previsão do tempo
function updateForecastDisplay() {
  if (!weatherData) return;
  
  document.getElementById('weatherIcon').textContent = weatherData.weather[0].icon;
  document.getElementById('weatherDescription').textContent = weatherData.weather[0].description;
  document.getElementById('rainChance').textContent = `Chuva: ${weatherData.forecast.rainChance}%`;
  document.getElementById('maxTemp').textContent = `${weatherData.main.temp_max}°`;
  document.getElementById('minTemp').textContent = `${weatherData.main.temp_min}°`;
}

// Atualizar display meteorológico
function updateWeatherDisplay() {
  if (!weatherData) return;
  
  document.getElementById('temperature').textContent = `${Math.round(weatherData.main.temp)}°C`;
  document.getElementById('humidity').textContent = `${weatherData.main.humidity}%`;
  document.getElementById('pressure').textContent = `${weatherData.main.pressure} hPa`;
  document.getElementById('windSpeed').textContent = `${Math.round(weatherData.wind.speed * 3.6)} km/h`;
}

// Atualizar display de localização
function updateLocationDisplay(location) {
  const locationElement = document.getElementById('locationName');
  if (locationElement) {
    locationElement.textContent = location;
  }
}

// Inicializar listeners do Firebase
function initializeFirebaseListeners() {
  if (!currentUser) return;
  
  // Listener para status do ESP específico do usuário
  const espStatusRef = ref(database, `esp_devices/${currentUser.userId}/status`);
  onValue(espStatusRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
      espStatus = data.online ? 'online' : 'offline';
      lastUpdate = data.lastSeen ? new Date(data.lastSeen) : null;
      updateESPStatus();
    }
  }, (error) => {
    console.error('Erro ao escutar status ESP:', error);
  });

  // Listener para estado do relé específico do usuário
  const relayRef = ref(database, `esp_devices/${currentUser.userId}/relay`);
  onValue(relayRef, (snapshot) => {
    const data = snapshot.val();
    if (data !== null && data.state !== undefined) {
      relayState = data.state;
      updateRelayUI();
    }
  }, (error) => {
    console.error('Erro ao escutar relé:', error);
  });
}

// Inicializar event listeners dos elementos da interface
function initializeEventListeners() {
  // Controle do relé
  const relaySwitch = document.getElementById('relaySwitch');
  if (relaySwitch) {
    relaySwitch.addEventListener('change', toggleRelay);
  }

  // Botão de logout
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logout);
  }

  // Botões do menu - navegação para páginas separadas
  const pumpConfigBtn = document.getElementById('pumpConfigBtn');
  const userInfoBtn = document.getElementById('userInfoBtn');
  const chartsBtn = document.getElementById('chartsBtn');

  if (pumpConfigBtn) pumpConfigBtn.addEventListener('click', () => window.location.href = 'configBombas.html');
  if (userInfoBtn) userInfoBtn.addEventListener('click', () => window.location.href = 'infoUsuarios.html');
  if (chartsBtn) chartsBtn.addEventListener('click', () => window.location.href = 'dados.html');

  // Fechar modal ao clicar fora
  const modalOverlay = document.getElementById('modalOverlay');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) {
        closePanel();
      }
    });
  }

  // Atualizar dados meteorológicos a cada 30 minutos
  setInterval(getWeatherData, 30 * 60 * 1000);
}

// Alternar estado do relé
async function toggleRelay() {
  const relaySwitch = document.getElementById('relaySwitch');
  const newState = relaySwitch.checked;

  console.log('Alterando estado do relé para:', newState);

  try {
    // Atualizar no Firebase para o ESP específico do usuário
    await set(ref(database, `esp_devices/${currentUser.userId}/relay`), {
      state: newState,
      timestamp: Date.now(),
      changedBy: currentUser.email
    });

    // Registrar ação no histórico
    await logAction('relay_toggle', { newState, timestamp: Date.now() });

    showMessage('Sistema ' + (newState ? 'ligado' : 'desligado') + ' com sucesso!', 'success');
    
  } catch (error) {
    console.error('Erro ao controlar relé:', error);
    showMessage('Erro ao alterar estado do sistema!', 'error');
    
    // Reverter o switch em caso de erro
    relaySwitch.checked = !newState;
  }
}

// Registrar ação no histórico do usuário
async function logAction(action, data) {
  try {
    const logRef = ref(database, `users/${currentUser.userId}/activity_log`);
    await push(logRef, {
      action,
      data,
      timestamp: Date.now(),
      date: new Date().toISOString()
    });
  } catch (error) {
    console.error('Erro ao registrar ação:', error);
  }
}

// Atualizar status do ESP
function updateESPStatus() {
  const statusElement = document.getElementById('espStatus');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeenElement = document.getElementById('lastSeen');

  if (!statusElement || !statusDot || !statusText || !lastSeenElement) return;

  console.log('Atualizando status ESP:', espStatus);

  if (espStatus === 'online') {
    statusDot.className = 'status-dot online';
    statusText.textContent = 'ESP8266 Online';
    lastSeenElement.textContent = 'Conectado agora';
  } else {
    statusDot.className = 'status-dot offline';
    statusText.textContent = 'ESP8266 Offline';
    if (lastUpdate) {
      lastSeenElement.textContent = `Última conexão: ${formatDateTime(lastUpdate)}`;
    } else {
      lastSeenElement.textContent = 'Aguardando primeira conexão...';
    }
  }
}

// Atualizar UI do relé
function updateRelayUI() {
  const relaySwitch = document.getElementById('relaySwitch');
  const relayStatus = document.getElementById('relayStatus');

  if (!relaySwitch || !relayStatus) return;

  console.log('Atualizando UI do relé:', relayState);

  relaySwitch.checked = relayState;
  
  if (relayState) {
    relayStatus.textContent = 'LIGADO';
    relayStatus.className = 'status-text on';
  } else {
    relayStatus.textContent = 'DESLIGADO';
    relayStatus.className = 'status-text off';
  }
}

// Abrir painel modal
function openPanel(panelType) {
  const modalOverlay = document.getElementById('modalOverlay');
  const modalContent = document.getElementById('modalContent');
  
  if (!modalOverlay || !modalContent) return;

  let content = '';
  
  switch (panelType) {
    case 'pumpConfig':
      content = getPumpConfigPanel();
      break;
    case 'userInfo':
      content = getUserInfoPanel();
      break;
    case 'charts':
      content = getChartsPanel();
      break;
    default:
      return;
  }
  
  modalContent.innerHTML = content;
  modalOverlay.classList.add('active');
  
  // Adicionar event listeners específicos do painel
  addPanelEventListeners(panelType);
}

// Fechar painel modal
function closePanel() {
  const modalOverlay = document.getElementById('modalOverlay');
  if (modalOverlay) {
    modalOverlay.classList.remove('active');
  }
}

// Conteúdo do painel de configuração de bombas
function getPumpConfigPanel() {
  return `
    <div class="panel-header">
      <h2>⚙️ Configuração de Bombas</h2>
      <button class="close-btn" onclick="closePanel()">✖</button>
    </div>
    <div class="panel-content">
      <div class="config-section">
        <h3>Configurações Básicas</h3>
        <div class="form-group">
          <label>Nome do Dispositivo:</label>
          <input type="text" id="deviceName" placeholder="ESP8266 - Jardim">
        </div>
        <div class="form-group">
          <label>Tempo de Irrigação (minutos):</label>
          <input type="number" id="irrigationTime" min="1" max="60" value="10">
        </div>
        <div class="form-group">
          <label>Intervalo entre Irrigações (horas):</label>
          <input type="number" id="irrigationInterval" min="1" max="24" value="6">
        </div>
      </div>
      
      <div class="config-section">
        <h3>Agendamentos</h3>
        <div class="schedule-list" id="scheduleList">
          <div class="schedule-item-config">
            <span>06:00 - Irrigação matinal</span>
            <button class="btn-edit">Editar</button>
          </div>
          <div class="schedule-item-config">
            <span>18:00 - Irrigação noturna</span>
            <button class="btn-edit">Editar</button>
          </div>
        </div>
        <button class="btn btn-primary" id="addSchedule">Adicionar Agendamento</button>
      </div>
      
      <div class="config-actions">
        <button class="btn btn-primary" id="saveConfig">Salvar Configurações</button>
        <button class="btn btn-secondary" onclick="closePanel()">Cancelar</button>
      </div>
    </div>
  `;
}

// Conteúdo do painel de informações do usuário
function getUserInfoPanel() {
  return `
    <div class="panel-header">
      <h2>👤 Informações do Usuário</h2>
      <button class="close-btn" onclick="closePanel()">✖</button>
    </div>
    <div class="panel-content">
      <div class="user-profile">
        <div class="profile-avatar">
          <div class="avatar-circle">
            ${currentUser.nome.charAt(0).toUpperCase()}
          </div>
        </div>
        
        <div class="profile-info">
          <div class="form-group">
            <label>Nome Completo:</label>
            <input type="text" id="fullName" value="${currentUser.nome}" readonly>
          </div>
          
          <div class="form-group">
            <label>Email:</label>
            <input type="email" id="userEmailEdit" value="${currentUser.email}" readonly>
          </div>
          
          <div class="form-group">
            <label>Data de Cadastro:</label>
            <input type="text" value="${formatDate(new Date())}" readonly>
          </div>
          
          <div class="form-group">
            <label>Status da Conta:</label>
            <span class="status-badge active">Ativa</span>
          </div>
        </div>
      </div>
      
      <div class="device-info">
        <h3>Dispositivos Conectados</h3>
        <div class="device-card">
          <div class="device-icon">📡</div>
          <div class="device-details">
            <h4>ESP8266 Principal</h4>
            <p>Status: <span class="${espStatus}">${espStatus === 'online' ? 'Online' : 'Offline'}</span></p>
            <p>Última atualização: ${lastUpdate ? formatDateTime(lastUpdate) : 'Nunca'}</p>
          </div>
        </div>
      </div>
      
      <div class="panel-actions">
        <button class="btn btn-secondary" onclick="closePanel()">Fechar</button>
      </div>
    </div>
  `;
}

// Conteúdo do painel de gráficos e dados
function getChartsPanel() {
  return `
    <div class="panel-header">
      <h2>📈 Gráficos e Dados</h2>
      <button class="close-btn" onclick="closePanel()">✖</button>
    </div>
    <div class="panel-content">
      <div class="stats-overview">
        <div class="stat-card">
          <h4>Hoje</h4>
          <div class="stat-value">12</div>
          <div class="stat-label">Ativações</div>
        </div>
        <div class="stat-card">
          <h4>Esta Semana</h4>
          <div class="stat-value">84</div>
          <div class="stat-label">Ativações</div>
        </div>
        <div class="stat-card">
          <h4>Este Mês</h4>
          <div class="stat-value">342</div>
          <div class="stat-label">Ativações</div>
        </div>
        <div class="stat-card">
          <h4>Tempo Total</h4>
          <div class="stat-value">28h</div>
          <div class="stat-label">Irrigação</div>
        </div>
      </div>
      
      <div class="chart-container">
        <h3>Histórico de Ativações (Últimos 7 dias)</h3>
        <div class="simple-chart" id="activationsChart">
          <div class="chart-bar" style="height: 60%"><span>Seg</span></div>
          <div class="chart-bar" style="height: 80%"><span>Ter</span></div>
          <div class="chart-bar" style="height: 45%"><span>Qua</span></div>
          <div class="chart-bar" style="height: 90%"><span>Qui</span></div>
          <div class="chart-bar" style="height: 70%"><span>Sex</span></div>
          <div class="chart-bar" style="height: 55%"><span>Sáb</span></div>
          <div class="chart-bar" style="height: 85%"><span>Dom</span></div>
        </div>
      </div>
      
      <div class="activity-log">
        <h3>Atividades Recentes</h3>
        <div class="log-item">
          <div class="log-time">Hoje, 14:30</div>
          <div class="log-action">Sistema ligado manualmente</div>
        </div>
        <div class="log-item">
          <div class="log-time">Hoje, 06:00</div>
          <div class="log-action">Irrigação automática - 10 min</div>
        </div>
        <div class="log-item">
          <div class="log-time">Ontem, 18:00</div>
          <div class="log-action">Irrigação automática - 10 min</div>
        </div>
      </div>
      
      <div class="panel-actions">
        <button class="btn btn-primary" id="exportData">Exportar Dados</button>
        <button class="btn btn-secondary" onclick="closePanel()">Fechar</button>
      </div>
    </div>
  `;
}

// Adicionar event listeners específicos dos painéis
function addPanelEventListeners(panelType) {
  switch (panelType) {
    case 'pumpConfig':
      const saveConfigBtn = document.getElementById('saveConfig');
      if (saveConfigBtn) {
        saveConfigBtn.addEventListener('click', saveConfiguration);
      }
      break;
      
    case 'charts':
      const exportDataBtn = document.getElementById('exportData');
      if (exportDataBtn) {
        exportDataBtn.addEventListener('click', exportUserData);
      }
      break;
  }
}

// Salvar configurações
async function saveConfiguration() {
  try {
    const config = {
      deviceName: document.getElementById('deviceName').value,
      irrigationTime: parseInt(document.getElementById('irrigationTime').value),
      irrigationInterval: parseInt(document.getElementById('irrigationInterval').value),
      timestamp: Date.now()
    };
    
    await set(ref(database, `esp_devices/${currentUser.userId}/config`), config);
    
    showMessage('Configurações salvas com sucesso!', 'success');
    closePanel();
    
  } catch (error) {
    console.error('Erro ao salvar configurações:', error);
    showMessage('Erro ao salvar configurações!', 'error');
  }
}

// Exportar dados do usuário
function exportUserData() {
  const data = {
    user: currentUser,
    exportDate: new Date().toISOString(),
    weather: weatherData,
    systemStatus: {
      espStatus,
      relayState,
      lastUpdate
    }
  };
  
  const dataStr = JSON.stringify(data, null, 2);
  const dataBlob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(dataBlob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = `aquaflux_data_${currentUser.userId}_${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
  showMessage('Dados exportados com sucesso!', 'success');
}

// Logout
function logout() {
  console.log('Fazendo logout...');
  
  // Limpar dados do localStorage
  localStorage.removeItem('aquaflux_user_data');
  
  // Limpar variáveis globais
  currentUser = null;
  
  // Limpar listeners do Firebase
  try {
    if (currentUser) {
      off(ref(database, `esp_devices/${currentUser.userId}/status`));
      off(ref(database, `esp_devices/${currentUser.userId}/relay`));
    }
  } catch (error) {
    console.error('Erro ao limpar listeners:', error);
  }
  
  // Redirecionar para login
  redirectToLogin();
}

// Redirecionar para login
function redirectToLogin() {
  window.location.href = 'login.html';
}

// Mostrar mensagem
function showMessage(text, type) {
  const msgContainer = document.getElementById('messageContainer');
  if (!msgContainer) return;
  
  const messageElement = document.createElement('div');
  messageElement.className = `message ${type}`;
  messageElement.textContent = text;
  
  msgContainer.appendChild(messageElement);
  
  setTimeout(() => {
    if (messageElement.parentNode) {
      messageElement.parentNode.removeChild(messageElement);
    }
  }, 5000);
}

// Formatar data e hora
function formatDateTime(date) {
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// Formatar apenas data
function formatDate(date) {
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

// Verificação periódica de sessão
setInterval(() => {
  const userData = localStorage.getItem('aquaflux_user_data');
  if (!userData) {
    console.log('Sessão expirada, redirecionando...');
    redirectToLogin();
  }
}, 60000); // 1 minuto

// Limpeza ao sair da página
window.addEventListener('beforeunload', () => {
  try {
    if (currentUser) {
      off(ref(database, `esp_devices/${currentUser.userId}/status`));
      off(ref(database, `esp_devices/${currentUser.userId}/relay`));
    }
  } catch (error) {
    console.error('Erro ao limpar listeners:', error);
  }
});

// Expor função closePanel globalmente para uso nos botões
window.closePanel = closePanel;