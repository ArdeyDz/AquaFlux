import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, onValue, off, update } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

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

// Estado global
let currentUser = null;
let userDevices = [];
let currentActiveDevice = null;

// Inicialização quando o DOM estiver carregado
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Dashboard carregando...');
  
  await initializeUser();
  await loadUserDevices();
  initializeEventListeners();
  updateWelcomeMessage();
  
  // Dados meteorológicos simulados para exemplo
  useSimulatedWeatherData();
});

// Inicialização do usuário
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

// Carregar dispositivos do usuário
async function loadUserDevices() {
  console.log('Carregando dispositivos do usuário...');
  
  try {
    const userRef = ref(database, `users/${currentUser.userId}/devices`);
    const snapshot = await get(userRef);
    
    userDevices = [];
    
    if (snapshot.exists()) {
      const devices = snapshot.val();
      Object.keys(devices).forEach(key => {
        userDevices.push({
          id: key,
          ...devices[key]
        });
      });
    }
    
    console.log('Dispositivos do usuário:', userDevices);
    
    // Se houver dispositivos, selecionar o primeiro como ativo
    if (userDevices.length > 0) {
      currentActiveDevice = userDevices[0];
      initializeArduinoListener();
      updateSystemStatus();
    } else {
      updateSystemStatusNoDevice();
    }
    
  } catch (error) {
    console.error('Erro ao carregar dispositivos:', error);
    showMessage('Erro ao carregar dispositivos: ' + error.message, 'error');
  }
}

// Inicializar listener do Arduino ativo
function initializeArduinoListener() {
  if (!currentActiveDevice || !currentActiveDevice.arduinoId) {
    console.log('Nenhum dispositivo ativo para monitorar');
    return;
  }
  
  console.log('Iniciando monitoramento do Arduino:', currentActiveDevice.arduinoId);
  
  // Listener para status do Arduino
  const arduinoRef = ref(database, `arduinos/${currentActiveDevice.arduinoId}`);
  onValue(arduinoRef, (snapshot) => {
    const data = snapshot.val();
    console.log('Dados do Arduino recebidos:', data);
    
    if (data) {
      updateSystemStatus(data);
      updateRelayUI(data.state || false);
    } else {
      updateSystemStatusOffline();
    }
  }, (error) => {
    console.error('Erro ao escutar Arduino:', error);
    updateSystemStatusOffline();
  });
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
  
  let message = `${greeting}, ${firstName}!`;
  
  if (userDevices.length === 0) {
    message += ' Configure um dispositivo Arduino para começar a usar o sistema.';
  } else {
    message += ' Sistema de irrigação pronto para uso.';
  }
  
  welcomeElement.textContent = message;
}

// Dados meteorológicos simulados
function useSimulatedWeatherData() {
  const conditions = [
    { icon: '☀️', desc: 'Ensolarado', rain: 5 },
    { icon: '⛅', desc: 'Parcialmente nublado', rain: 15 },
    { icon: '☁️', desc: 'Nublado', rain: 35 }
  ];
  
  const randomCondition = conditions[Math.floor(Math.random() * conditions.length)];
  const baseTemp = 18 + Math.random() * 15; // 18-33°C
  
  const weatherData = {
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
  
  updateWeatherDisplay(weatherData);
  updateForecastDisplay(weatherData);
  updateLocationDisplay("São Paulo, BR");
}

// Atualizar displays meteorológicos
function updateWeatherDisplay(weatherData) {
  document.getElementById('temperature').textContent = `${weatherData.main.temp}°C`;
  document.getElementById('humidity').textContent = `${weatherData.main.humidity}%`;
  document.getElementById('pressure').textContent = `${weatherData.main.pressure} hPa`;
  document.getElementById('windSpeed').textContent = `${Math.round(weatherData.wind.speed * 3.6)} km/h`;
}

function updateForecastDisplay(weatherData) {
  document.getElementById('weatherIcon').textContent = weatherData.weather[0].icon;
  document.getElementById('weatherDescription').textContent = weatherData.weather[0].description;
  document.getElementById('rainChance').textContent = `Chuva: ${weatherData.forecast.rainChance}%`;
  document.getElementById('maxTemp').textContent = `${weatherData.main.temp_max}°`;
  document.getElementById('minTemp').textContent = `${weatherData.main.temp_min}°`;
}

function updateLocationDisplay(location) {
  const locationElement = document.getElementById('locationName');
  if (locationElement) {
    locationElement.textContent = location;
  }
}

// Inicializar event listeners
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

  // Botões do menu
  const pumpConfigBtn = document.getElementById('pumpConfigBtn');
  const userInfoBtn = document.getElementById('userInfoBtn');
  const chartsBtn = document.getElementById('chartsBtn');

  if (pumpConfigBtn) pumpConfigBtn.addEventListener('click', () => window.location.href = 'configBombas.html');
  if (userInfoBtn) userInfoBtn.addEventListener('click', () => window.location.href = 'infoUsuarios.html');
  if (chartsBtn) chartsBtn.addEventListener('click', () => window.location.href = 'dados.html');
}

