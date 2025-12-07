// ====================================================================
// DADOS.JS - SISTEMA COMPLETO DE ANÁLISE DE DADOS AQUAFLUX
// ====================================================================

// ====================================================================
// IMPORTAÇÕES FIREBASE
// ====================================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, onValue } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js";

// ====================================================================
// CONFIGURAÇÃO FIREBASE
// ====================================================================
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

// Inicializar App Check
try {
    const appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
        isTokenAutoRefreshEnabled: true
    });
    console.log('✅ App Check inicializado');
} catch (err) {
    console.warn('⚠️ App Check não inicializado:', err);
}

const database = getDatabase(app);

// ====================================================================
// VARIÁVEIS GLOBAIS
// ====================================================================
let currentUserData = null;
let firebaseUserData = null;
let userDevices = [];
let allHistory = [];
let charts = {
    activations: null,
    time: null,
    hourly: null,
    efficiency: null
};
let chartsInitialized = false;
let historyExpanded = false;
let historyItemsToShow = 5;

// ====================================================================
// SISTEMA DE LOGS
// ====================================================================
const Logger = {
    info: (msg, data) => console.log(`ℹ️ [INFO] ${new Date().toLocaleTimeString()} - ${msg}`, data || ''),
    success: (msg, data) => console.log(`✅ [SUCCESS] ${new Date().toLocaleTimeString()} - ${msg}`, data || ''),
    warning: (msg, data) => console.warn(`⚠️ [WARNING] ${new Date().toLocaleTimeString()} - ${msg}`, data || ''),
    error: (msg, err) => console.error(`❌ [ERROR] ${new Date().toLocaleTimeString()} - ${msg}`, err || '')
};

// ====================================================================
// INICIALIZAÇÃO DO SISTEMA
// ====================================================================
document.addEventListener('DOMContentLoaded', () => {
    Logger.info('DOM carregado - Iniciando aplicação de dados');
    
    // Verificar se usuário está logado
    const userData = localStorage.getItem('aquaflux-userdata');
    if (!userData) {
        Logger.warning('Usuário não logado - redirecionando');
        window.location.href = 'login.html';
        return;
    }
    
    try {
        currentUserData = JSON.parse(userData);
        Logger.success('Dados do usuário carregados', currentUserData);
    } catch (error) {
        Logger.error('Erro ao carregar dados do usuário', error);
        localStorage.removeItem('aquaflux-userdata');
        window.location.href = 'login.html';
        return;
    }
    
    // Inicializar interface e carregar dados
    initializeUserInterface();
    loadCompleteUserData();
});

// ====================================================================
// INICIALIZAR INTERFACE DO USUÁRIO
// ====================================================================
function initializeUserInterface() {
    Logger.info('Inicializando interface do usuário');
    
    // Atualizar nome do usuário (se houver elemento)
    const userNameElement = document.getElementById('user-name');
    if (userNameElement && currentUserData) {
        userNameElement.textContent = currentUserData.nome || currentUserData.email || 'Usuário';
    }
    
    // Botão voltar
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = 'painel.html';
        });
    }
    
    // Botão logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('aquaflux-userdata');
            window.location.href = 'login.html';
        });
    }
    
    // Inicializar componentes
    initializeSectionTabs();
    initializeHistorySection();
    initializePeriodTabs();
    initializeFilters();
}

// ====================================================================
// CARREGAR DADOS COMPLETOS DO FIREBASE
// ====================================================================
async function loadCompleteUserData() {
    Logger.info('Carregando dados completos do Firebase');
    
    try {
        // Carregar dados do usuário
        const userRef = ref(database, `users/${currentUserData.userId}`);
        const snapshot = await get(userRef);
        
        if (snapshot.exists()) {
            firebaseUserData = snapshot.val();
            Logger.success('Dados carregados do Firebase', firebaseUserData);
        } else {
            Logger.warning('Dados do usuário não encontrados no servidor');
        }
        
        // Carregar dispositivos e histórico
        await loadUserDevices();
        await loadAllHistory();
        
        // Processar e exibir dados
        processAndDisplayData();
        
        Logger.success('Sistema iniciado com sucesso!');
        showToast('Dados carregados com sucesso!', 'success');
        
    } catch (error) {
        Logger.error('Erro ao carregar dados', error);
        showToast('Erro ao carregar informações do usuário', 'error');
    }
}

