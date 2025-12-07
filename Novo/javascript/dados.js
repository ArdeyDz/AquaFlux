// dados.js - Sistema completo de análise de dados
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
let userDevices = [];
let allHistory = [];
let charts = {
    activations: null,
    time: null,
    hour: null,
    efficiency: null
};

// ========== INICIALIZAÇÃO ==========
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Iniciando sistema de dados...');
    
    const userData = localStorage.getItem('aquaflux_user_data');
    if (!userData) {
        console.log('❌ Usuário não logado');
        window.location.href = 'login.html';
        return;
    }

    try {
        currentUserData = JSON.parse(userData);
        console.log('✅ Usuário carregado:', currentUserData.email);
    } catch (error) {
        console.error('❌ Erro ao parsear dados do usuário:', error);
        localStorage.removeItem('aquaflux_user_data');
        window.location.href = 'login.html';
        return;
    }

    initializeUserInterface();
    showLoadingMessage('Carregando seus dispositivos e histórico...');
    
    await loadUserDevices();
    await loadAllHistory();
    
    if (allHistory.length === 0) {
        showEmptyState();
    } else {
        initializeCharts();
        processAndDisplayData();
    }
    
    hideLoadingMessage();
    console.log('✅ Sistema carregado com sucesso!');
});

// ========== INTERFACE DO USUÁRIO ==========
function initializeUserInterface() {
    const userNameElement = document.getElementById('user-name');
    if (userNameElement && currentUserData) {
        userNameElement.textContent = currentUserData.nome || currentUserData.email || 'Usuário';
    }

    const backBtn = document.getElementById('backBtn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = 'painel.html';
        });
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('aquaflux_user_data');
            window.location.href = 'login.html';
        });
    }
}

// ========== CARREGAR DISPOSITIVOS DO USUÁRIO ==========
async function loadUserDevices() {
    console.log('📡 Buscando dispositivos do usuário...');
    userDevices = [];
    
    try {
        const arduinosRef = ref(database, 'arduinos');
        const snapshot = await get(arduinosRef);
        
        if (!snapshot.exists()) {
            console.log('⚠️ Nenhum dispositivo encontrado no Firebase');
            return;
        }

        const arduinos = snapshot.val();
        const userEmail = currentUserData.email;
        const userId = currentUserData.userId;
        
        Object.keys(arduinos).forEach(espId => {
            const esp = arduinos[espId];
            
            // Verifica se o ESP pertence ao usuário (por userId ou email)
            if (esp && (esp.controlledBy === userId || esp.controlledBy === userEmail)) {
                userDevices.push({
                    id: espId,
                    name: esp.deviceName || espId,
                    online: !!esp.online,
                    state: esp.state || false,
                    lm: esp.lm || 0,
                    lastSeen: esp.lastSeen || 0
                });
                console.log(`✅ Dispositivo encontrado: ${espId} (${esp.deviceName})`);
            }
        });
        
        console.log(`✅ Total: ${userDevices.length} dispositivo(s)`);
        
    } catch (error) {
        console.error('❌ Erro ao carregar dispositivos:', error);
        showMessage('Erro ao carregar dispositivos', 'error');
    }
}

// ========== CARREGAR TODO O HISTÓRICO ==========
async function loadAllHistory() {
    console.log('📜 Carregando histórico de ativações...');
    allHistory = [];
    
    if (userDevices.length === 0) {
        console.log('⚠️ Nenhum dispositivo cadastrado, não há histórico para carregar');
        return;
    }
    
    try {
        const historyRef = ref(database, 'history');
        const snapshot = await get(historyRef);
        
        if (!snapshot.exists()) {
            console.log('⚠️ Nenhum histórico encontrado no Firebase');
            return;
        }

        const historyData = snapshot.val();
        const userEmail = currentUserData.email;
        
        // Percorre todos os ESPs no histórico
        Object.keys(historyData).forEach(espId => {
            // Verifica se o ESP pertence ao usuário
            const userDevice = userDevices.find(device => device.id === espId);
            
            if (userDevice) {
                const espHistory = historyData[espId];
                
                // Percorre todos os registros de histórico desse ESP
                Object.keys(espHistory).forEach(historyId => {
                    const record = espHistory[historyId];
                    
                    // Verifica se o registro pertence ao usuário
                    if (record && record.userId === userEmail) {
                        allHistory.push({
                            id: historyId,
                            espId: espId,
                            espName: userDevice.name,
                            data: record.data || 'Data não informada',
                            tempoLigado: record.tempoLigado || '00:00:00',
                            lm: Number(record.lm) || userDevice.lm || 0,
                            tipo: record.tipo || 'manual',
                            userId: record.userId,
                            timestamp: parseDateTime(record.data, record.tempoLigado)
                        });
                    }
                });
                
                console.log(`✅ ${espId}: ${Object.keys(espHistory).length} registro(s)`);
            }
        });
        
        // Ordena do mais recente para o mais antigo
        allHistory.sort((a, b) => b.timestamp - a.timestamp);
        
        console.log(`✅ Total de registros carregados: ${allHistory.length}`);
        
    } catch (error) {
        console.error('❌ Erro ao carregar histórico:', error);
        showMessage('Erro ao carregar histórico', 'error');
    }
}

