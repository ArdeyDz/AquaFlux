//codigo ja atualizado do claude

/*/import { initializeApp } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-app.js";
import { getDatabase, ref, get, set, update } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-database.js";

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

let currentUserData = null;
let firebaseUserData = null;
let editingStates = {
  basicInfo: false,
  address: false
};

document.addEventListener('DOMContentLoaded', () => {
  // Verificar se usuário está logado
  const userData = localStorage.getItem('aquaflux_user_data');
  if (!userData) {
    window.location.href = 'login.html';
    return;
  }

  try {
    currentUserData = JSON.parse(userData);
    console.log('Dados do usuário carregados:', currentUserData);
  } catch (error) {
    console.error('Erro ao carregar dados do usuário:', error);
    localStorage.removeItem('aquaflux_user_data');
    window.location.href = 'login.html';
    return;
  }

  initializeUserInterface();
  loadUserData();
  setupEventListeners();
});

function initializeUserInterface() {
  // Atualizar header
  document.getElementById('headerUserName').textContent = currentUserData.nome || 'Usuário';
  
  // Atualizar avatar
  const avatarCircle = document.getElementById('avatarCircle');
  avatarCircle.textContent = currentUserData.nome ? currentUserData.nome.charAt(0).toUpperCase() : 'U';
  
  // Atualizar nome do perfil
  document.getElementById('profileName').textContent = currentUserData.nome || 'Nome do Usuário';
}

async function loadUserData() {
  try {
    // Carregar dados do Firebase
    const userRef = ref(database, 'users/' + currentUserData.userId);
    const snapshot = await get(userRef);
    
    if (snapshot.exists()) {
      firebaseUserData = snapshot.val();
      populateUserForm(firebaseUserData);
      loadUserStats(firebaseUserData);
      calculateMembershipInfo(firebaseUserData);
    } else {
      showMessage('Dados do usuário não encontrados no servidor', 'error');
    }
    
  } catch (error) {
    console.error('Erro ao carregar dados:', error);
    showMessage('Erro ao carregar informações do usuário', 'error');
  }
}

function calculateMembershipInfo(userData) {
  if (userData.dataCadastro) {
    const cadastroDate = new Date(userData.dataCadastro);
    const now = new Date();
    
    // Calcular dias desde o cadastro
    const diffTime = Math.abs(now - cadastroDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    document.getElementById('accountAge').textContent = `${diffDays} dias`;
    
    // Formatar data de membro desde (mês e ano)
    const options = { year: 'numeric', month: 'long' };
    document.getElementById('memberSince').textContent = cadastroDate.toLocaleDateString('pt-BR', options);
  } else {
    document.getElementById('accountAge').textContent = 'N/A';
    document.getElementById('memberSince').textContent = 'Data não disponível';
  }
}

function populateUserForm(userData) {
  // Dados básicos
  document.getElementById('fullName').value = userData.nome || '';
  document.getElementById('displayName').value = userData.nomeExibicao || userData.nome || '';
  document.getElementById('birthDate').value = userData.dataNascimento || '';
  document.getElementById('gender').value = userData.genero || '';
  
  // Informações protegidas
  document.getElementById('email').value = userData.email || '';
  document.getElementById('phone').value = formatPhone(userData.telefone) || '';
  document.getElementById('document').value = formatDocument(userData.documento, userData.tipoCadastro) || '';
  
  // Endereço
  document.getElementById('zipCode').value = userData.endereco?.cep || '';
  document.getElementById('street').value = userData.endereco?.rua || '';
  document.getElementById('number').value = userData.endereco?.numero || '';
  document.getElementById('complement').value = userData.endereco?.complemento || '';
  document.getElementById('neighborhood').value = userData.endereco?.bairro || '';
  document.getElementById('city').value = userData.endereco?.cidade || '';
  document.getElementById('state').value = userData.endereco?.estado || '';
  
  // Preferências
  document.getElementById('emailNotifications').checked = userData.preferencias?.emailNotifications !== false;
  document.getElementById('smsNotifications').checked = userData.preferencias?.smsNotifications || false;
  document.getElementById('systemAlerts').checked = userData.preferencias?.systemAlerts !== false;
}

function loadUserStats(userData) {
  // Carregar estatísticas reais do banco de dados
  
  // Total de logins - incrementar a cada login (será implementado no login)
  const totalLogins = userData.totalLogins || 1;
  document.getElementById('totalLogins').textContent = totalLogins.toString();
  
  // Último login
  if (userData.ultimoLogin) {
    const lastLogin = new Date(userData.ultimoLogin);
    document.getElementById('lastLogin').textContent = 
      lastLogin.toLocaleDateString('pt-BR') + ' às ' + 
      lastLogin.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  } else {
    document.getElementById('lastLogin').textContent = 'Primeiro acesso';
  }
  
  // Dispositivos ativos - contar dispositivos Arduino conectados
  const dispositivosAtivos = userData.dispositivosArduino ? 
    Object.keys(userData.dispositivosArduino).length : 0;
  document.getElementById('totalDevices').textContent = dispositivosAtivos.toString();
}

function setupEventListeners() {
  // Botão de voltar
  document.getElementById('backBtn').addEventListener('click', () => {
    window.location.href = 'home.html';
  });
  
  // Botão de logout
  document.getElementById('logoutBtn').addEventListener('click', logout);
  
  // Botões de edição para informações básicas
  document.getElementById('editBasicInfoBtn').addEventListener('click', toggleBasicInfoEdit);
  
  // Botões de salvar
  document.getElementById('saveBasicInfo').addEventListener('click', saveBasicInfo);
  document.getElementById('saveAddressBtn').addEventListener('click', saveAddress);
  document.getElementById('savePreferencesBtn').addEventListener('click', savePreferences);
  
  // Busca de CEP
  document.getElementById('cepLookupBtn').addEventListener('click', lookupCEP);
  document.getElementById('zipCode').addEventListener('blur', lookupCEP);
  
  // Modais
  document.getElementById('changePasswordBtn').addEventListener('click', openPasswordModal);
  document.getElementById('contactSupportBtn').addEventListener('click', openSupportModal);
  
  // Modal de senha
  document.getElementById('closePasswordModal').addEventListener('click', closePasswordModal);
  document.getElementById('cancelPasswordBtn').addEventListener('click', closePasswordModal);
  document.getElementById('savePasswordBtn').addEventListener('click', changePassword);
  
  // Modal de suporte
  document.getElementById('closeSupportModal').addEventListener('click', closeSupportModal);
  document.getElementById('cancelSupportBtn').addEventListener('click', closeSupportModal);
  document.getElementById('sendSupportBtn').addEventListener('click', sendSupportMessage);
  
  // Validação de senha em tempo real
  document.getElementById('newPassword').addEventListener('input', validatePasswordStrength);
  
  // Botão de excluir conta
  document.getElementById('deleteAccountBtn').addEventListener('click', confirmDeleteAccount);
  
  // Máscaras para telefone e CEP
  document.getElementById('zipCode').addEventListener('input', maskCEP);
}

function toggleBasicInfoEdit() {
  const editBtn = document.getElementById('editBasicInfoBtn');
  const saveBtn = document.getElementById('saveBasicInfo');
  const basicInfoInputs = document.querySelectorAll('#basicInfoForm input, #basicInfoForm select');
  
  if (!editingStates.basicInfo) {
    // Entrar em modo de edição
    editingStates.basicInfo = true;
    editBtn.textContent = '❌ Cancelar';
    editBtn.classList.add('cancel-mode');
    saveBtn.style.display = 'block';
    
    // Habilitar campos para edição
    basicInfoInputs.forEach(input => {
      if (input.id !== 'fullName') { // Nome completo sempre editável
        input.removeAttribute('readonly');
        input.removeAttribute('disabled');
      }
    });
    
    // Focar no primeiro campo editável
    document.getElementById('displayName').focus();
    
  } else {
    // Cancelar edição
    cancelBasicInfoEdit();
  }
}

function cancelBasicInfoEdit() {
  const editBtn = document.getElementById('editBasicInfoBtn');
  const saveBtn = document.getElementById('saveBasicInfo');
  const basicInfoInputs = document.querySelectorAll('#basicInfoForm input, #basicInfoForm select');
  
  editingStates.basicInfo = false;
  editBtn.textContent = '✏️ Editar';
  editBtn.classList.remove('cancel-mode');
  saveBtn.style.display = 'none';
  
  // Restaurar valores originais e tornar readonly
  if (firebaseUserData) {
    populateBasicInfoFields(firebaseUserData);
  }
  
  basicInfoInputs.forEach(input => {
    if (input.id !== 'fullName') {
      input.setAttribute('readonly', 'true');
    }
  });
}

function populateBasicInfoFields(userData) {
  document.getElementById('fullName').value = userData.nome || '';
  document.getElementById('displayName').value = userData.nomeExibicao || userData.nome || '';
  document.getElementById('birthDate').value = userData.dataNascimento || '';
  document.getElementById('gender').value = userData.genero || '';
}

async function saveBasicInfo() {
  try {
    const updateData = {
      nome: document.getElementById('fullName').value.trim(),
      nomeExibicao: document.getElementById('displayName').value.trim(),
      dataNascimento: document.getElementById('birthDate').value,
      genero: document.getElementById('gender').value
    };
    
    // Validações
    if (!updateData.nome) {
      showMessage('Nome completo é obrigatório!', 'error');
      return;
    }
    
    if (!updateData.nomeExibicao) {
      updateData.nomeExibicao = updateData.nome;
    }
    
    // Validar data de nascimento
    if (updateData.dataNascimento) {
      const birthDate = new Date(updateData.dataNascimento);
      const today = new Date();
      const age = today.getFullYear() - birthDate.getFullYear();
      
      if (age < 13 || age > 120) {
        showMessage('Data de nascimento inválida!', 'error');
        return;
      }
    }
    
    const userRef = ref(database, 'users/' + currentUserData.userId);
    await update(userRef, updateData);
    
    // Atualizar dados locais
    firebaseUserData = { ...firebaseUserData, ...updateData };
    currentUserData.nome = updateData.nome;
    localStorage.setItem('aquaflux_user_data', JSON.stringify(currentUserData));
    
    // Atualizar interface
    document.getElementById('headerUserName').textContent = updateData.nome;
    document.getElementById('profileName').textContent = updateData.nomeExibicao;
    document.getElementById('avatarCircle').textContent = updateData.nome.charAt(0).toUpperCase();
    
    // Sair do modo de edição
    cancelBasicInfoEdit();
    
    showMessage('Informações básicas atualizadas com sucesso!', 'success');
    
  } catch (error) {
    console.error('Erro ao salvar informações básicas:', error);
    showMessage('Erro ao salvar informações: ' + error.message, 'error');
  }
}

async function saveAddress() {
  try {
    const addressData = {
      endereco: {
        cep: document.getElementById('zipCode').value.trim(),
        rua: document.getElementById('street').value.trim(),
        numero: document.getElementById('number').value.trim(),
        complemento: document.getElementById('complement').value.trim(),
        bairro: document.getElementById('neighborhood').value.trim(),
        cidade: document.getElementById('city').value.trim(),
        estado: document.getElementById('state').value
      }
    };
    
    // Validação básica
    if (addressData.endereco.cep && addressData.endereco.cep.replace(/\D/g, '').length !== 8) {
      showMessage('CEP deve ter 8 dígitos!', 'error');
      return;
    }
    
    const userRef = ref(database, 'users/' + currentUserData.userId);
    await update(userRef, addressData);
    
    // Atualizar dados locais
    firebaseUserData.endereco = addressData.endereco;
    
    showMessage('Endereço salvo com sucesso!', 'success');
    
  } catch (error) {
    console.error('Erro ao salvar endereço:', error);
    showMessage('Erro ao salvar endereço: ' + error.message, 'error');
  }
}

async function savePreferences() {
  try {
    const preferencesData = {
      preferencias: {
        emailNotifications: document.getElementById('emailNotifications').checked,
        smsNotifications: document.getElementById('smsNotifications').checked,
        systemAlerts: document.getElementById('systemAlerts').checked
      }
    };
    
    const userRef = ref(database, 'users/' + currentUserData.userId);
    await update(userRef, preferencesData);
    
    // Atualizar dados locais
    firebaseUserData.preferencias = preferencesData.preferencias;
    
    showMessage('Preferências salvas com sucesso!', 'success');
    
  } catch (error) {
    console.error('Erro ao salvar preferências:', error);
    showMessage('Erro ao salvar preferências: ' + error.message, 'error');
  }
}

async function updateLoginStats() {
  try {
    const now = new Date().toISOString();
    const userRef = ref(database, 'users/' + currentUserData.userId);
    
    // Incrementar total de logins e atualizar último login
    const updateData = {
      totalLogins: (firebaseUserData.totalLogins || 0) + 1,
      ultimoLogin: now
    };
    
    await update(userRef, updateData);
    
    // Atualizar dados locais
    firebaseUserData.totalLogins = updateData.totalLogins;
    firebaseUserData.ultimoLogin = updateData.ultimoLogin;
    
  } catch (error) {
    console.error('Erro ao atualizar estatísticas de login:', error);
  }
}

async function lookupCEP() {
  const cepInput = document.getElementById('zipCode');
  const cep = cepInput.value.replace(/\D/g, '');
  
  if (cep.length !== 8) return;
  
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    const data = await response.json();
    
    if (data.erro) {
      showMessage('CEP não encontrado!', 'error');
      return;
    }
    
    // Preencher campos automaticamente
    document.getElementById('street').value = data.logradouro || '';
    document.getElementById('neighborhood').value = data.bairro || '';
    document.getElementById('city').value = data.localidade || '';
    document.getElementById('state').value = data.uf || '';
    
    showMessage('Endereço preenchido automaticamente!', 'success');
    
  } catch (error) {
    console.error('Erro ao buscar CEP:', error);
    showMessage('Erro ao buscar CEP', 'error');
  }
}

function openPasswordModal() {
  document.getElementById('passwordModal').style.display = 'flex';
}

function closePasswordModal() {
  document.getElementById('passwordModal').style.display = 'none';
  // Limpar campos
  document.getElementById('currentPassword').value = '';
  document.getElementById('newPassword').value = '';
  document.getElementById('confirmPassword').value = '';
  document.getElementById('passwordStrength').innerHTML = '';
}

async function changePassword() {
  const currentPassword = document.getElementById('currentPassword').value;
  const newPassword = document.getElementById('newPassword').value;
  const confirmPassword = document.getElementById('confirmPassword').value;
  
  if (!currentPassword || !newPassword || !confirmPassword) {
    showMessage('Preencha todos os campos de senha!', 'error');
    return;
  }
  
  if (newPassword !== confirmPassword) {
    showMessage('Nova senha e confirmação não coincidem!', 'error');
    return;
  }
  
  if (!senhaForte(newPassword)) {
    showMessage('A nova senha deve conter pelo menos 1 letra maiúscula, 1 número e 1 caractere especial!', 'error');
    return;
  }
  
  try {
    // Verificar senha atual
    const userRef = ref(database, 'users/' + currentUserData.userId);
    const snapshot = await get(userRef);
    
    if (!snapshot.exists() || snapshot.val().senha !== currentPassword) {
      showMessage('Senha atual incorreta!', 'error');
      return;
    }
    
    // Atualizar senha
    await update(userRef, { senha: newPassword });
    
    closePasswordModal();
    showMessage('Senha alterada com sucesso!', 'success');
    
  } catch (error) {
    console.error('Erro ao alterar senha:', error);
    showMessage('Erro ao alterar senha: ' + error.message, 'error');
  }
}

function validatePasswordStrength(e) {
  const password = e.target.value;
  const strengthDiv = document.getElementById('passwordStrength');
  
  let strength = 0;
  let feedback = [];
  
  if (password.length >= 6) strength++;
  else feedback.push('Mínimo 6 caracteres');
  
  if (/[A-Z]/.test(password)) strength++;
  else feedback.push('Uma letra maiúscula');
  
  if (/[0-9]/.test(password)) strength++;
  else feedback.push('Um número');
  
  if (/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) strength++;
  else feedback.push('Um caractere especial');
  
  const levels = ['Muito fraca', 'Fraca', 'Regular', 'Boa', 'Forte'];
  const colors = ['#ff4444', '#ff8800', '#ffaa00', '#88aa00', '#44aa44'];
  
  strengthDiv.innerHTML = `
    <div class="strength-bar">
      <div class="strength-fill" style="width: ${(strength / 4) * 100}%; background-color: ${colors[strength]}"></div>
    </div>
    <span style="color: ${colors[strength]}">${levels[strength]}</span>
    ${feedback.length > 0 ? '<br><small>Precisa: ' + feedback.join(', ') + '</small>' : ''}
  `;
}

function openSupportModal() {
  document.getElementById('supportModal').style.display = 'flex';
}

function closeSupportModal() {
  document.getElementById('supportModal').style.display = 'none';
  document.getElementById('supportSubject').value = 'data-change';
  document.getElementById('supportMessage').value = '';
}

async function sendSupportMessage() {
  const subject = document.getElementById('supportSubject').value;
  const message = document.getElementById('supportMessage').value.trim();
  
  if (!message) {
    showMessage('Digite uma mensagem!', 'error');
    return;
  }
  
  try {
    // Salvar mensagem de suporte no Firebase
    const supportRef = ref(database, 'suporte/' + Date.now());
    await set(supportRef, {
      userId: currentUserData.userId,
      email: currentUserData.email,
      assunto: subject,
      mensagem: message,
      dataEnvio: new Date().toISOString(),
      status: 'pendente'
    });
    
    closeSupportModal();
    showMessage('Mensagem enviada com sucesso! Entraremos em contato em breve.', 'success');
    
  } catch (error) {
    console.error('Erro ao enviar mensagem de suporte:', error);
    showMessage('Erro ao enviar mensagem. Tente novamente.', 'error');
  }
}

function confirmDeleteAccount() {
  const confirmMessage = prompt('⚠️ ATENÇÃO! Esta ação é irreversível.\n\nDigite "EXCLUIR" para confirmar a exclusão da conta:');
  
  if (confirmMessage === 'EXCLUIR') {
    deleteAccount();
  } else if (confirmMessage !== null) {
    showMessage('Texto de confirmação incorreto. Exclusão cancelada.', 'error');
  }
}

async function deleteAccount() {
  try {
    const userRef = ref(database, 'users/' + currentUserData.userId);
    
    // Marcar conta como excluída ao invés de deletar (para auditoria)
    await update(userRef, { 
      ativo: false,
      dataExclusao: new Date().toISOString(),
      statusConta: 'excluida'
    });
    
    localStorage.removeItem('aquaflux_user_data');
    
    showMessage('Conta excluída com sucesso. Redirecionando...', 'success');
    
    setTimeout(() => {
      window.location.href = 'login.html';
    }, 2000);
    
  } catch (error) {
    console.error('Erro ao excluir conta:', error);
    showMessage('Erro ao excluir conta: ' + error.message, 'error');
  }
}

function logout() {
  if (confirm('Tem certeza que deseja sair?')) {
    localStorage.removeItem('aquaflux_user_data');
    window.location.href = 'login.html';
  }
}

// Funções de formatação
function formatPhone(phone) {
  if (!phone) return '';
  const numbers = phone.replace(/\D/g, '');
  if (numbers.length === 11) {
    return numbers.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  } else if (numbers.length === 10) {
    return numbers.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
  }
  return phone;
}

function formatDocument(document, type) {
  if (!document) return '';
  const numbers = document.replace(/\D/g, '');
  
  if (type === 'pessoal' && numbers.length === 11) {
    return numbers.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
  } else if (type === 'profissional' && numbers.length === 14) {
    return numbers.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
  }
  
  return document;
}

function maskCEP(e) {
  let value = e.target.value.replace(/\D/g, '');
  value = value.replace(/(\d{5})(\d{3})/, '$1-$2');
  e.target.value = value;
}

// Função de validação de senha forte
function senhaForte(senha) {
  const regex = /^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{6,}$/;
  return regex.test(senha);
}

function showMessage(text, type) {
  const messageContainer = document.getElementById('messageContainer');
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${type}`;
  messageDiv.textContent = text;
  
  messageContainer.innerHTML = '';
  messageContainer.appendChild(messageDiv);
  
  setTimeout(() => {
    messageDiv.remove();
  }, 5000);
}
  /*/