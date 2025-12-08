// ========================================
// 🔔 SISTEMA DE NOTIFICAÇÕES TOAST - AQUAFLUX
// ========================================

(function() {
    'use strict';
    
    // Criar container de toasts
    function initToastContainer() {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.style.cssText = `
                position: fixed;
                bottom: 30px;
                right: 30px;
                z-index: 99999;
                display: flex;
                flex-direction: column;
                gap: 12px;
                max-width: 380px;
                pointer-events: none;
            `;
            document.body.appendChild(container);
        }
        return container;
    }

    // Função principal de toast
    function showToast(message, type = 'info', title = null, duration = 5000) {
        const container = initToastContainer();
        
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

        const colors = {
            success: '#10b981',
            error: '#ef4444',
            warning: '#f59e0b',
            info: '#3b82f6'
        };

        const toast = document.createElement('div');
        toast.style.cssText = `
            background: white;
            border-left: 4px solid ${colors[type] || colors.info};
            padding: 16px 20px;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.2);
            display: flex;
            align-items: center;
            gap: 12px;
            min-width: 300px;
            animation: slideInRight 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55);
            cursor: pointer;
            pointer-events: all;
            transition: all 0.3s ease;
            font-family: 'Inter', sans-serif;
        `;

        const iconColor = colors[type] || colors.info;
        const iconBg = type === 'success' ? '#d1fae5' : 
                       type === 'error' ? '#fee2e2' : 
                       type === 'warning' ? '#fef3c7' : '#dbeafe';

        toast.innerHTML = `
            <div style="
                font-size: 20px;
                font-weight: bold;
                width: 40px;
                height: 40px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
                background: ${iconBg};
                color: ${iconColor};
            ">${icons[type] || icons.info}</div>
            <div style="flex: 1;">
                <div style="
                    font-size: 14px;
                    font-weight: 600;
                    color: #1f2937;
                    margin-bottom: 2px;
                ">${title || defaultTitles[type]}</div>
                <div style="
                    font-size: 13px;
                    color: #6b7280;
                    line-height: 1.4;
                ">${message}</div>
            </div>
            <button style="
                background: none;
                border: none;
                color: #9ca3af;
                cursor: pointer;
                font-size: 20px;
                font-weight: bold;
                width: 24px;
                height: 24px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
                transition: all 0.2s ease;
            " onmouseover="this.style.background='#f3f4f6'; this.style.color='#4b5563'" 
               onmouseout="this.style.background='none'; this.style.color='#9ca3af'">×</button>
        `;

        // Hover effect
        toast.addEventListener('mouseenter', () => {
            toast.style.transform = 'translateX(-5px)';
            toast.style.boxShadow = '0 15px 40px rgba(0, 0, 0, 0.25)';
        });

        toast.addEventListener('mouseleave', () => {
            toast.style.transform = 'translateX(0)';
            toast.style.boxShadow = '0 10px 30px rgba(0, 0, 0, 0.2)';
        });

        container.appendChild(toast);

        // Botão de fechar
        const closeBtn = toast.querySelector('button');
        closeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            removeToast(toast);
        });

        // Auto-remover
        if (duration > 0) {
            setTimeout(() => removeToast(toast), duration);
        }

        console.log(`[TOAST ${type.toUpperCase()}] ${message}`);
        return toast;
    }

    function removeToast(toast) {
        if (!toast || !toast.parentNode) return;
        
        toast.style.animation = 'slideOutRight 0.3s ease-out forwards';
        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }

    // Adicionar animações ao document
    if (!document.getElementById('toast-animations')) {
        const style = document.createElement('style');
        style.id = 'toast-animations';
        style.textContent = `
            @keyframes slideInRight {
                from {
                    transform: translateX(400px);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
            
            @keyframes slideOutRight {
                from {
                    transform: translateX(0);
                    opacity: 1;
                }
                to {
                    transform: translateX(400px);
                    opacity: 0;
                }
            }
            
            @media (max-width: 768px) {
                #toast-container {
                    bottom: 20px !important;
                    right: 20px !important;
                    left: 20px !important;
                    max-width: 100% !important;
                }
            }
        `;
        document.head.appendChild(style);
    }

    // Expor globalmente
    window.showToast = showToast;
    window.showMessage = showToast;
    window.showNotification = showToast;
    
    console.log('✅ Sistema de Toast inicializado!');
})();

// ============================================================
// DADOS.JS - SISTEMA COMPLETO DE ANÁLISE AQUAFLUX v3.0
// Data: 08/12/2025
// Desenvolvido para análise 100% funcional de irrigação
// ============================================================

