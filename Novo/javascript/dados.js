// ====================================================================
// DADOS.JS - SISTEMA COMPLETO DE ANÁLISE DE DADOS AQUAFLUX
// Versão: 2.0 | Data: 07/12/2025
// Desenvolvido para análise detalhada de histórico e estatísticas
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
    console.log('✅ App Check inicializado com sucesso');
} catch (err) {
    console.warn('⚠️ App Check não inicializado:', err);
}

const database = getDatabase(app);

// ====================================================================
// VARIÁVEIS GLOBAIS
// ====================================================================
let currentUser = null;
let firebaseUserData = null;
let userDevices = [];
let allHistory = [];
let charts = {
    activations: null,
    time: null,
    hourly: null,
    efficiency: null
};
let statsCache = null;
let isLoading = false;

// ====================================================================
// SISTEMA DE LOGS AVANÇADO
// ====================================================================
const Logger = {
    info: (message, data = null) => {
        console.log(`ℹ️ [INFO] ${new Date().toLocaleTimeString()} - ${message}`, data || '');
    },
    success: (message, data = null) => {
        console.log(`✅ [SUCCESS] ${new Date().toLocaleTimeString()} - ${message}`, data || '');
    },
    warning: (message, data = null) => {
        console.warn(`⚠️ [WARNING] ${new Date().toLocaleTimeString()} - ${message}`, data || '');
    },
    error: (message, error = null) => {
        console.error(`❌ [ERROR] ${new Date().toLocaleTimeString()} - ${message}`, error || '');
    },
    debug: (message, data = null) => {
        console.log(`🔍 [DEBUG] ${new Date().toLocaleTimeString()} - ${message}`, data || '');
    }
};

