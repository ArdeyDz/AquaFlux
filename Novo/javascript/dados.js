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
let charts = {};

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

// ========== JAVASCRIPT CORRIGIDO PARA TELA DE DADOS ==========

// Variáveis para paginação
let currentPage = 1;
let itemsPerPage = 10;
let filteredHistory = [];

// Variáveis para gráficos
let activationsChartInstance = null;
let timeChartInstance = null;
let hourlyChartInstance = null;
let efficiencyChartInstance = null;

// Inicializar funcionalidades da tela de dados
function initializeDataScreen() {
    console.log('🎨 Inicializando tela de dados...');
    
    // Tabs de Views (Gráficos/Insights)
    document.querySelectorAll('.section-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            const view = this.dataset.view;
            
            document.querySelectorAll('.section-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            document.querySelectorAll('.view-content').forEach(v => v.classList.remove('active'));
            document.getElementById(view + 'View').classList.add('active');
        });
    });
    
    // Collapse do histórico
    const historyHeader = document.getElementById('historyHeader');
    const historySection = document.querySelector('.history-section-new');
    
    if (historyHeader) {
        historyHeader.addEventListener('click', function() {
            historySection.classList.toggle('collapsed');
        });
    }
    
    // Paginação
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    
    if (prevBtn) {
        prevBtn.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage--;
                renderHistoryTable();
                updatePagination();
            }
        });
    }
    
    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            const totalPages = Math.ceil(filteredHistory.length / itemsPerPage);
            if (currentPage < totalPages) {
                currentPage++;
                renderHistoryTable();
                updatePagination();
            }
        });
    }
    
    // Filtros
    const searchInput = document.getElementById('searchHistory');
    const actionFilter = document.getElementById('actionFilter');
    const dateFilter = document.getElementById('dateFilter');
    
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            currentPage = 1;
            applyFilters();
        });
    }
    
    if (actionFilter) {
        actionFilter.addEventListener('change', () => {
            currentPage = 1;
            applyFilters();
        });
    }
    
    if (dateFilter) {
        dateFilter.addEventListener('change', () => {
            currentPage = 1;
            applyFilters();
        });
    }
}

