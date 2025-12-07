// dados.js - VERSÃO FINAL CORRIGIDA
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
        console.error('❌ Erro ao parsear dados:', error);
        localStorage.removeItem('aquaflux_user_data');
        window.location.href = 'login.html';
        return;
    }

    initializeUserInterface();
    
    await loadUserDevices();
    await loadAllHistory();
    
    if (allHistory.length === 0) {
        console.log('⚠️ Nenhum dado para exibir');
        showEmptyMessage();
    } else {
        initializeCharts();
        processAndDisplayData();
    }
    
    console.log('✅ Sistema carregado!');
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
            console.log('⚠️ Nenhum dispositivo no Firebase');
            return;
        }

        const arduinos = snapshot.val();
        const userEmail = currentUserData.email;
        const userId = currentUserData.userId;
        
        console.log('🔍 Buscando ESPs para:', userEmail, '/', userId);
        
        Object.keys(arduinos).forEach(espId => {
            const esp = arduinos[espId];
            
            if (esp && (esp.controlledBy === userId || esp.controlledBy === userEmail)) {
                userDevices.push({
                    id: espId,
                    name: esp.deviceName || espId,
                    online: !!esp.online,
                    state: esp.state || false,
                    lm: esp.lm || 0,
                    lastSeen: esp.lastSeen || 0
                });
                console.log(`✅ Encontrado: ${espId} (${esp.deviceName})`);
            }
        });
        
        console.log(`✅ Total: ${userDevices.length} dispositivo(s)`);
        console.log('📱 Lista:', userDevices);
        
    } catch (error) {
        console.error('❌ Erro ao carregar dispositivos:', error);
    }
}

// ========== CARREGAR TODO O HISTÓRICO (SEM FILTRO DE USERID) ==========
async function loadAllHistory() {
    console.log('📜 Carregando histórico...');
    allHistory = [];
    
    if (userDevices.length === 0) {
        console.log('⚠️ Nenhum dispositivo cadastrado');
        return;
    }
    
    try {
        const historyRef = ref(database, 'history');
        const snapshot = await get(historyRef);
        
        if (!snapshot.exists()) {
            console.log('⚠️ Nenhum histórico no Firebase');
            return;
        }

        const historyData = snapshot.val();
        
        console.log('🔍 ESPs a buscar:', userDevices.map(d => d.id));
        
        // Percorre cada ESP do usuário
        userDevices.forEach(userDevice => {
            const espId = userDevice.id;
            
            // Verifica se existe histórico para esse ESP
            if (historyData[espId]) {
                const espHistory = historyData[espId];
                const recordCount = Object.keys(espHistory).length;
                
                console.log(`📂 ${espId}: ${recordCount} registros encontrados`);
                
                // PEGA TODOS OS REGISTROS DESSE ESP
                Object.keys(espHistory).forEach(historyId => {
                    const record = espHistory[historyId];
                    
                    // Validação básica
                    if (!record) {
                        console.warn(`  ⚠️ Registro ${historyId} é nulo`);
                        return;
                    }
                    
                    const item = {
                        id: historyId,
                        espId: espId,
                        espName: userDevice.name,
                        data: record.data || '',
                        tempoLigado: record.tempoLigado || '00:00:00',
                        lm: Number(record.lm) || userDevice.lm || 0,
                        tipo: record.tipo || 'manual',
                        userId: record.userId || 'N/A',
                        timestamp: parseDateTime(record.data, record.tempoLigado)
                    };
                    
                    allHistory.push(item);
                });
                
                console.log(`  ✅ ${recordCount} registros adicionados`);
            } else {
                console.log(`  ⚠️ ${espId}: Sem histórico`);
            }
        });
        
        // Ordena do mais recente para o mais antigo
        allHistory.sort((a, b) => b.timestamp - a.timestamp);
        
        console.log(`✅ TOTAL CARREGADO: ${allHistory.length} registros`);
        
        if (allHistory.length > 0) {
            console.log('📊 Primeiro registro:', allHistory[0]);
            console.log('📊 Último registro:', allHistory[allHistory.length - 1]);
        }
        
    } catch (error) {
        console.error('❌ Erro ao carregar histórico:', error);
    }
}

