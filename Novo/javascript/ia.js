// ia.js - VERSÃO CORRIGIDA - Salva em conversations/ na raiz

import { GoogleGenAI } from "https://esm.run/@google/genai";
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, remove } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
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
const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
    isTokenAutoRefreshEnabled: true
});
const database = getDatabase(app);

class TerraAIAssistant {
    constructor() {
        this.currentUser = this.loadUserData();
        if (!this.currentUser) {
            window.location.href = 'login.html';
            return;
        }

        // ⚠️ GERE UMA NOVA CHAVE EM: https://aistudio.google.com/app/apikey
        this.GEMINI_API_KEY = 'AIzaSyD-pfe4n2dc-mrQyYbQrgpauwBG9CVOJoM';
        this.ai = new GoogleGenAI({ apiKey: this.GEMINI_API_KEY });

        this.currentConversationId = null;
        this.conversations = [];
        this.isTyping = false;

        this.systemPrompt = `Você é o Terra, especialista em irrigação e agricultura sustentável da AquaFlux.

PERSONALIDADE:
- Amigável, técnico e prestativo
- Especialista em sistemas de irrigação e automação agrícola
- Use emojis moderadamente
- Linguagem clara e acessível

CONHECIMENTO:
🌊 SISTEMAS DE IRRIGAÇÃO: Gotejamento, Microaspersão, Aspersão
⚡ BOMBAS: Centrífugas, Submersíveis, Periféricas
🤖 AUTOMAÇÃO: ESP8266/ESP32, Sensores IoT
🌱 AGRICULTURA SUSTENTÁVEL: Economia de água, Eficiência energética

Responda de forma prática e objetiva em português brasileiro.`;

        this.init();
    }

    loadUserData() {
        try {
            const userData = localStorage.getItem('aquaflux_user_data');
            if (!userData) return null;
            
            const user = JSON.parse(userData);
            console.log('👤 Usuário carregado:', user);
            
            // ✅ GARANTIR QUE TEM EMAIL E UID
            if (!user.email) {
                console.error('❌ Email não encontrado no userData');
                return null;
            }
            
            // Se não tiver UID, usar email como fallback
            if (!user.uid) {
                user.uid = user.email.replace(/[.@]/g, '_');
                console.log('⚠️ UID gerado a partir do email:', user.uid);
            }
            
            return user;
        } catch (error) {
            console.error('❌ Erro ao carregar userData:', error);
            return null;
        }
    }

