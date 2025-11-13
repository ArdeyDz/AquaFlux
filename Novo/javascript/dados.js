import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, onValue } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js";

// ========== CONFIGURAÇÃO FIREBASE ==========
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

// ✅ INICIALIZAR APP CHECK (igual ao infouser.js)
const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
    isTokenAutoRefreshEnabled: true
});

const database = getDatabase(app);

// ========== VARIÁVEIS GLOBAIS ==========
let currentUserData = null;
let firebaseUserData = null;
let userDevices = [];
let allHistory = [];
let charts = {};

// ========== INICIALIZAÇÃO (IGUAL AO INFOUSER.JS) ==========
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM carregado - Iniciando aplicação de dados');
    
    // ✅ BUSCAR USUÁRIO DO LOCALSTORAGE (MESMO MÉTODO DO INFOUSER.JS)
    const userData = localStorage.getItem('aquaflux_user_data');
    
    if (!userData) {
        console.log('Usuário não logado - redirecionando');
        window.location.href = 'login.html';
        return;
    }
    
    try {
        currentUserData = JSON.parse(userData);
        console.log('Dados do usuário carregados:', currentUserData);
    } catch (error) {
        console.error('Erro ao carregar dados do usuário:', error);
        localStorage.removeItem('aquaflux_user_data');
        window.location.href = 'login.html';
        return;
    }
    
    // Inicializar sistema
    initializeUserInterface();
    loadCompleteUserData();
});

// ========== INICIALIZAR INTERFACE ==========
function initializeUserInterface() {
    console.log('Inicializando interface do usuário');
    
    // Atualizar nome do usuário
    const userNameElement = document.getElementById('user-name');
    if (userNameElement) {
        userNameElement.textContent = currentUserData.nome || 'Usuário';
    }
}

// ========== CARREGAR DADOS COMPLETOS DO FIREBASE ==========
async function loadCompleteUserData() {
    console.log('Carregando dados completos do Firebase');
    
    try {
        // ✅ BUSCAR DADOS DO USUÁRIO (MESMO MÉTODO DO INFOUSER.JS)
        const userRef = ref(database, 'users/' + currentUserData.userId);
        const snapshot = await get(userRef);
        
        if (snapshot.exists()) {
            firebaseUserData = snapshot.val();
            console.log('Dados carregados do Firebase:', firebaseUserData);
            
            // Carregar dispositivos e histórico
            await loadUserDevices();
            await loadAllHistory();
            
            // Inicializar gráficos
            initializeCharts();
            
            // Processar e exibir dados
            processAndDisplayData();
            
            console.log('✅ Sistema iniciado com sucesso!');
        } else {
            console.error('Dados do usuário não encontrados no servidor');
            showMessage('Dados do usuário não encontrados no servidor', 'error');
        }
    } catch (error) {
        console.error('Erro ao carregar dados:', error);
        showMessage('Erro ao carregar informações do usuário', 'error');
    }
}

// ========== CARREGAR DISPOSITIVOS DO USUÁRIO ==========
async function loadUserDevices() {
    console.log('📡 Carregando dispositivos do usuário...');
    
    try {
        const arduinosRef = ref(database, 'arduinos');
        const snapshot = await get(arduinosRef);
        
        if (snapshot.exists()) {
            const arduinos = snapshot.val();
            userDevices = [];
            
            // ✅ FILTRAR ESPs VINCULADOS AO USUÁRIO (userId do Firebase)
            Object.keys(arduinos).forEach(espId => {
                const esp = arduinos[espId];
                
                // Verificar se o ESP está vinculado ao userId
                if (esp.controlledBy === currentUserData.userId) {
                    userDevices.push({
                        id: espId,
                        name: esp.deviceName || espId,
                        online: esp.online || false,
                        state: esp.state || false,
                        lastSeen: esp.lastSeen || 0
                    });
                    console.log('✅ ESP encontrado:', espId);
                }
            });
            
            console.log(`✅ Total de dispositivos encontrados: ${userDevices.length}`);
            console.log('Dispositivos:', userDevices);
        } else {
            console.log('⚠️ Nenhum dispositivo encontrado no Firebase');
        }
    } catch (error) {
        console.error('❌ Erro ao carregar dispositivos:', error);
    }
}

