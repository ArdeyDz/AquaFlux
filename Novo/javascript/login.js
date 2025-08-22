
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

const firebaseConfig = {
 apiKey: "AIzaSyDWlhl2qpyb-LFlrxd9Rmb30BgQ3LC32gQ",
 authDomain: "aquafluxweb.firebaseapp.com",
 databaseURL: "https://aquafluxweb-default-rtdb.firebaseio.com",
 projectId: "aquafluxweb",
 storageBucket: "aquafluxweb.firebasestorage.app",
 messagingSenderId: "882337726839",
 appId: "1:882337726839:web:0de41595eebf6eaaa1e172"
};

const app = initializeApp(firebaseConfig);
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

   submitBtn.disabled = true;
   submitBtn.innerHTML = '<span class="loading"></span>Entrando...';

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

     console.log('Buscando usuário...');

     // Buscar por email, CPF, CNPJ ou nome
     for (const key in users) {
       const user = users[key];
       const cleanDocumento = user.documento ? user.documento.replace(/\D/g, '') : '';
       const cleanInputDocumento = usuario.replace(/\D/g, '');
       
       if (user.email === usuario || 
           user.nome.toLowerCase().includes(usuario.toLowerCase()) ||
           cleanDocumento === cleanInputDocumento) {
         userFound = user;
         userId = key;
         break;
       }
     }

     if (!userFound) {
       showMessage('Usuário não encontrado!', 'error');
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

     console.log('Login bem-sucedido!');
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
   msg.innerHTML = `<div class="message ${type}">${text}</div>`;
   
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
