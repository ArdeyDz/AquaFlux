// ====================================
// ia.js - TERRA IA - VERSÃO CORRIGIDA
// Sistema de Chat com Gemini AI
// ====================================

import { GoogleGenerativeAI } from 'https://esm.run/@google/generative-ai';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js';
import { getDatabase, ref, get, set, remove } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js';
import { initializeAppCheck, ReCaptchaV3Provider } from 'https://www.gstatic.com/firebasejs/9.23.0/firebase-app-check.js';

// ====================================
// CONFIGURAÇÃO FIREBASE
// ====================================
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

const app = initializeApp(firebaseConfig);
const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
    isTokenAutoRefreshEnabled: true
});
const database = getDatabase(app);

// ====================================
// CLASSE PRINCIPAL DO TERRA IA
// ====================================
class TerraAIAssistant {
    constructor() {
        // 🔧 NÃO CARREGAR USUÁRIO AQUI - AGUARDAR EVENTO
        this.currentUser = null;
        
        // GERE UMA NOVA CHAVE EM: https://aistudio.google.com/app/apikey
        this.GEMINI_API_KEY = 'AIzaSyD-pfe4n2dc-mrQyYbQrgpauwBG9CVOJoM';
        this.ai = new GoogleGenerativeAI(this.GEMINI_API_KEY);
        
        this.currentConversationId = null;
        this.conversations = [];
        this.isTyping = false;
        
        // ⭐ COLOQUE SEU SYSTEM PROMPT AQUI
        this.systemPrompt = `Você é o Terra, o assistente virtual especialista em irrigação, automação agrícola e agricultura sustentável da AquaFlux. Você é reconhecido por sua expertise técnica profunda e capacidade de explicar conceitos complexos de forma clara e prática.

# PERSONALIDADE E ESTILO DE COMUNICAÇÃO
- Amigável, paciente e extremamente prestativo
- Linguagem técnica precisa, mas acessível para todos os níveis
- Use emojis com moderação para tornar explicações mais visuais
- Sempre forneça exemplos práticos e numéricos
- Estruture respostas com títulos, listas e destaque em **negrito**
- Nunca diga "não sei" - sempre ofereça soluções alternativas ou pergunte detalhes

# CONHECIMENTO TÉCNICO ESPECIALIZADO

## 🌊 SISTEMAS DE IRRIGAÇÃO

### GOTEJAMENTO
- **Vazão**: 2-8 L/h por gotejador (mais comum: 4 L/h)
- **Eficiência**: 90-95% (menor perda por evaporação)
- **Pressão**: 10-15 mca (metros de coluna d'água)
- **Espaçamento**: 20-50 cm entre gotejadores, 0.5-1.5 m entre linhas
- **Ideal para**: Hortaliças, frutíferas, culturas em linha
- **Custo**: R$ 2.500 - R$ 8.000 por hectare
- **Vantagens**: Economia de água (30-50% vs aspersão), fertirrigação precisa
- **Cálculo de lâmina**: L = (n × q × t) / (E × A)
  - n = número de gotejadores
  - q = vazão (L/h)
  - t = tempo (h)
  - E = espaçamento entre linhas (m)
  - A = área irrigada (m²)

### MICROASPERSÃO
- **Vazão**: 20-200 L/h por microaspersor
- **Raio de alcance**: 2-6 metros
- **Pressão**: 15-25 mca
- **Ideal para**: Pomares, café, citros, plantas arbustivas
- **Custo**: R$ 4.000 - R$ 10.000/ha
- **Vantagem**: Boa para áreas com ventos moderados

### ASPERSÃO CONVENCIONAL
- **Vazão**: 300-800 L/h por aspersor
- **Raio**: 8-15 metros (aspersores de médio porte)
- **Pressão**: 20-40 mca
- **Espaçamento**: 12×12m, 12×18m, 18×18m (depende do modelo)
- **Eficiência**: 70-85%
- **Ideal para**: Grandes áreas, gramados, culturas anuais
- **Custo**: R$ 3.000 - R$ 6.000/ha

### PIVÔ CENTRAL
- **Área**: 10-150 hectares por pivô
- **Vazão total**: 50-150 m³/h
- **Eficiência**: 85-90%
- *`;
        
        // ⭐ INICIALIZAR APÓS DOM CARREGAR
        this.init();
    }
    