// ========== CARREGAR TODO O HISTÓRICO DOS ESPs DO USUÁRIO ==========
async function loadAllHistory() {
    console.log('📡 Carregando histórico de todos os dispositivos...');
    
    allHistory = [];
    
    try {
        const historyRef = ref(database, 'history');
        const snapshot = await get(historyRef);
        
        if (snapshot.exists()) {
            const historyData = snapshot.val();
            
            // Percorrer cada ESP no histórico
            Object.keys(historyData).forEach(espId => {
                // Verificar se o ESP pertence ao usuário
                const userDevice = userDevices.find(device => device.id === espId);
                
                if (userDevice) {
                    const espHistory = historyData[espId];
                    
                    // Adicionar cada registro do histórico
                    Object.keys(espHistory).forEach(historyId => {
                        const record = espHistory[historyId];
                        
                        allHistory.push({
                            id: historyId,
                            espId: espId,
                            espName: userDevice.name,
                            data: record.data || 'N/A',
                            tempoLigado: record.tempoLigado || '00:00:00',
                            lm: record.lm || 10,
                            userId: record.userId || currentUserData.userId,
                            timestamp: parseDateTime(record.data, record.tempoLigado)
                        });
                    });
                }
            });
            
            // Ordenar por data mais recente
            allHistory.sort((a, b) => b.timestamp - a.timestamp);
            
            console.log(`✅ Total de registros carregados: ${allHistory.length}`);
            console.log('Histórico:', allHistory);
        } else {
            console.log('⚠️ Nenhum histórico encontrado');
        }
    } catch (error) {
        console.error('❌ Erro ao carregar histórico:', error);
    }
}

// ========== CONVERTER DATA/HORA PARA TIMESTAMP ==========
function parseDateTime(dateStr, timeStr) {
    try {
        // dateStr formato: "DD/MM/YYYY"
        // timeStr formato: "HH:MM:SS"
        
        const [day, month, year] = dateStr.split('/').map(Number);
        const [hour, minute, second] = timeStr.split(':').map(Number);
        
        return new Date(year, month - 1, day, hour, minute, second).getTime();
    } catch (error) {
        console.error('Erro ao converter data:', error);
        return Date.now();
    }
}

// ========== PROCESSAR E EXIBIR DADOS ==========
function processAndDisplayData() {
    console.log('📊 Processando dados...');
    
    // Calcular estatísticas
    const stats = calculateStatistics();
    
    // Atualizar cards
    updateStatCards(stats);
    
    // Atualizar gráficos
    updateCharts(stats);
    
    // Atualizar tabela de histórico
    updateHistoryTable();
    
    console.log('✅ Dados processados e exibidos!');
}

// ========== CALCULAR ESTATÍSTICAS ==========
function calculateStatistics() {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thisWeekStart = new Date(today);
    thisWeekStart.setDate(today.getDate() - today.getDay());
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    
    let stats = {
        activationsMonth: 0,
        activationsToday: 0,
        timeToday: 0, // minutos
        timeWeek: 0, // minutos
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
        const timeParts = record.tempoLigado.split(':');
        const timeMinutes = parseInt(timeParts[0]) * 60 + parseInt(timeParts[1]);
        
        // Calcular consumo em litros (L/M * minutos)
        const consumption = record.lm * timeMinutes;
        
        // Ativações do mês
        if (recordDate >= thisMonthStart) {
            stats.activationsMonth++;
            stats.consumptionMonthly += consumption;
        }
        
        // Ativações e tempo de hoje
        if (recordDate >= today) {
            stats.activationsToday++;
            stats.timeToday += timeMinutes;
            stats.consumptionDaily += consumption;
        }
        
        // Tempo da semana
        if (recordDate >= thisWeekStart) {
            stats.timeWeek += timeMinutes;
            stats.consumptionWeekly += consumption;
            
            // Ativações por dia da semana
            const dayOfWeek = recordDate.getDay();
            stats.activationsByDay[dayOfWeek]++;
            stats.timeByDay[dayOfWeek] += timeMinutes;
        }
        
        // Ativações por hora
        const hour = recordDate.getHours();
        stats.activationsByHour[hour]++;
        
        // Dados diários para gráfico
        const dateKey = recordDate.toLocaleDateString('pt-BR');
        if (!stats.dailyData[dateKey]) {
            stats.dailyData[dateKey] = {
                activations: 0,
                time: 0,
                consumption: 0
            };
        }
        stats.dailyData[dateKey].activations++;
        stats.dailyData[dateKey].time += timeMinutes;
        stats.dailyData[dateKey].consumption += consumption;
    });
    
    console.log('📊 Estatísticas calculadas:', stats);
    return stats;
}

