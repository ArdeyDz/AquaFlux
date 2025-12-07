// dados.js (corrigido e comentado)
// Lembre-se: este arquivo é carregado como module (type="module" no HTML)

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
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

// Inicializar App Check (verifique se a chave do reCAPTCHA está correta para seu domínio)
try {
    const appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
        isTokenAutoRefreshEnabled: true
    });
} catch (err) {
    console.warn('AppCheck não inicializado:', err);
}

const database = getDatabase(app);

// ========== VARIÁVEIS GLOBAIS ==========
let currentUserData = null;
let firebaseUserData = null;
let userDevices = [];
let allHistory = [];


// ========== INICIALIZAÇÃO ==========
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM carregado - Iniciando aplicação de dados');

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

    initializeUserInterface();
    loadCompleteUserData();
});

// ========== INICIALIZAR INTERFACE ==========
function initializeUserInterface() {
    console.log('Inicializando interface do usuário');
    const userNameElement = document.getElementById('user-name');
    if (userNameElement && currentUserData) {
        userNameElement.textContent = currentUserData.nome || currentUserData.email || 'Usuário';
    }

    // Botão voltar (corrigido para id "backBtn")
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = 'painel.html';
        });
    }

    // (opcional) logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('aquaflux_user_data');
            window.location.href = 'login.html';
        });
    }
}

// ========== CARREGAR DADOS COMPLETOS DO FIREBASE ==========
async function loadCompleteUserData() {
    console.log('Carregando dados completos do Firebase');

    try {
        const userRef = ref(database, 'users/' + currentUserData.userId);
        const snapshot = await get(userRef);

        if (snapshot.exists()) {
            firebaseUserData = snapshot.val();
            console.log('Dados carregados do Firebase:', firebaseUserData);

            await loadUserDevices();
            await loadAllHistory();

            initializeCharts();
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

            Object.keys(arduinos).forEach(espId => {
                const esp = arduinos[espId];
                if (esp && esp.controlledBy === currentUserData.userId) {
                    userDevices.push({
                        id: espId,
                        name: esp.deviceName || espId,
                        online: !!esp.online,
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

            Object.keys(historyData).forEach(espId => {
                const userDevice = userDevices.find(device => device.id === espId);
                if (userDevice) {
                    const espHistory = historyData[espId];
                    Object.keys(espHistory).forEach(historyId => {
                        const record = espHistory[historyId] || {};
                        const safeDataStr = record.data || '';
                        const safeTempo = record.tempoLigado || '00:00:00';
                        const safeLm = Number(record.lm) || 0;

                        allHistory.push({
                            id: historyId,
                            espId: espId,
                            espName: userDevice.name,
                            data: safeDataStr,
                            tempoLigado: safeTempo,
                            lm: safeLm,
                            userId: record.userId || currentUserData.userId,
                            timestamp: parseDateTime(safeDataStr, safeTempo)
                        });
                    });
                }
            });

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
        // Se dateStr estiver vazio ou em formato inesperado, retornar Date.now()
        if (!dateStr || typeof dateStr !== 'string') {
            // tentar extrair a partir do timestamp 'timeStr' (não garantido)
            return Date.now();
        }

        // Espera-se "DD/MM/YYYY" e "HH:MM:SS"
        const parts = dateStr.split('/');
        if (parts.length !== 3) return Date.now();

        const [day, month, year] = parts.map(Number);
        const tParts = (timeStr || '00:00:00').split(':').map(Number);
        const hour = tParts[0] || 0;
        const minute = tParts[1] || 0;
        const second = tParts[2] || 0;

        return new Date(year, month - 1, day, hour, minute, second).getTime();
    } catch (error) {
        console.error('Erro ao converter data:', error);
        return Date.now();
    }
}

// ========== PROCESSAR E EXIBIR DADOS ==========
function processAndDisplayData() {
    console.log('📊 Processando dados...');

    const stats = calculateStatistics();

    updateStatCards(stats);
    updateCharts(stats);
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
        // Garantir formato seguro de tempo
        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const h = parseInt(timeParts[0] || 0, 10) || 0;
        const m = parseInt(timeParts[1] || 0, 10) || 0;
        const timeMinutes = h * 60 + m;

        // Consumo em litros (lm = L/min) * minutos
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

    console.log('📊 Estatísticas calculadas:', stats);
    return stats;
}

// ========== ATUALIZAR CARDS DE ESTATÍSTICAS ==========
function updateStatCards(stats) {
    // Ativações do mês
    const activationsMonthEl = document.getElementById('totalActivationsMonth');
    if (activationsMonthEl) activationsMonthEl.textContent = stats.activationsMonth;

    // Ativações hoje
    const activationsTodayEl = document.getElementById('activationsToday');
    if (activationsTodayEl) activationsTodayEl.textContent = stats.activationsToday;

    // Tempo hoje (minutos)
    const timeTodayEl = document.getElementById('timeTodayMinutes');
    if (timeTodayEl) timeTodayEl.textContent = `${Math.round(stats.timeToday)}min`;

    // Tempo da semana (horas)
    const timeWeekEl = document.getElementById('timeWeekHours');
    if (timeWeekEl) timeWeekEl.textContent = `${(stats.timeWeek / 60).toFixed(1)}h`;

    // Consumo diário / semanal / mensal
    const consumptionDailyEl = document.getElementById('dailyWaterConsumption');
    if (consumptionDailyEl) consumptionDailyEl.textContent = `${Math.round(stats.consumptionDaily)}L`;

    const consumptionWeeklyEl = document.getElementById('weeklyWaterConsumption');
    if (consumptionWeeklyEl) consumptionWeeklyEl.textContent = `${Math.round(stats.consumptionWeekly)}L`;

    const consumptionMonthlyEl = document.getElementById('monthlyWaterConsumption');
    if (consumptionMonthlyEl) consumptionMonthlyEl.textContent = `${Math.round(stats.consumptionMonthly)}L`;

    // Custo mensal (R$ 3,50/m³ = R$ 0,0035/L)
    const costEl = document.getElementById('estimatedCost');
    if (costEl) {
        const cost = (stats.consumptionMonthly / 1000) * 3.50;
        costEl.textContent = `R$ ${cost.toFixed(2)}`;
    }
}

// ========== INICIALIZAR GRÁFICOS ==========
function initializeCharts() {
    console.log('📊 Inicializando gráficos...');

    // Activations chart (7 dias)
    const activationsCanvas = document.getElementById('activationsChart');
    if (activationsCanvas) {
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
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1 } }
                }
            }
        });
    }

    // Time chart (tempo diário por dia da semana)
    const timeCanvas = document.getElementById('timeChart');
    if (timeCanvas) {
        charts.time = new Chart(timeCanvas, {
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
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } }
            }
        });
    }

    // Hourly chart (24 horas)
    const hourlyCanvas = document.getElementById('hourlyChart');
    if (hourlyCanvas) {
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

    // Efficiency chart
    const efficiencyCanvas = document.getElementById('efficiencyChart');
    if (efficiencyCanvas) {
        charts.efficiency = new Chart(efficiencyCanvas, {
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
                plugins: { legend: { position: 'bottom' } }
            }
        });
    }
}