// ====================================================================
// CARREGAR DISPOSITIVOS DO USUÁRIO
// ====================================================================
async function loadUserDevices() {
    Logger.info('Carregando dispositivos do usuário...');
    
    try {
        const arduinosRef = ref(database, 'arduinos');
        const snapshot = await get(arduinosRef);
        
        if (snapshot.exists()) {
            const arduinos = snapshot.val();
            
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
                    Logger.info(`ESP encontrado: ${espId}`);
                }
            });
            
            Logger.success(`Total de dispositivos encontrados: ${userDevices.length}`, userDevices);
        } else {
            Logger.warning('Nenhum dispositivo encontrado no Firebase');
        }
    } catch (error) {
        Logger.error('Erro ao carregar dispositivos', error);
    }
}

// ====================================================================
// CARREGAR TODO O HISTÓRICO DOS ESPs DO USUÁRIO
// ====================================================================
async function loadAllHistory() {
    Logger.info('Carregando histórico de todos os dispositivos...');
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
                        const record = espHistory[historyId];
                        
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
            
            // Ordenar por data mais recente
            allHistory.sort((a, b) => b.timestamp - a.timestamp);
            
            Logger.success(`Total de registros carregados: ${allHistory.length}`);
        } else {
            Logger.warning('Nenhum histórico encontrado');
        }
    } catch (error) {
        Logger.error('Erro ao carregar histórico', error);
    }
}

// ====================================================================
// CONVERTER DATA/HORA PARA TIMESTAMP
// ====================================================================
function parseDateTime(dateStr, timeStr) {
    try {
        if (!dateStr || typeof dateStr !== 'string') {
            return Date.now();
        }
        
        // Espera-se DD/MM/YYYY e HH:MM:SS
        const parts = dateStr.split('/');
        if (parts.length !== 3) return Date.now();
        
        const [day, month, year] = parts.map(Number);
        const tParts = (timeStr || '00:00:00').split(':').map(Number);
        const hour = tParts[0] || 0;
        const minute = tParts[1] || 0;
        const second = tParts[2] || 0;
        
        return new Date(year, month - 1, day, hour, minute, second).getTime();
    } catch (error) {
        Logger.error('Erro ao converter data', error);
        return Date.now();
    }
}

// ====================================================================
// PROCESSAR E EXIBIR DADOS
// ====================================================================
function processAndDisplayData() {
    Logger.info('Processando dados...');
    
    const stats = calculateStatistics();
    updateStatCards(stats);
    updateWaterConsumption(stats);
    
    // Inicializar gráficos se a seção estiver ativa
    const dadosSection = document.getElementById('dados');
    if (dadosSection && dadosSection.classList.contains('active')) {
        initializeDataSection();
    }
    
    updateHistoryDisplay();
    
    Logger.success('Dados processados e exibidos!');
}

// ====================================================================
// CALCULAR ESTATÍSTICAS
// ====================================================================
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
        consumptionAuto: 0,
        consumptionManual: 0,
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
        const timeMinutes = (h * 60) + m;
        
        // Consumo em litros (lm = L/min * minutos)
        const lm = Number(record.lm) || 0;
        const consumption = lm * timeMinutes;
        
        // Estatísticas mensais
        if (recordDate >= thisMonthStart) {
            stats.activationsMonth++;
            stats.consumptionMonthly += consumption;
        }
        
        // Estatísticas diárias
        if (recordDate >= today) {
            stats.activationsToday++;
            stats.timeToday += timeMinutes;
            stats.consumptionDaily += consumption;
        }
        
        // Estatísticas semanais
        if (recordDate >= thisWeekStart) {
            stats.timeWeek += timeMinutes;
            stats.consumptionWeekly += consumption;
        }
        
        // Ativações por dia da semana
        const dayOfWeek = recordDate.getDay();
        stats.activationsByDay[dayOfWeek]++;
        stats.timeByDay[dayOfWeek] += timeMinutes;
        
        // Ativações por hora
        const hour = recordDate.getHours();
        if (!isNaN(hour) && hour >= 0 && hour < 24) {
            stats.activationsByHour[hour]++;
        }
        
        // Dados diários
        const dateKey = recordDate.toLocaleDateString('pt-BR');
        if (!stats.dailyData[dateKey]) {
            stats.dailyData[dateKey] = { activations: 0, time: 0, consumption: 0 };
        }
        stats.dailyData[dateKey].activations++;
        stats.dailyData[dateKey].time += timeMinutes;
        stats.dailyData[dateKey].consumption += consumption;
    });
    
    // Separar consumo automático vs manual (exemplo simplificado)
    stats.consumptionAuto = stats.consumptionMonthly * 0.7;
    stats.consumptionManual = stats.consumptionMonthly * 0.3;
    
    Logger.success('Estatísticas calculadas', stats);
    return stats;
}

