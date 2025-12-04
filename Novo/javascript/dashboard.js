// dashboard.js - Módulo Unificado AquaFlux
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, push, remove, update, onValue, off } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js";
import { GoogleGenerativeAI } from "https://esm.run/@google/generative-ai";

// --- Configuração Firebase ---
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

// Inicialização App Check (Opcional, com tratamento de erro)
try {
    const appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
        isTokenAutoRefreshEnabled: true
    });
} catch (e) {
    console.warn("App Check não inicializado (pode ser local):", e);
}

// --- Variáveis Globais Unificadas ---
let currentUser = null;
let userDevices = [];
let userSchedules = [];
let allHistory = [];
let charts = {};
let chartsInitialized = false;
// Variáveis de IA
let currentConversationId = null;
let conversations = [];

// --- Funções de Autenticação e Usuário (Baseado em infouser.js e home.js) ---

async function initializeUser() {
    console.log("Inicializando usuário...");
    const userData = localStorage.getItem('aquaflux_user_data');
    
    if (!userData) {
        console.warn("Usuário não logado. Redirecionando...");
        window.location.href = 'login.html';
        return false;
    }

    try {
        currentUser = JSON.parse(userData);
        // Atualiza UI básica do usuário
        const userNameEl = document.getElementById('userName') || document.getElementById('user-name');
        if (userNameEl) userNameEl.textContent = currentUser.nome;
        
        const userEmailEl = document.getElementById('userEmail');
        if (userEmailEl) userEmailEl.textContent = currentUser.email;

        return true;
    } catch (e) {
        console.error("Erro ao processar dados do usuário:", e);
        localStorage.removeItem('aquaflux_user_data');
        window.location.href = 'login.html';
        return false;
    }
}

