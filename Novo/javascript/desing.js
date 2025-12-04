// ========================================
// PERFIL - ANIMAÇÕES E FUNCIONALIDADES
// ========================================

document.addEventListener('DOMContentLoaded', function() {
    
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
                
                // Animação de sucesso
                copyIcon.style.display = 'none';
                checkIcon.style.display = 'block';
                this.classList.add('copied');
                
                // Feedback visual no input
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
                // Shake animation
                cepInput.classList.add('shake');
                setTimeout(() => cepInput.classList.remove('shake'), 500);
                return;
            }
            
            // Loading state
            this.classList.add('loading');
            this.disabled = true;
            
            try {
                const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
                const data = await response.json();
                
                if (data.erro) {
                    throw new Error('CEP não encontrado');
                }
                
                // Preencher campos com animação
                animateFieldFill('street', data.logradouro);
                animateFieldFill('neighborhood', data.bairro);
                animateFieldFill('city', data.localidade);
                animateFieldFill('state', data.uf);
                
                // Success feedback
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
            
            // Ícone animado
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
            
            // Simular salvamento (substitua pela sua lógica)
            setTimeout(() => {
                this.classList.remove('loading');
                if (loader) loader.style.display = 'none';
                if (icon) icon.style.opacity = '1';
                if (text) text.style.opacity = '1';
                
                showToast('✓ Alterações salvas com sucesso!', 'success');
                
                // Success animation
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
    
    // ============ AVATAR UPLOAD SIMULATION ============
    const changeAvatarBtn = document.getElementById('changeAvatarBtn');
    const avatarProgress = document.getElementById('avatarProgress');
    const avatarCircle = document.getElementById('avatarCircle');
    
    if (changeAvatarBtn) {
        changeAvatarBtn.addEventListener('click', function() {
            // Criar input file invisível
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            
            input.addEventListener('change', function(e) {
                if (e.target.files && e.target.files[0]) {
                    simulateUpload(e.target.files[0]);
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
                
                // Ler arquivo e atualizar avatar
                const reader = new FileReader();
                reader.onload = function(e) {
                    avatarCircle.style.backgroundImage = `url(${e.target.result})`;
                    avatarCircle.style.backgroundSize = 'cover';
                    avatarCircle.textContent = '';
                    
                    setTimeout(() => {
                        avatarProgress.style.display = 'none';
                        changeAvatarBtn.style.opacity = '1';
                        progressFill.style.strokeDashoffset = '100';
                        showToast('✓ Foto atualizada!', 'success');
                    }, 300);
                };
                reader.readAsDataURL(file);
            }
        }, 150);
    }
    
    // ============ TOGGLE SWITCHES COM FEEDBACK ============
    const toggles = document.querySelectorAll('.switch-modern input');
    
    toggles.forEach(toggle => {
        toggle.addEventListener('change', function() {
            const toggleItem = this.closest('.preference-toggle');
            const icon = toggleItem.querySelector('.toggle-icon-wrapper');
            
            // Animação do ícone
            icon.style.transform = 'scale(1.2) rotate(10deg)';
            setTimeout(() => icon.style.transform = '', 200);
            
            // Feedback visual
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
    
    // Animar stats ao carregar (exemplo)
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
    
    // ============ ANIMATIONS CSS (adicionar ao style) ============
    const style = document.createElement('style');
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
        
        @keyframes shake {
            0%, 100% { transform: translateX(0); }
            10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
            20%, 40%, 60%, 80% { transform: translateX(5px); }
        }
        
        .shake {
            animation: shake 0.5s;
        }
        
        @keyframes edit-pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.02); }
        }
        
        .edit-pulse {
            animation: edit-pulse 0.6s ease-out;
        }
        
        @keyframes fadeIn {
            from { opacity: 0; transform: translateY(-10px); }
            to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes fadeInUp {
            from { opacity: 0; transform: translateY(30px); }
            to { opacity: 1; transform: translateY(0); }
        }
    `;
    document.head.appendChild(style);
    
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