// ====================================================================
// ATUALIZAR CARDS DE ESTATÍSTICAS
// ====================================================================
function updateStatCards(stats) {
    // Ativações do mês
    const activationsMonthEl = document.getElementById('totalActivationsMonth');
    if (activationsMonthEl) {
        activationsMonthEl.textContent = stats.activationsMonth;
    }
    
    // Ativações hoje
    const activationsTodayEl = document.getElementById('activationsToday');
    if (activationsTodayEl) {
        activationsTodayEl.textContent = stats.activationsToday;
    }
    
    // Tempo hoje (minutos)
    const timeTodayEl = document.getElementById('timeTodayMinutes');
    if (timeTodayEl) {
        timeTodayEl.textContent = Math.round(stats.timeToday);
    }
    
    // Tempo da semana (horas)
    const timeWeekEl = document.getElementById('timeWeekHours');
    if (timeWeekEl) {
        timeTodayEl.textContent = (stats.timeWeek / 60).toFixed(1);
    }
    
    Logger.info('Cards de estatísticas atualizados');
}

// ====================================================================
// ATUALIZAR CONSUMO DE ÁGUA
// ====================================================================
function updateWaterConsumption(stats) {
    // Consumo diário
    const consumptionDailyEl = document.getElementById('dailyWaterConsumption');
    if (consumptionDailyEl) {
        consumptionDailyEl.textContent = Math.round(stats.consumptionDaily) + 'L';
    }
    
    // Consumo semanal
    const consumptionWeeklyEl = document.getElementById('weeklyWaterConsumption');
    if (consumptionWeeklyEl) {
        consumptionWeeklyEl.textContent = Math.round(stats.consumptionWeekly) + 'L';
    }
    
    // Consumo mensal
    const consumptionMonthlyEl = document.getElementById('monthlyWaterConsumption');
    if (consumptionMonthlyEl) {
        consumptionMonthlyEl.textContent = Math.round(stats.consumptionMonthly) + 'L';
    }
    
    // Consumo automático
    const autoConsumptionEl = document.getElementById('autoConsumption');
    if (autoConsumptionEl) {
        autoConsumptionEl.textContent = Math.round(stats.consumptionAuto) + 'L';
    }
    
    // Consumo manual
    const manualConsumptionEl = document.getElementById('manualConsumption');
    if (manualConsumptionEl) {
        manualConsumptionEl.textContent = Math.round(stats.consumptionManual) + 'L';
    }
    
    // Custo estimado (R$ 3,50/m³ = R$ 0,0035/L)
    const costEl = document.getElementById('estimatedCost');
    if (costEl) {
        const cost = (stats.consumptionMonthly / 1000) * 3.50;
        costEl.textContent = 'R$ ' + cost.toFixed(2);
    }
    
    // Atualizar barras de progresso circulares
    updateCircularProgress('dailyProgress', stats.consumptionDaily, 50);
    updateCircularProgress('weeklyProgress', stats.consumptionWeekly, 350);
    updateCircularProgress('monthlyProgress', stats.consumptionMonthly, 1500);
    
    // Atualizar barras de breakdown
    const totalConsumption = stats.consumptionAuto + stats.consumptionManual;
    if (totalConsumption > 0) {
        const autoPercent = (stats.consumptionAuto / totalConsumption) * 100;
        const manualPercent = (stats.consumptionManual / totalConsumption) * 100;
        
        const autoFillEl = document.getElementById('autoFill');
        if (autoFillEl) autoFillEl.style.width = autoPercent + '%';
        
        const manualFillEl = document.getElementById('manualFill');
        if (manualFillEl) manualFillEl.style.width = manualPercent + '%';
    }
    
    Logger.info('Dados de consumo de água atualizados');
}

// ====================================================================
// ATUALIZAR PROGRESSO CIRCULAR
// ====================================================================
function updateCircularProgress(elementId, value, max) {
    const progressEl = document.getElementById(elementId);
    if (progressEl) {
        const percent = Math.min((value / max) * 100, 100);
        progressEl.setAttribute('stroke-dasharray', `${percent}, 100`);
    }
}