// ========== ATUALIZAR CARDS DE ESTATÍSTICAS ==========
function updateStatCards(stats) {
    // Ativações do mês
    const activationsMonthEl = document.querySelector('.stat-card:nth-child(1) .stat-value');
    if (activationsMonthEl) {
        activationsMonthEl.textContent = stats.activationsMonth;
    }
    
    // Ativações hoje
    const activationsTodayEl = document.querySelector('.stat-card:nth-child(2) .stat-value');
    if (activationsTodayEl) {
        activationsTodayEl.textContent = stats.activationsToday;
    }
    
    // Tempo hoje
    const timeTodayEl = document.querySelector('.stat-card:nth-child(3) .stat-value');
    if (timeTodayEl) {
        timeTodayEl.textContent = `${Math.round(stats.timeToday)}min`;
    }
    
    // Tempo da semana
    const timeWeekEl = document.querySelector('.stat-card:nth-child(4) .stat-value');
    if (timeWeekEl) {
        timeWeekEl.textContent = `${(stats.timeWeek / 60).toFixed(1)}h`;
    }
    
    // Consumo diário
    const consumptionDailyEl = document.querySelector('.consumption-card:nth-child(1) .consumption-value');
    if (consumptionDailyEl) {
        consumptionDailyEl.textContent = `${Math.round(stats.consumptionDaily)}L`;
    }
    
    // Consumo semanal
    const consumptionWeeklyEl = document.querySelector('.consumption-card:nth-child(2) .consumption-value');
    if (consumptionWeeklyEl) {
        consumptionWeeklyEl.textContent = `${Math.round(stats.consumptionWeekly)}L`;
    }
    
    // Consumo mensal
    const consumptionMonthlyEl = document.querySelector('.consumption-card:nth-child(3) .consumption-value');
    if (consumptionMonthlyEl) {
        consumptionMonthlyEl.textContent = `${Math.round(stats.consumptionMonthly)}L`;
    }
    
    // Custo mensal (R$ 3,50/m³ = R$ 0,0035/L)
    const costEl = document.querySelector('.cost-estimate');
    if (costEl) {
        const cost = (stats.consumptionMonthly / 1000) * 3.50;
        costEl.textContent = `R$ ${cost.toFixed(2)}`;
    }
}