// ========== CONVERTER DATA/HORA PARA TIMESTAMP ==========
function parseDateTime(dateStr, timeStr) {
    try {
        if (!dateStr || typeof dateStr !== 'string' || dateStr.trim() === '') {
            return Date.now();
        }

        // Formato: "DD/MM/YYYY"
        const dateParts = dateStr.split('/');
        if (dateParts.length !== 3) {
            return Date.now();
        }

        const day = parseInt(dateParts[0]) || 1;
        const month = parseInt(dateParts[1]) || 1;
        const year = parseInt(dateParts[2]) || 2025;
        
        // Formato: "HH:MM:SS" ou "HH:MM:SS.mmm"
        const timeParts = (timeStr || '00:00:00').split(':');
        const hour = parseInt(timeParts[0]) || 0;
        const minute = parseInt(timeParts[1]) || 0;
        const secondPart = timeParts[2] || '0';
        const second = parseInt(secondPart.split('.')[0]) || 0;

        const date = new Date(year, month - 1, day, hour, minute, second);
        return date.getTime();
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
    
    console.log('✅ Dados exibidos!');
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
        
        // Parse tempo
        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const hours = parseInt(timeParts[0]) || 0;
        const minutes = parseInt(timeParts[1]) || 0;
        const secondsPart = timeParts[2] || '0';
        const seconds = parseFloat(secondsPart) || 0;
        
        const timeMinutes = (hours * 60) + minutes + (seconds / 60);
        
        // Consumo
        const lm = Number(record.lm) || 0;
        const consumption = lm * timeMinutes;

        // Mensal
        if (recordDate >= thisMonthStart) {
            stats.activationsMonth++;
            stats.consumptionMonthly += consumption;
        }

        // Hoje
        if (recordDate >= today) {
            stats.activationsToday++;
            stats.timeToday += timeMinutes;
            stats.consumptionDaily += consumption;
        }

        // Semanal
        if (recordDate >= thisWeekStart) {
            stats.timeWeek += timeMinutes;
            stats.consumptionWeekly += consumption;
            
            const dayOfWeek = recordDate.getDay();
            stats.activationsByDay[dayOfWeek]++;
            stats.timeByDay[dayOfWeek] += timeMinutes;
        }

        // Por hora
        const hour = recordDate.getHours();
        if (hour >= 0 && hour < 24) {
            stats.activationsByHour[hour]++;
        }

        // Diário
        const dateKey = recordDate.toLocaleDateString('pt-BR');
        if (!stats.dailyData[dateKey]) {
            stats.dailyData[dateKey] = { activations: 0, time: 0, consumption: 0 };
        }
        stats.dailyData[dateKey].activations++;
        stats.dailyData[dateKey].time += timeMinutes;
        stats.dailyData[dateKey].consumption += consumption;
    });

    console.log('📊 Estatísticas:', stats);
    return stats;
}

// ========== ATUALIZAR CARDS ==========
function updateStatCards(stats) {
    const updates = {
        'totalActivationsMonth': stats.activationsMonth,
        'activationsToday': stats.activationsToday,
        'timeTodayMinutes': `${Math.round(stats.timeToday)}min`,
        'timeWeekHours': `${(stats.timeWeek / 60).toFixed(1)}h`,
        'dailyWaterConsumption': `${Math.round(stats.consumptionDaily)}L`,
        'weeklyWaterConsumption': `${Math.round(stats.consumptionWeekly)}L`,
        'monthlyWaterConsumption': `${Math.round(stats.consumptionMonthly)}L`,
        'estimatedCost': `R$ ${((stats.consumptionMonthly / 1000) * 3.50).toFixed(2)}`
    };

    Object.keys(updates).forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = updates[id];
        }
    });
}

// ========== INICIALIZAR GRÁFICOS ==========
function initializeCharts() {
    console.log('📊 Inicializando gráficos...');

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

    const timeCanvas = document.getElementById('timeChart');
    if (timeCanvas) {
        charts.time = new Chart(timeCanvas, {
            type: 'line',
            data: {
                labels: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
                datasets: [{
                    label: 'Tempo (min)',
                    data: Array(7).fill(0),
                    backgroundColor: 'rgba(53, 57, 148, 0.2)',
                    borderColor: 'rgba(53, 57, 148, 1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 5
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
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1 } }
                }
            }
        });
    }

    const efficiencyCanvas = document.getElementById('efficiencyChart');
    if (efficiencyCanvas) {
        charts.efficiency = new Chart(efficiencyCanvas, {
            type: 'doughnut',
            data: {
                labels: ['Sucesso', 'Falhas'],
                datasets: [{
                    data: [98, 2],
                    backgroundColor: ['rgba(34, 197, 94, 0.8)', 'rgba(239, 68, 68, 0.8)'],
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

// ========== ATUALIZAR TABELA ==========
function updateHistoryTable() {
    console.log('📋 Atualizando tabela...');
    
    const tableBody = document.getElementById('historyTableBody');
    if (!tableBody) return;

    tableBody.innerHTML = '';

    if (allHistory.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; padding: 40px;">
                    Nenhum registro encontrado
                </td>
            </tr>
        `;
        return;
    }

    const recentHistory = allHistory.slice(0, 50);
    
    recentHistory.forEach(record => {
        const timeParts = (record.tempoLigado || '00:00:00').split(':');
        const hours = parseInt(timeParts[0]) || 0;
        const minutes = parseInt(timeParts[1]) || 0;
        const timeMinutes = (hours * 60) + minutes;
        
        const consumption = Math.round((Number(record.lm) || 0) * timeMinutes);
        
        const recordDate = new Date(record.timestamp);
        const hora = recordDate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${record.data}</td>
            <td>${hora}</td>
            <td><strong>${record.espName}</strong><br><small style="color: #6b7280;">${record.espId}</small></td>
            <td>${record.tempoLigado}</td>
            <td>${consumption}L</td>
            <td><span class="badge">${record.tipo}</span></td>
        `;
        
        tableBody.appendChild(row);
    });
}

// ========== MENSAGEM VAZIA ==========
function showEmptyMessage() {
    const container = document.querySelector('.data-content') || document.querySelector('main');
    if (container) {
        container.innerHTML = `
            <div style="text-align: center; padding: 60px 20px;">
                <h2>Nenhum dado disponível</h2>
                <p>Você ainda não possui registros de ativação.</p>
                <button onclick="window.location.href='painel.html'" class="btn-primary">
                    Voltar ao Painel
                </button>
            </div>
        `;
    }
}

console.log('✅ dados.js carregado!');