// ========== ATUALIZAR GRÁFICOS ==========
function updateCharts(stats) {
    console.log('📊 Atualizando gráficos...');

    if (charts.activations) {
        // Map activationsByDay (0=Dom ... 6=Sáb) to dataset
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

    // efficiency chart left static or poderia ser atualizada com métricas reais
    if (charts.efficiency) charts.efficiency.update();
}

// ========== ATUALIZAR TABELA DE HISTÓRICO ==========
function updateHistoryTable() {
    console.log('📋 Atualizando tabela de histórico...');

    const tableBody = document.getElementById('historyTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    const recentHistory = allHistory.slice(0, 50);

    recentHistory.forEach(record => {
        const row = document.createElement('tr');

        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const h = parseInt(timeParts[0] || 0, 10) || 0;
        const m = parseInt(timeParts[1] || 0, 10) || 0;
        const timeMinutes = h * 60 + m;
        const consumption = Math.round((Number(record.lm) || 0) * timeMinutes);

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

// ========== TOAST / MENSAGENS ==========
function showToast(message, type = 'info', title = null, duration = 5000) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    const defaultTitles = { success: 'Sucesso!', error: 'Erro!', warning: 'Atenção!', info: 'Informação' };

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

    container.appendChild(toast);

    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => removeToast(toast));

    if (duration > 0) {
        setTimeout(() => removeToast(toast), duration);
    }

    console.log(`🔔 Toast ${type}: ${message}`);
    return toast;
}

function removeToast(toast) {
    toast.classList.add('removing');
    setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
}

function showMessage(message, type = 'info') {
    return showToast(message, type);
}

function showSuccess(message, title = null, duration = 5000) { return showToast(message, 'success', title, duration); }
function showError(message, title = null, duration = 5000) { return showToast(message, 'error', title, duration); }
function showWarning(message, title = null, duration = 5000) { return showToast(message, 'warning', title, duration); }
function showInfo(message, title = null, duration = 5000) { return showToast(message, 'info', title, duration); }

// ========== FIM ==========
console.log('✅ Script dados.js carregado e pronto.');

// ========== VARIÁVEIS GLOBAIS PARA GRÁFICOS ==========
let charts = {};
let chartsInitialized = false;
let historyExpanded = false;
let historyItemsToShow = 3;

// ========== INICIALIZAÇÃO DOS GRÁFICOS ==========
function initializeCharts() {
    console.log('Inicializando gráficos...');
    
    // Destruir gráficos existentes antes de recriar
    Object.values(charts).forEach(chart => {
        if (chart) chart.destroy();
    });
    charts = {};

    // Configuração global do Chart.js
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--gray-600').trim() || '#6b7280';

    // Gráfico de Ativações
    const activationsCanvas = document.getElementById('activationsChart');
    if (activationsCanvas) {
        const ctx = activationsCanvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, 300);
        gradient.addColorStop(0, 'rgba(75, 129, 201, 0.8)');
        gradient.addColorStop(1, 'rgba(75, 129, 201, 0.2)');

        charts.activations = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                datasets: [{
                    label: 'Ativações',
                    data: [3, 5, 4, 6, 4, 7, 2],
                    backgroundColor: gradient,
                    borderColor: 'rgba(75, 129, 201, 1)',
                    borderWidth: 2,
                    borderRadius: 8,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(30, 30, 46, 0.95)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        padding: 12,
                        cornerRadius: 8,
                        displayColors: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 },
                        grid: { color: 'rgba(0, 0, 0, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    }

    // Gráfico de Tempo
    const timeCanvas = document.getElementById('timeChart');
    if (timeCanvas) {
        const ctx = timeCanvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 0, 250);
        gradient.addColorStop(0, 'rgba(75, 129, 201, 0.3)');
        gradient.addColorStop(1, 'rgba(75, 129, 201, 0.01)');

        charts.time = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                datasets: [{
                    label: 'Tempo (min)',
                    data: [15, 25, 20, 30, 18, 35, 10],
                    backgroundColor: gradient,
                    borderColor: 'rgba(75, 129, 201, 1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 6,
                    pointBackgroundColor: 'white',
                    pointBorderColor: 'rgba(75, 129, 201, 1)',
                    pointBorderWidth: 3,
                    pointHoverRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(30, 30, 46, 0.95)',
                        padding: 12,
                        cornerRadius: 8
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: { color: 'rgba(0, 0, 0, 0.05)' }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    }

    // Gráfico Horário
    const hourlyCanvas = document.getElementById('hourlyChart');
    if (hourlyCanvas) {
        const ctx = hourlyCanvas.getContext('2d');
        
        // Dados simulados com pico às 6-8h e 18-20h
        const hourlyData = [0, 0, 0, 0, 1, 3, 5, 4, 2, 1, 0, 0, 0, 1, 1, 0, 1, 2, 4, 3, 1, 0, 0, 0];

        charts.hourly = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
                datasets: [{
                    label: 'Ativações',
                    data: hourlyData,
                    backgroundColor: hourlyData.map((v, i) => 
                        (i >= 5 && i <= 8) || (i >= 17 && i <= 20) 
                            ? 'rgba(75, 129, 201, 0.9)' 
                            : 'rgba(75, 129, 201, 0.4)'
                    ),
                    borderColor: 'rgba(75, 129, 201, 1)',
                    borderWidth: 1,
                    borderRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(30, 30, 46, 0.95)',
                        padding: 12,
                        cornerRadius: 8
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { stepSize: 1 },
                        grid: { color: 'rgba(0, 0, 0, 0.05)' }
                    },
                    x: {
                        grid: { display: false },
                        ticks: {
                            maxRotation: 0,
                            callback: function(val, index) {
                                return index % 3 === 0 ? this.getLabelForValue(val) : '';
                            }
                        }
                    }
                }
            }
        });
    }

    // Gráfico de Eficiência (Doughnut)
    const efficiencyCanvas = document.getElementById('efficiencyChart');
    if (efficiencyCanvas) {
        charts.efficiency = new Chart(efficiencyCanvas, {
            type: 'doughnut',
            data: {
                labels: ['Sucesso', 'Falhas'],
                datasets: [{
                    data: [98, 2],
                    backgroundColor: [
                        'rgba(16, 185, 129, 0.9)',
                        'rgba(239, 68, 68, 0.7)'
                    ],
                    borderWidth: 0,
                    cutout: '75%'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(30, 30, 46, 0.95)',
                        padding: 12,
                        cornerRadius: 8
                    }
                }
            }
        });
    }

    chartsInitialized = true;
    console.log('Gráficos inicializados com sucesso!');
}

// ========== TABS - GRÁFICOS / INSIGHTS IA ==========
function initializeSectionTabs() {
    const sectionTabs = document.querySelectorAll('.section-tab');
    const viewContents = document.querySelectorAll('.view-content');

    sectionTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetView = tab.dataset.view;

            // Remover active de todas as tabs
            sectionTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            // Esconder todas as views e mostrar a selecionada
            viewContents.forEach(view => {
                view.classList.remove('active');
                if (view.id === `${targetView}View`) {
                    view.classList.add('active');
                }
            });
        });
    });
}

