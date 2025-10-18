import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, onValue, off, update } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

// Configuração do Firebase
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
const database = getDatabase(app);

// CONFIGURAÇÃO DA API METEOROLÓGICA
const WEATHER_API_KEY = "9b42ae1214844b3598006acf013a176d";

// Estado global da aplicação
let currentUser = null;
let userDevices = [];
let currentActiveDevice = null;
let weatherData = null;
let userLocation = null;
let userAddress = null;

// Cache para melhor performance
let weatherCache = null;
let weatherCacheTime = 0;
const WEATHER_CACHE_DURATION = 10 * 60 * 1000; // 10 minutos

// Timers para controle de performance
let offlineCheckInterval = null;
let weatherUpdateInterval = null;

// Variáveis para detecção inteligente de offline
let lastKnownUptime = null;
let lastKnownLastSeen = null;
let stagnantCount = 0;

// ============= INICIALIZAÇÃO =============

document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Dashboard carregando - Modo Alta Performance...');
    
    try {
        await initializeUser();
    
    // Verificar perfil incompleto
    if (shouldShowIncompleteNotification()) {
        await checkIncompleteProfile();
    }

    await Promise.all([
            loadUserDevices(),
            loadUserAddress()
        ]);
        
        await getWeatherData();
        initializeEventListeners();
        updateWelcomeMessage();
        startOfflineDetection();
        
        console.log('✅ Dashboard carregado com sucesso!');
    } catch (error) {
        console.error('❌ Erro na inicialização:', error);
        showMessage('Erro na inicialização do sistema', 'error');
    }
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

        // Verificar se usuário ainda existe no Firebase
        const userRef = ref(database, `users/${currentUser.userId}`);
        const userSnapshot = await get(userRef);
        
        if (!userSnapshot.exists() || !userSnapshot.val().ativo) {
            throw new Error('Usuário não encontrado ou inativo');
        }

        updateUserInterface();
        console.log('✅ Usuário autenticado:', currentUser.email);
    } catch (error) {
        console.error('❌ Erro na verificação do usuário:', error);
        localStorage.removeItem('aquaflux_user_data');
        redirectToLogin();
    }
}

// Validação dos dados do usuário
function validateUser(user) {
    return user && user.nome && user.email && user.isLoggedIn && user.userId;
}

// Atualizar interface com dados do usuário
function updateUserInterface() {
    const userNameElement = document.getElementById('userName');
    const userEmailElement = document.getElementById('userEmail');
    
    if (userNameElement) {
        userNameElement.textContent = currentUser.nomeExibicao || currentUser.nome;
    }
    
    if (userEmailElement) {
        userEmailElement.textContent = currentUser.email;
    }
}

// ============= VERIFICAÇÃO DE CADASTRO INCOMPLETO =============

async function checkIncompleteProfile() {
    console.log('Verificando completude do perfil...');
    
    try {
        const userRef = ref(database, `users/${currentUser.userId}`);
        const snapshot = await get(userRef);
        
        if (snapshot.exists()) {
            const userData = snapshot.val();
            const missingFields = [];
            
            // Verificar campos obrigatórios
            if (!userData.dataNascimento) missingFields.push('Data de Nascimento');
            if (!userData.genero) missingFields.push('Gênero');
            if (!userData.telefone) missingFields.push('Telefone');
            if (!userData.endereco?.rua) missingFields.push('Endereço (Rua)');
            if (!userData.endereco?.cidade) missingFields.push('Cidade');
            if (!userData.endereco?.estado) missingFields.push('Estado');
            if (!userData.endereco?.cep) missingFields.push('CEP');
            
            if (missingFields.length > 0) {
                console.log('Campos incompletos encontrados:', missingFields);
                showIncompleteProfileNotification(missingFields);
            } else {
                console.log('✅ Perfil completo!');
            }
        }
    } catch (error) {
        console.error('Erro ao verificar perfil:', error);
    }
}

