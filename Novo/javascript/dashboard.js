

    // ========== FIREBASE CONFIG ==========
    import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
    import { getDatabase, ref, get } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
    import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js";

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
    let firebaseUserData = null;
    let userDevices = [];
    let allHistory = [];
    let charts = {};
    let chartsInitialized = false;

    // ========== INICIALIZAÇÃO ==========
    document.addEventListener('DOMContentLoaded', () => {
        console.log('DOM carregado - Iniciando aplicação');

        // Verificar login (para produção)
        const userData = localStorage.getItem('aquaflux_user_data');
        if (userData) {
            try {
                currentUserData = JSON.parse(userData);
                console.log('Dados do usuário carregados:', currentUserData);
            } catch (error) {
                console.error('Erro ao carregar dados do usuário:', error);
            }
        }

        initializeUI();
        initializeNavigation();
        initializeNotifications();
        initializeTheme();
        
        // Carregar dados do Firebase se usuário logado
        if (currentUserData) {
            loadCompleteUserData();
        }
    });

    // ========== INICIALIZAR UI ==========
    function initializeUI() {
        const userNameElement = document.getElementById('user-name');
        if (userNameElement && currentUserData) {
            userNameElement.textContent = currentUserData.nome || currentUserData.email || 'Usuário';
        }

        // Toggle do sistema
        const systemToggle = document.getElementById('systemToggle');
        if (systemToggle) {
            systemToggle.addEventListener('click', function() {
                this.classList.toggle('active');
                const statusLabel = document.getElementById('statusLabel');
                const statusDot = document.querySelector('.status-dot');
                const statusText = document.getElementById('statusText');
                
                if (this.classList.contains('active')) {
                    statusLabel.textContent = 'LIGADO';
                    statusLabel.classList.remove('offline');
                    statusLabel.classList.add('active');
                    if (statusDot) statusDot.classList.add('online');
                    if (statusText) statusText.textContent = 'Esp_Casa Online';
                } else {
                    statusLabel.textContent = 'DESLIGADO';
                    statusLabel.classList.remove('active');
                    statusLabel.classList.add('offline');
                    if (statusDot) statusDot.classList.remove('online');
                    if (statusText) statusText.textContent = 'Esp_Casa Offline';
                }
            });
        }

        // Logout
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                localStorage.removeItem('aquaflux_user_data');
                showToast('Logout realizado com sucesso!', 'success');
                setTimeout(() => {
                    window.location.href = 'login.html';
                }, 1500);
            });
        }

        // Botões de período dos gráficos
        document.querySelectorAll('.chart-period-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.chart-period-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                // Atualizar gráfico baseado no período
                const period = this.dataset.period;
                console.log('Período selecionado:', period);
            });
        });

        // Botão exportar
        const exportBtn = document.getElementById('exportBtn');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => {
                showToast('Exportando dados...', 'info');
                setTimeout(() => {
                    showToast('Dados exportados com sucesso!', 'success');
                }, 2000);
            });
        }

        // Botões de gerar relatório
        document.querySelectorAll('.generate-report-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                const type = this.dataset.type;
                showToast(`Gerando relatório ${type}...`, 'info');
                setTimeout(() => {
                    showToast('Relatório gerado com sucesso!', 'success');
                }, 2000);
            });
        });

        // Terra IA suggestions
        document.querySelectorAll('.terra-suggestion').forEach(suggestion => {
            suggestion.addEventListener('click', function() {
                const input = document.querySelector('.terra-input');
                if (input) {
                    input.value = this.textContent.replace(/^[^\s]+\s/, '');
                    input.focus();
                }
            });
        });

        // Terra IA send
        const terraSendBtn = document.querySelector('.terra-send-btn');
        const terraInput = document.querySelector('.terra-input');
        if (terraSendBtn && terraInput) {
            terraSendBtn.addEventListener('click', () => {
                if (terraInput.value.trim()) {
                    showToast('Terra IA está processando sua pergunta...', 'info');
                    terraInput.value = '';
                }
            });

            terraInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && terraInput.value.trim()) {
                    terraSendBtn.click();
                }
            });
        }
    }

    // ========== NAVEGAÇÃO ==========
    function initializeNavigation() {
        const menuItems = document.querySelectorAll('.menu-item[data-section]');
        const contentSections = document.querySelectorAll('.content-section');

        menuItems.forEach(item => {
            item.addEventListener('click', function(e) {
                e.preventDefault();
                
                menuItems.forEach(mi => mi.classList.remove('active'));
                this.classList.add('active');

                const sectionId = this.dataset.section;
                contentSections.forEach(section => {
                    section.classList.remove('active');
                    if (section.id === sectionId) {
                        section.classList.add('active');
                        
                        // Inicializar gráficos quando a seção de dados for aberta
                        if (sectionId === 'dados' && !chartsInitialized) {
                            setTimeout(() => {
                                initializeCharts();
                                chartsInitialized = true;
                            }, 100);
                        }
                    }
                });
            });
        });
    }

    // Função para navegar para Terra IA
    window.navigateToTerra = function() {
        const terraMenuItem = document.querySelector('.menu-item[data-section="terra-ia"]');
        if (terraMenuItem) {
            terraMenuItem.click();
        }
    };

    // ========== NOTIFICAÇÕES ==========
    function initializeNotifications() {
        const bell = document.getElementById('notificationBell');
        const panel = document.getElementById('notificationPanel');
        const markAllRead = document.getElementById('markAllRead');
        const badge = document.getElementById('notificationBadge');
        const list = document.getElementById('notificationList');

        const notifications = [
            { type: 'success', title: 'Irrigação concluída', text: 'A irrigação automática foi finalizada com sucesso.', time: 'Há 5 minutos', unread: true },
            { type: 'warning', title: 'Nível de água baixo', text: 'O reservatório principal está com 25% de capacidade.', time: 'Há 30 minutos', unread: true },
            { type: 'info', title: 'Relatório disponível', text: 'O relatório mensal de novembro está pronto.', time: 'Há 2 horas', unread: true }
        ];

        if (list) {
            list.innerHTML = notifications.map((n, i) => `
                <div class="notification-item ${n.unread ? 'unread' : ''}" data-index="${i}">
                    <div class="notification-icon ${n.type}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            ${n.type === 'success' ? '<polyline points="20 6 9 17 4 12"/>' : 
                              n.type === 'warning' ? '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>' :
                              'ircle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'}
                        </svg>
                    </div>
                    <div class="notification-content">
                        <div class="notification-title">${n.title}</div>
                        <div class="notification-text">${n.text}</div>
                        <div class="notification-time">${n.time}</div>
                    </div>
                </div>
            `).join('');
        }

        if (bell && panel) {
            bell.addEventListener('click', (e) => {
                e.stopPropagation();
                panel.classList.toggle('active');
            });

            document.addEventListener('click', (e) => {
                if (!panel.contains(e.target) && !bell.contains(e.target)) {
                    panel.classList.remove('active');
                }
            });
        }

        if (markAllRead && badge && list) {
            markAllRead.addEventListener('click', () => {
                list.querySelectorAll('.notification-item').forEach(item => {
                    item.classList.remove('unread');
                });
                badge.style.display = 'none';
                showToast('Todas as notificações foram marcadas como lidas', 'success');
            });
        }
    }

    // ========== TEMA ==========
    function initializeTheme() {
        const savedTheme = localStorage.getItem('aquaflux_theme') || 'light';
        const savedColor = localStorage.getItem('aquaflux_color') || 'blue';

        if (savedTheme === 'dark') {
            document.body.classList.add('dark-mode');
        }
        if (savedColor !== 'blue') {
            document.body.classList.add(`theme-${savedColor}`);
        }

        // Atualizar botões ativos
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === savedTheme);
        });
        document.querySelectorAll('.color-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.color === savedColor);
        });

        // Event listeners
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                
                const mode = this.dataset.mode;
                document.body.classList.toggle('dark-mode', mode === 'dark');
                localStorage.setItem('aquaflux_theme', mode);
                showToast(`Modo ${mode === 'dark' ? 'escuro' : 'claro'} ativado!`, 'success');
            });
        });

        document.querySelectorAll('.color-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                
                const color = this.dataset.color;
                document.body.className = document.body.className.replace(/theme-\w+/g, '');
                if (color !== 'blue') {
                    document.body.classList.add(`theme-${color}`);
                }
                localStorage.setItem('aquaflux_color', color);
                showToast('Tema de cores atualizado!', 'success');
            });
        });
    }

    // ========== CARREGAR DADOS FIREBASE ==========
    async function loadCompleteUserData() {
        console.log('Carregando dados do Firebase...');

        try {
            const userRef = ref(database, 'users/' + currentUserData.userId);
            const snapshot = await get(userRef);

            if (snapshot.exists()) {
                firebaseUserData = snapshot.val();
                console.log('Dados carregados:', firebaseUserData);

                await loadUserDevices();
                await loadAllHistory();
                processAndDisplayData();
            }
        } catch (error) {
            console.error('Erro ao carregar dados:', error);
        }
    }

    async function loadUserDevices() {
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
                    }
                });

                console.log(`Dispositivos encontrados: ${userDevices.length}`);
            }
        } catch (error) {
            console.error('Erro ao carregar dispositivos:', error);
        }
    }

    async function loadAllHistory() {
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
                            allHistory.push({
                                id: historyId,
                                espId: espId,
                                espName: userDevice.name,
                                data: record.data || '',
                                tempoLigado: record.tempoLigado || '00:00:00',
                                lm: Number(record.lm) || 0,
                                timestamp: parseDateTime(record.data || '', record.tempoLigado || '00:00:00')
                            });
                        });
                    }
                });

                allHistory.sort((a, b) => b.timestamp - a.timestamp);
                console.log(`Registros carregados: ${allHistory.length}`);
            }
        } catch (error) {
            console.error('Erro ao carregar histórico:', error);
        }
    }

    function parseDateTime(dateStr, timeStr) {
        try {
            if (!dateStr) return Date.now();
            const parts = dateStr.split('/');
            if (parts.length !== 3) return Date.now();

            const [day, month, year] = parts.map(Number);
            const tParts = (timeStr || '00:00:00').split(':').map(Number);
            return new Date(year, month - 1, day, tParts[0] || 0, tParts[1] || 0, tParts[2] || 0).getTime();
        } catch (error) {
            return Date.now();
        }
    }

    function processAndDisplayData() {
        const stats = calculateStatistics();
        updateStatCards(stats);
        updateHistoryTable();
        
        if (chartsInitialized) {
            updateCharts(stats);
        }
    }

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
            timeByDay: Array(7).fill(0)
        };

        allHistory.forEach(record => {
            const recordDate = new Date(record.timestamp);
            const timeParts = (record.tempoLigado || '00:00:00').split(':');
            const timeMinutes = (parseInt(timeParts[0] || 0) || 0) * 60 + (parseInt(timeParts[1] || 0) || 0);
            const consumption = (Number(record.lm) || 0) * timeMinutes;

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
        });

        return stats;
    }

    function updateStatCards(stats) {
        const elements = {
            'totalActivationsMonth': stats.activationsMonth,
            'activationsToday': stats.activationsToday,
            'timeTodayMinutes': `${Math.round(stats.timeToday)}min`,
            'timeWeekHours': `${(stats.timeWeek / 60).toFixed(1)}h`,
            'dailyWaterConsumption': `${Math.round(stats.consumptionDaily)}L`,
            'weeklyWaterConsumption': `${Math.round(stats.consumptionWeekly)}L`,
            'monthlyWaterConsumption': `${Math.round(stats.consumptionMonthly)}L`,
            'estimatedCost': `R$ ${((stats.consumptionMonthly / 1000) * 3.50).toFixed(2)}`
        };

        Object.entries(elements).forEach(([id, value]) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        });
    }

    // ========== GRÁFICOS ==========
    function initializeCharts() {
        console.log('Inicializando gráficos...');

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
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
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
                        backgroundColor: 'rgba(75, 129, 201, 0.6)',
                        borderColor: 'rgba(75, 129, 201, 1)',
                        borderWidth: 1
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

        const efficiencyCanvas = document.getElementById('efficiencyChart');
        if (efficiencyCanvas) {
            charts.efficiency = new Chart(efficiencyCanvas, {
                type: 'doughnut',
                data: {
                    labels: ['Sucesso', 'Falhas'],
                    datasets: [{
                        data: [98, 2],
                        backgroundColor: ['rgba(16, 185, 129, 0.8)', 'rgba(239, 68, 68, 0.8)'],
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

        // Atualizar com dados reais se existirem
        if (allHistory.length > 0) {
            const stats = calculateStatistics();
            updateCharts(stats);
        }
    }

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
    }

    function updateHistoryTable() {
        const tableBody = document.getElementById('historyTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = '';
        const recentHistory = allHistory.slice(0, 50);

        recentHistory.forEach(record => {
            const row = document.createElement('tr');
            const timeParts = (record.tempoLigado || '00:00:00').split(':');
            const timeMinutes = (parseInt(timeParts[0] || 0) || 0) * 60 + (parseInt(timeParts[1] || 0) || 0);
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
    }

    // ========== TOAST ==========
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
            <button class="toast-close">×</button>
        `;

        container.appendChild(toast);

        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => removeToast(toast));

        if (duration > 0) {
            setTimeout(() => removeToast(toast), duration);
        }

        return toast;
    }

    function removeToast(toast) {
        toast.classList.add('removing');
        setTimeout(() => {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 300);
    }

    // Expor função globalmente
    window.showToast = showToast;

    console.log('✅ Dashboard AquaFlux carregado com sucesso!');

// ========== RELATÓRIOS - INTERATIVIDADE ==========

// Toggle filtros avançados
const toggleFiltersBtn = document.getElementById('toggleReportFilters');
const advancedFiltersPanel = document.getElementById('advancedFiltersPanel');

if (toggleFiltersBtn) {
    toggleFiltersBtn.addEventListener('click', () => {
        if (advancedFiltersPanel.style.display === 'none') {
            advancedFiltersPanel.style.display = 'block';
        } else {
            advancedFiltersPanel.style.display = 'none';
        }
    });
}

// Selecionar todos os relatórios
const selectAllCheckbox = document.getElementById('selectAllReports');
const reportCheckboxes = document.querySelectorAll('.report-checkbox');
const selectedCountSpan = document.getElementById('selectedCount');
const bulkBtns = document.querySelectorAll('.bulk-btn');

function updateSelectedCount() {
    const selected = document.querySelectorAll('.report-checkbox:checked').length;
    selectedCountSpan.textContent = `${selected} selecionado${selected !== 1 ? 's' : ''}`;
    
    bulkBtns.forEach(btn => {
        btn.disabled = selected === 0;
    });
}

if (selectAllCheckbox) {
    selectAllCheckbox.addEventListener('change', function() {
        reportCheckboxes.forEach(checkbox => {
            checkbox.checked = this.checked;
        });
        updateSelectedCount();
    });
}

reportCheckboxes.forEach(checkbox => {
    checkbox.addEventListener('change', updateSelectedCount);
});

// Gerar relatório por template
document.querySelectorAll('.generate-template-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        const type = this.dataset.type;
        const originalHTML = this.innerHTML;
        
        this.disabled = true;
        this.innerHTML = `
            <svg class="spinner" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                ircle cx="12" cy="12" r="10" stroke-width="4" stroke-opacity="0.3"/>
                <path d="M12 2 A10 10 0 0 1 22 12" stroke-width="4" stroke-linecap="round"/>
            </svg>
            Gerando...
        `;
        
        // Simular geração
        setTimeout(() => {
            this.disabled = false;
            this.innerHTML = originalHTML;
            showToast(`Relatório ${type} gerado com sucesso!`, 'success', 'Relatório Pronto');
        }, 3000);
    });
});

// Funções de ação de relatório
window.viewReport = function(id) {
    showToast('Abrindo visualização do relatório...', 'info');
};

window.downloadReport = function(id) {
    showToast('Iniciando download do relatório...', 'success');
};

window.shareReport = function(id) {
    showToast('Link de compartilhamento copiado!', 'success');
};

window.deleteReport = function(id) {
    if (confirm('Deseja realmente excluir este relatório?')) {
        showToast('Relatório excluído com sucesso!', 'success');
    }
};

// Atualizar relatórios
const refreshBtn = document.getElementById('refreshReportsBtn');
if (refreshBtn) {
    refreshBtn.addEventListener('click', function() {
        const icon = this.querySelector('svg');
        icon.style.animation = 'spin 1s linear infinite';
        
        setTimeout(() => {
            icon.style.animation = '';
            showToast('Relatórios atualizados!', 'success');
        }, 1500);
    });
}

// Animation para spinner
const style = document.createElement('style');
style.textContent = `
    @keyframes spin {
        to { transform: rotate(360deg); }
    }
    
    .spinner {
        animation: spin 1s linear infinite;
    }
`;
document.head.appendChild(style);