// ========== INICIALIZAR GRÁFICOS ==========
function initializeCharts() {
    console.log('📊 Inicializando gráficos...');
    
    // Gráfico de ativações
    const activationsCtx = document.getElementById('activationsChart');
    if (activationsCtx) {
        charts.activations = new Chart(activationsCtx, {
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
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 }
                    }
                }
            }
        });
    }
    
    // Gráfico de tempo diário
    const timeCtx = document.getElementById('timeChart');
    if (timeCtx) {
        charts.time = new Chart(timeCtx, {
            type: 'line',
            data: {
                labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                datasets: [{
                    label: 'Tempo (minutos)',
                    data: Array(7).fill(0),
                    backgroundColor: 'rgba(53, 57, 148, 0.2)',
                    borderColor: 'rgba(53, 57, 148, 1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 5,
                    pointBackgroundColor: 'rgba(53, 57, 148, 1)'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: { beginAtZero: true }
                }
            }
        });
    }
    
    // Gráfico de horários
    const hourCtx = document.getElementById('hourChart');
    if (hourCtx) {
        charts.hour = new Chart(hourCtx, {
            type: 'bar',
            data: {
                labels: Array.from({length: 24}, (_, i) => `${i}h`),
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
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 }
                    }
                }
            }
        });
    }
    
    // Gráfico de eficiência
    const efficiencyCtx = document.getElementById('efficiencyChart');
    if (efficiencyCtx) {
        charts.efficiency = new Chart(efficiencyCtx, {
            type: 'doughnut',
            data: {
                labels: ['Sucesso', 'Falhas'],
                datasets: [{
                    data: [98, 2],
                    backgroundColor: [
                        'rgba(34, 197, 94, 0.8)',
                        'rgba(239, 68, 68, 0.8)'
                    ],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }
}

// ========== ATUALIZAR GRÁFICOS COM DADOS REAIS ==========
function updateCharts(stats) {
    console.log('📊 Atualizando gráficos...');
    
    // Atualizar gráfico de ativações
    if (charts.activations) {
        charts.activations.data.datasets[0].data = stats.activationsByDay;
        charts.activations.update();
    }
    
    // Atualizar gráfico de tempo
    if (charts.time) {
        charts.time.data.datasets[0].data = stats.timeByDay;
        charts.time.update();
    }
    
    // Atualizar gráfico de horários
    if (charts.hour) {
        charts.hour.data.datasets[0].data = stats.activationsByHour;
        charts.hour.update();
    }
}

// ========== ATUALIZAR TABELA DE HISTÓRICO ==========
function updateHistoryTable() {
    console.log('📋 Atualizando tabela de histórico...');
    
    const tableBody = document.querySelector('.history-table tbody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    // Limitar aos últimos 50 registros
    const recentHistory = allHistory.slice(0, 50);
    
    recentHistory.forEach(record => {
        const row = document.createElement('tr');
        
        // Calcular consumo
        const timeParts = record.tempoLigado.split(':');
        const timeMinutes = parseInt(timeParts[0]) * 60 + parseInt(timeParts[1]);
        const consumption = Math.round(record.lm * timeMinutes);
        
        row.innerHTML = `
            <td>${record.data} ${record.tempoLigado}</td>
            <td><span class="device-badge">${record.espName}</span></td>
            <td><span class="action-badge action-on">Ligado</span></td>
            <td>${record.tempoLigado}</td>
            <td>${consumption}L</td>
            <td><span class="origin-badge">ESP</span></td>
            <td><span class="status-badge status-success">✓</span></td>
        `;
        
        tableBody.appendChild(row);
    });
    
    console.log(`✅ Tabela atualizada com ${recentHistory.length} registros`);
}

// ========== MENSAGEM DE FEEDBACK ==========
function showMessage(message, type) {
    console.log(`${type.toUpperCase()}: ${message}`);
    // Você pode adicionar um toast ou alert aqui se quiser
}

// ========== BOTÃO VOLTAR ==========
const backBtn = document.getElementById('back-btn');
if (backBtn) {
    backBtn.addEventListener('click', () => {
        window.location.href = 'painel.html';
    });
}
// ========== SISTEMA DE NOTIFICAÇÕES TOAST ==========
function showToast(message, type = 'info', title = null, duration = 5000) {
    // Criar container se não existir
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }
    
    // Definir ícones e títulos padrão
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };
    
    const defaultTitles = {
        success: 'Sucesso!',
        error: 'Erro!',
        warning: 'Atenção!',
        info: 'Informação'
    };
    
    // Criar elemento toast
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || icons.info}</div>
        <div class="toast-content">
            <div class="toast-title">${title || defaultTitles[type]}</div>
            <div class="toast-message">${message}</div>
        </div>
        <button class="toast-close" aria-label="Fechar">×</button>
    `;
    
    // Adicionar ao container
    container.appendChild(toast);
    
    // Botão de fechar
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
        removeToast(toast);
    });
    
    // Auto-remover após duração
    if (duration > 0) {
        setTimeout(() => {
            removeToast(toast);
        }, duration);
    }
    
    // Log para debug
    console.log(`🔔 Toast ${type}: ${message}`);
    
    return toast;
}

function removeToast(toast) {
    toast.classList.add('removing');
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 300);
}

// Atalhos para tipos específicos
function showSuccess(message, title = null, duration = 5000) {
    return showToast(message, 'success', title, duration);
}

function showError(message, title = null, duration = 5000) {
    return showToast(message, 'error', title, duration);
}

function showWarning(message, title = null, duration = 5000) {
    return showToast(message, 'warning', title, duration);
}

function showInfo(message, title = null, duration = 5000) {
    return showToast(message, 'info', title, duration);
}

// Compatibilidade com showMessage antiga
function showMessage(message, type = 'info') {
    return showToast(message, type);
}

console.log('✅ Script carregado com sucesso!');