function showIncompleteProfileNotification(missingFields) {
    const notificationsSection = document.querySelector('.notifications-section');
    
    if (!notificationsSection) {
        console.warn('Seção de notificações não encontrada');
        return;
    }
    
    // Verificar se já existe notificação de perfil incompleto
    if (document.querySelector('.incomplete-profile-notification')) {
        return;
    }
    
    // Criar card de notificação
    const notificationCard = document.createElement('div');
    notificationCard.className = 'notification-card incomplete-profile-notification';
    notificationCard.style.background = 'linear-gradient(135deg, #fff3cd, #ffeaa7)';
    notificationCard.style.border = '2px solid #ffc107';
    notificationCard.style.marginBottom = '15px';
    
    notificationCard.innerHTML = `
        <div class="notification-header" style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
            <span style="font-size: 1.5rem;">⚠️</span>
            <h4 style="margin: 0; color: #856404; font-size: 1.1rem;">Cadastro Incompleto</h4>
        </div>
        <div class="notification-body">
            <p style="color: #856404; margin-bottom: 12px; font-weight: 500;">
                Complete seu cadastro para aproveitar todos os recursos do sistema.
            </p>
            <div style="background: rgba(255, 255, 255, 0.7); padding: 12px; border-radius: 8px; margin-bottom: 12px;">
                <p style="font-weight: 600; color: #856404; margin-bottom: 8px;">📋 Campos faltantes:</p>
                <ul style="list-style: none; padding-left: 0; margin: 0;">
                    ${missingFields.map(field => `
                        <li style="padding: 4px 0; color: #856404;">
                            <span style="margin-right: 8px;">•</span>${field}
                        </li>
                    `).join('')}
                </ul>
            </div>
            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                <button onclick="window.location.href='infoUsuarios.html'" class="btn-complete-profile">
                    ✏️ Completar Agora
                </button>
                <button onclick="dismissIncompleteNotification()" class="btn-dismiss-notification">
                    Lembrar Depois
                </button>
            </div>
        </div>
    `;
    
    // Inserir logo após o título da seção
    const sectionTitle = notificationsSection.querySelector('.section-title');
    if (sectionTitle && sectionTitle.nextSibling) {
        notificationsSection.insertBefore(notificationCard, sectionTitle.nextSibling);
    } else {
        notificationsSection.appendChild(notificationCard);
    }
}

window.dismissIncompleteNotification = function() {
    const notification = document.querySelector('.incomplete-profile-notification');
    if (notification) {
        notification.style.transition = 'all 0.3s ease';
        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';
        
        setTimeout(() => {
            notification.remove();
        }, 300);
        
        sessionStorage.setItem('dismissedIncompleteProfile', 'true');
    }
};

function shouldShowIncompleteNotification() {
    return !sessionStorage.getItem('dismissedIncompleteProfile');
}


// ============= CARREGAR ENDEREÇO =============

async function loadUserAddress() {
  console.log('📍 Carregando endereço do usuário...');
  
  try {
    const userRef = ref(database, `users/${currentUser.userId}`);
    const snapshot = await get(userRef);
    
    if (snapshot.exists()) {
      const userData = snapshot.val();
      userAddress = userData.endereco;
      
      if (userAddress && userAddress.cidade && userAddress.estado) {
        console.log('✅ Endereço encontrado:', `${userAddress.cidade}, ${userAddress.estado}`);
        return true;
      } else {
        console.log('⚠️ Endereço incompleto ou não encontrado');
        showAddressNotification();
        return false;
      }
    }
  } catch (error) {
    console.error('❌ Erro ao carregar endereço do usuário:', error);
    return false;
  }
}

function showAddressNotification() {
  // Evitar múltiplas notificações
  if (document.querySelector('.address-notification')) return;
  
  showMessage(
    'Complete seu endereço na seção de Informações do Usuário para obter dados meteorológicos precisos!', 
    'warning'
  );
  
  setTimeout(() => {
    const notification = document.createElement('div');
    notification.className = 'address-notification';
    notification.innerHTML = `
      <div class="notification-content">
        <span>📍 Complete seu endereço para dados meteorológicos precisos</span>
        <button onclick="window.location.href='infoUsuarios.html'" class="btn-complete-address">
          Completar Agora
        </button>
        <button onclick="this.parentElement.parentElement.remove()" class="btn-close-notification">
          ✕
        </button>
      </div>
    `;
    
    document.body.appendChild(notification);
  }, 1000);
}

// ============= GERENCIAMENTO DE DISPOSITIVOS =============

