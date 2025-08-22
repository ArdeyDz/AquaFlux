import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
    import { getDatabase, ref, get, set } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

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

    window.addEventListener('DOMContentLoaded', () => {
      const form = document.getElementById('cadastroForm');
      const msg = document.getElementById('msg');
      const submitBtn = document.getElementById('submitBtn');
      const tipoPessoal = document.getElementById('tipoPessoal');
      const tipoProfissional = document.getElementById('tipoProfissional');
      const documentoInput = document.getElementById('documento');

      // Toggle tipo de cadastro
      tipoPessoal.addEventListener('click', () => {
        tipoPessoal.classList.add('active');
        tipoProfissional.classList.remove('active');
        documentoInput.placeholder = 'Digite seu CPF';
      });

      tipoProfissional.addEventListener('click', () => {
        tipoProfissional.classList.add('active');
        tipoPessoal.classList.remove('active');
        documentoInput.placeholder = 'Digite seu CNPJ';
      });

      // Máscaras para CPF/CNPJ
      documentoInput.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        
        if (tipoPessoal.classList.contains('active')) {
          // Máscara CPF: 000.000.000-00
          if (value.length <= 11) {
            value = value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
            value = value.replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3');
            value = value.replace(/(\d{3})(\d{3})/, '$1.$2');
          }
        } else {
          // Máscara CNPJ: 00.000.000/0000-00
          if (value.length <= 14) {
            value = value.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
            value = value.replace(/(\d{2})(\d{3})(\d{3})(\d{4})/, '$1.$2.$3/$4');
            value = value.replace(/(\d{2})(\d{3})(\d{3})/, '$1.$2.$3');
            value = value.replace(/(\d{2})(\d{3})/, '$1.$2');
          }
        }
        
        e.target.value = value;
      });

      // Máscara para telefone
      document.getElementById('telefone').addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        value = value.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
        value = value.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
        e.target.value = value;
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const nome = document.getElementById('nome').value.trim();
        const documento = document.getElementById('documento').value.trim();
        const email = document.getElementById('email').value.trim();
        const telefone = document.getElementById('telefone').value.trim();
        const senha = document.getElementById('senha').value.trim();
        const tipoCadastro = tipoPessoal.classList.contains('active') ? 'pessoal' : 'profissional';

        // Validações
        if (!nome || !documento || !email || !telefone || !senha) {
          showMessage('Preencha todos os campos!', 'error');
          return;
        }

        if (senha.length < 6) {
          showMessage('A senha deve ter pelo menos 6 caracteres!', 'error');
          return;
        }

        // Validar CPF/CNPJ
        const docNumbers = documento.replace(/\D/g, '');
        if (tipoCadastro === 'pessoal' && docNumbers.length !== 11) {
          showMessage('CPF deve conter 11 dígitos!', 'error');
          return;
        }
        if (tipoCadastro === 'profissional' && docNumbers.length !== 14) {
          showMessage('CNPJ deve conter 14 dígitos!', 'error');
          return;
        }

        // Validar telefone
        const phoneNumbers = telefone.replace(/\D/g, '');
        if (phoneNumbers.length < 10) {
          showMessage('Telefone deve conter pelo menos 10 dígitos!', 'error');
          return;
        }

        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="loading"></span>Cadastrando...';

        const userId = email.replace(/\./g, ',');

        try {
          // Verificar se email já existe
          const userRef = ref(database, 'users/' + userId);
          const snapshot = await get(userRef);

          if (snapshot.exists()) {
            showMessage('Email já cadastrado!', 'error');
            return;
          }

          // Verificar se documento já existe
          const allUsersRef = ref(database, 'users');
          const allUsersSnapshot = await get(allUsersRef);
          
          if (allUsersSnapshot.exists()) {
            const users = allUsersSnapshot.val();
            for (const key in users) {
              if (users[key].documento === documento) {
                showMessage('CPF/CNPJ já cadastrado!', 'error');
                return;
              }
            }
          }

          // Criar usuário
          await set(userRef, {
            nome,
            documento,
            email,
            telefone,
            senha,
            tipoCadastro,
            dataCadastro: new Date().toISOString(),
            ativo: true
          });

          showMessage('Cadastro realizado com sucesso! Redirecionando...', 'success');
          
          // SALVAR COM A MESMA CHAVE DO LOGIN E HOME: 'aquaflux_user_data'
          const userData = {
            nome,
            email,
            documento,
            telefone,
            tipoCadastro,
            userId: userId,
            loginTime: new Date().toISOString(),
            isLoggedIn: true
          };
          
          localStorage.setItem('aquaflux_user_data', JSON.stringify(userData));
          
          setTimeout(() => {
            window.location.href = 'home.html';
          }, 1500);

        } catch (error) {
          showMessage('Erro ao cadastrar: ' + error.message, 'error');
        } finally {
          submitBtn.disabled = false;
          submitBtn.innerHTML = 'Cadastrar';
        }
      });

      function showMessage(text, type) {
        msg.innerHTML = `<div class="message ${type}">${text}</div>`;
        setTimeout(() => {
          if (type === 'error') {
            msg.innerHTML = '';
          }
        }, 5000);
      }
    });