
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, onValue, off } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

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
let espStatus = 'offline';
let relayState = false;
let lastUpdate = null;

document.addEventListener('DOMContentLoaded', async () => {
  console.log('Home page carregando...');

  // VERIFICAÇÃO RIGOROSA DE AUTENTICAÇÃO
  const userData = localStorage.getItem('aquaflux_user_data');
  console.log('Dados do localStorage:', userData);

  if (!userData) {
    console.log('Nenhum dado de usuário encontrado, redirecionando para login...');
    redirectToLogin();
    return;
  }

  try {
    currentUser = JSON.parse(userData);
    console.log('Usuário encontrado:', currentUser);
    
    // VERIFICAÇÕES DE SEGURANÇA
    if (!currentUser || 
        !currentUser.nome || 
        !currentUser.email || 
        !currentUser.isLoggedIn ||
        !currentUser.userId) {
      console.log('Dados do usuário inválidos ou incompletos, redirecionando...');
      localStorage.removeItem('aquaflux_user_data');
      redirectToLogin();
      return;
    }

    // VERIFICAR SE O USUÁRIO AINDA EXISTE NO FIREBASE
    const userRef = ref(database, 'users/' + currentUser.userId);
    const userSnapshot = await get(userRef);
    
    if (!userSnapshot.exists()) {
      console.log('Usuário não existe mais no banco, redirecionando...');
      localStorage.removeItem('aquaflux_user_data');
      redirectToLogin();
      return;
    }

    const firebaseUser = userSnapshot.val();
    if (!firebaseUser.ativo) {
      console.log('Conta desativada, redirecionando...');
      localStorage.removeItem('aquaflux_user_data');
      alert('Sua conta foi desativada. Entre em contato com o suporte.');
      redirectToLogin();
      return;
    }
    
    // ATUALIZAR INTERFACE COM DADOS REAIS DO USUÁRIO
    updateUserInterface();

    // Inicializar listeners e controles
    initializeFirebaseListeners();
    initializeControls();
    
    // Atualizar estatísticas iniciais
    updateStats();

  } catch (error) {
    console.error('Erro ao processar dados do usuário:', error);
    localStorage.removeItem('aquaflux_user_data');
    redirectToLogin();
  }
});

function updateUserInterface() {
  console.log('Atualizando interface com dados do usuário...');
  
  const userNameElement = document.getElementById('userName');
  const userEmailElement = document.getElementById('userEmail');
  
  if (userNameElement && currentUser.nome) {
    userNameElement.textContent = currentUser.nome;
    console.log('Nome atualizado para:', currentUser.nome);
  }
  
  if (userEmailElement && currentUser.email) {
    userEmailElement.textContent = currentUser.email;
    console.log('Email atualizado para:', currentUser.email);
  }
}

function redirectToLogin() {
  console.log('Redirecionando para login...');
  window.location.href = 'login.html';
}

function initializeFirebaseListeners() {
  console.log('Inicializando listeners do Firebase...');
  
  // Listener para status do ESP
  const espStatusRef = ref(database, 'esp8266/status');
  onValue(espStatusRef, (snapshot) => {
    const data = snapshot.val();
    console.log('Status ESP8266:', data);
    if (data) {
      espStatus = data.online ? 'online' : 'offline';
      lastUpdate = new Date(data.lastSeen);
      updateESPStatus();
    }
  }, (error) => {
    console.error('Erro ao escutar status ESP:', error);
  });

  // Listener para estado do relé
  const relayRef = ref(database, 'esp8266/relay');
  onValue(relayRef, (snapshot) => {
    const data = snapshot.val();
    console.log('Estado do relé:', data);
    if (data !== null) {
      relayState = data.state || false;
      updateRelayUI();
    }
  }, (error) => {
    console.error('Erro ao escutar relé:', error);
  });
}

function initializeControls() {
  console.log('Inicializando controles...');
  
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

  // Botões de agendamento
  const addScheduleBtn = document.getElementById('addScheduleBtn');
  if (addScheduleBtn) {
    addScheduleBtn.addEventListener('click', showScheduleDialog);
  }
}

async function toggleRelay() {
  const relaySwitch = document.getElementById('relaySwitch');
  const newState = relaySwitch.checked;

  console.log('Alterando estado do relé para:', newState);

  try {
    // Atualizar no Firebase
    await set(ref(database, 'esp8266/relay'), {
      state: newState,
      timestamp: Date.now(),
      changedBy: currentUser?.email || 'unknown'
    });

    showMessage('Comando enviado com sucesso!', 'success');
    
  } catch (error) {
    console.error('Erro ao controlar relé:', error);
    showMessage('Erro ao enviar comando!', 'error');
    
    // Reverter o switch em caso de erro
    relaySwitch.checked = !newState;
  }
}