async function loadUserDevices() {
    console.log('📱 Carregando dispositivos do usuário...');
    
    try {
        const arduinosRef = ref(database, 'arduinos');
        const snapshot = await get(arduinosRef);
        
        if (!snapshot.exists()) {
            console.log('⚠️ Nenhum dispositivo encontrado no sistema');
            updateDevicesList([]);
            return;
        }

        const allDevices = snapshot.val();
        userDevices = Object.values(allDevices).filter(device => 
            device.userId === currentUser.userId
        );

        console.log(`✅ ${userDevices.length} dispositivo(s) encontrado(s)`);
        updateDevicesList(userDevices);
        
        if (userDevices.length > 0 && !currentActiveDevice) {
            selectDevice(userDevices[0].id);
        }
    } catch (error) {
        console.error('❌ Erro ao carregar dispositivos:', error);
        showMessage('Erro ao carregar dispositivos', 'error');
    }
}

function updateDevicesList(devices) {
    const devicesList = document.getElementById('devicesList');
    const noDevicesMessage = document.getElementById('noDevicesMessage');
    
    if (!devicesList) return;

    devicesList.innerHTML = '';

    if (devices.length === 0) {
        if (noDevicesMessage) {
            noDevicesMessage.style.display = 'block';
        }
        return;
    }

    if (noDevicesMessage) {
        noDevicesMessage.style.display = 'none';
    }

    devices.forEach(device => {
        const deviceCard = createDeviceCard(device);
        devicesList.appendChild(deviceCard);
    });
}

function createDeviceCard(device) {
    const card = document.createElement('div');
    card.className = 'device-card';
    card.dataset.deviceId = device.id;
    
    const isOnline = device.online || false;
    const statusClass = isOnline ? 'online' : 'offline';
    const statusText = isOnline ? 'Online' : 'Offline';
    
    const deviceName = device.deviceName || device.id;
    
    card.innerHTML = `
        <div class="device-header">
            <h3 class="device-name">${deviceName}</h3>
            <span class="device-status ${statusClass}">${statusText}</span>
        </div>
        <div class="device-info">
            <p><strong>ID:</strong> ${device.id}</p>
            ${device.ip ? `<p><strong>IP:</strong> ${device.ip}</p>` : ''}
            ${device.rssi ? `<p><strong>Sinal:</strong> ${device.rssi} dBm</p>` : ''}
        </div>
        <div class="device-actions">
            <button class="btn-select" onclick="selectDevice('${device.id}')">
                Selecionar
            </button>
        </div>
    `;
    
    return card;
}

window.selectDevice = async function(deviceId) {
    console.log('🎯 Selecionando dispositivo:', deviceId);
    
    try {
        const deviceRef = ref(database, `arduinos/${deviceId}`);
        const snapshot = await get(deviceRef);
        
        if (!snapshot.exists()) {
            showMessage('Dispositivo não encontrado', 'error');
            return;
        }

        currentActiveDevice = snapshot.val();
        currentActiveDevice.id = deviceId;
        
        document.querySelectorAll('.device-card').forEach(card => {
            card.classList.remove('active');
        });
        
        const selectedCard = document.querySelector(`[data-device-id="${deviceId}"]`);
        if (selectedCard) {
            selectedCard.classList.add('active');
        }

        updateDeviceControls();
        startDeviceMonitoring(deviceId);
        
        console.log('✅ Dispositivo selecionado:', currentActiveDevice.deviceName || deviceId);
        showMessage(`Dispositivo ${currentActiveDevice.deviceName || deviceId} selecionado`, 'success');
    } catch (error) {
        console.error('❌ Erro ao selecionar dispositivo:', error);
        showMessage('Erro ao selecionar dispositivo', 'error');
    }
};

function updateDeviceControls() {
    const controlsSection = document.querySelector('.device-controls');
    
    if (!currentActiveDevice) {
        if (controlsSection) {
            controlsSection.style.display = 'none';
        }
        return;
    }
    
    if (controlsSection) {
        controlsSection.style.display = 'block';
    }

    const toggleSwitch = document.getElementById('deviceToggle');
    if (toggleSwitch) {
        toggleSwitch.checked = currentActiveDevice.state || false;
    }

    updateDeviceStatus();
}

function updateDeviceStatus() {
    const statusElement = document.getElementById('deviceStatus');
    const toggleSwitch = document.getElementById('deviceToggle');
    
    if (!currentActiveDevice) return;

    const isOnline = currentActiveDevice.online || false;
    const isActive = currentActiveDevice.state || false;

    if (statusElement) {
        if (!isOnline) {
            statusElement.textContent = '🔴 Offline';
            statusElement.className = 'status-badge offline';
        } else if (isActive) {
            statusElement.textContent = '💧 Irrigando';
            statusElement.className = 'status-badge active';
        } else {
            statusElement.textContent = '✅ Pronto';
            statusElement.className = 'status-badge ready';
        }
    }

    if (toggleSwitch) {
        toggleSwitch.disabled = !isOnline;
        toggleSwitch.checked = isActive;
    }
}

