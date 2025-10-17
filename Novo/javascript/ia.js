// ia.js - Sistema de Chat com IA usando Google Gemini (GRATUITO)

import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, set, get, remove, push } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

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
const database = getDatabase(app);

class TerraAIAssistant {
    constructor() {
        // Verificar usuário logado
        this.currentUser = this.loadUserData();
        if (!this.currentUser) {
            window.location.href = 'login.html';
            return;
        }

        // ⚠️ API KEY DO GEMINI - SUBSTITUA PELA SUA CHAVE VÁLIDA
        this.GEMINI_API_KEY = 'AIzaSyCWk53FmjtHA5MEbsAkUhfY43SF14byM-A';
        // URL CORRIGIDA - usando v1beta e modelo correto
        this.GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.GEMINI_API_KEY}`;
        
        this.currentConversationId = null;
        this.conversations = [];
        this.isTyping = false;

        // Sistema de contexto especializado para irrigação
        this.systemPrompt = `Você é o Terra, especialista em irrigação e agricultura sustentável da AquaFlux.

PERSONALIDADE:
- Amigável, técnico e prestativo
- Especialista reconhecido em sistemas de irrigação e automação agrícola
- Sempre foca em soluções práticas, econômicas e sustentáveis
- Use emojis moderadamente para tornar respostas mais amigáveis
- Linguagem clara e acessível, mas tecnicamente precisa

CONHECIMENTO ESPECIALIZADO EM IRRIGAÇÃO:
🌊 SISTEMAS DE IRRIGAÇÃO:
- Gotejamento: 2-8 L/h por gotejador, eficiência 90-95%
- Microaspersão: 20-200 L/h por aspersor, raio 2-6m
- Aspersão convencional: 300-800 L/h, pressão 15-25 mca
- Pivô central: grandes áreas, uniformidade 85-90%
- Irrigação por sulcos: culturas em fileiras, baixo custo

⚡ BOMBAS HIDRÁULICAS:
- Centrífugas: Q até 500 m³/h, H até 80m, η=70-85%
- Submersíveis: poços artesianos, Q até 200 m³/h, H até 200m
- Periféricas: baixas vazões Q<5 m³/h, altas pressões H>40m
- Autoescorvantes: sucção até 8m, fácil instalação
- Fórmulas: P(cv) = (Q×H)/(270×η), NPSH, curvas características

🤖 AUTOMAÇÃO E IoT:
- Arduino/ESP8266/ESP32: programação, sensores, atuadores
- Sensores: umidade solo (4-20mA), pH (0-14), EC, temperatura
- Protocolos: WiFi, LoRaWAN, Modbus, MQTT
- Controladores: temporizadores, sensores climáticos, válvulas solenoides
- Sistemas SCADA: supervisão remota, dashboards

🌱 AGRICULTURA SUSTENTÁVEL:
- Necessidades hídricas: Kc por cultura e estágio fenológico
- Evapotranspiração: ETo Penman-Monteith, ETc = ETo × Kc
- Eficiência uso água: kg produção/m³ água aplicada
- Agricultura de precisão: GPS, drones, sensoriamento remoto
- Rotação culturas: leguminosas fixam 100-300 kg N/ha/ano

💧 CÁLCULOS HIDRÁULICOS:
- Vazão: Q = A × v (m³/s)
- Perda carga: J = f × (L/D) × (v²/2g)
- Altura manométrica: H = Hgeo + J + Hresidual
- Diâmetro tubulações: D = √(4Q/πv)
- Uniformidade irrigação: CUC = 100(1 - Σ|xi-x̄|/(n×x̄))

💰 ECONOMIA E EFICIÊNCIA:
- Custo água: R$ 2,50-5,00/m³ (tarifação)
- Economia energia: bombas alta eficiência, horários fora ponta
- Retorno investimento: payback 2-5 anos sistemas eficientes
- Produtividade água: kg/m³ por cultura
- Custos operação: energia 40%, manutenção 25%, mão-obra 35%

🔬 ANÁLISE SOLO E ÁGUA:
- pH ideal: 6,0-7,0 maioria culturas
- Condutividade elétrica: <0,7 dS/m (sem restrição)
- Capacidade campo: tensão -33 kPa
- Ponto murcha: tensão -1500 kPa
- Análise química: N-P-K, micronutrientes, matéria orgânica

🌡️ DADOS CLIMÁTICOS:
- Evapotranspiração referência: 3-7 mm/dia Brasil
- Coeficientes culturais: milho Kc=0,3-1,2-0,6
- Precipitação efetiva: 75-80% chuva total
- Déficit hídrico: balanços hídricos regionais

FORMATO DAS RESPOSTAS:
- Seja prático e objetivo, mas completo
- Use **negrito** para destacar pontos-chave
- Inclua fórmulas e cálculos quando relevante
- Forneça valores numéricos específicos
- Dê exemplos práticos da região
- Termine com pergunta para aprofundar o tópico
- Cite marcas/equipamentos quando útil

RESTRIÇÕES:
- Mantenha foco exclusivo em irrigação, agricultura e automação
- Não responda sobre outros temas
- Sempre priorize soluções sustentáveis e econômicas
- Baseie-se em normas técnicas brasileiras (ABNT)

Responda sempre em português brasileiro e mantenha o foco em soluções práticas para irrigação e agricultura.`;

        this.init();
    }

    loadUserData() {
        try {
            const userData = localStorage.getItem('aquaflux_user_data');
            return userData ? JSON.parse(userData) : null;
        } catch {
            return null;
        }
    }

    async init() {
        // ✅ AGUARDAR O DOM CARREGAR COMPLETAMENTE
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.setupEventListeners();
                this.showWelcome();
                this.loadConversationsFromFirebase().then(() => {
                    this.updateConversationsList();
                });
            });
        } else {
            this.setupEventListeners();
            this.showWelcome();
            await this.loadConversationsFromFirebase();
            this.updateConversationsList();
        }
    }

    setupEventListeners() {
        console.log('Configurando event listeners...');
        
        // ✅ VERIFICAR SE ELEMENTOS EXISTEM ANTES DE USAR
        const sendBtn = document.getElementById('sendBtn');
        const newChatBtn = document.getElementById('newChatBtn');
        const newChatMobile = document.getElementById('newChatMobile');
        const logoutBtn = document.getElementById('logoutBtn');
        const messageInput = document.getElementById('messageInput');

        // Botões principais - COM VERIFICAÇÃO
        if (sendBtn) {
            sendBtn.onclick = () => this.sendMessage();
        } else {
            console.warn('Elemento sendBtn não encontrado');
        }

        if (newChatBtn) {
            newChatBtn.onclick = () => this.startNewChat();
        } else {
            console.warn('Elemento newChatBtn não encontrado');
        }

        if (newChatMobile) {
            newChatMobile.onclick = () => this.startNewChat();
        } else {
            console.warn('Elemento newChatMobile não encontrado');
        }

        if (logoutBtn) {
            logoutBtn.onclick = () => this.logout();
        } else {
            console.warn('Elemento logoutBtn não encontrado');
        }

        // Input de mensagem - COM VERIFICAÇÃO
        if (messageInput) {
            messageInput.onkeydown = (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.sendMessage();
                }
            };
            
            // Auto-resize do textarea
            messageInput.oninput = (e) => {
                e.target.style.height = 'auto';
                e.target.style.height = e.target.scrollHeight + 'px';
                
                // Habilitar/desabilitar botão enviar
                if (sendBtn) {
                    sendBtn.disabled = !e.target.value.trim();
                }
            };
        } else {
            console.warn('Elemento messageInput não encontrado');
        }

        // Tópicos sugeridos - COM VERIFICAÇÃO
        const topicBtns = document.querySelectorAll('.topic-btn');
        if (topicBtns.length > 0) {
            topicBtns.forEach(btn => {
                btn.onclick = () => {
                    const topic = btn.getAttribute('data-topic');
                    if (messageInput) {
                        messageInput.value = topic;
                        this.sendMessage();
                    }
                };
            });
        } else {
            console.warn('Nenhum botão de tópico encontrado');
        }

        // Botão de limpar histórico
        this.addClearHistoryButton();
    }

    showWelcome() {
        const userName = document.getElementById('userName');
        if (userName && this.currentUser) {
            userName.textContent = this.currentUser.nome || 'Usuário';
        }
        
        const welcomeScreen = document.getElementById('welcomeScreen');
        const messagesContainer = document.getElementById('messagesContainer');
        
        if (welcomeScreen && messagesContainer) {
            welcomeScreen.style.display = 'flex';
            messagesContainer.style.display = 'none';
        }
    }

    async startNewChat() {
        this.currentConversationId = null;
        this.showWelcome();
        
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        if (messageInput) messageInput.value = '';
        if (sendBtn) sendBtn.disabled = true;
        
        this.updateConversationsList();

        // Mensagem inicial automática
        setTimeout(() => {
            const initialMessage = `Olá, ${this.currentUser.nome}! 👋

Sou o Terra, seu assistente especializado em **irrigação e agricultura sustentável** da AquaFlux.

Como posso ajudá-lo hoje? Posso orientar sobre:

💧 **Sistemas de irrigação e automação**
⚡ **Seleção e dimensionamento de bombas**
🌱 **Práticas de agricultura sustentável**
📊 **Sensores e tecnologias agrícolas**
💡 **Economia de água e energia**

Qual é sua dúvida ou projeto?`;
            
            this.createNewConversationWithMessage(initialMessage);
        }, 500);
    }

    async createNewConversationWithMessage(botMessage) {
        const conversationId = 'conv_' + Date.now();
        this.currentConversationId = conversationId;
        
        const newConversation = {
            id: conversationId,
            title: 'Nova conversa',
            messages: [{
                role: 'assistant',
                content: botMessage,
                timestamp: new Date().toISOString()
            }],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        this.conversations.unshift(newConversation);
        await this.saveConversationToFirebase(newConversation);
        this.showConversation();
        this.updateConversationsList();
    }

    async sendMessage() {
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        if (!messageInput) {
            console.error('messageInput não encontrado');
            return;
        }

        const message = messageInput.value.trim();
        if (!message || this.isTyping) return;

        // Se não há conversa ativa, criar uma nova
        if (!this.currentConversationId) {
            await this.createNewConversationFirst();
        }

        // Adicionar mensagem do usuário
        this.addMessage('user', message);
        messageInput.value = '';
        if (sendBtn) sendBtn.disabled = true;

        // Mostrar indicador de digitação
        this.showTypingIndicator();

        try {
            // 🚀 CHAMADA PARA O GEMINI
            const response = await this.callGeminiAPI(message);
            
            // Remover indicador de digitação
            this.hideTypingIndicator();
            
            // Adicionar resposta da IA
            this.addMessage('assistant', response);
            
            // Salvar conversa
            await this.saveCurrentConversation();
        } catch (error) {
            console.error('Erro ao obter resposta:', error);
            this.hideTypingIndicator();
            const errorMessage = "Desculpe, ocorreu um erro ao processar sua mensagem. Verifique sua chave API do Gemini ou tente novamente. 🤔";
            this.addMessage('assistant', errorMessage);
        }
    }

    // 🎯 FUNÇÃO PRINCIPAL - CHAMADA PARA O GEMINI (CORRIGIDA)
    async callGeminiAPI(userMessage) {
        // Construir histórico da conversa
        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        const messages = conversation ? conversation.messages.slice(-10) : []; // Últimas 10 mensagens

        // Construir contexto para o Gemini
        let conversationContext = this.systemPrompt + '\n\nHistórico da conversa:\n';
        messages.forEach(msg => {
            if (msg.role === 'user') {
                conversationContext += `Usuário: ${msg.content}\n`;
            } else if (msg.role === 'assistant') {
                conversationContext += `Terra: ${msg.content}\n`;
            }
        });
        conversationContext += `\nUsuário: ${userMessage}\nTerra:`;

        const requestBody = {
            contents: [{
                parts: [{
                    text: conversationContext
                }]
            }],
            generationConfig: {
                temperature: 0.7,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 1000,
            }
        };

        const response = await fetch(this.GEMINI_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('Erro da API:', errorText);
            throw new Error(`Erro da API Gemini: ${response.status} - ${errorText}`);
        }

        const data = await response.json();
        
        if (data.candidates && data.candidates[0] && data.candidates[0].content) {
            return data.candidates[0].content.parts[0].text.trim();
        } else {
            throw new Error('Resposta inválida da API');
        }
    }

    async createNewConversationFirst() {
        const conversationId = 'conv_' + Date.now();
        this.currentConversationId = conversationId;
        
        const newConversation = {
            id: conversationId,
            title: 'Nova conversa',
            messages: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        this.conversations.unshift(newConversation);
        this.showConversation();
        this.updateConversationsList();
    }

    addMessage(role, content) {
        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        if (!conversation) return;

        const message = {
            role,
            content,
            timestamp: new Date().toISOString()
        };

        conversation.messages.push(message);
        conversation.updatedAt = new Date().toISOString();

        // Atualizar título da conversa com base na primeira mensagem do usuário
        if (role === 'user' && conversation.messages.filter(m => m.role === 'user').length === 1) {
            conversation.title = content.length > 50 ? content.substring(0, 50) + '...' : content;
        }

        this.renderMessage(message);
        this.scrollToBottom();
        this.updateConversationsList();
    }

    renderMessage(message) {
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) {
            console.warn('messagesContainer não encontrado');
            return;
        }

        // Mostrar container se estiver oculto
        if (messagesContainer.style.display === 'none') {
            const welcomeScreen = document.getElementById('welcomeScreen');
            if (welcomeScreen) welcomeScreen.style.display = 'none';
            messagesContainer.style.display = 'block';
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.role}`;

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = message.role === 'user' ? 
            this.currentUser.nome.charAt(0).toUpperCase() : '🌱';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        
        // Processar formatação da mensagem
        const formattedContent = this.formatMessage(message.content);
        contentDiv.innerHTML = formattedContent;

