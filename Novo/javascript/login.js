import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, update } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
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

// ✅ ADICIONAR APP CHECK - ÚNICA MUDANÇA
const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider('6Lc6fPMrAAAAA0yT3_LIeh-Qa1Pnf8dV8OLKRNpP'),
    isTokenAutoRefreshEnabled: true
});

const database = getDatabase(app);

// Aguardar DOM carregar
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('loginForm');
    const msg = document.getElementById('msg');
    const submitBtn = document.getElementById('submitBtn');

    // VERIFICAR SE JÁ ESTÁ LOGADO - usar chave 'aquaflux_user_data'
    const currentUser = localStorage.getItem('aquaflux_user_data');
    if (currentUser) {
        try {
            const userData = JSON.parse(currentUser);
            if (userData && userData.nome && userData.email) {
                console.log('Usuário já logado, redirecionando...');
                redirectToHome();
                return;
            }
        } catch (error) {
            // Se houver erro ao parsear, limpar dados corrompidos
            localStorage.removeItem('aquaflux_user_data');
        }
    }

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const usuario = document.getElementById('usuario').value.trim();
        const senha = document.getElementById('senha').value.trim();

        if (!usuario || !senha) {
            showMessage('Preencha todos os campos!', 'error');
            return;
        }

        // VALIDAÇÃO: APENAS CPF OU CNPJ
        const cleanInputDocumento = usuario.replace(/\D/g, '');
        if (cleanInputDocumento.length !== 11 && cleanInputDocumento.length !== 14) {
            showMessage('Digite um CPF (11 dígitos) ou CNPJ (14 dígitos) válido!', 'error');
            return;
        }

        // Validar formato básico para evitar sequências iguais
        if (/^(\d)\1+$/.test(cleanInputDocumento)) {
            showMessage('CPF/CNPJ inválido! Não é possível ter todos os dígitos iguais.', 'error');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Entrando...';

        try {
            console.log('Iniciando processo de login...');
            const allUsersRef = ref(database, 'users');
            const snapshot = await get(allUsersRef);

            if (!snapshot.exists()) {
                showMessage('Nenhum usuário encontrado no sistema!', 'error');
                return;
            }

            const users = snapshot.val();
            let userFound = null;
            let userId = null;

            console.log('Buscando usuário por CPF/CNPJ...');

            // BUSCAR APENAS POR CPF OU CNPJ
            for (const key in users) {
                const user = users[key];
                const cleanDocumento = user.documento ? user.documento.replace(/\D/g, '') : '';

                // APENAS comparar documento (CPF/CNPJ)
                if (cleanDocumento === cleanInputDocumento && cleanInputDocumento.length > 0) {
                    userFound = user;
                    userId = key;
                    console.log('Usuário encontrado:', user.nome);
                    break;
                }
            }

            if (!userFound) {
                showMessage('CPF/CNPJ não encontrado no sistema!', 'error');
                return;
            }

            if (userFound.senha !== senha) {
                showMessage('Senha incorreta!', 'error');
                return;
            }

            if (!userFound.ativo) {
                showMessage('Conta desativada. Entre em contato com o suporte.', 'error');
                return;
            }

            // ATUALIZAR CONTADOR DE LOGIN NO FIREBASE ANTES DE SALVAR LOCALMENTE
            const userRef = ref(database, 'users/' + userId);
            const currentLogins = userFound.totalLogins || 0;
            await update(userRef, {
                totalLogins: currentLogins + 1,
                ultimoLogin: new Date().toISOString()
            });

            console.log('Login bem-sucedido! Contador atualizado:', currentLogins + 1);
            showMessage('Login realizado com sucesso! Redirecionando...', 'success');

            // SALVAR COM CHAVE ÚNICA E CONSISTENTE
            const userData = {
                nome: userFound.nome,
                email: userFound.email,
                documento: userFound.documento,
                telefone: userFound.telefone,
                tipoCadastro: userFound.tipoCadastro,
                userId: userId,
                loginTime: new Date().toISOString(),
                isLoggedIn: true // Flag para verificar se está logado
            };

            // CHAVE ÚNICA: 'aquaflux_user_data'
            localStorage.setItem('aquaflux_user_data', JSON.stringify(userData));
            console.log('Dados salvos no localStorage:', userData);

            setTimeout(() => {
                redirectToHome();
            }, 1000);

        } catch (error) {
            console.error('Erro no login:', error);
            showMessage('Erro ao fazer login: ' + error.message, 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = 'Entrar';
        }
    });

    function showMessage(text, type) {
        msg.innerHTML = `<div class="alert ${type}">${text}</div>`;
        if (type === 'error') {
            setTimeout(() => {
                msg.innerHTML = '';
            }, 5000);
        }
    }

    function redirectToHome() {
        console.log('Redirecionando para home.html...');
        window.location.href = 'home.html';
    }
});