function updateESPStatus() {
  const statusElement = document.getElementById('espStatus');
  const lastSeenElement = document.getElementById('lastSeen');

  if (!statusElement || !lastSeenElement) return;

  console.log('Atualizando status ESP:', espStatus);

  if (espStatus === 'online') {
    statusElement.className = 'status-indicator online';
    statusElement.innerHTML = '<div class="status-dot online"></div>ESP8266 Online';
    lastSeenElement.textContent = 'Agora mesmo';
  } else {
    statusElement.className = 'status-indicator offline';
    statusElement.innerHTML = '<div class="status-dot offline"></div>ESP8266 Offline';
    if (lastUpdate) {
      lastSeenElement.textContent = `Última conexão: ${formatDateTime(lastUpdate)}`;
    } else {
      lastSeenElement.textContent = 'Aguardando conexão...';
    }
  }
}

function updateRelayUI() {
  const relaySwitch = document.getElementById('relaySwitch');
  const relayStatus = document.getElementById('relayStatus');

  if (!relaySwitch || !relayStatus) return;

  console.log('Atualizando UI do relé:', relayState);

  relaySwitch.checked = relayState;
  
  if (relayState) {
    relayStatus.textContent = 'LIGADO';
    relayStatus.className = 'relay-status on';
  } else {
    relayStatus.textContent = 'DESLIGADO';
    relayStatus.className = 'relay-status off';
  }
}

async function updateStats() {
  if (!currentUser || !currentUser.userId) return;

  try {
    console.log('Carregando estatísticas...');
    
    // Buscar estatísticas do Firebase usando userId
    const statsRef = ref(database, `users/${currentUser.userId}/stats`);
    const snapshot = await get(statsRef);
    
    let stats = {
      totalActivations: 0,
      todayActivations: 0,
      totalHours: 0,
      todayHours: 0
    };

    if (snapshot.exists()) {
      stats = { ...stats, ...snapshot.val() };
    }

    console.log('Estatísticas carregadas:', stats);

    const totalActivationsEl = document.getElementById('totalActivations');
    const todayActivationsEl = document.getElementById('todayActivations');
    const totalHoursEl = document.getElementById('totalHours');
    const todayHoursEl = document.getElementById('todayHours');

    if (totalActivationsEl) totalActivationsEl.textContent = stats.totalActivations;
    if (todayActivationsEl) todayActivationsEl.textContent = stats.todayActivations;
    if (totalHoursEl) totalHoursEl.textContent = stats.totalHours + 'h';
    if (todayHoursEl) todayHoursEl.textContent = stats.todayHours + 'h';

  } catch (error) {
    console.error('Erro ao carregar estatísticas:', error);
  }
}

function showScheduleDialog() {
  alert('Funcionalidade de agendamento em desenvolvimento!');
}

function logout() {
  console.log('Fazendo logout...');
  // Limpar dados do localStorage
  localStorage.removeItem('aquaflux_user_data');
  // Limpar variáveis globais
  currentUser = null;
  // Limpar listeners do Firebase
  try {
    off(ref(database, 'esp8266/status'));
    off(ref(database, 'esp8266/relay'));
  } catch (error) {
    console.error('Erro ao limpar listeners:', error);
  }
  // Redirecionar para login
  redirectToLogin();
}

function showMessage(text, type) {
  const msgContainer = document.getElementById('messageContainer');
  if (!msgContainer) return;
  
  msgContainer.innerHTML = `<div class="message ${type}">${text}</div>`;
  setTimeout(() => {
    msgContainer.innerHTML = '';
  }, 3000);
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

// SEGURANÇA ADICIONAL: Verificar login a cada 30 segundos
setInterval(() => {
  const userData = localStorage.getItem('aquaflux_user_data');
  if (!userData) {
    console.log('Sessão expirada, redirecionando...');
    redirectToLogin();
  }
}, 30000); // 30 segundos

// Limpar listeners ao sair da página
window.addEventListener('beforeunload', () => {
  try {
    off(ref(database, 'esp8266/status'));
    off(ref(database, 'esp8266/relay'));
  } catch (error) {
    console.error('Erro ao limpar listeners:', error);
  }
});