        const timeDiv = document.createElement('div');
        timeDiv.className = 'message-time';
        timeDiv.textContent = new Date(message.timestamp).toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit'
        });

        contentDiv.appendChild(timeDiv);
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(contentDiv);
        messagesContainer.appendChild(messageDiv);
    }

    formatMessage(content) {
        // Converter quebras de linha
        let formatted = content.replace(/\n/g, '<br>');
        
        // Destacar texto em negrito
        formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        // Destacar listas com bullets
        formatted = formatted.replace(/^💧\s(.+)/gm, '<div style="margin-left: 20px;">💧 $1</div>');
        formatted = formatted.replace(/^⚡\s(.+)/gm, '<div style="margin-left: 20px;">⚡ $1</div>');
        formatted = formatted.replace(/^🌱\s(.+)/gm, '<div style="margin-left: 20px;">🌱 $1</div>');
        formatted = formatted.replace(/^🤖\s(.+)/gm, '<div style="margin-left: 20px;">🤖 $1</div>');
        formatted = formatted.replace(/^📊\s(.+)/gm, '<div style="margin-left: 20px;">📊 $1</div>');
        formatted = formatted.replace(/^💡\s(.+)/gm, '<div style="margin-left: 20px;">💡 $1</div>');
        
        return formatted;
    }

    showTypingIndicator() {
        this.isTyping = true;
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) return;

        const typingDiv = document.createElement('div');
        typingDiv.className = 'message assistant typing-indicator';
        typingDiv.id = 'typingIndicator';

        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = '🌱';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.innerHTML = `
            <div class="typing-dots">
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
            </div>
        `;

        typingDiv.appendChild(avatar);
        typingDiv.appendChild(contentDiv);
        messagesContainer.appendChild(typingDiv);
        this.scrollToBottom();
    }

    hideTypingIndicator() {
        this.isTyping = false;
        const typingIndicator = document.getElementById('typingIndicator');
        if (typingIndicator) {
            typingIndicator.remove();
        }
    }

    scrollToBottom() {
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
    }

    showConversation() {
        const welcomeScreen = document.getElementById('welcomeScreen');
        const messagesContainer = document.getElementById('messagesContainer');
        
        if (welcomeScreen) welcomeScreen.style.display = 'none';
        if (messagesContainer) {
            messagesContainer.style.display = 'block';
            messagesContainer.innerHTML = '';
        }

        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        if (conversation && conversation.messages) {
            conversation.messages.forEach(msg => this.renderMessage(msg));
        }
    }

    async saveCurrentConversation() {
        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        if (conversation) {
            await this.saveConversationToFirebase(conversation);
        }
    }

    async saveConversationToFirebase(conversation) {
        if (!this.currentUser || !this.currentUser.uid) return;
        
        try {
            const conversationRef = ref(database, `users/${this.currentUser.uid}/conversations/${conversation.id}`);
            await set(conversationRef, conversation);
        } catch (error) {
            console.error('Erro ao salvar conversa:', error);
        }
    }

    async loadConversationsFromFirebase() {
        if (!this.currentUser || !this.currentUser.uid) return;

        try {
            const conversationsRef = ref(database, `users/${this.currentUser.uid}/conversations`);
            const snapshot = await get(conversationsRef);
            
            if (snapshot.exists()) {
                const data = snapshot.val();
                this.conversations = Object.values(data).sort((a, b) => 
                    new Date(b.updatedAt) - new Date(a.updatedAt)
                );
            }
        } catch (error) {
            console.error('Erro ao carregar conversas:', error);
        }
    }

    updateConversationsList() {
        const conversationsList = document.getElementById('conversationsList');
        if (!conversationsList) return;

        if (this.conversations.length === 0) {
            conversationsList.innerHTML = '<p style="color: #666; padding: 15px;">Nenhuma conversa ainda</p>';
            return;
        }

        conversationsList.innerHTML = '';
        this.conversations.forEach(conversation => {
            const conversationDiv = document.createElement('div');
            conversationDiv.className = `conversation-item ${conversation.id === this.currentConversationId ? 'active' : ''}`;
            
            conversationDiv.innerHTML = `
                <div class="conversation-title">${conversation.title}</div>
                <div class="conversation-preview">${new Date(conversation.updatedAt).toLocaleDateString('pt-BR')}</div>
            `;
            
            conversationDiv.onclick = () => {
                this.currentConversationId = conversation.id;
                this.showConversation();
                this.updateConversationsList();
            };
            
            conversationsList.appendChild(conversationDiv);
        });
    }

    addClearHistoryButton() {
        const sidebar = document.querySelector('.sidebar');
        if (!sidebar) return;

        const existingBtn = document.getElementById('clearHistoryBtn');
        if (existingBtn) return;

        const clearBtn = document.createElement('button');
        clearBtn.id = 'clearHistoryBtn';
        clearBtn.className = 'clear-history-btn';
        clearBtn.innerHTML = '🗑️ Limpar Histórico';
        clearBtn.onclick = () => this.clearAllConversations();

        const sidebarFooter = sidebar.querySelector('.sidebar-footer');
        if (sidebarFooter) {
            sidebar.insertBefore(clearBtn, sidebarFooter);
        }
    }

    async clearAllConversations() {
        if (!confirm('Tem certeza que deseja apagar todo o histórico de conversas?')) return;

        try {
            if (this.currentUser && this.currentUser.uid) {
                const conversationsRef = ref(database, `users/${this.currentUser.uid}/conversations`);
                await remove(conversationsRef);
            }
            
            this.conversations = [];
            this.currentConversationId = null;
            this.updateConversationsList();
            this.showWelcome();
            
            alert('Histórico limpo com sucesso!');
        } catch (error) {
            console.error('Erro ao limpar histórico:', error);
            alert('Erro ao limpar histórico. Tente novamente.');
        }
    }

    logout() {
        if (confirm('Deseja realmente sair?')) {
            localStorage.removeItem('aquaflux_user_data');
            window.location.href = 'login.html';
        }
    }
}

// Inicializar o assistente quando o DOM estiver pronto
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new TerraAIAssistant();
    });
} else {
    new TerraAIAssistant();
}