// ====================================================================
// SISTEMA DE NOTIFICAÇÕES
// ====================================================================
function showNotification(message, type = 'info', duration = 5000) {
    Logger.info(`Notificação [${type}]: ${message}`);
    
    const container = document.getElementById('toast-container') || createToastContainer();
    
    const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
    };
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || icons.info}</div>
        <div class="toast-content">
            <div class="toast-message">${message}</div>
        </div>
        <button class="toast-close" aria-label="Fechar">×</button>
    `;
    
    container.appendChild(toast);
    
    // Animar entrada
    setTimeout(() => toast.classList.add('show'), 10);
    
    // Fechar ao clicar no X
    toast.querySelector('.toast-close').onclick = () => removeToast(toast);
    
    // Auto-fechar
    if (duration > 0) {
        setTimeout(() => removeToast(toast), duration);
    }
    
    return toast;
}

function createToastContainer() {
    const container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
    return container;
}

function removeToast(toast) {
    toast.classList.remove('show');
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 300);
}

// ====================================================================
// INICIALIZAÇÃO
// ====================================================================
document.addEventListener('DOMContentLoaded', async () => {
    Logger.info('========================================');
    Logger.info('SISTEMA DE DADOS AQUAFLUX INICIANDO');
    Logger.info('========================================');
    
    // Verificar autenticação
    if (!initializeUser()) {
        Logger.error('Falha na autenticação do usuário');
        return;
    }
    
    // Inicializar interface
    initializeUI();
    
    // Carregar dados
    await loadAllData();
    
    // Inicializar componentes
    initializeCharts();
    setupEventListeners();
    
    Logger.success('Sistema inicializado com sucesso!');
    showNotification('Sistema de dados carregado com sucesso!', 'success');
});

// ====================================================================
// AUTENTICAÇÃO E USUÁRIO
// ====================================================================
function initializeUser() {
    Logger.info('Verificando autenticação do usuário...');
    
    const userData = localStorage.getItem('aquaflux_user_data');
    
    if (!userData) {
        Logger.warning('Usuário não autenticado, redirecionando...');
        showNotification('Sessão expirada. Redirecionando para login...', 'warning');
        setTimeout(() => window.location.href = 'login.html', 2000);
        return false;
    }
    
    try {
        currentUser = JSON.parse(userData);
        Logger.success('Usuário autenticado', { 
            nome: currentUser.nome, 
            userId: currentUser.userId 
        });
        return true;
    } catch (error) {
        Logger.error('Erro ao processar dados do usuário', error);
        localStorage.removeItem('aquaflux_user_data');
        window.location.href = 'login.html';
        return false;
    }
}

function initializeUI() {
    Logger.info('Inicializando interface do usuário...');
    
    // Atualizar nome do usuário
    const userNameEl = document.getElementById('user-name');
    if (userNameEl && currentUser) {
        userNameEl.textContent = currentUser.nome || currentUser.email || 'Usuário';
    }
    
    // Botão voltar
    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            Logger.info('Navegando de volta para o painel');
            window.location.href = 'painel.html';
        });
    }
    
    // Botão logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            Logger.info('Realizando logout');
            localStorage.removeItem('aquaflux_user_data');
            showNotification('Logout realizado com sucesso', 'success');
            setTimeout(() => window.location.href = 'login.html', 1000);
        });
    }
    
    Logger.success('Interface inicializada');
}

// ====================================================================
// CARREGAMENTO DE DADOS
// ====================================================================
async function loadAllData() {
    if (isLoading) {
        Logger.warning('Carregamento já em andamento, aguarde...');
        return;
    }
    
    isLoading = true;
    Logger.info('Iniciando carregamento completo de dados...');
    
    try {
        // Carregar dados do usuário
        await loadUserData();
        
        // Carregar dispositivos
        await loadUserDevices();
        
        // Carregar histórico
        await loadHistoryData();
        
        // Processar e exibir dados
        processAndDisplayData();
        
        Logger.success('Todos os dados carregados com sucesso!');
        showNotification('Dados atualizados com sucesso!', 'success', 3000);
        
    } catch (error) {
        Logger.error('Erro ao carregar dados', error);
        showNotification('Erro ao carregar dados. Tente novamente.', 'error');
    } finally {
        isLoading = false;
    }
}

async function loadUserData() {
    Logger.info('Carregando dados do usuário do Firebase...');
    
    try {
        const userRef = ref(database, `users/${currentUser.userId}`);
        const snapshot = await get(userRef);
        
        if (snapshot.exists()) {
            firebaseUserData = snapshot.val();
            Logger.success('Dados do usuário carregados', {
                nome: firebaseUserData.nome,
                email: firebaseUserData.email
            });
        } else {
            Logger.error('Dados do usuário não encontrados no Firebase');
            showNotification('Dados do usuário não encontrados', 'error');
        }
    } catch (error) {
        Logger.error('Erro ao carregar dados do usuário', error);
        throw error;
    }
}

async function loadUserDevices() {
    Logger.info('Carregando dispositivos do usuário...');
    
    userDevices = [];
    
    try {
        const arduinosRef = ref(database, 'arduinos');
        const snapshot = await get(arduinosRef);
        
        if (snapshot.exists()) {
            const arduinos = snapshot.val();
            
            Object.keys(arduinos).forEach(espId => {
                const esp = arduinos[espId];
                
                // Verificar se o ESP pertence ao usuário atual
                if (esp && esp.userId === currentUser.userId) {
                    userDevices.push({
                        id: espId,
                        name: esp.deviceName || espId.replace('_', ' '),
                        online: !!esp.online,
                        state: esp.state || false,
                        lastSeen: esp.lastSeen || 0,
                        waterFlow: esp.waterFlow || 5.0
                    });
                    Logger.debug(`Dispositivo encontrado: ${espId}`, esp);
                }
            });
            
            Logger.success(`Total de dispositivos encontrados: ${userDevices.length}`, userDevices);
        } else {
            Logger.warning('Nenhum dispositivo encontrado no Firebase');
        }
    } catch (error) {
        Logger.error('Erro ao carregar dispositivos', error);
        throw error;
    }
}

async function loadHistoryData() {
    Logger.info('Carregando histórico de ativações...');
    
    allHistory = [];
    
    try {
        const historyRef = ref(database, 'history');
        const snapshot = await get(historyRef);
        
        if (snapshot.exists()) {
            const historyData = snapshot.val();
            Logger.debug('Dados brutos do histórico:', historyData);
            
            // Processar cada ESP
            Object.keys(historyData).forEach(espId => {
                const userDevice = userDevices.find(device => device.id === espId);
                
                if (userDevice) {
                    const espHistory = historyData[espId];
                    Logger.debug(`Processando histórico do ESP: ${espId}`);
                    
                    // Processar cada ativação
                    Object.keys(espHistory).forEach(activationId => {
                        const record = espHistory[activationId];
                        
                        // Validar dados do registro
                        if (!record || typeof record !== 'object') {
                            Logger.warning(`Registro inválido: ${activationId}`, record);
                            return;
                        }
                        
                        // Extrair dados com valores padrão seguros
                        const data = record.data || '';
                        const tempoLigado = record.tempoLigado || '00:00:00.00';
                        const lm = parseFloat(record.lm) || 5.0;
                        const tipo = record.tipo || 'manual'; // manual ou automatico
                        const espIdFromRecord = record.espId || espId;
                        
                        // Criar registro completo
                        const historyRecord = {
                            id: activationId,
                            espId: espIdFromRecord,
                            espName: userDevice.name,
                            data: data,
                            tempoLigado: tempoLigado,
                            lm: lm,
                            tipo: tipo,
                            userId: record.userId || currentUser.userId,
                            timestamp: parseDateTime(data, tempoLigado)
                        };
                        
                        allHistory.push(historyRecord);
                        Logger.debug(`Registro processado: ${activationId}`, historyRecord);
                    });
                }
            });
            
            // Ordenar por timestamp (mais recente primeiro)
            allHistory.sort((a, b) => b.timestamp - a.timestamp);
            
            Logger.success(`Total de registros carregados: ${allHistory.length}`);
            Logger.debug('Primeiros 5 registros:', allHistory.slice(0, 5));
            
        } else {
            Logger.warning('Nenhum histórico encontrado no Firebase');
        }
    } catch (error) {
        Logger.error('Erro ao carregar histórico', error);
        throw error;
    }
}

// ====================================================================
// PROCESSAMENTO DE DADOS
// ====================================================================
function parseDateTime(dateStr, timeStr) {
    try {
        // Validar entrada
        if (!dateStr || typeof dateStr !== 'string') {
            Logger.warning('Data inválida recebida:', dateStr);
            return Date.now();
        }
        
        // Formato esperado: "DD/MM/YYYY"
        const dateParts = dateStr.split('/');
        if (dateParts.length !== 3) {
            Logger.warning('Formato de data inválido:', dateStr);
            return Date.now();
        }
        
        const [day, month, year] = dateParts.map(Number);
        
        // Processar tempo (formato: "HH:MM:SS.mm")
        const cleanTime = (timeStr || '00:00:00.00').split('.')[0]; // Remover milissegundos
        const timeParts = cleanTime.split(':').map(Number);
        const hour = timeParts[0] || 0;
        const minute = timeParts[1] || 0;
        const second = timeParts[2] || 0;
        
        const timestamp = new Date(year, month - 1, day, hour, minute, second).getTime();
        
        // Validar timestamp
        if (isNaN(timestamp)) {
            Logger.warning('Timestamp inválido gerado:', { dateStr, timeStr });
            return Date.now();
        }
        
        return timestamp;
        
    } catch (error) {
        Logger.error('Erro ao converter data/hora', error);
        return Date.now();
    }
}

function parseTempoLigado(tempoStr) {
    try {
        // Formato esperado: "HH:MM:SS.mm" ou "HH:MM:SS"
        const cleanTime = (tempoStr || '00:00:00').split('.')[0];
        const parts = cleanTime.split(':').map(Number);
        
        const hours = parts[0] || 0;
        const minutes = parts[1] || 0;
        const seconds = parts[2] || 0;
        
        // Retornar tempo em minutos
        return hours * 60 + minutes + seconds / 60;
        
    } catch (error) {
        Logger.error('Erro ao processar tempo ligado', error);
        return 0;
    }
}

function processAndDisplayData() {
    Logger.info('Processando e exibindo dados...');
    
    // Calcular estatísticas
    const stats = calculateStatistics();
    statsCache = stats;
    
    // Atualizar interface
    updateStatCards(stats);
    updateCharts(stats);
    updateHistoryTable();
    updateWaterConsumption(stats);
    
    Logger.success('Dados processados e exibidos com sucesso!');
}

function calculateStatistics() {
    Logger.info('Calculando estatísticas...');
    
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
        dailyData: {},
        manualActivations: 0,
        autoActivations: 0,
        manualConsumption: 0,
        autoConsumption: 0
    };
    
    allHistory.forEach(record => {
        const recordDate = new Date(record.timestamp);
        const timeMinutes = parseTempoLigado(record.tempoLigado);
        const consumption = record.lm * timeMinutes; // L/min * minutos = litros
        
        // Estatísticas por tipo
        if (record.tipo === 'automatico') {
            stats.autoActivations++;
            stats.autoConsumption += consumption;
        } else {
            stats.manualActivations++;
            stats.manualConsumption += consumption;
        }
        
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
            
            const dayOfWeek = recordDate.getDay();
            stats.activationsByDay[dayOfWeek]++;
            stats.timeByDay[dayOfWeek] += timeMinutes;
        }
        
        // Distribuição por hora
        const hour = recordDate.getHours();
        if (!isNaN(hour) && hour >= 0 && hour < 24) {
            stats.activationsByHour[hour]++;
        }
        
        // Dados diários detalhados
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
    
    Logger.success('Estatísticas calculadas', stats);
    return stats;
}

// ====================================================================
// ATUALIZAÇÃO DA INTERFACE
// ====================================================================
function updateStatCards(stats) {
    Logger.info('Atualizando cards de estatísticas...');
    
    // Ativações do mês
    updateElement('totalActivationsMonth', stats.activationsMonth);
    
    // Ativações hoje
    updateElement('activationsToday', stats.activationsToday);
    
    // Tempo hoje
    updateElement('timeTodayMinutes', `${Math.round(stats.timeToday)}min`);
    
    // Tempo da semana
    updateElement('timeWeekHours', `${(stats.timeWeek / 60).toFixed(1)}h`);
    
    // Consumo
    updateElement('dailyWaterConsumption', `${Math.round(stats.consumptionDaily)}L`);
    updateElement('weeklyWaterConsumption', `${Math.round(stats.consumptionWeekly)}L`);
    updateElement('monthlyWaterConsumption', `${Math.round(stats.consumptionMonthly)}L`);
    
    // Custo estimado (R$ 3,50/m³ = R$ 0,0035/L)
    const cost = (stats.consumptionMonthly / 1000) * 3.50;
    updateElement('estimatedCost', `R$ ${cost.toFixed(2)}`);
    
    Logger.success('Cards atualizados');
}

function updateWaterConsumption(stats) {
    Logger.info('Atualizando consumo de água...');
    
    // Consumo automático e manual
    updateElement('autoConsumption', `${Math.round(stats.autoConsumption)}L`);
    updateElement('manualConsumption', `${Math.round(stats.manualConsumption)}L`);
    
    // Calcular porcentagens
    const total = stats.autoConsumption + stats.manualConsumption;
    if (total > 0) {
        const autoPercent = (stats.autoConsumption / total) * 100;
        const manualPercent = (stats.manualConsumption / total) * 100;
        
        // Atualizar barras de progresso
        const autoFill = document.getElementById('autoFill');
        const manualFill = document.getElementById('manualFill');
        
        if (autoFill) autoFill.style.width = `${autoPercent}%`;
        if (manualFill) manualFill.style.width = `${manualPercent}%`;
    }
    
    // Atualizar círculos de progresso
    updateProgressCircle('dailyProgress', stats.consumptionDaily, 50);
    updateProgressCircle('weeklyProgress', stats.consumptionWeekly, 350);
    updateProgressCircle('monthlyProgress', stats.consumptionMonthly, 1500);
    
    Logger.success('Consumo de água atualizado');
}

function updateProgressCircle(elementId, value, max) {
    const element = document.getElementById(elementId);
    if (element) {
        const percent = Math.min((value / max) * 100, 100);
        element.setAttribute('stroke-dasharray', `${percent}, 100`);
    }
}

function updateElement(id, value) {
    const element = document.getElementById(id);
    if (element) {
        element.textContent = value;
    } else {
        Logger.warning(`Elemento não encontrado: ${id}`);
    }
}

// ====================================================================
// GRÁFICOS
// ====================================================================
function initializeCharts() {
    Logger.info('Inicializando gráficos...');
    
    // Configuração global do Chart.js
    Chart.defaults.font.family = 'Inter, sans-serif';
    Chart.defaults.color = '#6b7280';
    
    // Gráfico de ativações
    const activationsCanvas = document.getElementById('activationsChart');
    if (activationsCanvas) {
        charts.activations = new Chart(activationsCanvas, {
            type: 'bar',
            data: {
                labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                datasets: [{
                    label: 'Ativações',
                    data: Array(7).fill(0),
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
        Logger.success('Gráfico de ativações criado');
    }
    
    // Gráfico de tempo
    const timeCanvas = document.getElementById('timeChart');
    if (timeCanvas) {
        charts.time = new Chart(timeCanvas, {
            type: 'line',
            data: {
                labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                datasets: [{
                    label: 'Tempo (minutos)',
                    data: Array(7).fill(0),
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
        Logger.success('Gráfico de tempo criado');
    }
    
    // Gráfico horário
    const hourlyCanvas = document.getElementById('hourlyChart');
    if (hourlyCanvas) {
        charts.hourly = new Chart(hourlyCanvas, {
            type: 'bar',
            data: {
                labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
                datasets: [{
                    label: 'Ativações',
                    data: Array(24).fill(0),
                    backgroundColor: 'rgba(75, 129, 201, 0.6)',
                    borderColor: 'rgba(75, 129, 201, 1)',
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
        Logger.success('Gráfico horário criado');
    }
    
    // Gráfico de eficiência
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
                plugins: {
                    legend: { position: 'bottom' }
                }
            }
        });
        Logger.success('Gráfico de eficiência criado');
    }
    
    Logger.success('Todos os gráficos inicializados');
}

function updateCharts(stats) {
    Logger.info('Atualizando gráficos...');
    
    if (charts.activations) {
        charts.activations.data.datasets[0].data = stats.activationsByDay;
        charts.activations.update();
        Logger.debug('Gráfico de ativações atualizado');
    }
    
    if (charts.time) {
        charts.time.data.datasets[0].data = stats.timeByDay;
        charts.time.update();
        Logger.debug('Gráfico de tempo atualizado');
    }
    
    if (charts.hourly) {
        charts.hourly.data.datasets[0].data = stats.activationsByHour;
        charts.hourly.update();
        Logger.debug('Gráfico horário atualizado');
    }
    
    if (charts.efficiency) {
        charts.efficiency.update();
        Logger.debug('Gráfico de eficiência atualizado');
    }
    
    Logger.success('Todos os gráficos atualizados');
}

// ====================================================================
// TABELA DE HISTÓRICO
// ====================================================================
function updateHistoryTable() {
    Logger.info('Atualizando tabela de histórico...');
    
    const tableBody = document.getElementById('historyTableBody');
    if (!tableBody) {
        Logger.warning('Elemento historyTableBody não encontrado');
        return;
    }
    
    tableBody.innerHTML = '';
    
    // Mostrar apenas os 50 registros mais recentes
    const recentHistory = allHistory.slice(0, 50);
    
    if (recentHistory.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 20px; color: #6b7280;">
                    Nenhum registro de histórico disponível
                </td>
            </tr>
        `;
        Logger.info('Nenhum histórico para exibir');
        return;
    }
    
    recentHistory.forEach(record => {
        const row = document.createElement('tr');
        
        const timeMinutes = parseTempoLigado(record.tempoLigado);
        const consumption = Math.round(record.lm * timeMinutes);
        const tipoLabel = record.tipo === 'automatico' ? 'Automático' : 'Manual';
        const tipoClass = record.tipo === 'automatico' ? 'action-badge-auto' : 'action-badge-manual';
        
        row.innerHTML = `
            <td>${record.data || 'N/A'}</td>
            <td><span class="device-badge">${escapeHtml(record.espName)}</span></td>
            <td><span class="${tipoClass}">${tipoLabel}</span></td>
            <td>${record.tempoLigado}</td>
            <td>${consumption}L</td>
            <td><span class="origin-badge">ESP</span></td>
            <td><span class="status-badge status-success">✓</span></td>
        `;
        
        tableBody.appendChild(row);
    });
    
    Logger.success(`Tabela atualizada com ${recentHistory.length} registros`);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ====================================================================