// ============= MONITORAMENTO DE DISPOSITIVOS =============

function startDeviceMonitoring(deviceId) {
    console.log('🔄 Iniciando monitoramento do dispositivo:', deviceId);
    
    stopDeviceMonitoring();
    
    const deviceRef = ref(database, `arduinos/${deviceId}`);
    
    onValue(deviceRef, (snapshot) => {
        if (snapshot.exists()) {
            const deviceData = snapshot.val();
            currentActiveDevice = { ...deviceData, id: deviceId };
            updateDeviceControls();
        }
    });
}

function stopDeviceMonitoring() {
    if (currentActiveDevice && currentActiveDevice.id) {
        const deviceRef = ref(database, `arduinos/${currentActiveDevice.id}`);
        off(deviceRef);
    }
}

// ============= CONTROLE DE DISPOSITIVOS =============

window.toggleDevice = async function() {
    if (!currentActiveDevice) {
        showMessage('Nenhum dispositivo selecionado', 'warning');
        return;
    }

    if (!currentActiveDevice.online) {
        showMessage('Dispositivo offline. Não é possível controlá-lo.', 'error');
        return;
    }

    const toggleSwitch = document.getElementById('deviceToggle');
    const newState = toggleSwitch ? toggleSwitch.checked : !currentActiveDevice.state;

    try {
        console.log('🎮 Alterando estado do dispositivo para:', newState);
        
        const deviceRef = ref(database, `arduinos/${currentActiveDevice.id}`);
        await update(deviceRef, {
            state: newState,
            lastCommand: Date.now()
        });

        currentActiveDevice.state = newState;
        updateDeviceStatus();
        
        const actionText = newState ? 'ligado' : 'desligado';
        showMessage(`Dispositivo ${actionText} com sucesso`, 'success');
        console.log('✅ Comando enviado com sucesso');
    } catch (error) {
        console.error('❌ Erro ao controlar dispositivo:', error);
        showMessage('Erro ao enviar comando', 'error');
        
        if (toggleSwitch) {
            toggleSwitch.checked = currentActiveDevice.state;
        }
    }
};

// ============= DADOS METEOROLÓGICOS =============