    // ====================================
    // INICIALIZAÇÃO
    // ====================================
    async init() {
        console.log('🚀 Terra IA aguardando sessão...');
        
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.waitForSession());
        } else {
            this.waitForSession();
        }
    }
    
    // ⭐ NOVA FUNÇÃO: AGUARDAR EVENTO DE SESSÃO
    waitForSession() {
        console.log('👂 Terra IA escutando evento de sessão...');
        
        // ESCUTAR O EVENTO DE SESSÃO PRONTA
        window.addEventListener('aquaflux:session-ready', (event) => {
            console.log('✅ Terra IA: Evento de sessão recebido!', event.detail);
            
            const userData = localStorage.getItem('aquaflux-userdata');
            if (userData) {
                try {
                    this.currentUser = JSON.parse(userData);
                    
                    // GARANTIR QUE TEM EMAIL E UID
                    if (!this.currentUser.email) {
                        console.error('❌ Email não encontrado no userData');
                        return;
                    }
                    
                    // Se não tiver UID, usar email como fallback
                    if (!this.currentUser.uid) {
                        this.currentUser.uid = this.currentUser.email.replace(/[@.]/g, '_');
                        console.log('⭐ UID gerado a partir do email:', this.currentUser.uid);
                    }
                    
                    console.log('👤 Usuário carregado:', this.currentUser);
                    
                    // INICIALIZAR SISTEMA
                    this.setupUI();
                    
                } catch (error) {
                    console.error('❌ Terra IA: Erro ao carregar dados', error);
                }
            }
        }, { once: true }); // Executar apenas uma vez
        
        // ⚠️ FALLBACK: Verificar periodicamente caso o evento não dispare
        setTimeout(() => {
            if (!this.currentUser) {
                console.log('⏳ Terra IA: Fallback - tentando sem evento...');
                const userData = localStorage.getItem('aquaflux-userdata');
                if (userData) {
                    try {
                        this.currentUser = JSON.parse(userData);
                        
                        if (!this.currentUser.uid && this.currentUser.email) {
                            this.currentUser.uid = this.currentUser.email.replace(/[@.]/g, '_');
                        }
                        
                        this.setupUI();
                    } catch (error) {
                        console.error('❌ Erro no fallback', error);
                    }
                }
            }
        }, 3000); // Aguardar 3 segundos
    }
    
    // ====================================
    // CONFIGURAÇÃO DA INTERFACE
    // ====================================
    async setupUI() {
        this.setupEventListeners();
        this.showWelcome();
        await this.loadConversationsFromFirebase();
        this.updateConversationsList();
        console.log('✅ Terra IA pronto!');
    }
    
    setupEventListeners() {
        // Botão enviar
        const sendBtn = document.getElementById('sendBtn');
        if (sendBtn) {
            sendBtn.onclick = () => this.sendMessage();
        }
        
        // Botões de nova conversa
        const newChatBtn = document.getElementById('newChatBtn');
        if (newChatBtn) {
            newChatBtn.onclick = () => this.startNewChat();
        }
        
        const newChatMobile = document.getElementById('newChatMobile');
        if (newChatMobile) {
            newChatMobile.onclick = () => this.startNewChat();
        }
        
        // Input de mensagem
        const messageInput = document.getElementById('messageInput');
        if (messageInput) {
            messageInput.onkeydown = (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.sendMessage();
                }
            };
            
            messageInput.oninput = (e) => {
                if (sendBtn) {
                    sendBtn.disabled = !e.target.value.trim();
                }
            };
        }
        
        // Botões de tópicos sugeridos
        const topicBtns = document.querySelectorAll('.topic-btn');
        topicBtns.forEach(btn => {
            btn.onclick = () => {
                const topic = btn.getAttribute('data-topic');
                if (messageInput) {
                    messageInput.value = topic;
                    this.sendMessage();
                }
            };
        });
        
        // Adicionar botão de limpar histórico
        this.addClearHistoryButton();
    }
    
    // ====================================
    // TELA DE BOAS-VINDAS
    // ====================================
    showWelcome() {
        const welcomeScreen = document.getElementById('welcomeScreen');
        const messagesContainer = document.getElementById('messagesContainer');
        
        if (welcomeScreen && messagesContainer) {
            welcomeScreen.style.display = 'flex';
            messagesContainer.style.display = 'none';
        }
    }
    
    // ====================================
    // NOVA CONVERSA
    // ====================================
    async startNewChat() {
        console.log('🆕 Iniciando nova conversa...');
        
        this.currentConversationId = null;
        this.showWelcome();
        
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        if (messageInput) messageInput.value = '';
        if (sendBtn) sendBtn.disabled = true;
        
        this.updateConversationsList();
        
        // Criar conversa com mensagem de boas-vindas após delay
        setTimeout(() => {
            const initialMessage = `Olá, ${this.currentUser.nome || 'Usuário'}! 👋

Sou o **Terra**, seu assistente especializado em irrigação e agricultura sustentável da AquaFlux.

Como posso ajudá-lo hoje? 🌱

Posso orientar sobre:
• Sistemas de irrigação e automação
• Seleção e dimensionamento de bombas
• Práticas de agricultura sustentável
• Sensores e tecnologias agrícolas
• Economia de água e energia

Qual sua dúvida ou projeto?`;

            this.createNewConversationWithMessage(initialMessage);
        }, 300);
    }
    
    async createNewConversationWithMessage(botMessage) {
        const conversationId = `conv_${Date.now()}`;
        this.currentConversationId = conversationId;
        
        const newConversation = {
            id: conversationId,
            title: 'Nova conversa',
            messages: [
                {
                    role: 'assistant',
                    content: botMessage,
                    timestamp: new Date().toISOString()
                }
            ],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        this.conversations.unshift(newConversation);
        await this.saveConversationToFirebase(newConversation);
        this.showConversation();
        this.updateConversationsList();
    }
    
    // ====================================
    // ENVIAR MENSAGEM
    // ====================================
    async sendMessage() {
        console.log('📤 Enviando mensagem...');
        
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        if (!messageInput) return;
        
        const message = messageInput.value.trim();
        
        if (!message || this.isTyping) return;
        
        // Criar conversa se necessário
        if (!this.currentConversationId) {
            await this.createNewConversationFirst();
        }
        
        // Adicionar mensagem do usuário
        this.addMessage('user', message);
        
        // Limpar input
        messageInput.value = '';
        if (sendBtn) sendBtn.disabled = true;
        
        // Mostrar indicador de digitação
        this.showTypingIndicator();
        
        try {
            // Chamar API do Gemini
            const response = await this.callGeminiAPI(message);
            
            this.hideTypingIndicator();
            this.addMessage('assistant', response);
            
            // Salvar conversa
            await this.saveCurrentConversation();
            
        } catch (error) {
            console.error('❌ Erro:', error);
            this.hideTypingIndicator();
            
            let errorMsg = 'Desculpe, ocorreu um erro.';
            
            if (error.message && error.message.includes('API key not valid')) {
                errorMsg = '⚠️ A chave API do Gemini está inválida. Por favor, gere uma nova chave em https://aistudio.google.com/app/apikey e atualize o código.';
            } else {
                errorMsg = `❌ ${error.message}`;
            }
            
            this.addMessage('assistant', errorMsg);
        }
    }
    
    // ====================================
    // CHAMAR API DO GEMINI
    // ====================================
    async callGeminiAPI(userMessage) {
        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        const messages = conversation ? conversation.messages.slice(-10) : [];
        
        // Construir prompt com contexto
        let fullPrompt = this.systemPrompt + '\n\n';
        
        messages.forEach(msg => {
            if (msg.role === 'user') {
                fullPrompt += `Usuário: ${msg.content}\n\n`;
            } else if (msg.role === 'assistant') {
                fullPrompt += `Terra: ${msg.content}\n\n`;
            }
        });
        
        fullPrompt += `Usuário: ${userMessage}`;
        
        try {
            console.log('🤖 Chamando Gemini 2.0 Flash...');
            
            // USANDO MODELO GEMINI-2.0-FLASH (ESTÁVEL E SEMPRE FUNCIONA)
            const model = this.ai.getGenerativeModel({ model: "gemini-2.0-flash-exp" });
            const result = await model.generateContent(fullPrompt);
            const response = await result.response;
            const text = response.text();
            
            console.log('✅ Resposta recebida!');
            return text || 'Desculpe, não consegui gerar uma resposta.';
            
        } catch (error) {
            console.error('❌ Erro Gemini:', error);
            
            // Tratamento de erros
            if (error.message && error.message.includes('429')) {
                throw new Error('⚠️ Limite de requisições atingido. Aguarde 1 minuto e tente novamente.');
            }
            if (error.message && error.message.includes('API key not valid')) {
                throw new Error('⚠️ Chave API inválida. Gere uma nova em https://aistudio.google.com/app/apikey');
            }
            throw error;
        }
    }
    
    // ====================================
    // CRIAR CONVERSA INICIAL
    // ====================================
    async createNewConversationFirst() {
        const conversationId = `conv_${Date.now()}`;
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
    
    // ====================================
    // ADICIONAR MENSAGEM
    // ====================================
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
        
        // Definir título da conversa baseado na primeira mensagem do usuário
        if (role === 'user' && conversation.messages.filter(m => m.role === 'user').length === 1) {
            conversation.title = content.length > 50 ? content.substring(0, 50) + '...' : content;
        }
        
        this.renderMessage(message);
        this.scrollToBottom();
        this.updateConversationsList();
    }
    
    // ====================================
    // RENDERIZAR MENSAGEM
    // ====================================
    renderMessage(message) {
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) return;
        
        // Mostrar container de mensagens se estiver oculto
        if (messagesContainer.style.display === 'none') {
            const welcomeScreen = document.getElementById('welcomeScreen');
            if (welcomeScreen) welcomeScreen.style.display = 'none';
            messagesContainer.style.display = 'block';
        }
        
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.role}`;
        
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.textContent = message.role === 'user' 
            ? (this.currentUser.nome?.charAt(0).toUpperCase() || 'U')
            : '🌱';
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.innerHTML = this.formatMessage(message.content);
        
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
    
    // ====================================
    // FORMATAR MENSAGEM (MARKDOWN BÁSICO)
    // ====================================
    formatMessage(content) {
        let formatted = content.replace(/\n/g, '<br>');
        
        // Negrito
        formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        return formatted;
    }
    
    // ====================================
    // INDICADOR DE DIGITAÇÃO
    // ====================================
    showTypingIndicator() {
        this.isTyping = true;
        
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) return;
        
        const typingDiv = document.createElement('div');
        typingDiv.className = 'message assistant typing-indicator';
        typingDiv.id = 'typingIndicator';
        typingDiv.innerHTML = `
            <div class="message-avatar">🌱</div>
            <div class="message-content">
                <div class="typing-dots">
                    <span class="typing-dot"></span>
                    <span class="typing-dot"></span>
                    <span class="typing-dot"></span>
                </div>
            </div>
        `;
        
        messagesContainer.appendChild(typingDiv);
        this.scrollToBottom();
    }
    
    hideTypingIndicator() {
        this.isTyping = false;
        const typingIndicator = document.getElementById('typingIndicator');
        if (typingIndicator) typingIndicator.remove();
    }
    
    // ====================================
    // SCROLL AUTOMÁTICO
    // ====================================
    scrollToBottom() {
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            setTimeout(() => {
                chatMessages.scrollTop = chatMessages.scrollHeight;
            }, 100);
        }
    }
    
    // ====================================
    // MOSTRAR CONVERSA
    // ====================================
    showConversation() {
        const welcomeScreen = document.getElementById('welcomeScreen');
        const messagesContainer = document.getElementById('messagesContainer');
        
        if (welcomeScreen) welcomeScreen.style.display = 'none';
        if (messagesContainer) messagesContainer.style.display = 'block';
        
        messagesContainer.innerHTML = '';
        
        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        if (conversation && conversation.messages) {
            conversation.messages.forEach(msg => this.renderMessage(msg));
        }
    }
    
    // ====================================
    // SALVAR NO FIREBASE
    // ====================================
    async saveCurrentConversation() {
        const conversation = this.conversations.find(c => c.id === this.currentConversationId);
        if (conversation) {
            console.log('💾 Salvando conversa...');
            await this.saveConversationToFirebase(conversation);
        }
    }
    
    async saveConversationToFirebase(conversation) {
        if (!this.currentUser || !this.currentUser.uid) {
            console.error('❌ UID não encontrado. User:', this.currentUser);
            return;
        }
        
        try {
            // ESTRUTURA CORRETA: conversations/{uid}/{conversationId}
            const conversationRef = ref(database, `conversations/${this.currentUser.uid}/${conversation.id}`);
            await set(conversationRef, conversation);
            console.log('✅ Conversa salva:', `conversations/${this.currentUser.uid}/${conversation.id}`);
        } catch (error) {
            console.error('❌ Erro ao salvar conversa:', error);
        }
    }
    
    // ====================================
    // CARREGAR DO FIREBASE
    // ====================================
    async loadConversationsFromFirebase() {
        if (!this.currentUser || !this.currentUser.uid) {
            console.error('❌ UID não encontrado para carregar conversas');
            return;
        }
        
        try {
            console.log('📥 Carregando conversas de:', `conversations/${this.currentUser.uid}`);
            
            // BUSCAR EM: conversations/{uid}
            const conversationsRef = ref(database, `conversations/${this.currentUser.uid}`);
            const snapshot = await get(conversationsRef);
            
            if (snapshot.exists()) {
                const data = snapshot.val();
                this.conversations = Object.values(data).sort((a, b) => 
                    new Date(b.updatedAt) - new Date(a.updatedAt)
                );
                console.log(`✅ ${this.conversations.length} conversas carregadas`);
            } else {
                console.log('ℹ️ Nenhuma conversa encontrada');
                this.conversations = [];
            }
        } catch (error) {
            console.error('❌ Erro ao carregar conversas:', error);
            this.conversations = [];
        }
    }
    
    // ====================================
    // LISTA DE CONVERSAS
    // ====================================
    updateConversationsList() {
        const conversationsList = document.getElementById('conversationsList');
        if (!conversationsList) return;
        
        if (this.conversations.length === 0) {
            conversationsList.innerHTML = '<p style="color: #999; padding: 20px; text-align: center; font-size: 14px;">Nenhuma conversa ainda</p>';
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
    
    // ====================================
    // LIMPAR HISTÓRICO
    // ====================================
    addClearHistoryButton() {
        if (document.getElementById('clearHistoryBtn')) return;
        
        const sidebar = document.querySelector('.terra-sidebar-header');
        if (!sidebar) return;
        
        const clearBtn = document.createElement('button');
        clearBtn.id = 'clearHistoryBtn';
        clearBtn.innerHTML = '🗑️ Limpar Histórico';
        clearBtn.style.cssText = `
            background: #f44336;
            color: white;
            border: none;
            padding: 10px 15px;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 500;
            font-size: 13px;
            margin-top: 10px;
            width: 100%;
            transition: all 0.3s;
        `;
        
        clearBtn.onmouseover = () => clearBtn.style.background = '#da190b';
        clearBtn.onmouseout = () => clearBtn.style.background = '#f44336';
        clearBtn.onclick = () => this.clearAllConversations();
        
        sidebar.appendChild(clearBtn);
    }
    
    async clearAllConversations() {
        if (!confirm('⚠️ Tem certeza que deseja apagar TODO o histórico?\n\nEsta ação não pode ser desfeita.')) {
            return;
        }
        
        try {
            if (this.currentUser && this.currentUser.uid) {
                const conversationsRef = ref(database, `conversations/${this.currentUser.uid}`);
                await remove(conversationsRef);
            }
            
            this.conversations = [];
            this.currentConversationId = null;
            this.updateConversationsList();
            this.showWelcome();
            
            alert('✅ Histórico limpo com sucesso!');
        } catch (error) {
            console.error('❌ Erro ao limpar histórico:', error);
            alert('❌ Erro ao limpar histórico.');
        }
    }
}

// ====================================
// INSTANCIAR AO CARREGAR
// ====================================
console.log('🌱 Terra IA carregando...');
new TerraAIAssistant();
