// ========================================
// PERFIL - ANIMAÇÕES E FUNCIONALIDADES
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    
    // ============ AVATAR UPLOAD COM PERSISTÊNCIA ============
    const changeAvatarBtn = document.getElementById('changeAvatarBtn');
    const avatarProgress = document.getElementById('avatarProgress');
    const avatarCircle = document.getElementById('avatarCircle');

    // Carregar avatar salvo ao iniciar
    function loadSavedAvatar() {
        const savedAvatar = localStorage.getItem('userAvatar');
        const savedInitials = localStorage.getItem('userInitials');
        
        if (savedAvatar) {
            avatarCircle.style.backgroundImage = `url(${savedAvatar})`;
            avatarCircle.style.backgroundSize = 'cover';
            avatarCircle.style.backgroundPosition = 'center';
            avatarCircle.textContent = '';
        } else if (savedInitials) {
            avatarCircle.textContent = savedInitials;
        }
    }

    // Carregar avatar ao iniciar
    loadSavedAvatar();

    if (changeAvatarBtn) {
        changeAvatarBtn.addEventListener('click', function() {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            
            input.addEventListener('change', function(e) {
                if (e.target.files && e.target.files[0]) {
                    const file = e.target.files[0];
                    
                    if (file.size > 5 * 1024 * 1024) {
                        showToast('⚠️ Imagem muito grande! Máximo 5MB', 'error');
                        return;
                    }
                    
                    if (!file.type.startsWith('image/')) {
                        showToast('⚠️ Selecione apenas imagens', 'error');
                        return;
                    }
                    
                    simulateUpload(file);
                }
            });
            
            input.click();
        });
    }

    function simulateUpload(file) {
        avatarProgress.style.display = 'block';
        changeAvatarBtn.style.opacity = '0';
        
        const progressFill = avatarProgress.querySelector('.progress-ring-fill');
        let progress = 0;
        
        const interval = setInterval(() => {
            progress += 10;
            const offset = 100 - progress;
            progressFill.style.strokeDashoffset = offset;
            
            if (progress >= 100) {
                clearInterval(interval);
                
                const reader = new FileReader();
                reader.onload = function(e) {
                    const imageData = e.target.result;
                    
                    try {
                        localStorage.setItem('userAvatar', imageData);
                        
                        avatarCircle.style.backgroundImage = `url(${imageData})`;
                        avatarCircle.style.backgroundSize = 'cover';
                        avatarCircle.style.backgroundPosition = 'center';
                        avatarCircle.textContent = '';
                        
                        avatarCircle.style.transform = 'scale(1.1)';
                        setTimeout(() => avatarCircle.style.transform = '', 300);
                        
                        setTimeout(() => {
                            avatarProgress.style.display = 'none';
                            changeAvatarBtn.style.opacity = '1';
                            progressFill.style.strokeDashoffset = '100';
                            showToast('✓ Foto atualizada com sucesso!', 'success');
                            addRemoveAvatarButton();
                        }, 300);
                        
                    } catch (error) {
                        console.error('Erro ao salvar avatar:', error);
                        showToast('⚠️ Erro ao salvar foto. Tente uma imagem menor.', 'error');
                        avatarProgress.style.display = 'none';
                        changeAvatarBtn.style.opacity = '1';
                    }
                };
                
                reader.onerror = function() {
                    showToast('⚠️ Erro ao ler arquivo', 'error');
                    avatarProgress.style.display = 'none';
                    changeAvatarBtn.style.opacity = '1';
                };
                
                reader.readAsDataURL(file);
            }
        }, 150);
    }

    // Adicionar botão de remover
    function addRemoveAvatarButton() {
        const savedAvatar = localStorage.getItem('userAvatar');
        if (!savedAvatar) return;
        
        const wrapper = document.querySelector('.profile-avatar-wrapper');
        let removeBtn = wrapper.querySelector('.remove-avatar-btn');
        
        if (!removeBtn) {
            removeBtn = document.createElement('button');
            removeBtn.className = 'remove-avatar-btn';
            removeBtn.title = 'Remover foto';
            removeBtn.innerHTML = `
                <svg viewBox="0 0 24 24">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
            `;
            wrapper.appendChild(removeBtn);
            
            removeBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                
                if (confirm('Deseja remover sua foto de perfil?')) {
                    localStorage.removeItem('userAvatar');
                    
                    const userName = document.getElementById('profileName').textContent;
                    const initials = userName.split(' ')
                        .map(word => word[0])
                        .join('')
                        .toUpperCase()
                        .substring(0, 2);
                    
                    avatarCircle.style.backgroundImage = '';
                    avatarCircle.textContent = initials;
                    
                    this.remove();
                    showToast('✓ Foto removida', 'success');
                }
            });
        }
    }

    setTimeout(addRemoveAvatarButton, 100);

    // Sincronizar em todas as páginas
    function syncAvatarAcrossPages() {
        const savedAvatar = localStorage.getItem('userAvatar');
        
        document.querySelectorAll('.avatar-circle, .user-avatar').forEach(avatar => {
            if (savedAvatar) {
                avatar.style.backgroundImage = `url(${savedAvatar})`;
                avatar.style.backgroundSize = 'cover';
                avatar.style.backgroundPosition = 'center';
                avatar.textContent = '';
            }
        });
    }

    syncAvatarAcrossPages();

    window.addEventListener('storage', function(e) {
        if (e.key === 'userAvatar') {
            loadSavedAvatar();
            syncAvatarAcrossPages();
            addRemoveAvatarButton();
        }
    });
    
    // ============ COPY TO CLIPBOARD ============
    const copyButtons = document.querySelectorAll('.copy-btn');
    
    copyButtons.forEach(button => {
        button.addEventListener('click', async function() {
            const field = this.dataset.copy;
            const input = document.getElementById(field);
            const copyIcon = this.querySelector('.copy-icon');
            const checkIcon = this.querySelector('.check-icon');
            
            if (!input) return;
            
            try {
                await navigator.clipboard.writeText(input.value);
                
                copyIcon.style.display = 'none';
                checkIcon.style.display = 'block';
                this.classList.add('copied');
                
                input.style.transform = 'scale(1.02)';
                input.style.borderColor = 'var(--success)';
                
                setTimeout(() => {
                    copyIcon.style.display = 'block';
                    checkIcon.style.display = 'none';
                    this.classList.remove('copied');
                    input.style.transform = '';
                    input.style.borderColor = '';
                }, 2000);
                
            } catch (err) {
                console.error('Erro ao copiar:', err);
            }
        });
    });
    
    // ============ CEP LOOKUP COM ANIMAÇÃO ============
    const cepButton = document.getElementById('cepLookupBtn');
    const cepInput = document.getElementById('zipCode');
    
    if (cepButton && cepInput) {
        cepButton.addEventListener('click', async function() {
            const cep = cepInput.value.replace(/\D/g, '');
            
            if (cep.length !== 8) {
                cepInput.classList.add('shake');
                setTimeout(() => cepInput.classList.remove('shake'), 500);
                return;
            }
            
            this.classList.add('loading');
            this.disabled = true;
            
            try {
                const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
                const data = await response.json();
                
                if (data.erro) {
                    throw new Error('CEP não encontrado');
                }
                
                animateFieldFill('street', data.logradouro);
                animateFieldFill('neighborhood', data.bairro);
                animateFieldFill('city', data.localidade);
                animateFieldFill('state', data.uf);
                
                showToast('✓ CEP encontrado com sucesso!', 'success');
                
            } catch (error) {
                showToast('⚠️ CEP não encontrado', 'error');
            } finally {
                this.classList.remove('loading');
                this.disabled = false;
            }
        });
    }
    
    // ============ EDIT MODE TOGGLE ============
    const editBasicInfoBtn = document.getElementById('editBasicInfoBtn');
    const basicInfoForm = document.getElementById('basicInfoForm');
    
    if (editBasicInfoBtn) {
        editBasicInfoBtn.addEventListener('click', function() {
            const inputs = basicInfoForm.querySelectorAll('input, select');
            const isEditMode = inputs[0].hasAttribute('readonly');
            
            inputs.forEach(input => {
                if (isEditMode) {
                    input.removeAttribute('readonly');
                    input.removeAttribute('disabled');
                    input.style.background = 'white';
                    input.classList.add('edit-pulse');
                    setTimeout(() => input.classList.remove('edit-pulse'), 600);
                } else {
                    input.setAttribute('readonly', 'true');
                    input.setAttribute('disabled', 'true');
                }
            });
            
            this.style.transform = isEditMode ? 'rotate(180deg)' : 'rotate(0deg)';
        });
    }
    
    // ============ SAVE BUTTONS COM LOADER ============
    const saveButtons = document.querySelectorAll('.save-btn-primary');
    
    saveButtons.forEach(button => {
        button.addEventListener('click', function() {
            if (this.classList.contains('loading')) return;
            
            this.classList.add('loading');
            const loader = this.querySelector('.btn-loader');
            const icon = this.querySelector('.btn-icon');
            const text = this.querySelector('span');
            
            if (loader) loader.style.display = 'block';
            if (icon) icon.style.opacity = '0';
            if (text) text.style.opacity = '0';
            
            setTimeout(() => {
                this.classList.remove('loading');
                if (loader) loader.style.display = 'none';
                if (icon) icon.style.opacity = '1';
                if (text) text.style.opacity = '1';
                
                showToast('✓ Alterações salvas com sucesso!', 'success');
                
                this.style.transform = 'scale(1.05)';
                setTimeout(() => this.style.transform = '', 200);
            }, 1500);
        });
    });
    
    // ============ PASSWORD STRENGTH INDICATOR ============
    const newPasswordInput = document.getElementById('newPassword');
    const passwordStrength = document.getElementById('passwordStrength');
    
    if (newPasswordInput && passwordStrength) {
        newPasswordInput.addEventListener('input', function() {
            const password = this.value;
            
            if (password.length === 0) {
                passwordStrength.classList.remove('visible', 'weak', 'medium', 'strong');
                return;
            }
            
            passwordStrength.classList.add('visible');
            
            let strength = 0;
            if (password.length >= 8) strength++;
            if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
            if (/\d/.test(password)) strength++;
            if (/[^a-zA-Z0-9]/.test(password)) strength++;
            
            passwordStrength.classList.remove('weak', 'medium', 'strong');
            
            if (strength <= 2) {
                passwordStrength.classList.add('weak');
                passwordStrength.querySelector('.strength-text').textContent = 'Use letras maiúsculas e números';
            } else if (strength === 3) {
                passwordStrength.classList.add('medium');
                passwordStrength.querySelector('.strength-text').textContent = 'Adicione caracteres especiais';
            } else {
                passwordStrength.classList.add('strong');
                passwordStrength.querySelector('.strength-text').textContent = 'Senha segura!';
            }
        });
    }
    
    // ============ TOGGLE SWITCHES COM FEEDBACK ============
    const toggles = document.querySelectorAll('.switch-modern input');
    
    toggles.forEach(toggle => {
        toggle.addEventListener('change', function() {
            const toggleItem = this.closest('.preference-toggle');
            const icon = toggleItem.querySelector('.toggle-icon-wrapper');
            
            icon.style.transform = 'scale(1.2) rotate(10deg)';
            setTimeout(() => icon.style.transform = '', 200);
            
            if (this.checked) {
                toggleItem.style.background = 'rgba(75, 129, 201, 0.05)';
            } else {
                toggleItem.style.background = '';
            }
        });
    });
    
    // ============ STATS COUNTER ANIMATION ============
    function animateValue(element, start, end, duration) {
        const range = end - start;
        const increment = range / (duration / 16);
        let current = start;
        
        const timer = setInterval(() => {
            current += increment;
            if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
                element.textContent = end;
                clearInterval(timer);
            } else {
                element.textContent = Math.floor(current);
            }
        }, 16);
    }
    
    const totalLogins = document.getElementById('totalLogins');
    if (totalLogins && totalLogins.textContent === '0') {
        setTimeout(() => animateValue(totalLogins, 0, 247, 1000), 300);
    }
    
    // ============ HELPER FUNCTIONS ============
    
    function animateFieldFill(fieldId, value) {
        const field = document.getElementById(fieldId);
        if (!field || !value) return;
        
        field.value = '';
        field.style.borderColor = 'var(--primary-500)';
        field.style.boxShadow = '0 0 0 3px rgba(75, 129, 201, 0.12)';
        
        let i = 0;
        const interval = setInterval(() => {
            if (i < value.length) {
                field.value += value[i];
                i++;
            } else {
                clearInterval(interval);
                setTimeout(() => {
                    field.style.borderColor = '';
                    field.style.boxShadow = '';
                }, 500);
            }
        }, 30);
    }
    
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        toast.style.cssText = `
            position: fixed;
            bottom: 30px;
            right: 30px;
            padding: 14px 20px;
            border-radius: 12px;
            background: ${type === 'success' ? 'var(--success)' : type === 'error' ? 'var(--error)' : 'var(--primary-500)'};
            color: white;
            font-size: 14px;
            font-weight: 600;
            box-shadow: var(--shadow-lg);
            z-index: 10000;
            animation: slideInRight 0.3s ease-out;
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
    
    // ============ FORMAT CEP INPUT ============
    if (cepInput) {
        cepInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 5) {
                value = value.replace(/^(\d{5})(\d)/, '$1-$2');
            }
            e.target.value = value;
        });
    }
    
    // ============ PHONE FORMAT ============
    const phoneInput = document.getElementById('phone');
    if (phoneInput) {
        phoneInput.addEventListener('input', function(e) {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 10) {
                value = value.replace(/^(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
            } else if (value.length > 6) {
                value = value.replace(/^(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
            } else if (value.length > 2) {
                value = value.replace(/^(\d{2})(\d{0,5})/, '($1) $2');
            }
            e.target.value = value;
        });
    }
    
    // ============ SECTION CARDS STAGGER ANIMATION ============
    const sectionCards = document.querySelectorAll('.perfil-section-card');
    sectionCards.forEach((card, index) => {
        card.style.animationDelay = `${index * 0.1}s`;
    });
    
    // ============ STAT ITEMS HOVER EFFECT ============
    const statItems = document.querySelectorAll('.perfil-stat-item');
    statItems.forEach(item => {
        item.addEventListener('mouseenter', function() {
            this.querySelector('.stat-icon').style.transform = 'scale(1.15) rotate(5deg)';
        });
        
        item.addEventListener('mouseleave', function() {
            this.querySelector('.stat-icon').style.transform = '';
        });
    });
    
    console.log('✓ Perfil animations loaded');
});
// ========================================
// BOMBAS - FUNCIONALIDADES INTERATIVAS
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    
    // ============ STATS ANIMATION ============
    function animateStats() {
        const bombasAtivas = document.getElementById('bombasAtivas');
        const totalBombas = document.getElementById('totalBombas');
        const consumoHoje = document.getElementById('consumoHoje');
        const vazaoTotal = document.getElementById('vazaoTotal');
        
        // Contar bombas
        const cards = document.querySelectorAll('.bomba-card');
        const ativasCount = document.querySelectorAll('.bomba-card[data-status="ativa"]').length;
        
        animateValue(bombasAtivas, 0, ativasCount, 800);
        animateValue(totalBombas, 0, cards.length, 800);
        
        // Simular valores (substitua pela sua API)
        setTimeout(() => {
            consumoHoje.textContent = '127 kWh';
            vazaoTotal.textContent = '770 L/h';
        }, 400);
    }
    
    function animateValue(element, start, end, duration) {
        const range = end - start;
        const increment = range / (duration / 16);
        let current = start;
        
        const timer = setInterval(() => {
            current += increment;
            if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
                element.textContent = end;
                clearInterval(timer);
            } else {
                element.textContent = Math.floor(current);
            }
        }, 16);
    }
    
    animateStats();
    
    // ============ SEARCH FUNCTIONALITY ============
    const searchInput = document.getElementById('searchBombas');
    
    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            const searchTerm = e.target.value.toLowerCase();
            const cards = document.querySelectorAll('.bomba-card');
            let visibleCount = 0;
            
            cards.forEach(card => {
                const name = card.querySelector('.bomba-name').textContent.toLowerCase();
                const location = card.querySelector('.bomba-location').textContent.toLowerCase();
                
                if (name.includes(searchTerm) || location.includes(searchTerm)) {
                    card.style.display = '';
                    card.style.animation = 'fadeInUp 0.4s ease-out';
                    visibleCount++;
                } else {
                    card.style.display = 'none';
                }
            });
            
            toggleEmptyState(visibleCount === 0);
        });
    }
    
    // ============ FILTER BUTTONS ============
    const filterButtons = document.querySelectorAll('.filter-btn');
    
    filterButtons.forEach(button => {
        button.addEventListener('click', function() {
            // Remove active from all
            filterButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            const filter = this.dataset.filter;
            const cards = document.querySelectorAll('.bomba-card');
            let visibleCount = 0;
            
            cards.forEach(card => {
                const status = card.dataset.status;
                
                if (filter === 'all' || status === filter) {
                    card.style.display = '';
                    card.style.animation = 'fadeInUp 0.4s ease-out';
                    visibleCount++;
                } else {
                    card.style.display = 'none';
                }
            });
            
            toggleEmptyState(visibleCount === 0);
            
            // Feedback visual
            this.style.transform = 'scale(1.05)';
            setTimeout(() => this.style.transform = '', 200);
        });
    });
    
    // ============ VIEW TOGGLE ============
    const viewButtons = document.querySelectorAll('.view-btn');
    const bombasGrid = document.getElementById('bombasGrid');
    
    viewButtons.forEach(button => {
        button.addEventListener('click', function() {
            viewButtons.forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            
            const view = this.dataset.view;
            
            if (view === 'list') {
                bombasGrid.classList.add('list-view');
            } else {
                bombasGrid.classList.remove('list-view');
            }
            
            // Reanimar cards
            const cards = document.querySelectorAll('.bomba-card');
            cards.forEach((card, index) => {
                card.style.animation = 'none';
                setTimeout(() => {
                    card.style.animation = `fadeInUp 0.4s ease-out ${index * 0.1}s backwards`;
                }, 10);
            });
        });
    });
    
    // ============ ACTION MENUS ============
    const menuTriggers = document.querySelectorAll('.menu-trigger');
    
    menuTriggers.forEach(trigger => {
        trigger.addEventListener('click', function(e) {
            e.stopPropagation();
            const bombaId = this.dataset.bomba;
            const menu = document.getElementById(`menu-${bombaId}`);
            const allMenus = document.querySelectorAll('.action-menu');
            
            // Fechar outros menus
            allMenus.forEach(m => {
                if (m !== menu) m.style.display = 'none';
            });
            
            // Toggle menu
            if (menu.style.display === 'none' || !menu.style.display) {
                menu.style.display = 'block';
            } else {
                menu.style.display = 'none';
            }
        });
    });
    
    // Fechar menus ao clicar fora
    document.addEventListener('click', function(e) {
        if (!e.target.closest('.bomba-actions-menu')) {
            document.querySelectorAll('.action-menu').forEach(menu => {
                menu.style.display = 'none';
            });
        }
    });
    
    // ============ MENU ACTIONS ============
    const menuItems = document.querySelectorAll('.menu-item');
    
    menuItems.forEach(item => {
        item.addEventListener('click', function() {
            const action = this.textContent.trim();
            const card = this.closest('.bomba-card');
            const bombaName = card.querySelector('.bomba-name').textContent;
            
            if (action.includes('Editar')) {
                showToast(`✏️ Editando ${bombaName}`, 'info');
            } else if (action.includes('Agendar')) {
                showToast(`📅 Agendamento de ${bombaName}`, 'info');
            } else if (action.includes('Excluir')) {
                if (confirm(`Deseja realmente excluir ${bombaName}?`)) {
                    card.style.animation = 'fadeOut 0.4s ease-out';
                    setTimeout(() => {
                        card.remove();
                        animateStats();
                        showToast(`🗑️ ${bombaName} removida`, 'success');
                    }, 400);
                }
            }
            
            // Fechar menu
            this.closest('.action-menu').style.display = 'none';
        });
    });
    
    // ============ CONTROL BUTTONS ============
    
    // Botões de Parar
    const stopButtons = document.querySelectorAll('.bomba-control-btn.stop');
    
    stopButtons.forEach(button => {
        button.addEventListener('click', function() {
            const card = this.closest('.bomba-card');
            const bombaName = card.querySelector('.bomba-name').textContent;
            const statusBadge = card.querySelector('.bomba-status-badge');
            const bombaIcon = card.querySelector('.bomba-icon');
            const metrics = card.querySelectorAll('.metric');
            const progressSection = card.querySelector('.bomba-progress');
            
            // Confirmar ação
            if (!confirm(`Deseja parar ${bombaName}?`)) return;
            
            // Animação de parada
            card.style.transform = 'scale(0.98)';
            setTimeout(() => card.style.transform = '', 200);
            
            // Atualizar status
            card.dataset.status = 'inativa';
            statusBadge.classList.remove('active');
            statusBadge.classList.add('inactive');
            statusBadge.innerHTML = '<span class="status-pulse"></span>Inativa';
            
            // Atualizar ícone
            bombaIcon.classList.remove('active');
            bombaIcon.classList.add('inactive');
            bombaIcon.innerHTML = `
                <svg viewBox="0 0 24 24">
                    ircle cx="12" cy="12" r="10"></circle>
                    <line x1="15" y1="9" x2="9" y2="15"></line>
                    <line x1="9" y1="9" x2="15" y2="15"></line>
                </svg>
            `;
            
            // Desativar métricas
            metrics.forEach(m => {
                m.classList.add('inactive');
                m.querySelector('.metric-value').textContent = '0';
            });
            
            // Remover progresso e adicionar info box
            if (progressSection) {
                progressSection.remove();
                const infoBox = document.createElement('div');
                infoBox.className = 'bomba-info-box';
                infoBox.innerHTML = `
                    <svg viewBox="0 0 24 24">
                        ircle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="16" x2="12" y2="12"></line>
                        <line x1="12" y1="8" x2="12.01" y2="8"></line>
                    </svg>
                    <span>Desligada agora</span>
                `;
                card.querySelector('.bomba-card-body').appendChild(infoBox);
            }
            
            // Trocar botão
            this.className = 'bomba-control-btn start';
            this.innerHTML = `
                <svg viewBox="0 0 24 24">
                    <polygon points="5 3 19 12 5 21 5 3"></polygon>
                </svg>
                Ligar
            `;
            
            showToast(`⏸️ ${bombaName} parada com sucesso`, 'success');
            animateStats();
        });
    });
    
    // Botões de Ligar
    document.addEventListener('click', function(e) {
        if (e.target.closest('.bomba-control-btn.start')) {
            const button = e.target.closest('.bomba-control-btn.start');
            const card = button.closest('.bomba-card');
            const bombaName = card.querySelector('.bomba-name').textContent;
            const statusBadge = card.querySelector('.bomba-status-badge');
            const bombaIcon = card.querySelector('.bomba-icon');
            const metrics = card.querySelectorAll('.metric');
            const infoBox = card.querySelector('.bomba-info-box');
            
            // Confirmar ação
            if (!confirm(`Deseja ligar ${bombaName}?`)) return;
            
            // Animação de início
            card.style.transform = 'scale(1.02)';
            setTimeout(() => card.style.transform = '', 200);
            
            // Atualizar status
            card.dataset.status = 'ativa';
            statusBadge.classList.remove('inactive');
            statusBadge.classList.add('active');
            statusBadge.innerHTML = '<span class="status-pulse"></span>Ativa';
            
            // Atualizar ícone
            bombaIcon.classList.remove('inactive');
            bombaIcon.classList.add('active');
            bombaIcon.innerHTML = `
                <svg viewBox="0 0 24 24">
                    ircle cx="12" cy="12" r="10"></circle>
                    <path d="M12 6v6l4 2"></path>
                </svg>
                <div class="icon-ripple"></div>
            `;
            
            // Ativar métricas (valores exemplo)
            metrics.forEach((m, index) => {
                m.classList.remove('inactive');
                const values = ['380 L/h', '2.9 bar', '1.3 kW'];
                m.querySelector('.metric-value').textContent = values[index];
            });
            
            // Remover info box e adicionar progresso
            if (infoBox) {
                infoBox.remove();
                const progressDiv = document.createElement('div');
                progressDiv.className = 'bomba-progress';
                progressDiv.innerHTML = `
                    <div class="progress-info">
                        <span class="progress-label">Tempo de operação</span>
                        <span class="progress-value">0h 00m</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: 5%;"></div>
                    </div>
                `;
                card.querySelector('.bomba-card-body').appendChild(progressDiv);
                
                // Animar progresso
                setTimeout(() => {
                    progressDiv.querySelector('.progress-fill').style.width = '15%';
                    progressDiv.querySelector('.progress-value').textContent = '0h 15m';
                }, 100);
            }
            
            // Trocar botão
            button.className = 'bomba-control-btn stop';
            button.innerHTML = `
                <svg viewBox="0 0 24 24">
                    <rect x="6" y="6" width="12" height="12"></rect>
                </svg>
                Parar
            `;
            
            showToast(`▶️ ${bombaName} ligada com sucesso`, 'success');
            animateStats();
        }
    });
    
    // Botões de Detalhes
    const detailButtons = document.querySelectorAll('.bomba-control-btn.details');
    
    detailButtons.forEach(button => {
        button.addEventListener('click', function() {
            const card = this.closest('.bomba-card');
            const bombaName = card.querySelector('.bomba-name').textContent;
            
            showToast(`📊 Abrindo detalhes de ${bombaName}`, 'info');
            
            // Aqui você pode abrir um modal com mais detalhes
            // ou navegar para outra página
        });
    });
    
    // ============ ADD BOMBA BUTTON ============
    const addBombaBtn = document.getElementById('addBombaBtn');
    const addBombaEmptyBtn = document.querySelector('.add-bomba-empty-btn');
    
    function handleAddBomba() {
        showToast('➕ Abrindo formulário de nova bomba', 'info');
        // Aqui você pode abrir um modal ou navegar para formulário
    }
    
    if (addBombaBtn) {
        addBombaBtn.addEventListener('click', handleAddBomba);
    }
    
    if (addBombaEmptyBtn) {
        addBombaEmptyBtn.addEventListener('click', handleAddBomba);
    }
    
    // ============ EMPTY STATE ============
    function toggleEmptyState(show) {
        const emptyState = document.getElementById('emptyState');
        const bombasGrid = document.getElementById('bombasGrid');
        
        if (show) {
            emptyState.style.display = 'flex';
            bombasGrid.style.display = 'none';
        } else {
            emptyState.style.display = 'none';
            bombasGrid.style.display = 'grid';
        }
    }
    
    // ============ REALTIME UPDATES (SIMULAÇÃO) ============
    function simulateRealtimeUpdates() {
        setInterval(() => {
            const activeCards = document.querySelectorAll('.bomba-card[data-status="ativa"]');
            
            activeCards.forEach(card => {
                const metrics = card.querySelectorAll('.metric:not(.inactive)');
                
                // Variar métricas levemente
                metrics.forEach(metric => {
                    const valueElement = metric.querySelector('.metric-value');
                    const currentValue = parseFloat(valueElement.textContent);
                    
                    if (!isNaN(currentValue)) {
                        const variation = (Math.random() - 0.5) * 0.2;
                        const newValue = (currentValue * (1 + variation)).toFixed(1);
                        
                        valueElement.style.transform = 'scale(1.1)';
                        setTimeout(() => {
                            valueElement.textContent = newValue + ' ' + valueElement.textContent.split(' ')[1];
                            valueElement.style.transform = '';
                        }, 150);
                    }
                });
                
                // Atualizar progresso
                const progressBar = card.querySelector('.progress-fill');
                if (progressBar) {
                    const currentWidth = parseFloat(progressBar.style.width);
                    if (currentWidth < 100) {
                        progressBar.style.width = (currentWidth + 1) + '%';
                        
                        const progressValue = card.querySelector('.progress-value');
                        const minutes = Math.floor(currentWidth * 2.4);
                        const hours = Math.floor(minutes / 60);
                        const mins = minutes % 60;
                        progressValue.textContent = `${hours}h ${mins}m`;
                    }
                }
            });
        }, 5000); // Atualizar a cada 5 segundos
    }
    
    simulateRealtimeUpdates();
    
    // ============ HELPER FUNCTIONS ============
    
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        const colors = {
            success: 'var(--success)',
            error: 'var(--error)',
            info: 'var(--primary-500)',
            warning: 'var(--warning)'
        };
        
        toast.style.cssText = `
            position: fixed;
            bottom: 30px;
            right: 30px;
            padding: 14px 20px;
            border-radius: 12px;
            background: ${colors[type] || colors.info};
            color: white;
            font-size: 14px;
            font-weight: 600;
            box-shadow: var(--shadow-lg);
            z-index: 10000;
            animation: slideInRight 0.3s ease-out;
        `;
        
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
    
    // ============ KEYBOARD SHORTCUTS ============
    document.addEventListener('keydown', function(e) {
        // Ctrl/Cmd + K para focar na busca
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            searchInput.focus();
        }
        
        // ESC para fechar menus
        if (e.key === 'Escape') {
            document.querySelectorAll('.action-menu').forEach(menu => {
                menu.style.display = 'none';
            });
        }
    });
    
    // ============ CARD ANIMATIONS ON HOVER ============
    const bombaCards = document.querySelectorAll('.bomba-card');
    
    bombaCards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            const icon = this.querySelector('.bomba-icon');
            if (icon && icon.classList.contains('active')) {
                icon.style.transform = 'scale(1.1) rotate(10deg)';
            }
        });
        
        card.addEventListener('mouseleave', function() {
            const icon = this.querySelector('.bomba-icon');
            if (icon) {
                icon.style.transform = '';
            }
        });
    });
    
    // ============ PROGRESS BAR CLICK TO EDIT ============
    const progressBars = document.querySelectorAll('.progress-bar');
    
    progressBars.forEach(bar => {
        bar.addEventListener('click', function(e) {
            const rect = this.getBoundingClientRect();
            const percent = ((e.clientX - rect.left) / rect.width) * 100;
            const fill = this.querySelector('.progress-fill');
            
            fill.style.width = percent + '%';
            
            const progressValue = this.closest('.bomba-progress').querySelector('.progress-value');
            const minutes = Math.floor(percent * 2.4);
            const hours = Math.floor(minutes / 60);
            const mins = minutes % 60;
            progressValue.textContent = `${hours}h ${mins}m`;
            
            showToast('⏱️ Tempo ajustado manualmente', 'info');
        });
        
        bar.style.cursor = 'pointer';
        bar.title = 'Clique para ajustar o tempo';
    });
    
    console.log('✓ Bombas interactive loaded');
});

// ============ ANIMATIONS CSS ============
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeOut {
        from {
            opacity: 1;
            transform: scale(1);
        }
        to {
            opacity: 0;
            transform: scale(0.9);
        }
    }
`;
document.head.appendChild(style);