function showMessage(message, type = 'success') {
    // Tenta usar o sistema de toast se existir, senão fallback para alert ou console
    const container = document.getElementById('messageContainer') || document.getElementById('toast-container');
    
    if (container) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${type} toast-${type}`; // Compatibilidade de classes
        msgDiv.innerText = message;
        container.appendChild(msgDiv);
        setTimeout(() => msgDiv.remove(), 4000);
    } else {
        console.log(`[${type.toUpperCase()}] ${message}`);
        if (type === 'error') alert(message);
    }
}

// --- Fim Parte 1 ---
// --- Gerenciamento de Dispositivos e Bombas ---

async function loadUserDevices() {
    if (!currentUser) return;
    console.log("Carregando dispositivos...");
    
    const devicesRef = ref(database, `users/${currentUser.userId}/devices`);
    try {
        const snapshot = await get(devicesRef);
        userDevices = []; // Limpa lista atual
        
        if (snapshot.exists()) {
            const data = snapshot.val();
            userDevices = Object.keys(data).map(key => ({
                id: key,
                ...data[key]
            }));
        }
        
        console.log(`${userDevices.length} dispositivos carregados.`);
        renderDevicesList();
        updateDeviceSelects();
        setupRealtimeStatus(); // Inicia listeners
        
    } catch (error) {
        console.error("Erro ao carregar dispositivos:", error);
        showMessage("Erro ao carregar dispositivos.", "error");
    }
}

function renderDevicesList() {
    const grid = document.getElementById('devicesGrid');
    if (!grid) return; // Se não estiver na tela de dispositivos, ignora
    
    grid.innerHTML = '';
    
    if (userDevices.length === 0) {
        grid.innerHTML = '<div class="no-devices">Nenhum dispositivo encontrado.</div>';
        return;
    }

    userDevices.forEach(device => {
        const isOnline = device.online === true || device.online === 'true'; // Tratamento seguro
        const card = document.createElement('div');
        card.className = 'device-card';
        card.innerHTML = `
            <div class="device-header">
                <h3>${device.name || 'Dispositivo'}</h3>
                <span class="status-badge ${isOnline ? 'online' : 'offline'}">
                    ${isOnline ? 'Online' : 'Offline'}
                </span>
            </div>
            <div class="device-body">
                <p>ID: ${device.arduinoId}</p>
                <p>Local: ${device.location || '-'}</p>
            </div>
            <div class="device-actions">
                 <button onclick="window.configureDevice('${device.id}')">Configurar</button>
                 <button class="danger" onclick="window.removeDevice('${device.id}')">Remover</button>
            </div>
        `;
        grid.appendChild(card);
    });
}

function setupRealtimeStatus() {
    // Monitoramento em tempo real dos Arduinos
    userDevices.forEach(device => {
        if (!device.arduinoId) return;
        
        const arduinoRef = ref(database, `arduinos/${device.arduinoId}`);
        onValue(arduinoRef, (snapshot) => {
            if (snapshot.exists()) {
                const data = snapshot.val();
                // Atualiza estado local
                const idx = userDevices.findIndex(d => d.id === device.id);
                if (idx !== -1) {
                    userDevices[idx].online = data.online;
                    userDevices[idx].state = data.state;
                    // Atualiza UI se necessário (ex: lista de dispositivos ou dashboard principal)
                    updateDeviceUI(userDevices[idx]);
                }
            }
        });
    });
}

function updateDeviceUI(device) {
    // Atualiza elementos específicos na UI sem recarregar tudo
    // Exemplo: Pontos de status no dashboard principal
    const statusDot = document.getElementById(`status-dot-${device.id}`);
    if (statusDot) {
        statusDot.className = `status-dot ${device.online ? 'online' : 'offline'}`;
    }
    
    // Se houver um painel de controle manual ativo para este dispositivo
    const manualToggle = document.getElementById('manualToggle');
    const selectedDeviceId = document.getElementById('selectedDevice')?.value;
    
    if (manualToggle && selectedDeviceId === device.id) {
        manualToggle.checked = device.state;
    }
}

// Funções globais para interação via HTML (onclick)
window.configureDevice = function(id) {
    console.log("Configurar dispositivo:", id);
    // Lógica para abrir modal de configuração (adaptar do pump-scheduler.js original)
    // ...
    openDeviceModal(id); 
};

window.removeDevice = async function(id) {
    if(!confirm("Tem certeza?")) return;
    // Lógica de remoção
    try {
        await remove(ref(database, `users/${currentUser.userId}/devices/${id}`));
        loadUserDevices();
        showMessage("Dispositivo removido.");
    } catch(e) {
        console.error(e);
    }
};

// --- Fim Parte 2 ---
// --- Agendamentos (Simplificado) ---

async function loadSchedules() {
    if (!currentUser) return;
    const schedRef = ref(database, `users/${currentUser.userId}/schedules`);
    const snapshot = await get(schedRef);
    if (snapshot.exists()) {
        const data = snapshot.val();
        userSchedules = Object.keys(data).map(k => ({id: k, ...data[k]}));
        renderSchedulesList();
    }
}

function renderSchedulesList() {
    const list = document.getElementById('schedulesList');
    if (!list) return;
    // Renderização similar a devices...
    list.innerHTML = userSchedules.map(s => `
        <div class="schedule-item">
            <span>${s.time} - ${s.days}</span>
            <span class="status">${s.active ? 'Ativo' : 'Inativo'}</span>
        </div>
    `).join('');
}

// --- IA (Terra Assistant) ---
// Configuração da API Key (idealmente viria de variável de ambiente ou config segura)
const GEMINI_API_KEY = "SUA_CHAVE_AQUI"; // Substitua pela chave do ia.js original se não estiver lá
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

async function sendMessageToIA(message) {
    if (!message) return;
    
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-pro"});
        const result = await model.generateContent(message);
        const response = await result.response;
        const text = response.text();
        
        // Exibir resposta no chat
        addMessageToChat('user', message);
        addMessageToChat('ai', text);
        
    } catch (e) {
        console.error("Erro IA:", e);
        showMessage("Erro ao comunicar com Terra.", "error");
    }
}

function addMessageToChat(role, text) {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    const div = document.createElement('div');
    div.className = `message ${role}`;
    div.innerText = text;
    container.appendChild(div);
}

// --- Inicialização Principal ---

document.addEventListener('DOMContentLoaded', async () => {
    console.log("Dashboard carregando...");
    
    const authorized = await initializeUser();
    if (!authorized) return; // initializeUser já redireciona se falhar

    // Carregamento Paralelo para performance
    await Promise.all([
        loadUserDevices(),
        loadSchedules(),
        // loadChartsData() // Se houver função de gráficos
    ]);

    // Event Listeners Globais
    document.getElementById('addDeviceBtn')?.addEventListener('click', () => openDeviceModal());
    document.getElementById('logoutBtn')?.addEventListener('click', () => {
        localStorage.removeItem('aquaflux_user_data');
        window.location.href = 'login.html';
    });
    
    // Listener do Chat IA
    document.getElementById('sendIaBtn')?.addEventListener('click', () => {
        const input = document.getElementById('iaInput');
        sendMessageToIA(input.value);
        input.value = '';
    });

    console.log("Dashboard pronto!");
});

// --- Funções Auxiliares de Modais (necessárias para o HTML funcionar) ---
function openDeviceModal(id = null) {
    const modal = document.getElementById('deviceModal');
    if (modal) modal.classList.add('active');
    // Lógica de preencher campos se for edição
}

window.closeDeviceModal = function() {
    const modal = document.getElementById('deviceModal');
    if (modal) modal.classList.remove('active');
};

// Exportar funções necessárias para o escopo global (window)
window.openDeviceModal = openDeviceModal;
// Adicione outras funções que são chamadas diretamente no HTML via onclick

// --- Fim do Arquivo ---