// ========== HISTÓRICO DE ATIVIDADES ==========
function initializeHistorySection() {
    const historySection = document.querySelector('.history-section');
    const historyToggle = document.getElementById('historyToggle');
    const historyContent = document.getElementById('historyContent');
    const historyList = document.getElementById('historyList');
    const loadMoreBtn = document.getElementById('loadMoreHistory');
    const historyCount = document.getElementById('historyCount');

    if (!historyToggle || !historySection) return;

    // Toggle expandir/minimizar
    historyToggle.addEventListener('click', () => {
        historyExpanded = !historyExpanded;
        
        if (historyExpanded) {
            historySection.classList.add('expanded');
        } else {
            historySection.classList.remove('expanded');
        }
    });

    // Renderizar histórico inicial
    renderHistory();

    // Botão carregar mais
    if (loadMoreBtn) {
        loadMoreBtn.querySelector('.btn-load-more').addEventListener('click', () => {
            historyItemsToShow += 5;
            renderHistory();
        });
    }
}

function renderHistory() {
    const historyList = document.getElementById('historyList');
    const loadMoreBtn = document.getElementById('loadMoreHistory');
    const historyEmpty = document.getElementById('historyEmpty');
    const historyCount = document.getElementById('historyCount');
    
    if (!historyList) return;

    // Usar dados reais se existirem, senão usar dados de exemplo
    let historyData = allHistory && allHistory.length > 0 ? allHistory : getExampleHistory();
    
    // Ordenar por data (mais recente primeiro)
    historyData.sort((a, b) => {
        const dateA = a.timestamp ? new Date(a.timestamp) : new Date();
        const dateB = b.timestamp ? new Date(b.timestamp) : new Date();
        return dateB - dateA;
    });

    // Atualizar contador
    if (historyCount) {
        historyCount.textContent = `${historyData.length} registros`;
    }

    // Verificar se está vazio
    if (historyData.length === 0) {
        historyList.innerHTML = '';
        if (historyEmpty) historyEmpty.style.display = 'block';
        if (loadMoreBtn) loadMoreBtn.style.display = 'none';
        return;
    }

    if (historyEmpty) historyEmpty.style.display = 'none';

    // Mostrar apenas os primeiros N itens
    const itemsToRender = historyData.slice(0, historyItemsToShow);
    
    historyList.innerHTML = itemsToRender.map(item => {
        const isOn = item.action === 'Ligado' || item.action === 'on' || item.status === true;
        const isScheduled = item.type === 'scheduled' || item.source === 'Agendamento';
        
        let iconType = isOn ? 'on' : 'off';
        if (isScheduled) iconType = 'scheduled';

        const iconSvg = getHistoryIcon(iconType);
        
        const date = item.timestamp ? new Date(item.timestamp) : new Date();
        const dateStr = date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
        const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        const title = isOn ? 'Irrigação Iniciada' : 'Irrigação Encerrada';
        const subtitle = item.deviceName || item.source || 'Sistema AquaFlux';

        return `
            <div class="history-item">
                <div class="history-item-icon ${iconType}">
                    ${iconSvg}
                </div>
                <div class="history-item-content">
                    <div class="history-item-title">${title}</div>
                    <div class="history-item-subtitle">${subtitle}</div>
                </div>
                <div class="history-item-time">
                    <span class="history-item-date">${dateStr}</span>
                    <span class="history-item-hour">${timeStr}</span>
                </div>
            </div>
        `;
    }).join('');

    // Mostrar/esconder botão carregar mais
    if (loadMoreBtn) {
        loadMoreBtn.style.display = historyData.length > historyItemsToShow ? 'block' : 'none';
    }
}