async function getWeatherData() {
    console.log('🌦️ Obtendo dados meteorológicos...');

    const now = Date.now();
    if (weatherCache && (now - weatherCacheTime) < WEATHER_CACHE_DURATION) {
        console.log('✅ Usando dados meteorológicos em cache');
        displayWeatherData(weatherCache);
        return;
    }

    if (!userAddress || !userAddress.cidade || !userAddress.estado) {
        console.log('⚠️ Endereço não disponível para buscar clima');
        displayWeatherError();
        return;
    }

    try {
        const location = `${userAddress.cidade},${userAddress.estado},BR`;
        const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)}&appid=${WEATHER_API_KEY}&units=metric&lang=pt_br`;

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`Erro na API: ${response.status}`);
        }

        weatherData = await response.json();
        weatherCache = weatherData;
        weatherCacheTime = now;

        console.log('✅ Dados meteorológicos obtidos com sucesso');
        displayWeatherData(weatherData);
    } catch (error) {
        console.error('❌ Erro ao obter dados meteorológicos:', error);
        displayWeatherError();
    }
}

function displayWeatherData(data) {
    if (!data || !data.main) {
        displayWeatherError();
        return;
    }

    const tempElement = document.getElementById('temperature');
    const humidityElement = document.getElementById('humidity');
    const conditionElement = document.getElementById('weatherCondition');
    const locationElement = document.getElementById('location');

    if (tempElement) {
        tempElement.textContent = `${Math.round(data.main.temp)}°C`;
    }

    if (humidityElement) {
        humidityElement.textContent = `${data.main.humidity}%`;
    }

    if (conditionElement) {
        const condition = data.weather && data.weather[0] 
            ? data.weather[0].description 
            : 'N/A';
        conditionElement.textContent = condition.charAt(0).toUpperCase() + condition.slice(1);
    }

    if (locationElement && data.name) {
        locationElement.textContent = data.name;
    }
}

function displayWeatherError() {
    const tempElement = document.getElementById('temperature');
    const humidityElement = document.getElementById('humidity');
    const conditionElement = document.getElementById('weatherCondition');

    if (tempElement) tempElement.textContent = '--°C';
    if (humidityElement) humidityElement.textContent = '--%';
    if (conditionElement) conditionElement.textContent = 'Não disponível';
}

// ============= DETECÇÃO INTELIGENTE DE OFFLINE =============

function startOfflineDetection() {
    console.log('🔍 Iniciando detecção inteligente de offline...');
    
    if (offlineCheckInterval) {
        clearInterval(offlineCheckInterval);
    }

    offlineCheckInterval = setInterval(() => {
        checkDevicesOfflineStatus();
    }, 15000);
}

async function checkDevicesOfflineStatus() {
    if (userDevices.length === 0) return;

    try {
        const arduinosRef = ref(database, 'arduinos');
        const snapshot = await get(arduinosRef);

        if (!snapshot.exists()) return;

        const allDevices = snapshot.val();
        const now = Date.now();

        userDevices.forEach(device => {
            const deviceData = allDevices[device.id];
            
            if (!deviceData) return;

            const currentUptime = deviceData.uptime;
            const currentLastSeen = deviceData.lastSeen;

            if (lastKnownUptime === currentUptime && lastKnownLastSeen === currentLastSeen) {
                stagnantCount++;
                
                if (stagnantCount >= 3 && deviceData.online) {
                    console.log(`⚠️ Dispositivo ${device.id} detectado como offline (dados estagnados)`);
                    markDeviceOffline(device.id);
                }
            } else {
                stagnantCount = 0;
                lastKnownUptime = currentUptime;
                lastKnownLastSeen = currentLastSeen;
            }

            if (currentActiveDevice && currentActiveDevice.id === device.id) {
                currentActiveDevice = { ...deviceData, id: device.id };
                updateDeviceControls();
            }
        });
    } catch (error) {
        console.error('❌ Erro na detecção de offline:', error);
    }
}

async function markDeviceOffline(deviceId) {
    try {
        const deviceRef = ref(database, `arduinos/${deviceId}`);
        await update(deviceRef, {
            online: false
        });
        
        await loadUserDevices();
    } catch (error) {
        console.error('❌ Erro ao marcar dispositivo offline:', error);
    }
}

// ============= MENSAGEM DE BOAS-VINDAS =============

function updateWelcomeMessage() {
    const welcomeElement = document.getElementById('welcomeMessage');
    
    if (!welcomeElement || !currentUser) return;

    const hour = new Date().getHours();
    let greeting = '';

    if (hour >= 5 && hour < 12) {
        greeting = 'Bom dia';
    } else if (hour >= 12 && hour < 18) {
        greeting = 'Boa tarde';
    } else {
        greeting = 'Boa noite';
    }

    const userName = currentUser.nomeExibicao || currentUser.nome.split(' ')[0];
    welcomeElement.textContent = `${greeting}, ${userName}! Bem-vindo ao AquaFlux.`;
}

// ============= EVENT LISTENERS =============

function initializeEventListeners() {
    const logoutBtn = document.getElementById('logoutBtn');
    const toggleSwitch = document.getElementById('deviceToggle');

    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    if (toggleSwitch) {
        toggleSwitch.addEventListener('change', toggleDevice);
    }
}

// ============= UTILITÁRIOS =============

function showMessage(message, type = 'info') {
    console.log(`📢 ${type.toUpperCase()}: ${message}`);
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message-toast ${type}`;
    messageDiv.textContent = message;
    
    document.body.appendChild(messageDiv);
    
    setTimeout(() => {
        messageDiv.style.opacity = '0';
        setTimeout(() => messageDiv.remove(), 300);
    }, 3000);
}

function redirectToLogin() {
    console.log('🔄 Redirecionando para login...');
    window.location.href = 'index.html';
}

function logout() {
    console.log('👋 Fazendo logout...');
    
    stopDeviceMonitoring();
    
    if (offlineCheckInterval) {
        clearInterval(offlineCheckInterval);
    }
    
    if (weatherUpdateInterval) {
        clearInterval(weatherUpdateInterval);
    }
    
    localStorage.removeItem('aquaflux_user_data');
    sessionStorage.clear();
    
    redirectToLogin();
}

// ============= LIMPEZA =============

window.addEventListener('beforeunload', () => {
    stopDeviceMonitoring();
    
    if (offlineCheckInterval) {
        clearInterval(offlineCheckInterval);
    }
    
    if (weatherUpdateInterval) {
        clearInterval(weatherUpdateInterval);
    }
});