// ========== CONVERTER DATA/HORA PARA TIMESTAMP ==========
function parseDateTime(dateStr, timeStr) {
    try {
        if (!dateStr || typeof dateStr !== 'string') {
            return Date.now();
        }

        // Formato esperado: "DD/MM/YYYY"
        const dateParts = dateStr.split('/');
        if (dateParts.length !== 3) {
            return Date.now();
        }

        const [day, month, year] = dateParts.map(Number);
        
        // Formato esperado: "HH:MM:SS" ou "HH:MM:SS.mmm"
        const timeParts = (timeStr || '00:00:00').split(':');
        const hour = parseInt(timeParts[0]) || 0;
        const minute = parseInt(timeParts[1]) || 0;
        const secondPart = timeParts[2] || '0';
        const second = parseInt(secondPart.split('.')[0]) || 0;

        return new Date(year, month - 1, day, hour, minute, second).getTime();
    } catch (error) {
        console.error('❌ Erro ao converter data:', dateStr, timeStr, error);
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
    
    console.log('✅ Dados exibidos com sucesso!');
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
        timeToday: 0,
        timeWeek: 0,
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
        
        // Parse tempo ligado (formato: HH:MM:SS ou HH:MM:SS.mmm)
        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const hours = parseInt(timeParts[0]) || 0;
        const minutes = parseInt(timeParts[1]) || 0;
        const secondsPart = timeParts[2] || '0';
        const seconds = parseFloat(secondsPart) || 0;
        
        const timeMinutes = (hours * 60) + minutes + (seconds / 60);
        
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
            
            const dayOfWeek = recordDate.getDay();
            stats.activationsByDay[dayOfWeek]++;
            stats.timeByDay[dayOfWeek] += timeMinutes;
        }

        // Distribuição por hora
        const hour = recordDate.getHours();
        if (hour >= 0 && hour < 24) {
            stats.activationsByHour[hour]++;
        }

        // Dados diários agregados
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
        timeTodayEl.textContent = `${Math.round(stats.timeToday)}min`;
    }

    // Tempo da semana (horas)
    const timeWeekEl = document.getElementById('timeWeekHours');
    if (timeWeekEl) {
        timeTodayEl.textContent = `${(stats.timeWeek / 60).toFixed(1)}h`;
    }

    // Consumo diário
    const consumptionDailyEl = document.getElementById('dailyWaterConsumption');
    if (consumptionDailyEl) {
        consumptionDailyEl.textContent = `${Math.round(stats.consumptionDaily)}L`;
    }

    // Consumo semanal
    const consumptionWeeklyEl = document.getElementById('weeklyWaterConsumption');
    if (consumptionWeeklyEl) {
        consumptionWeeklyEl.textContent = `${Math.round(stats.consumptionWeekly)}L`;
    }

    // Consumo mensal
    const consumptionMonthlyEl = document.getElementById('monthlyWaterConsumption');
    if (consumptionMonthlyEl) {
        consumptionMonthlyEl.textContent = `${Math.round(stats.consumptionMonthly)}L`;
    }

    // Custo estimado (R$ 3,50 por m³)
    const costEl = document.getElementById('estimatedCost');
    if (costEl) {
        const cost = (stats.consumptionMonthly / 1000) * 3.50;
        costEl.textContent = `R$ ${cost.toFixed(2)}`;
    }
}

// ========== INICIALIZAR GRÁFICOS ==========
function initializeCharts() {
    console.log('📊 Inicializando gráficos...');

    // Gráfico de Ativações por Dia da Semana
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
                plugins: {
                    legend: { display: false },
                    title: {
                        display: true,
                        text: 'Ativações por Dia da Semana'
                    }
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

    // Gráfico de Tempo de Irrigação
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
                plugins: {
                    legend: { display: false },
                    title: {
                        display: true,
                        text: 'Tempo de Irrigação por Dia'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return value + 'min';
                            }
                        }
                    }
                }
            }
        });
    }

    // Gráfico de Distribuição Horária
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
                plugins: {
                    legend: { display: false },
                    title: {
                        display: true,
                        text: 'Distribuição de Ativações por Hora'
                    }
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

    // Gráfico de Eficiência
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
                    legend: { position: 'bottom' },
                    title: {
                        display: true,
                        text: 'Eficiência do Sistema'
                    }
                }
            }
        });
    }
}