(function() {
  'use strict';

  console.log("🚀 [DADOS.JS] Iniciando carregamento completo...");

  // ============================================================
  // CONFIGURAÇÃO FIREBASE
  // ============================================================
  
  const firebaseConfig = {
    apiKey: "AIzaSyBycnpeGWw-ecRDXLxdOrNAMhfQzLWwp4",
    authDomain: "aqua-flux.firebaseapp.com",
    databaseURL: "https://aqua-flux-default-rtdb.firebaseio.com",
    projectId: "aqua-flux",
    storageBucket: "aqua-flux.firebasestorage.app",
    messagingSenderId: "188013221293",
    appId: "1:188013221293:web:c98dc4ef68966f95677d24",
    measurementId: "G-1651EB8ML3"
  };

  // Inicializar Firebase (modo compat)
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }

  const database = firebase.database();

  // ============================================================
  // VARIÁVEIS GLOBAIS
  // ============================================================
  
  let currentUser = null;
  let firebaseUserData = null;
  let userDevices = [];
  let allHistory = [];
  let statsCache = null;
  let isLoading = false;
  let chartsInitialized = false;

  let charts = {
    activations: null,
    time: null,
    hourly: null,
    efficiency: null
  };

  // Tarifas de água por região (atualizado dez/2025)
  const WATER_TARIFFS = {
    'São Paulo': { company: 'SABESP', pricePerM3: 6.40, state: 'SP' }, // Atualizado dez/2025
    'SP': { company: 'SABESP', pricePerM3: 6.40, state: 'SP' },
    'Rio de Janeiro': { company: 'CEDAE', pricePerM3: 7.50, state: 'RJ' },
    'RJ': { company: 'CEDAE', pricePerM3: 7.50, state: 'RJ' },
    'Minas Gerais': { company: 'COPASA', pricePerM3: 5.80, state: 'MG' },
    'MG': { company: 'COPASA', pricePerM3: 5.80, state: 'MG' },
    'Brasília': { company: 'CAESB', pricePerM3: 6.20, state: 'DF' },
    'DF': { company: 'CAESB', pricePerM3: 6.20, state: 'DF' },
    'default': { company: 'Média Nacional', pricePerM3: 6.50, state: 'BR' }
  };

  // ============================================================
  // SISTEMA DE LOGS AVANÇADO
  // ============================================================
  
  const Logger = {
    info(message, data = null) {
      console.log(`ℹ️ [INFO] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
    },
    success(message, data = null) {
      console.log(`✅ [SUCCESS] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
    },
    warning(message, data = null) {
      console.warn(`⚠️ [WARN] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
    },
    error(message, error = null) {
      console.error(`❌ [ERROR] ${new Date().toLocaleTimeString()} - ${message}`, error || "");
    },
    debug(message, data = null) {
      console.log(`🐞 [DEBUG] ${new Date().toLocaleTimeString()} - ${message}`, data || "");
    }
  };

  // ============================================================
  // SISTEMA DE NOTIFICAÇÕES (TOASTS)
  // ============================================================
  
  function createToastContainer() {
    const container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    container.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 9999;
      max-width: 400px;
    `;
    document.body.appendChild(container);
    return container;
  }

  function removeToast(toast) {
    toast.classList.remove("show");
    toast.classList.add("removing");
    setTimeout(() => {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 300);
  }

  function showNotification(message, type = "info", duration = 5000) {
    Logger.info(`Notificação (${type}): ${message}`);

    let container = document.getElementById("toast-container");
    if (!container) {
      container = createToastContainer();
    }

    const icons = {
      success: "✔️",
      error: "❌",
      warning: "⚠️",
      info: "ℹ️"
    };

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.style.cssText = `
      background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#3b82f6'};
      color: white;
      padding: 16px 20px;
      border-radius: 8px;
      margin-bottom: 10px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 14px;
      opacity: 0;
      transform: translateX(100%);
      transition: all 0.3s ease;
    `;
    
    toast.innerHTML = `
      <div style="font-size: 20px;">${icons[type] || icons.info}</div>
      <div style="flex: 1;">${message}</div>
      <button class="toast-close" style="background: none; border: none; color: white; font-size: 20px; cursor: pointer; padding: 0; line-height: 1;">&times;</button>
    `;

    container.appendChild(toast);

    // Animação de entrada
    setTimeout(() => {
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(0)';
    }, 10);

    // Fechar manual
    toast.querySelector(".toast-close").onclick = () => removeToast(toast);

    // Auto-fechar
    if (duration > 0) {
      setTimeout(() => removeToast(toast), duration);
    }

    return toast;
  }

  // ============================================================
  // AUTENTICAÇÃO E USUÁRIO
  // ============================================================
  
  function initializeUser() {
    Logger.info("Verificando autenticação do usuário (dados.js)...");
    const userData = localStorage.getItem("aquafluxuserdata") || localStorage.getItem("aquaflux-userdata");
    
    if (!userData) {
      Logger.warning("Usuário não autenticado");
      showNotification("Sessão expirada. Faça login novamente.", "warning");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 2000);
      return false;
    }

    try {
      currentUser = JSON.parse(userData);
      Logger.success("Usuário autenticado", { 
        userId: currentUser.userId, 
        nome: currentUser.nome 
      });
      return true;
    } catch (error) {
      Logger.error("Erro ao processar dados do usuário", error);
      localStorage.removeItem("aquafluxuserdata");
      localStorage.removeItem("aquaflux-userdata");
      window.location.href = "login.html";
      return false;
    }
  }

  // ============================================================
  // CARREGAR DADOS DO USUÁRIO (LOCALIZAÇÃO PARA TARIFA)
  // ============================================================
  
  async function loadUserData() {
    Logger.info("Carregando dados do usuário do Firebase...");
    if (!currentUser || !currentUser.userId) {
      throw new Error("Usuário não definido");
    }

    try {
      const snapshot = await database.ref(`users/${currentUser.userId}`).once('value');
      if (snapshot.exists()) {
        firebaseUserData = snapshot.val();
        Logger.success("Dados do usuário carregados", {
          nome: firebaseUserData.nome,
          cidade: firebaseUserData.endereco?.cidade,
          estado: firebaseUserData.endereco?.estado
        });
      } else {
        Logger.error("Dados do usuário não encontrados no Firebase");
        showNotification("Dados do usuário não encontrados.", "error");
      }
    } catch (error) {
      Logger.error("Erro ao carregar dados do usuário", error);
      throw error;
    }
  }

  // ============================================================
  // CARREGAR DISPOSITIVOS
  // ============================================================
  
  async function loadUserDevices() {
    Logger.info("Carregando dispositivos vinculados ao usuário...");
    userDevices = [];

    try {
      const snapshot = await database.ref("arduinos").once('value');
      if (snapshot.exists()) {
        const arduinos = snapshot.val();
        Object.keys(arduinos).forEach((espId) => {
          const esp = arduinos[espId];
          if (esp && esp.userId === currentUser.userId) {
            userDevices.push({
              id: espId,
              name: esp.deviceName || espId.replace("_", " "),
              online: !!esp.online,
              state: esp.state || false,
              lastSeen: esp.lastSeen || 0,
              waterFlow: esp.waterFlow || 5.0
            });
            Logger.debug("Dispositivo encontrado", { espId, esp });
          }
        });
        Logger.success(`Total de dispositivos encontrados: ${userDevices.length}`);
      } else {
        Logger.warning("Nenhum dispositivo encontrado no nó 'arduinos'");
      }

      // Preencher select de dispositivos
      const deviceFilter = document.getElementById("deviceFilter");
      if (deviceFilter) {
        deviceFilter.innerHTML = `<option value="all">Todos os Dispositivos</option>`;
        userDevices.forEach((d) => {
          const opt = document.createElement("option");
          opt.value = d.id;
          opt.textContent = d.name;
          deviceFilter.appendChild(opt);
        });
      }
    } catch (error) {
      Logger.error("Erro ao carregar dispositivos", error);
      throw error;
    }
  }

  // ============================================================
  // CARREGAR HISTÓRICO COMPLETO
  // ============================================================
  
  async function loadHistoryData() {
    Logger.info("Carregando histórico de ativações...");
    allHistory = [];

    try {
      const snapshot = await database.ref("history").once('value');

      if (!snapshot.exists()) {
        Logger.warning("Nenhum histórico encontrado no nó 'history'");
        return;
      }

      const historyData = snapshot.val();
      Logger.debug("Dados brutos do histórico", historyData);

      Object.keys(historyData).forEach((espId) => {
        const userDevice = userDevices.find((d) => d.id === espId);
        if (!userDevice) {
          Logger.debug("Histórico ignorado (ESP não pertence a este usuário)", espId);
          return;
        }

        const espHistory = historyData[espId];
        Logger.debug(`Processando histórico do ESP: ${espId}`);

        Object.keys(espHistory).forEach((activationId) => {
          const record = espHistory[activationId];

          if (!record || typeof record !== "object") {
            Logger.warning("Registro de histórico inválido", { activationId, record });
            return;
          }

          const data = record.data || "";
          const tempoLigado = record.tempoLigado || "00:00:00.00";
          const lm = parseFloat(record.lm || "0") || 0;
          const tipo = record.tipo || "manual";
          const espIdFromRecord = record.espId || espId;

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
          Logger.debug("Registro processado", historyRecord);
        });
      });

      // Ordenar por timestamp desc
      allHistory.sort((a, b) => b.timestamp - a.timestamp);
      Logger.success(`Total de registros carregados: ${allHistory.length}`);
      Logger.debug("Primeiros 5 registros", allHistory.slice(0, 5));
    } catch (error) {
      Logger.error("Erro ao carregar histórico", error);
      throw error;
    }
  }

  // ============================================================
  // PARSE DATA/HORA
  // ============================================================
  
  function parseDateTime(dateStr, timeStr) {
    try {
      if (!dateStr || typeof dateStr !== "string") {
        Logger.warning("Data inválida recebida", dateStr);
        return Date.now();
      }

      // Formato esperado: DD/MM/AAAA
      const dateParts = dateStr.split("/");
      if (dateParts.length !== 3) {
        Logger.warning("Formato de data inválido", dateStr);
        return Date.now();
      }

      const [day, month, year] = dateParts.map((n) => Number(n) || 0);

      // Tempo: HH:MM:SS.mm
      const cleanTime = (timeStr || "00:00:00.00").split(".")[0];
      const timeParts = cleanTime.split(":").map((n) => Number(n) || 0);
      const [hour, minute, second] = [
        timeParts[0] || 0,
        timeParts[1] || 0,
        timeParts[2] || 0
      ];

      const ts = new Date(year, month - 1, day, hour, minute, second).getTime();
      if (isNaN(ts)) {
        Logger.warning("Timestamp gerado inválido", { dateStr, timeStr });
        return Date.now();
      }
      return ts;
    } catch (error) {
      Logger.error("Erro ao converter data/hora", error);
      return Date.now();
    }
  }

  function parseTempoLigado(tempoStr) {
    try {
      const cleanTime = (tempoStr || "00:00:00").split(".")[0];
      const parts = cleanTime.split(":").map((n) => Number(n) || 0);
      const hours = parts[0] || 0;
      const minutes = parts[1] || 0;
      const seconds = parts[2] || 0;
      // Retorna tempo em minutos
      return hours * 60 + minutes + seconds / 60;
    } catch (error) {
      Logger.error("Erro ao processar tempo ligado", error);
      return 0;
    }
  }

  // ============================================================
  // CÁLCULO DE ESTATÍSTICAS COMPLETO
  // ============================================================
  
  function calculateStatistics() {
    Logger.info("Calculando estatísticas completas...");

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
      autoConsumption: 0,
      peakHour: 0,
      peakHourActivations: 0
    };

    allHistory.forEach((record) => {
      const recordDate = new Date(record.timestamp);
      const timeMinutes = parseTempoLigado(record.tempoLigado);
      const consumption = record.lm * timeMinutes; // L/min * min = L

      // Por tipo
      if (record.tipo === "automatico") {
        stats.autoActivations++;
        stats.autoConsumption += consumption;
      } else {
        stats.manualActivations++;
        stats.manualConsumption += consumption;
      }

      // Mensal
      if (recordDate >= thisMonthStart) {
        stats.activationsMonth++;
        stats.consumptionMonthly += consumption;
      }

      // Diário
      if (recordDate >= today) {
        stats.activationsToday++;
        stats.timeToday += timeMinutes;
        stats.consumptionDaily += consumption;
      }

      // Semanal
      if (recordDate >= thisWeekStart) {
        stats.timeWeek += timeMinutes;
        stats.consumptionWeekly += consumption;
      }

      // Por dia da semana
      const dayOfWeek = recordDate.getDay();
      stats.activationsByDay[dayOfWeek]++;
      stats.timeByDay[dayOfWeek] += timeMinutes;

      // Por hora (para detectar pico)
      const hour = recordDate.getHours();
      if (!isNaN(hour) && hour >= 0 && hour < 24) {
        stats.activationsByHour[hour]++;
        if (stats.activationsByHour[hour] > stats.peakHourActivations) {
          stats.peakHourActivations = stats.activationsByHour[hour];
          stats.peakHour = hour;
        }
      }

      // Dados diários detalhados
      const dateKey = recordDate.toLocaleDateString("pt-BR");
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

    Logger.success("Estatísticas calculadas", stats);
    return stats;
  }

  // ============================================================
  // CALCULAR CUSTO BASEADO NA LOCALIZAÇÃO
  // ============================================================
  
  function calculateWaterCost(consumptionInLiters) {
    let tariffInfo = WATER_TARIFFS.default;

    // Verificar se temos dados do usuário
    if (firebaseUserData && firebaseUserData.endereco) {
      const userCity = firebaseUserData.endereco.cidade || '';
      const userState = firebaseUserData.endereco.estado || '';

      // Tentar buscar por cidade primeiro
      if (WATER_TARIFFS[userCity]) {
        tariffInfo = WATER_TARIFFS[userCity];
        Logger.debug(`Tarifa encontrada para cidade: ${userCity}`, tariffInfo);
      } 
      // Depois por estado
      else if (WATER_TARIFFS[userState]) {
        tariffInfo = WATER_TARIFFS[userState];
        Logger.debug(`Tarifa encontrada para estado: ${userState}`, tariffInfo);
      } else {
        Logger.warning(`Tarifa não encontrada para ${userCity}/${userState}, usando média nacional`);
      }
    }

    // Converter litros para m³
    const consumptionInM3 = consumptionInLiters / 1000;
    const cost = consumptionInM3 * tariffInfo.pricePerM3;

    Logger.debug("Cálculo de custo", {
      consumptionLiters: consumptionInLiters,
      consumptionM3: consumptionInM3,
      tariff: tariffInfo,
      cost: cost
    });

    return {
      cost: cost,
      company: tariffInfo.company,
      pricePerM3: tariffInfo.pricePerM3,
      state: tariffInfo.state
    };
  }

  // ============================================================
  // ATUALIZAÇÃO DE ELEMENTOS UI
  // ============================================================
  
  function updateElement(id, value) {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = value;
    } else {
      Logger.warning(`Elemento não encontrado para atualização: ${id}`);
    }
  }

  function updateProgressCircle(elementId, value, max) {
    const element = document.getElementById(elementId);
    if (!element) return;
    const percent = Math.min((value / max) * 100 || 0, 100).toFixed(1);
    element.setAttribute("stroke-dasharray", `${percent}, 100`);
  }

  // ============================================================
  // ATUALIZAR CARDS DE ESTATÍSTICAS
  // ============================================================
  
  function updateStatCards(stats) {
    Logger.info("Atualizando cards de estatísticas...");

    // Cards principais
    updateElement("totalActivationsMonth", stats.activationsMonth);
    updateElement("activationsToday", stats.activationsToday);
    updateElement("timeTodayMinutes", Math.round(stats.timeToday));
    updateElement("timeWeekHours", (stats.timeWeek / 60).toFixed(1));

    // Consumo
    updateElement("dailyWaterConsumption", Math.round(stats.consumptionDaily));
    updateElement("weeklyWaterConsumption", Math.round(stats.consumptionWeekly));
    updateElement("monthlyWaterConsumption", Math.round(stats.consumptionMonthly));

    // Custo estimado com base na localização
    const costData = calculateWaterCost(stats.consumptionMonthly);
    updateElement("estimatedCost", `R$ ${costData.cost.toFixed(2)}`);

    // Adicionar informação da companhia de água
    const costElement = document.getElementById("estimatedCost");
    if (costElement && costElement.parentElement) {
      const companyInfo = costElement.parentElement.querySelector('.cost-company-info');
      if (!companyInfo) {
        const info = document.createElement('small');
        info.className = 'cost-company-info';
        info.style.cssText = 'display: block; font-size: 0.75rem; color: #6b7280; margin-top: 4px;';
        info.textContent = `${costData.company} - ${costData.state} (R$ ${costData.pricePerM3.toFixed(2)}/m³)`;
        costElement.parentElement.appendChild(info);
      } else {
        companyInfo.textContent = `${costData.company} - ${costData.state} (R$ ${costData.pricePerM3.toFixed(2)}/m³)`;
      }
    }

    // Pico de uso (horário)
    const peakHourEl = document.getElementById("peakHour");
    if (peakHourEl) {
      const startHour = String(stats.peakHour).padStart(2, '0');
      const endHour = String(stats.peakHour + 1).padStart(2, '0');
      peakHourEl.textContent = `${startHour}:00 - ${endHour}:00`;
    }

    // Cards de gráficos (footer)
    updateElement("chartTotalActivations", stats.activationsMonth);
    const avgPerDay = stats.activationsMonth > 0 ? (stats.activationsMonth / 30).toFixed(1) : 0;
    updateElement("chartAvgPerDay", avgPerDay);

    Logger.success("Cards de estatísticas atualizados.");
  }

  // ============================================================
  // ATUALIZAR CONSUMO DE ÁGUA (MANUAL x AUTOMÁTICO)
  // ============================================================
  
  function updateWaterConsumption(stats) {
    Logger.info("Atualizando consumo de água (manual x automático)...");

    updateElement("autoConsumption", `${Math.round(stats.autoConsumption)}L`);
    updateElement("manualConsumption", `${Math.round(stats.manualConsumption)}L`);

    const total = stats.autoConsumption + stats.manualConsumption;
    let autoPercent = 0;
    let manualPercent = 0;

    if (total > 0) {
      autoPercent = (stats.autoConsumption / total) * 100;
      manualPercent = (stats.manualConsumption / total) * 100;
    }

    const autoFill = document.getElementById("autoFill");
    const manualFill = document.getElementById("manualFill");
    if (autoFill) autoFill.style.width = `${autoPercent.toFixed(1)}%`;
    if (manualFill) manualFill.style.width = `${manualPercent.toFixed(1)}%`;

    // Círculos de progresso (metas: 50L/350L/1500L)
    updateProgressCircle("dailyProgress", stats.consumptionDaily, 50);
    updateProgressCircle("weeklyProgress", stats.consumptionWeekly, 350);
    updateProgressCircle("monthlyProgress", stats.consumptionMonthly, 1500);

    Logger.success("Consumo de água atualizado.");
  }

  // ============================================================
  // GRÁFICOS (Chart.js)
  // ============================================================
  
  function initializeCharts() {
    Logger.info("Inicializando gráficos da seção Dados...");

    const activationsCanvas = document.getElementById("activationsChart");
    const timeCanvas = document.getElementById("timeChart");
    const hourlyCanvas = document.getElementById("hourlyChart");
    const efficiencyCanvas = document.getElementById("efficiencyChart");

    if (!activationsCanvas && !timeCanvas && !hourlyCanvas && !efficiencyCanvas) {
      Logger.warning("Nenhum canvas de gráfico disponível no momento.");
      return;
    }

    // Configurações globais Chart.js
    if (window.Chart) {
      Chart.defaults.font.family = "Inter, sans-serif";
      Chart.defaults.color = "#6b7280";
    }

    // Gráfico de Ativações por Dia da Semana
    if (activationsCanvas && !charts.activations) {
      charts.activations = new Chart(activationsCanvas, {
        type: "bar",
        data: {
          labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
          datasets: [
            {
              label: "Ativações",
              data: Array(7).fill(0),
              backgroundColor: "rgba(75, 129, 201, 0.8)",
              borderColor: "rgba(75, 129, 201, 1)",
              borderWidth: 2,
              borderRadius: 8
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return `Ativações: ${context.parsed.y}`;
                }
              }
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
      Logger.success("Gráfico de ativações criado.");
    }

    // Gráfico de Tempo por Dia da Semana
    if (timeCanvas && !charts.time) {
      charts.time = new Chart(timeCanvas, {
        type: "line",
        data: {
          labels: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
          datasets: [
            {
              label: "Tempo (minutos)",
              data: Array(7).fill(0),
              backgroundColor: "rgba(75, 129, 201, 0.2)",
              borderColor: "rgba(75, 129, 201, 1)",
              borderWidth: 3,
              fill: true,
              tension: 0.4,
              pointRadius: 5,
              pointBackgroundColor: "rgba(75, 129, 201, 1)"
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { 
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return `Tempo: ${context.parsed.y.toFixed(1)} min`;
                }
              }
            }
          },
          scales: { y: { beginAtZero: true } }
        }
      });
      Logger.success("Gráfico de tempo criado.");
    }

    // Gráfico de Distribuição Horária
    if (hourlyCanvas && !charts.hourly) {
      charts.hourly = new Chart(hourlyCanvas, {
        type: "bar",
        data: {
          labels: Array.from({ length: 24 }, (_, i) => `${i}h`),
          datasets: [
            {
              label: "Ativações",
              data: Array(24).fill(0),
              backgroundColor: "rgba(75, 129, 201, 0.6)",
              borderColor: "rgba(75, 129, 201, 1)",
              borderWidth: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { 
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return `Ativações: ${context.parsed.y}`;
                }
              }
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
      Logger.success("Gráfico horário criado.");
    }

    // Gráfico de Eficiência (Doughnut)
    if (efficiencyCanvas && !charts.efficiency) {
      charts.efficiency = new Chart(efficiencyCanvas, {
        type: "doughnut",
        data: {
          labels: ["Sucesso", "Falhas"],
          datasets: [
            {
              data: [98, 2],
              backgroundColor: ["rgba(34, 197, 94, 0.8)", "rgba(239, 68, 68, 0.8)"],
              borderWidth: 0
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom"
            }
          }
        }
      });
      Logger.success("Gráfico de eficiência criado.");
    }

    chartsInitialized = true;
    Logger.success("Todos os gráficos inicializados.");
  }

  function updateCharts(stats) {
    Logger.info("Atualizando dados dos gráficos...");

    if (charts.activations) {
      charts.activations.data.datasets[0].data = stats.activationsByDay;
      charts.activations.update();
      Logger.debug("Gráfico de ativações atualizado.");
    }

    if (charts.time) {
      charts.time.data.datasets[0].data = stats.timeByDay;
      charts.time.update();
      Logger.debug("Gráfico de tempo atualizado.");
    }

    if (charts.hourly) {
      charts.hourly.data.datasets[0].data = stats.activationsByHour;
      charts.hourly.update();
      Logger.debug("Gráfico horário atualizado.");
    }

    if (charts.efficiency) {
      // Calcular taxa de sucesso real (placeholder por enquanto)
      const successRate = allHistory.length > 0 ? 98 : 100;
      charts.efficiency.data.datasets[0].data = [successRate, 100 - successRate];
      charts.efficiency.update();
      Logger.debug("Gráfico de eficiência atualizado.");
    }

    Logger.success("Todos os gráficos atualizados.");
  }

  // ============================================================
  // TABELA DE HISTÓRICO DETALHADO
  // ============================================================
  
  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
  }

  function updateHistoryTable() {
    Logger.info("Atualizando tabela de histórico detalhado...");

    const tableBody = document.getElementById("historyTableBody");
    if (!tableBody) {
      Logger.warning("Elemento 'historyTableBody' não encontrado.");
      return;
    }

    tableBody.innerHTML = "";

    const recentHistory = allHistory.slice(0, 50);
    if (recentHistory.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center;padding:20px;color:#6b7280;">
            Nenhum registro de histórico disponível.
          </td>
        </tr>
      `;
      Logger.info("Nenhum histórico para exibir.");
      return;
    }

    recentHistory.forEach((record) => {
      const row = document.createElement("tr");

      const timeMinutes = parseTempoLigado(record.tempoLigado);
      const consumption = Math.round(record.lm * timeMinutes);
      const tipoLabel = record.tipo === "automatico" ? "Automático" : "Manual";
      const tipoClass = record.tipo === "automatico" ? "action-badge-auto" : "action-badge-manual";

      row.innerHTML = `
        <td>${escapeHtml(record.data || "N/A")}</td>
        <td><span class="device-badge">${escapeHtml(record.espName || record.espId)}</span></td>
        <td><span class="${tipoClass}">${tipoLabel}</span></td>
        <td>${escapeHtml(record.tempoLigado || "00:00:00")}</td>
        <td>${consumption}L</td>
        <td><span class="origin-badge">ESP</span></td>
        <td><span class="status-badge status-success">✓ Concluído</span></td>
      `;

      tableBody.appendChild(row);
    });

    // Atualizar contador de histórico
    const historyCount = document.getElementById("historyCount");
    if (historyCount) {
      historyCount.textContent = `${allHistory.length} registros`;
    }

    Logger.success(`Tabela de histórico atualizada com ${recentHistory.length} registros.`);
  }

  // ============================================================
  // PROCESSAR E EXIBIR DADOS
  // ============================================================
  
  function processAndDisplayData() {
    Logger.info("Processando e exibindo dados na tela...");

    const stats = calculateStatistics();
    statsCache = stats;

    updateStatCards(stats);
    updateWaterConsumption(stats);
    updateHistoryTable();

    if (chartsInitialized) {
      updateCharts(stats);
    }

    Logger.success("Dados processados e exibidos com sucesso.");
  }

  // ============================================================
  // EVENT LISTENERS
  // ============================================================
  
  function setupEventListeners() {
    Logger.info("Configurando event listeners da aba Dados...");

    // Botão de exportar CSV
    const exportBtn = document.getElementById("exportBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", () => {
        Logger.info("Exportação de dados solicitada.");
        exportData();
      });
    }

    // Filtros
    const periodFilter = document.getElementById("periodFilter");
    if (periodFilter) {
      periodFilter.addEventListener("change", (e) => {
        Logger.info("Filtro de período alterado", e.target.value);
        // TODO: implementar filtragem por período
      });
    }

    const deviceFilter = document.getElementById("deviceFilter");
    if (deviceFilter) {
      deviceFilter.addEventListener("change", (e) => {
        Logger.info("Filtro de dispositivo alterado", e.target.value);
        // TODO: implementar filtragem por dispositivo
      });
    }

    Logger.success("Event listeners configurados.");
  }

  // ============================================================
  // EXPORTAÇÃO CSV
  // ============================================================
  
  function generateCSV() {
    const headers = [
      "Data",
      "Hora",
      "Dispositivo",
      "Tipo",
      "Tempo Ligado",
      "Vazão (L/min)",
      "Consumo (L)",
      "Custo Estimado (R$)"
    ];
    const rows = [headers.join(",")];

    allHistory.forEach((record) => {
      const timeMinutes = parseTempoLigado(record.tempoLigado);
      const consumption = (record.lm * timeMinutes).toFixed(2);
      const costData = calculateWaterCost(parseFloat(consumption));
      const dateObj = new Date(record.timestamp);
      const date = dateObj.toLocaleDateString("pt-BR");
      const time = dateObj.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit"
      });

      const row = [
        date,
        time,
        record.espName || record.espId,
        record.tipo === "automatico" ? "Automático" : "Manual",
        record.tempoLigado || "",
        record.lm.toFixed(1),
        consumption,
        costData.cost.toFixed(2)
      ];

      rows.push(row.join(","));
    });

    return rows.join("\n");
  }

  function exportData() {
    try {
      const csvContent = generateCSV();
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);

      link.setAttribute("href", url);
      link.setAttribute("download", `aquaflux-dados-${Date.now()}.csv`);
      link.style.visibility = "hidden";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      Logger.success("Dados exportados com sucesso.");
      showNotification("Dados exportados com sucesso!", "success");
    } catch (error) {
      Logger.error("Erro ao exportar dados", error);
      showNotification("Erro ao exportar dados.", "error");
    }
  }

  // ============================================================
  // INICIALIZAÇÃO COMPLETA DA SEÇÃO DE DADOS
  // ============================================================
  
  async function initializeDataSection(forceReload = false) {
    try {
      Logger.info("============================================");
      Logger.info("INICIALIZANDO SEÇÃO DE DADOS - VERSÃO 3.0");
      Logger.info("============================================");

      if (!currentUser) {
        if (!initializeUser()) {
          Logger.error("Falha na autenticação.");
          return;
        }
      }

      if (forceReload || !statsCache) {
        showNotification("Carregando dados...", "info", 2000);
        
        await loadUserData();
        await loadUserDevices();
        await loadHistoryData();
        
        processAndDisplayData();
      }

      // Inicializar gráficos após garantir que a aba está visível
      setTimeout(() => {
        initializeCharts();
        if (statsCache && chartsInitialized) {
          updateCharts(statsCache);
        }
      }, 300);

      setupEventListeners();

      Logger.success("============================================");
      Logger.success("SEÇÃO DE DADOS INICIALIZADA COM SUCESSO!");
      Logger.success("============================================");
      showNotification("Dados carregados com sucesso!", "success", 3000);
    } catch (error) {
      Logger.error("Falha crítica na inicialização da seção de dados", error);
      showNotification("Erro ao carregar dados. Tente novamente.", "error");
    }
  }

  // Expor globalmente
  window.initializeDataSection = initializeDataSection;

  // Auto-inicializar se a aba Dados já estiver visível
  document.addEventListener("DOMContentLoaded", () => {
    Logger.info("DOM carregado. dados.js v3.0 pronto.");
    
    // Verificar se a seção de dados está visível
    const dadosSection = document.getElementById("dados");
    if (dadosSection && !dadosSection.classList.contains("active")) {
      Logger.info("Aguardando ativação da aba Dados...");
    }
  });

  Logger.success("📊 dados.js v3.0 CARREGADO E PRONTO! 🚀");

})();