// EVENT LISTENERS
// ====================================================================
function setupEventListeners() {
    Logger.info('Configurando event listeners...');
    
    // Botão de atualizar dados
    const refreshBtn = document.getElementById('refreshDataBtn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', async () => {
            Logger.info('Atualização manual solicitada');
            showNotification('Atualizando dados...', 'info', 2000);
            await loadAllData();
        });
    }
    
    // Filtro de período
    const periodFilter = document.getElementById('periodFilter');
    if (periodFilter) {
        periodFilter.addEventListener('change', (e) => {
            Logger.info(`Filtro de período alterado: ${e.target.value}`);
            // Implementar filtragem
        });
    }
    
    // Filtro de dispositivo
    const deviceFilter = document.getElementById('deviceFilter');
    if (deviceFilter) {
        deviceFilter.addEventListener('change', (e) => {
            Logger.info(`Filtro de dispositivo alterado: ${e.target.value}`);
            // Implementar filtragem
        });
    }
    
    // Botão de exportar
    const exportBtn = document.getElementById('exportBtn');
    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            Logger.info('Exportação de dados solicitada');
            exportData();
        });
    }
    
    Logger.success('Event listeners configurados');
}

// ====================================================================
// EXPORTAÇÃO DE DADOS
// ====================================================================
function exportData() {
    Logger.info('Exportando dados...');
    
    try {
        const csvContent = generateCSV();
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        
        link.setAttribute('href', url);
        link.setAttribute('download', `aquaflux_dados_${new Date().getTime()}.csv`);
        link.style.visibility = 'hidden';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        Logger.success('Dados exportados com sucesso');
        showNotification('Dados exportados com sucesso!', 'success');
        
    } catch (error) {
        Logger.error('Erro ao exportar dados', error);
        showNotification('Erro ao exportar dados', 'error');
    }
}