// ========== ATUALIZAR GRÁFICOS ==========
function updateCharts(stats) {
    console.log('📊 Atualizando gráficos com dados reais...');

    if (charts.activations) {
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

    if (charts.efficiency) {
        charts.efficiency.update();
    }
}

// ========== ATUALIZAR TABELA DE HISTÓRICO ==========
function updateHistoryTable() {
    console.log('📋 Atualizando tabela de histórico...');
    
    const tableBody = document.getElementById('historyTableBody');
    if (!tableBody) {
        console.warn('⚠️ Elemento historyTableBody não encontrado');
        return;
    }

    tableBody.innerHTML = '';

    if (allHistory.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px;">
                    <div style="color: #6b7280; font-size: 14px;">
                        <i class="fas fa-inbox" style="font-size: 48px; margin-bottom: 16px; display: block;"></i>
                        Nenhum registro de ativação encontrado
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    // Exibe os 100 registros mais recentes
    const recentHistory = allHistory.slice(0, 100);
    
    recentHistory.forEach(record => {
        // Calcula tempo em minutos
        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const hours = parseInt(timeParts[0]) || 0;
        const minutes = parseInt(timeParts[1]) || 0;
        const seconds = parseFloat(timeParts[2] || 0);
        const timeMinutes = (hours * 60) + minutes + (seconds / 60);
        
        // Calcula consumo
        const consumption = Math.round((Number(record.lm) || 0) * timeMinutes);
        
        // Formata hora de ativação
        const recordDate = new Date(record.timestamp);
        const hora = recordDate.toLocaleTimeString('pt-BR', { 
            hour: '2-digit', 
            minute: '2-digit' 
        });

        // Define ícone do tipo
        let tipoIcon = '';
        let tipoClass = '';
        if (record.tipo === 'manual') {
            tipoIcon = '<i class="fas fa-hand-pointer"></i>';
            tipoClass = 'badge-manual';
        } else if (record.tipo === 'agendamento') {
            tipoIcon = '<i class="fas fa-clock"></i>';
            tipoClass = 'badge-scheduled';
        } else {
            tipoIcon = '<i class="fas fa-cog"></i>';
            tipoClass = 'badge-auto';
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${record.data}</td>
            <td>${hora}</td>
            <td><strong>${record.espName}</strong><br><small style="color: #6b7280;">${record.espId}</small></td>
            <td>${record.tempoLigado}</td>
            <td>${consumption}L</td>
            <td><span class="badge ${tipoClass}">${tipoIcon} ${record.tipo}</span></td>
        `;
        
        tableBody.appendChild(row);
    });

    // Atualiza contador de registros
    const recordCount = document.getElementById('historyRecordCount');
    if (recordCount) {
        recordCount.textContent = `${allHistory.length} registros`;
    }
}

// ========== MENSAGENS E ESTADOS ==========
function showMessage(message, type = 'info') {
    console.log(`[${type.toUpperCase()}] ${message}`);
    // Implementar sistema de notificação toast se necessário
}

function showLoadingMessage(message) {
    const loadingEl = document.getElementById('loadingMessage');
    if (loadingEl) {
        loadingEl.textContent = message;
        loadingEl.style.display = 'block';
    }
}

function hideLoadingMessage() {
    const loadingEl = document.getElementById('loadingMessage');
    if (loadingEl) {
        loadingEl.style.display = 'none';
    }
}

function showEmptyState() {
    console.log('📭 Nenhum dado para exibir');
    
    const mainContent = document.querySelector('.data-content');
    if (mainContent) {
        mainContent.innerHTML = `
            <div style="text-align: center; padding: 60px 20px;">
                <i class="fas fa-chart-line" style="font-size: 72px; color: #d1d5db; margin-bottom: 24px;"></i>
                <h2 style="color: #374151; margin-bottom: 12px;">Nenhum dado disponível</h2>
                <p style="color: #6b7280; margin-bottom: 24px;">
                    Você ainda não possui registros de ativação.<br>
                    Comece a usar seus dispositivos para visualizar estatísticas aqui.
                </p>
                <button onclick="window.location.href='painel.html'" class="btn-primary">
                    <i class="fas fa-arrow-left"></i> Voltar ao Painel
                </button>
            </div>
        `;
    }
}

// ========== EXPORTAR FUNÇÕES (se necessário) ==========
window.refreshData = async function() {
    showLoadingMessage('Atualizando dados...');
    await loadUserDevices();
    await loadAllHistory();
    if (allHistory.length > 0) {
        processAndDisplayData();
    }
    hideLoadingMessage();
};

console.log('✅ dados.js carregado com sucesso!');