// Controlar relé - FUNÇÃO PRINCIPAL ATUALIZADA
async function toggleRelay() {
  const relaySwitch = document.getElementById('relaySwitch');
  const newState = relaySwitch.checked;

  // Verificar se há dispositivo ativo
  if (!currentActiveDevice || !currentActiveDevice.arduinoId) {
    showMessage('Nenhum dispositivo Arduino configurado!', 'error');
    relaySwitch.checked = false;
    return;
  }

  console.log('Alterando estado do Arduino', currentActiveDevice.arduinoId, 'para:', newState);

  // Desabilitar o switch temporariamente
  relaySwitch.disabled = true;

  try {
    // Atualizar estado no banco de dados do Arduino
    const arduinoRef = ref(database, `arduinos/${currentActiveDevice.arduinoId}`);
    await update(arduinoRef, {
      state: newState,
      lastControlled: new Date().toISOString(),
      controlledBy: currentUser.userId
    });

    console.log('Estado do Arduino atualizado:', newState);
    
    // Mostrar mensagem de sucesso
    showMessage(
      `${currentActiveDevice.name} ${newState ? 'LIGADO' : 'DESLIGADO'} com sucesso!`, 
      'success'
    );
    
  } catch (error) {
    console.error('Erro ao controlar Arduino:', error);
    showMessage('Erro ao alterar estado do sistema!', 'error');
    
    // Reverter o switch em caso de erro
    relaySwitch.checked = !newState;
  } finally {
    // Reabilitar o switch
    relaySwitch.disabled = false;
  }
}

// Atualizar status do sistema com dispositivo ativo
function updateSystemStatus(arduinoData = null) {
  const statusElement = document.getElementById('espStatus');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeenElement = document.getElementById('lastSeen');

  if (!statusElement || !statusDot || !statusText || !lastSeenElement) return;

  if (!currentActiveDevice) {
    updateSystemStatusNoDevice();
    return;
  }

  if (arduinoData && arduinoData.online) {
    statusDot.className = 'status-dot online';
    statusText.textContent = `${currentActiveDevice.name} Online`;
    lastSeenElement.textContent = 'Conectado agora';
  } else {
    statusDot.className = 'status-dot offline';
    statusText.textContent = `${currentActiveDevice.name} Offline`;
    if (arduinoData && arduinoData.lastSeen) {
      const lastSeen = new Date(arduinoData.lastSeen);
      lastSeenElement.textContent = `Última conexão: ${formatDateTime(lastSeen)}`;
    } else {
      lastSeenElement.textContent = 'Aguardando primeira conexão...';
    }
  }
}

// Atualizar status quando não há dispositivos
function updateSystemStatusNoDevice() {
  const statusElement = document.getElementById('espStatus');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeenElement = document.getElementById('lastSeen');

  if (!statusElement || !statusDot || !statusText || !lastSeenElement) return;

  statusDot.className = 'status-dot offline';
  statusText.textContent = 'Nenhum dispositivo configurado';
  lastSeenElement.textContent = 'Configure um dispositivo Arduino para começar';

  // Desabilitar o switch quando não há dispositivos
  const relaySwitch = document.getElementById('relaySwitch');
  if (relaySwitch) {
    relaySwitch.disabled = true;
    relaySwitch.checked = false;
  }
  
  updateRelayUI(false);
}

// Atualizar status offline
function updateSystemStatusOffline() {
  const statusElement = document.getElementById('espStatus');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('espStatusText');
  const lastSeenElement = document.getElementById('lastSeen');

  if (!statusElement || !statusDot || !statusText || !lastSeenElement) return;

  if (currentActiveDevice) {
    statusDot.className = 'status-dot offline';
    statusText.textContent = `${currentActiveDevice.name} Offline`;
    lastSeenElement.textContent = 'Dispositivo desconectado';
  } else {
    updateSystemStatusNoDevice();
  }
}

// Atualizar UI do relé
function updateRelayUI(relayState) {
  const relaySwitch = document.getElementById('relaySwitch');
  const relayStatus = document.getElementById('relayStatus');

  if (!relaySwitch || !relayStatus) return;

  console.log('Atualizando UI do relé:', relayState);

  // Atualizar apenas se o estado for diferente para evitar loop
  if (relaySwitch.checked !== relayState) {
    relaySwitch.checked = relayState;
  }
  
  // Habilitar switch apenas se houver dispositivo ativo
  if (currentActiveDevice && currentActiveDevice.arduinoId) {
    relaySwitch.disabled = false;
  } else {
    relaySwitch.disabled = true;
  }
  
  if (relayState) {
    relayStatus.textContent = 'LIGADO';
    relayStatus.className = 'status-text on';
  } else {
    relayStatus.textContent = 'DESLIGADO';
    relayStatus.className = 'status-text off';
  }
}

// Logout
function logout() {
  console.log('Fazendo logout...');
  
  // Limpar dados do localStorage
  localStorage.removeItem('aquaflux_user_data');
  
  // Limpar variáveis globais
  currentUser = null;
  userDevices = [];
  currentActiveDevice = null;
  
  // Limpar listeners do Firebase
  try {
    if (currentActiveDevice && currentActiveDevice.arduinoId) {
      off(ref(database, `arduinos/${currentActiveDevice.arduinoId}`));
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
  if (!msgContainer) {
    console.log(`Mensagem (${type}):`, text);
    return;
  }
  
  const messageElement = document.createElement('div');
  messageElement.className = `message ${type}`;
  messageElement.textContent = text;
  
  msgContainer.appendChild(messageElement);
  
  setTimeout(() => {
    if (messageElement.parentNode) {
      messageElement.parentNode.removeChild(messageElement);
    }
  }, 4000);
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
    if (currentActiveDevice && currentActiveDevice.arduinoId) {
      off(ref(database, `arduinos/${currentActiveDevice.arduinoId}`));
    }
  } catch (error) {
    console.error('Erro ao limpar listeners:', error);
  }
});
// Botão Terra IA
const terraBtn = document.getElementById('terraBtn');
if (terraBtn) terraBtn.addEventListener('click', () => window.location.href = 'terra.html');