    async init() {
        console.log('🚀 Inicializando Terra IA...');
        
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                this.setupUI();
            });
        } else {
            this.setupUI();
        }
    }

    async setupUI() {
        this.setupEventListeners();
        this.showWelcome();
        
        await this.loadConversationsFromFirebase();
        this.updateConversationsList();
        
        console.log('✅ Terra IA pronto!');
    }

    setupEventListeners() {
        const sendBtn = document.getElementById('sendBtn');
        if (sendBtn) {
            sendBtn.onclick = () => this.sendMessage();
        }

        const newChatBtn = document.getElementById('newChatBtn');
        if (newChatBtn) {
            newChatBtn.onclick = () => this.startNewChat();
        }

        const newChatMobile = document.getElementById('newChatMobile');
        if (newChatMobile) {
            newChatMobile.onclick = () => this.startNewChat();
        }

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

        this.addClearHistoryButton();
    }

    showWelcome() {
        const welcomeScreen = document.getElementById('welcomeScreen');
        const messagesContainer = document.getElementById('messagesContainer');
        
        if (welcomeScreen && messagesContainer) {
            welcomeScreen.style.display = 'flex';
            messagesContainer.style.display = 'none';
        }
    }

    async startNewChat() {
        console.log('📝 Iniciando nova conversa...');
        
        this.currentConversationId = null;
        this.showWelcome();
        
        const messageInput = document.getElementById('messageInput');
        const sendBtn = document.getElementById('sendBtn');
        
        if (messageInput) messageInput.value = '';
        if (sendBtn) sendBtn.disabled = true;
        
        this.updateConversationsList();

        setTimeout(() => {
            const initialMessage = `Olá, ${this.currentUser.nome || 'Usuário'}! 👋

Sou o Terra, seu assistente especializado em **irrigação e agricultura sustentável** da AquaFlux.

Como posso ajudá-lo hoje? Posso orientar sobre:

💧 **Sistemas de irrigação e automação**
⚡ **Seleção e dimensionamento de bombas**
🌱 **Práticas de agricultura sustentável**
📊 **Sensores e tecnologias agrícolas**
💡 **Economia de água e energia**

Qual é sua dúvida ou projeto?`;
            
            this.createNewConversationWithMessage(initialMessage);
        }, 300);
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

        if (!messageInput) return;

        const message = messageInput.value.trim();
        if (!message || this.isTyping) return;

        if (!this.currentConversationId) {
            await this.createNewConversationFirst();
        }

        this.addMessage('user', message);
        messageInput.value = '';
        if (sendBtn) sendBtn.disabled = true;

        this.showTypingIndicator();

        try {
            const response = await this.callGeminiAPI(message);
            this.hideTypingIndicator();
            this.addMessage('assistant', response);
            await this.saveCurrentConversation();
        } catch (error) {
            console.error('❌ Erro:', error);
            this.hideTypingIndicator();
            
            let errorMsg = 'Desculpe, ocorreu um erro. ';
            if (error.message && error.message.includes('API key not valid')) {
                errorMsg += 'A chave API do Gemini está inválida. Por favor, gere uma nova chave em https://aistudio.google.com/app/apikey e atualize o código. 🔑';
            } else {
                errorMsg += error.message;
            }
            
            this.addMessage('assistant', errorMsg);
        }
    }

   async callGeminiAPI(userMessage) {
    const conversation = this.conversations.find(c => c.id === this.currentConversationId);
    const messages = conversation ? conversation.messages.slice(-10) : [];

    let fullPrompt = this.systemPrompt + '\n\nConversa:\n';
    messages.forEach(msg => {
        if (msg.role === 'user') fullPrompt += `Usuário: ${msg.content}\n`;
        else if (msg.role === 'assistant') fullPrompt += `Terra: ${msg.content}\n`;
    });
    fullPrompt += `\nUsuário: ${userMessage}\nTerra:`;

    try {
        console.log('🤖 Chamando Gemini 2.5 Flash...');
        
        // ✅ USANDO MODELO GEMINI-2.5-FLASH (ESTÁVEL E SEMPRE FUNCIONA)
        const response = await this.ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: fullPrompt
        });
        
        const text = response.text;
        console.log('✅ Resposta recebida!');
        return text || "Desculpe, não consegui gerar uma resposta.";
        
    } catch (error) {
        console.error('❌ Erro Gemini:', error);
        
        // Tratamento de erros
        if (error.message && error.message.includes('429')) {
            throw new Error('⏰ Limite de requisições atingido. Aguarde 1 minuto e tente novamente.');
        }
        
        if (error.message && error.message.includes('API key not valid')) {
            throw new Error('🔑 Chave API inválida. Gere uma nova em https://aistudio.google.com/app/apikey');
        }
        
        throw error;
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

        if (role === 'user' && conversation.messages.filter(m => m.role === 'user').length === 1) {
            conversation.title = content.length > 50 ? content.substring(0, 50) + '...' : content;
        }

        this.renderMessage(message);
        this.scrollToBottom();
        this.updateConversationsList();
    }

    renderMessage(message) {
        const messagesContainer = document.getElementById('messagesContainer');
        if (!messagesContainer) return;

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
            (this.currentUser.nome?.charAt(0).toUpperCase() || 'U') : '🌱';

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

    formatMessage(content) {
        let formatted = content.replace(/\n/g, '<br>');
        formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        return formatted;
    }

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

    scrollToBottom() {
        const chatMessages = document.getElementById('chatMessages');
        if (chatMessages) {
            setTimeout(() => {
                chatMessages.scrollTop = chatMessages.scrollHeight;
            }, 100);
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
            // ✅ ESTRUTURA CORRETA: conversations/{uid}/{conversationId}
            const conversationRef = ref(database, `conversations/${this.currentUser.uid}/${conversation.id}`);
            await set(conversationRef, conversation);
            console.log('✅ Conversa salva:', `conversations/${this.currentUser.uid}/${conversation.id}`);
        } catch (error) {
            console.error('❌ Erro ao salvar conversa:', error);
        }
    }

    async loadConversationsFromFirebase() {
        if (!this.currentUser || !this.currentUser.uid) {
            console.error('❌ UID não encontrado para carregar conversas');
            return;
        }

        try {
            console.log('📥 Carregando conversas de:', `conversations/${this.currentUser.uid}`);
            
            // ✅ BUSCAR EM: conversations/{uid}/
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
        if (!confirm('Tem certeza que deseja apagar TODO o histórico? Esta ação não pode ser desfeita.')) return;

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

console.log('🌱 Terra IA carregando...');
new TerraAIAssistant();