function getHistoryIcon(type) {
    const icons = {
        on: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
             </svg>`,
        off: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                ircle cx="12" cy="12" r="10"/>
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
              </svg>`,
        scheduled: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        ircle cx="12" cy="12" r="10"/>
                        <polyline points="12 6 12 12 16 14"/>
                    </svg>`
    };
    return icons[type] || icons.on;
}

function getExampleHistory() {
    // Dados de exemplo para quando não há histórico real
    const now = new Date();
    return [
        { timestamp: new Date(now - 1000 * 60 * 30).toISOString(), action: 'Ligado', source: 'Agendamento', type: 'scheduled' },
        { timestamp: new Date(now - 1000 * 60 * 45).toISOString(), action: 'Desligado', source: 'Sistema', type: 'auto' },
        { timestamp: new Date(now - 1000 * 60 * 60 * 2).toISOString(), action: 'Ligado', source: 'Manual', type: 'manual' },
        { timestamp: new Date(now - 1000 * 60 * 60 * 3).toISOString(), action: 'Desligado', source: 'Sistema', type: 'auto' },
        { timestamp: new Date(now - 1000 * 60 * 60 * 5).toISOString(), action: 'Ligado', source: 'Agendamento', type: 'scheduled' },
        { timestamp: new Date(now - 1000 * 60 * 60 * 8).toISOString(), action: 'Desligado', source: 'Sistema', type: 'auto' },
        { timestamp: new Date(now - 1000 * 60 * 60 * 24).toISOString(), action: 'Ligado', source: 'Manual', type: 'manual' },
        { timestamp: new Date(now - 1000 * 60 * 60 * 25).toISOString(), action: 'Desligado', source: 'Sistema', type: 'auto' },
    ];
}

// ========== PERIOD TABS ==========
function initializePeriodTabs() {
    const periodTabs = document.querySelectorAll('.period-tab');
    
    periodTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remover active de todas
            periodTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const period = tab.dataset.period;
            // Aqui você pode atualizar os dados do gráfico baseado no período
            console.log(`Período selecionado: ${period}`);
            // updateChartsForPeriod(period);
        });
    });
}

// ========== INICIALIZAÇÃO QUANDO ABRIR A SEÇÃO DADOS ==========
function initializeDataSection() {
    // Só inicializa se a seção estiver visível
    const dadosSection = document.getElementById('dados');
    if (!dadosSection || !dadosSection.classList.contains('active')) return;

    // Inicializar gráficos apenas uma vez e quando a seção estiver visível
    if (!chartsInitialized) {
        setTimeout(() => {
            initializeCharts();
        }, 100);
    }

    // Inicializar outros componentes
    initializeSectionTabs();
    initializeHistorySection();
    initializePeriodTabs();
}

// ========== ATUALIZAR A FUNÇÃO showSection ==========
// Adicionar isso na sua função showSection existente:
function showSection(sectionId) {
    // Esconder todas as seções
    document.querySelectorAll('.content-section').forEach(sec => {
        sec.classList.remove('active');
    });

    // Mostrar a seção desejada
    const target = document.getElementById(sectionId);
    if (target) {
        target.classList.add('active');
    }

    // Atualizar menu ativo
    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });
    const activeMenuItem = document.querySelector(`.menu-item[data-section="${sectionId}"]`);
    if (activeMenuItem) {
        activeMenuItem.classList.add('active');
    }

    // Inicializar seção de dados quando for aberta
    if (sectionId === 'dados') {
        setTimeout(() => {
            initializeDataSection();
        }, 50);
    }
}

// ========== EVENT LISTENERS ==========
document.addEventListener('DOMContentLoaded', () => {
    // Se a seção dados já estiver ativa no carregamento
    const dadosSection = document.getElementById('dados');
    if (dadosSection && dadosSection.classList.contains('active')) {
        initializeDataSection();
    }

    // Inicializar tabs e histórico independente da seção ativa
    initializeSectionTabs();
    initializeHistorySection();
    initializePeriodTabs();
});