// ====================================================================
// DESTRUIR GRÁFICOS ANTIGOS
// ====================================================================
function destroyCharts() {
    Logger.info('Destruindo gráficos antigos...');
    Object.values(charts).forEach(chart => {
        if (chart) {
            try {
                chart.destroy();
            } catch (e) {
                Logger.warning('Erro ao destruir gráfico:', e);
            }
        }
    });
    charts = {
        activations: null,
        time: null,
        hourly: null,
        efficiency: null
    };
    chartsInitialized = false;
}

// ====================================================================
// INICIALIZAR GRÁFICOS
// ====================================================================
function initializeCharts() {
    Logger.info('Inicializando gráficos...');
    
    // Destruir gráficos existentes
    destroyCharts();
    
    // Aguardar um frame para garantir que os elementos estão visíveis
    requestAnimationFrame(() => {
        try {
            // 1️⃣ GRÁFICO DE ATIVAÇÕES
            const activationsCanvas = document.getElementById('activationsChart');
            if (activationsCanvas) {
                const ctx = activationsCanvas.getContext('2d');
                if (ctx) {
                    Logger.info('Criando gráfico de ativações...');
                    charts.activations = new Chart(ctx, {
                        type: 'bar',
                        data: {
                            labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                            datasets: [{
                                label: 'Ativações',
                                data: [0, 0, 0, 0, 0, 0, 0],
                                backgroundColor: 'rgba(75, 129, 201, 0.8)',
                                borderColor: 'rgba(75, 129, 201, 1)',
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
                    Logger.success('Gráfico de ativações criado!');
                } else {
                    Logger.error('Não foi possível obter contexto 2D para activationsChart');
                }
            } else {
                Logger.error('Canvas activationsChart não encontrado');
            }

            // 2️⃣ GRÁFICO DE TEMPO
            const timeCanvas = document.getElementById('timeChart');
            if (timeCanvas) {
                const ctx = timeCanvas.getContext('2d');
                if (ctx) {
                    Logger.info('Criando gráfico de tempo...');
                    charts.time = new Chart(ctx, {
                        type: 'line',
                        data: {
                            labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                            datasets: [{
                                label: 'Tempo (min)',
                                data: [0, 0, 0, 0, 0, 0, 0],
                                backgroundColor: 'rgba(75, 129, 201, 0.2)',
                                borderColor: 'rgba(75, 129, 201, 1)',
                                borderWidth: 3,
                                fill: true,
                                tension: 0.4,
                                pointRadius: 5,
                                pointBackgroundColor: 'rgba(75, 129, 201, 1)'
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
                    Logger.success('Gráfico de tempo criado!');
                }
            }

            // 3️⃣ GRÁFICO HORÁRIO
            const hourlyCanvas = document.getElementById('hourlyChart');
            if (hourlyCanvas) {
                const ctx = hourlyCanvas.getContext('2d');
                if (ctx) {
                    Logger.info('Criando gráfico horário...');
                    charts.hourly = new Chart(ctx, {
                        type: 'bar',
                        data: {
                            labels: Array.from({length: 24}, (_, i) => `${i}h`),
                            datasets: [{
                                label: 'Ativações',
                                data: Array(24).fill(0),
                                backgroundColor: 'rgba(75, 129, 201, 0.6)',
                                borderColor: 'rgba(75, 129, 201, 1)',
                                borderWidth: 1,
                                borderRadius: 4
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
                    Logger.success('Gráfico horário criado!');
                }
            }

            // 4️⃣ GRÁFICO DE EFICIÊNCIA
            const efficiencyCanvas = document.getElementById('efficiencyChart');
            if (efficiencyCanvas) {
                const ctx = efficiencyCanvas.getContext('2d');
                if (ctx) {
                    Logger.info('Criando gráfico de eficiência...');
                    charts.efficiency = new Chart(ctx, {
                        type: 'doughnut',
                        data: {
                            labels: ['Sucesso', 'Falhas'],
                            datasets: [{
                                data: [98, 2],
                                backgroundColor: [
                                    'rgba(16, 185, 129, 0.8)',
                                    'rgba(239, 68, 68, 0.8)'
                                ],
                                borderWidth: 0
                            }]
                        },
                        options: {
                            responsive: true,
                            maintainAspectRatio: false,
                            cutout: '75%',
                            plugins: {
                                legend: { display: false }
                            }
                        }
                    });
                    Logger.success('Gráfico de eficiência criado!');
                }
            }

            chartsInitialized = true;
            Logger.success('TODOS OS GRÁFICOS FORAM CRIADOS COM SUCESSO!');
            
            // Atualizar com dados reais se já tiver histórico
            if (allHistory && allHistory.length > 0) {
                const stats = calculateStatistics();
                updateCharts(stats);
            }
            
        } catch (error) {
            Logger.error('Erro ao criar gráficos', error);
        }
    });
}

// ====================================================================
// ATUALIZAR GRÁFICOS COM DADOS REAIS
// ====================================================================
function updateCharts(stats) {
    Logger.info('Atualizando gráficos com dados reais...');
    
    if (!chartsInitialized) {
        Logger.warning('Gráficos ainda não foram inicializados');
        return;
    }
    
    try {
        // Atualizar ativações por dia
        if (charts.activations) {
            charts.activations.data.datasets[0].data = stats.activationsByDay;
            charts.activations.update('none');
            Logger.success('Gráfico de ativações atualizado');
        }
        
        // Atualizar tempo por dia
        if (charts.time) {
            charts.time.data.datasets[0].data = stats.timeByDay;
            charts.time.update('none');
            Logger.success('Gráfico de tempo atualizado');
        }
        
        // Atualizar horário
        if (charts.hourly) {
            charts.hourly.data.datasets[0].data = stats.activationsByHour;
            charts.hourly.update('none');
            Logger.success('Gráfico horário atualizado');
        }
        
        Logger.success('Todos os gráficos atualizados!');
    } catch (error) {
        Logger.error('Erro ao atualizar gráficos', error);
    }
}

// ====================================================================
// INICIALIZAR SEÇÃO DADOS
// ====================================================================
function initializeDataSection() {
    Logger.info('Inicializando seção de dados...');
    
    const dadosSection = document.getElementById('dados');
    if (!dadosSection || !dadosSection.classList.contains('active')) {
        Logger.warning('Seção dados não está ativa');
        return;
    }
    
    // Aguardar 200ms para garantir que o CSS terminou de renderizar
    setTimeout(() => {
        initializeCharts();
    }, 200);
}

// ====================================================================
// TABS - GRÁFICOS/INSIGHTS IA
// ====================================================================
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

// ====================================================================
// HISTÓRICO DE ATIVIDADES
// ====================================================================
function initializeHistorySection() {
    const historyToggle = document.getElementById('historyToggle');
    const historySection = document.querySelector('.history-section');
    const loadMoreBtn = document.getElementById('loadMoreHistory');
    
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
    
    // Botão carregar mais
    if (loadMoreBtn) {
        const btn = loadMoreBtn.querySelector('.btn-load-more');
        if (btn) {
            btn.addEventListener('click', () => {
                historyItemsToShow += 5;
                updateHistoryDisplay();
            });
        }
    }
}

// ====================================================================
// ATUALIZAR EXIBIÇÃO DO HISTÓRICO
// ====================================================================
function updateHistoryDisplay() {
    const historyList = document.getElementById('historyList');
    const loadMoreBtn = document.getElementById('loadMoreHistory');
    const historyEmpty = document.getElementById('historyEmpty');
    const historyCount = document.getElementById('historyCount');
    
    if (!historyList) return;
    
    // Atualizar contador
    if (historyCount) {
        historyCount.textContent = `${allHistory.length} registros`;
    }
    
    // Verificar se está vazio
    if (allHistory.length === 0) {
        historyList.innerHTML = '';
        if (historyEmpty) historyEmpty.style.display = 'block';
        if (loadMoreBtn) loadMoreBtn.style.display = 'none';
        return;
    }
    
    if (historyEmpty) historyEmpty.style.display = 'none';
    
    // Mostrar apenas os primeiros N itens
    const itemsToRender = allHistory.slice(0, historyItemsToShow);
    
    historyList.innerHTML = itemsToRender.map(item => {
        const date = new Date(item.timestamp);
        const dateStr = date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
        const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        
        return `
            <div class="history-item">
                <div class="history-item-icon on">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>
                    </svg>
                </div>
                <div class="history-item-content">
                    <div class="history-item-title">Irrigação - ${item.espName}</div>
                    <div class="history-item-subtitle">Duração: ${item.tempoLigado}</div>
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
        loadMoreBtn.style.display = allHistory.length > historyItemsToShow ? 'block' : 'none';
    }
}

// ====================================================================
// PERIOD TABS
// ====================================================================
function initializePeriodTabs() {
    const periodTabs = document.querySelectorAll('.period-tab');
    
    periodTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            // Remover active de todas
            periodTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const period = tab.dataset.period;
            Logger.info(`Período selecionado: ${period}`);
            
            // Aqui você pode filtrar os dados por período
            // updateChartsForPeriod(period);
        });
    });
}

// ====================================================================
// FILTROS
// ====================================================================
function initializeFilters() {
    const deviceFilter = document.getElementById('deviceFilter');
    const periodFilter = document.getElementById('periodFilter');
    const exportBtn = document.getElementById('exportBtn');
    
    if (deviceFilter) {
        deviceFilter.addEventListener('change', (e) => {
            Logger.info(`Filtro de dispositivo: ${e.target.value}`);
            // Implementar filtro
        });
    }
    
    if (periodFilter) {
        periodFilter.addEventListener('change', (e) => {
            Logger.info(`Filtro de período: ${e.target.value}`);
            // Implementar filtro
        });
    }
    
    if (exportBtn) {
        exportBtn.addEventListener('click', exportData);
    }
}

// ====================================================================
// EXPORTAR DADOS
// ====================================================================
function exportData() {
    try {
        const stats = calculateStatistics();
        
        const dataToExport = {
            usuario: currentUserData.nome || currentUserData.email,
            dataExportacao: new Date().toLocaleString('pt-BR'),
            dispositivos: userDevices.length,
            estatisticas: {
                ativacoesTotal: stats.activationsMonth,
                ativacoesHoje: stats.activationsToday,
                tempoTotalMinutos: stats.timeWeek,
                consumoTotal: Math.round(stats.consumptionMonthly),
                custoEstimado: ((stats.consumptionMonthly / 1000) * 3.50).toFixed(2)
            },
            historico: allHistory.slice(0, 100).map(h => ({
                dispositivo: h.espName,
                data: h.data,
                duracao: h.tempoLigado,
                vazao: h.lm
            }))
        };
        
        const blob = new Blob([JSON.stringify(dataToExport, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aquaflux-dados-${Date.now()}.json`;
        a.click();
        
        showToast('Dados exportados com sucesso!', 'success');
        Logger.success('Dados exportados');
    } catch (error) {
        Logger.error('Erro ao exportar dados', error);
        showToast('Erro ao exportar dados', 'error');
    }
}

// ====================================================================
// SISTEMA DE NOTIFICAÇÕES (TOAST)
// ====================================================================
function showToast(message, type = 'info', duration = 5000) {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.className = 'toast-container';
        container.style.cssText = 'position:fixed;bottom:30px;right:30px;z-index:9999;display:flex;flex-direction:column;gap:10px;';
        document.body.appendChild(container);
    }
    
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };
    
    const colors = {
        success: '#10b981',
        error: '#ef4444',
        warning: '#f59e0b',
        info: '#3b82f6'
    };
    
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.style.cssText = `
        background: white;
        border-left: 4px solid ${colors[type]};
        padding: 16px 20px;
        border-radius: 12px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.15);
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 300px;
        animation: slideIn 0.3s ease-out;
    `;
    
    toast.innerHTML = `
        <span style="font-size: 20px;">${icons[type]}</span>
        <span style="flex: 1; color: #374151; font-size: 14px;">${message}</span>
        <button style="background: none; border: none; color: #9ca3af; cursor: pointer; font-size: 18px;">&times;</button>
    `;
    
    const closeBtn = toast.querySelector('button');
    closeBtn.addEventListener('click', () => removeToast(toast));
    
    container.appendChild(toast);
    
    if (duration > 0) {
        setTimeout(() => removeToast(toast), duration);
    }
}

function removeToast(toast) {
    toast.style.animation = 'slideOut 0.3s ease-out forwards';
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 300);
}

// ====================================================================
// ADICIONAR NO SEU home.js (arquivo que controla navegação)
// ====================================================================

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
    
    // ⭐ ADICIONE ESTA PARTE AQUI
    if (sectionId === 'dados') {
        // Usar setTimeout para garantir que a seção está visível
        setTimeout(() => {
            if (window.initializeDataSection) {
                window.initializeDataSection();
            }
        }, 150);
    }
}


// ====================================================================
// ADICIONAR ESTILOS DE ANIMAÇÃO
// ====================================================================
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(100%);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ====================================================================
// FIM DO SCRIPT
// ====================================================================
Logger.success('Script dados.js carregado e pronto!');