// Renderizar preview com últimos 3 registros
function renderHistoryPreview() {
    const previewContainer = document.querySelector('.preview-items');
    if (!previewContainer || allHistory.length === 0) return;
    
    const last3 = allHistory.slice(0, 3);
    
    previewContainer.innerHTML = last3.map(record => {
        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const timeMinutes = (parseInt(timeParts[0] || 0) || 0) * 60 + (parseInt(timeParts[1] || 0) || 0);
        const consumption = Math.round((Number(record.lm) || 0) * timeMinutes);
        
        return `
            <div class="preview-item">
                <div class="preview-item-content">
                    <div class="preview-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
                        </svg>
                    </div>
                    <div class="preview-info">
                        <div class="preview-device">${record.espName}</div>
                        <div class="preview-datetime">${record.data} às ${record.tempoLigado}</div>
                    </div>
                </div>
                <div class="preview-meta">
                    <div class="preview-duration">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            ircle cx="12" cy="12" r="10"/>
                            <polyline points="12 6 12 12 16 14"/>
                        </svg>
                        ${record.tempoLigado}
                    </div>
                    <div class="preview-consumption">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
                        </svg>
                        ${consumption}L
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Aplicar filtros no histórico
function applyFilters() {
    const searchTerm = document.getElementById('searchHistory')?.value.toLowerCase() || '';
    const actionType = document.getElementById('actionFilter')?.value || 'all';
    const selectedDate = document.getElementById('dateFilter')?.value || '';
    
    filteredHistory = allHistory.filter(record => {
        const matchesSearch = !searchTerm || 
            record.espName.toLowerCase().includes(searchTerm) ||
            record.data.toLowerCase().includes(searchTerm);
        
        const matchesAction = actionType === 'all';
        
        const matchesDate = !selectedDate || record.data.startsWith(selectedDate.split('-').reverse().join('/'));
        
        return matchesSearch && matchesAction && matchesDate;
    });
    
    renderHistoryTable();
    updatePagination();
    updateHistoryCount();
}

// Renderizar tabela de histórico com paginação
function renderHistoryTable() {
    const tableBody = document.getElementById('historyTableBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const pageData = filteredHistory.slice(start, end);
    
    if (pageData.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="6" style="text-align: center; padding: 40px; color: #64748b;">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 48px; height: 48px; margin: 0 auto 15px; opacity: 0.5;">
                    ircle cx="12" cy="12" r="10"/>
                    <path d="M16 16s-1.5-2-4-2-4 2-4 2"/>
                    <line x1="9" y1="9" x2="9.01" y2="9"/>
                    <line x1="15" y1="9" x2="15.01" y2="9"/>
                </svg>
                <div style="font-size: 16px; font-weight: 600; color: #475569;">Nenhum registro encontrado</div>
                <div style="font-size: 13px; margin-top: 5px;">Tente ajustar os filtros</div>
            </td>
        `;
        tableBody.appendChild(row);
        return;
    }
    
    pageData.forEach(record => {
        const row = document.createElement('tr');
        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const timeMinutes = (parseInt(timeParts[0] || 0) || 0) * 60 + (parseInt(timeParts[1] || 0) || 0);
        const consumption = Math.round((Number(record.lm) || 0) * timeMinutes);
        
        row.innerHTML = `
            <td>${record.data} ${record.tempoLigado}</td>
            <td><span class="device-badge">${record.espName}</span></td>
            <td><span class="action-badge auto">Irrigação</span></td>
            <td>${record.tempoLigado}</td>
            <td>${consumption}L</td>
            <td><span class="status-badge-new">Concluído</span></td>
        `;
        
        tableBody.appendChild(row);
    });
}

// Atualizar paginação
function updatePagination() {
    const totalPages = Math.ceil(filteredHistory.length / itemsPerPage);
    const paginationNumbers = document.getElementById('paginationNumbers');
    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');
    
    if (!paginationNumbers) return;
    
    paginationNumbers.innerHTML = '';
    
    if (prevBtn) prevBtn.disabled = currentPage === 1;
    if (nextBtn) nextBtn.disabled = currentPage === totalPages || totalPages === 0;
    
    let pages = [];
    
    if (totalPages <= 7) {
        pages = Array.from({length: totalPages}, (_, i) => i + 1);
    } else {
        if (currentPage <= 3) {
            pages = [1, 2, 3, 4, '...', totalPages];
        } else if (currentPage >= totalPages - 2) {
            pages = [1, '...', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        } else {
            pages = [1, '...', currentPage - 1, currentPage, currentPage + 1, '...', totalPages];
        }
    }
    
    pages.forEach(page => {
        if (page === '...') {
            const dots = document.createElement('span');
            dots.className = 'page-dots';
            dots.textContent = '...';
            paginationNumbers.appendChild(dots);
        } else {
            const pageBtn = document.createElement('span');
            pageBtn.className = 'page-num' + (page === currentPage ? ' active' : '');
            pageBtn.textContent = page;
            pageBtn.addEventListener('click', () => {
                currentPage = page;
                renderHistoryTable();
                updatePagination();
            });
            paginationNumbers.appendChild(pageBtn);
        }
    });
}

// Atualizar contador de histórico
function updateHistoryCount() {
    const countElement = document.getElementById('historyCount');
    if (countElement) {
        countElement.textContent = filteredHistory.length;
    }
}

// Inicializar gráficos com Chart.js
function initializeCharts() {
    if (!window.Chart) {
        console.error('❌ Chart.js não carregado!');
        return;
    }
    
    console.log('📊 Inicializando gráficos...');
    
    const stats = calculateStatistics();
    
    // Configuração padrão
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = '#64748b';
    
    // Gráfico de Ativações
    const activationsCtx = document.getElementById('activationsChart');
    if (activationsCtx) {
        if (activationsChartInstance) activationsChartInstance.destroy();
        
        const labels = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
        const data = stats.activationsByDay.slice(0, 7);
        
        activationsChartInstance = new Chart(activationsCtx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Ativações',
                    data: data,
                    borderColor: '#4b81c9',
                    backgroundColor: 'rgba(75, 129, 201, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    pointBackgroundColor: '#4b81c9',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(30, 41, 59, 0.95)',
                        padding: 12,
                        borderRadius: 8,
                        titleFont: {
                            size: 14,
                            weight: 'bold'
                        },
                        bodyFont: {
                            size: 13
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        },
                        grid: {
                            color: 'rgba(148, 163, 184, 0.1)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }
    
    // Gráfico de Tempo
    const timeCtx = document.getElementById('timeChart');
    if (timeCtx) {
        if (timeChartInstance) timeChartInstance.destroy();
        
        timeChartInstance = new Chart(timeCtx, {
            type: 'bar',
            data: {
                labels: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
                datasets: [{
                    label: 'Automático',
                    data: [45, 52, 38, 60, 48, 35, 40],
                    backgroundColor: '#4b81c9'
                }, {
                    label: 'Manual',
                    data: [15, 18, 12, 20, 16, 10, 14],
                    backgroundColor: '#f59e0b'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(148, 163, 184, 0.1)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }
    
    // Gráfico Horário
    const hourlyCtx = document.getElementById('hourlyChart');
    if (hourlyCtx) {
        if (hourlyChartInstance) hourlyChartInstance.destroy();
        
        const hourlyData = stats.activationsByHour || Array(24).fill(0);
        
        hourlyChartInstance = new Chart(hourlyCtx, {
            type: 'bar',
            data: {
                labels: Array.from({length: 24}, (_, i) => `${i}h`),
                datasets: [{
                    label: 'Ativações por Hora',
                    data: hourlyData,
                    backgroundColor: '#4b81c9',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        },
                        grid: {
                            color: 'rgba(148, 163, 184, 0.1)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }
    
    // Gráfico de Eficiência
    const efficiencyCtx = document.getElementById('efficiencyChart');
    if (efficiencyCtx) {
        if (efficiencyChartInstance) efficiencyChartInstance.destroy();
        
        efficiencyChartInstance = new Chart(efficiencyCtx, {
            type: 'doughnut',
            data: {
                labels: ['Sucesso', 'Falhas'],
                datasets: [{
                    data: [98, 2],
                    backgroundColor: ['#10b981', '#ef4444'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '75%',
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        enabled: false
                    }
                }
            }
        });
    }
    
    console.log('✅ Gráficos inicializados!');
}

// Atualizar estatísticas dos gráficos
function updateChartStats(stats) {
    const totalEl = document.getElementById('chartTotalActivations');
    const avgEl = document.getElementById('chartAvgPerDay');
    const trendEl = document.getElementById('chartTrend');
    
    if (totalEl) totalEl.textContent = stats.activationsMonth || 0;
    if (avgEl) avgEl.textContent = Math.round((stats.activationsMonth || 0) / 30);
    if (trendEl) trendEl.textContent = '+18%';
    
    const peakHour = stats.activationsByHour.indexOf(Math.max(...stats.activationsByHour));
    const peakEl = document.getElementById('peakHour');
    if (peakEl && peakHour >= 0) {
        peakEl.textContent = `${peakHour}:00 - ${peakHour + 1}:00`;
    }
}

// Atualizar círculos de progresso de água
function updateWaterCircles(stats) {
    const dailyPercent = Math.min((stats.consumptionDaily / 50) * 100, 100);
    const weeklyPercent = Math.min((stats.consumptionWeekly / 350) * 100, 100);
    const monthlyPercent = Math.min((stats.consumptionMonthly / 1500) * 100, 100);
    
    const dailyCircle = document.querySelector('.circle-progress.daily');
    const weeklyCircle = document.querySelector('.circle-progress.weekly');
    const monthlyCircle = document.querySelector('.circle-progress.monthly');
    
    if (dailyCircle) dailyCircle.setAttribute('stroke-dasharray', `${dailyPercent}, 100`);
    if (weeklyCircle) weeklyCircle.setAttribute('stroke-dasharray', `${weeklyPercent}, 100`);
    if (monthlyCircle) monthlyCircle.setAttribute('stroke-dasharray', `${monthlyPercent}, 100`);
}

// Sobrescrever função processAndDisplayData
function processAndDisplayData() {
    const stats = calculateStatistics();
    updateStatCards(stats);
    updateChartStats(stats);
    updateWaterCircles(stats);
    
    filteredHistory = [...allHistory];
    currentPage = 1;
    renderHistoryTable();
    renderHistoryPreview();
    updatePagination();
    updateHistoryCount();
}

// Inicializar quando carregar
document.addEventListener('DOMContentLoaded', () => {
    initializeDataScreen();
});

// Também inicializar ao navegar para dados
const dadosMenuItem = document.querySelector('.menu-item[data-section="dados"]');
if (dadosMenuItem) {
    dadosMenuItem.addEventListener('click', () => {
        setTimeout(() => {
            if (!chartsInitialized) {
                initializeCharts();
                chartsInitialized = true;
            }
            
            if (allHistory.length > 0) {
                processAndDisplayData();
            }
        }, 100);
    });
}

console.log('✅ Tela de dados otimizada carregada!');
