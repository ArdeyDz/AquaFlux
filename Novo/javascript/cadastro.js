import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";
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
    provider: new ReCaptchaV3Provider('6LdmsvsrAAAAAKsOGim9zoPQxWCs6GxdEupSHelo'),
    isTokenAutoRefreshEnabled: true
});

const database = getDatabase(app);

window.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('cadastroForm');
    const msg = document.getElementById('msg');
    const submitBtn = document.getElementById('submitBtn');
    const tipoPessoal = document.getElementById('tipoPessoal');
    const tipoProfissional = document.getElementById('tipoProfissional');
    const documentoInput = document.getElementById('documento');

    // Alternar tipo de cadastro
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

    // Máscara para CPF/CNPJ
    documentoInput.addEventListener('input', (e) => {
        let value = e.target.value.replace(/\D/g, '');
        
        if (tipoPessoal.classList.contains('active')) {
            if (value.length <= 11) {
                value = value.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
                value = value.replace(/(\d{3})(\d{3})(\d{3})/, '$1.$2.$3');
                value = value.replace(/(\d{3})(\d{3})/, '$1.$2');
            }
        } else {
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

    // Funções de validação
    function validarCPF(cpf) {
        cpf = cpf.replace(/\D/g, '');
        if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false;

        let soma = 0;
        for (let i = 0; i < 9; i++) soma += parseInt(cpf.charAt(i)) * (10 - i);
        let resto = 11 - (soma % 11);
        if (resto === 10 || resto === 11) resto = 0;
        if (resto !== parseInt(cpf.charAt(9))) return false;

        soma = 0;
        for (let i = 0; i < 10; i++) soma += parseInt(cpf.charAt(i)) * (11 - i);
        resto = 11 - (soma % 11);
        if (resto === 10 || resto === 11) resto = 0;

        return resto === parseInt(cpf.charAt(10));
    }

    function validarCNPJ(cnpj) {
        cnpj = cnpj.replace(/\D/g, '');
        if (cnpj.length !== 14 || /^(\d)\1+$/.test(cnpj)) return false;

        let t = cnpj.length - 2,
            d = cnpj.substring(t),
            d1 = parseInt(d.charAt(0)),
            d2 = parseInt(d.charAt(1));

        let calc = x => {
            let n = cnpj.substring(0, x),
                y = x - 7,
                s = 0;
            for (let i = x; i >= 1; i--) {
                s += parseInt(n.charAt(x - i)) * y--;
                if (y < 2) y = 9;
            }
            let r = 11 - (s % 11);
            return r > 9 ? 0 : r;
        };

        return calc(t) === d1 && calc(t + 1) === d2;
    }

    function validarEmail(email) {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(email);
    }

    function validarTelefone(numeros) {
        return numeros.length === 10 || numeros.length === 11;
    }

    function senhaForte(senha) {
        const regex = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{6,}$/;
        return regex.test(senha);
    }

    // Evento de envio do formulário
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const nome = document.getElementById('nome').value.trim();
        const documento = document.getElementById('documento').value.trim();
        const email = document.getElementById('email').value.trim();
        const telefone = document.getElementById('telefone').value.trim();
        const senha = document.getElementById('senha').value.trim();
        const tipoCadastro = tipoPessoal.classList.contains('active') ? 'pessoal' : 'profissional';

        if (!nome || !documento || !email || !telefone || !senha) {
            showMessage('Preencha todos os campos!', 'error');
            return;
        }

        if (!validarEmail(email)) {
            showMessage('Formato de e-mail inválido!', 'error');
            return;
        }

        if (senha.length < 6) {
            showMessage('A senha deve ter pelo menos 6 caracteres!', 'error');
            return;
        }

        if (!senhaForte(senha)) {
            showMessage('A senha deve conter pelo menos 1 letra maiúscula, 1 número e 1 caractere especial!', 'error');
            return;
        }

        const docNumbers = documento.replace(/\D/g, '');
        const phoneNumbers = telefone.replace(/\D/g, '');

        if (tipoCadastro === 'pessoal') {
            if (docNumbers.length !== 11) {
                showMessage('CPF deve conter 11 dígitos!', 'error');
                return;
            }
            if (!validarCPF(docNumbers)) {
                showMessage('CPF inválido!', 'error');
                return;
            }
        } else {
            if (docNumbers.length !== 14) {
                showMessage('CNPJ deve conter 14 dígitos!', 'error');
                return;
            }
            if (!validarCNPJ(docNumbers)) {
                showMessage('CNPJ inválido!', 'error');
                return;
            }
        }

        if (!validarTelefone(phoneNumbers)) {
            showMessage('Telefone inválido!', 'error');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Cadastrando...';

        const userId = email.replace(/\./g, ',');

        try {
            const userRef = ref(database, 'users/' + userId);
            const snapshot = await get(userRef);

            if (snapshot.exists()) {
                showMessage('Email já cadastrado!', 'error');
                return;
            }

            const allUsersRef = ref(database, 'users');
            const allUsersSnapshot = await get(allUsersRef);

            if (allUsersSnapshot.exists()) {
                const users = allUsersSnapshot.val();
                for (const key in users) {
                    if (users[key].documento === docNumbers) {
                        showMessage('CPF/CNPJ já cadastrado!', 'error');
                        return;
                    }
                }
            }

            // Criar usuário no Firebase
            await set(userRef, {
                nome,
                documento: docNumbers,
                email,
                telefone,
                senha,
                tipoCadastro,
                dataCadastro: new Date().toISOString(),
                ativo: true
            });

            showMessage('Cadastro realizado com sucesso! Redirecionando...', 'success');

            const userData = {
                nome,
                email,
                documento: docNumbers,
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
        msg.innerHTML = `<div class="alert ${type}">${text}</div>`;
        setTimeout(() => {
            if (type === 'error') {
                msg.innerHTML = '';
            }
        }, 5000);
    }
});