function generateCSV() {
    const headers = ['Data', 'Hora', 'Dispositivo', 'Tipo', 'Tempo Ligado', 'Vazão (L/min)', 'Consumo (L)'];
    const rows = [headers.join(',')];
    
    allHistory.forEach(record => {
        const timeMinutes = parseTempoLigado(record.tempoLigado);
        const consumption = (record.lm * timeMinutes).toFixed(2);
        const date = new Date(record.timestamp);
        
        const row = [
            date.toLocaleDateString('pt-BR'),
            date.toLocaleTimeString('pt-BR'),
            record.espName,
            record.tipo === 'automatico' ? 'Automático' : 'Manual',
            record.tempoLigado,
            record.lm.toFixed(1),
            consumption
        ];
        
        rows.push(row.join(','));
    });
    
    return rows.join('\n');
}

// ====================================================================
// UTILITÁRIOS
// ====================================================================
function formatTime(minutes) {
    const hours = Math.floor(minutes / 60);
    const mins = Math.floor(minutes % 60);
    return `${hours}h ${mins}min`;
}

function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('pt-BR');
}

// ====================================================================
// FINALIZAÇÃO
// ====================================================================
Logger.success('========================================');
Logger.success('DADOS.JS CARREGADO COM SUCESSO');
Logger.success('Versão: 2.0 | Desenvolvido para AquaFlux');
Logger.success('========================================');
