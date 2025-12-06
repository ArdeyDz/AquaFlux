// ========================================
// EXPANSÃO DE CARDS - SEM CONFLITOS
// ========================================

(function() {
    'use strict';
    
    // Aguardar o DOM carregar completamente
    function initExpandableCards() {
        const devicesGrid = document.getElementById('devicesGrid');
        if (!devicesGrid) {
            console.warn('Grid de dispositivos não encontrado');
            return;
        }
        
        // Usar delegação de eventos para evitar conflitos
        devicesGrid.addEventListener('click', function(e) {
            // Encontrar o card clicado
            const card = e.target.closest('.device-card');
            
            // Se não clicou em um card, ignorar
            if (!card) return;
            
            // Se clicou em um botão, não expandir/colapsar
            if (e.target.closest('button')) {
                e.stopPropagation();
                return;
            }
            
            // Prevenir múltiplos cliques
            if (card.classList.contains('animating')) return;
            
            // Marcar como animando
            card.classList.add('animating');
            
            // Verificar se está expandido
            const isExpanded = card.classList.contains('expanded');
            
            // Fechar todos os outros cards
            const allCards = devicesGrid.querySelectorAll('.device-card');
            allCards.forEach(c => {
                if (c !== card) {
                    c.classList.remove('expanded');
                }
            });
            
            // Toggle do card clicado
            if (isExpanded) {
                card.classList.remove('expanded');
            } else {
                card.classList.add('expanded');
                
                // Scroll suave após expansão
                setTimeout(() => {
                    const rect = card.getBoundingClientRect();
                    const isVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
                    
                    if (!isVisible) {
                        card.scrollIntoView({ 
                            behavior: 'smooth', 
                            block: 'nearest' 
                        });
                    }
                }, 150);
            }
            
            // Remover flag de animação após completar
            setTimeout(() => {
                card.classList.remove('animating');
            }, 400);
        });
        
        console.log('✅ Sistema de expansão de cards inicializado');
    }
    
    // Inicializar quando o DOM estiver pronto
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initExpandableCards);
    } else {
        initExpandableCards();
    }
    
    // Re-inicializar quando novos dispositivos forem adicionados
    const observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            if (mutation.addedNodes.length) {
                mutation.addedNodes.forEach(function(node) {
                    if (node.classList && node.classList.contains('device-card')) {
                        console.log('Novo card detectado');
                    }
                });
            }
        });
    });
    
    // Observar mudanças no grid
    setTimeout(() => {
        const grid = document.getElementById('devicesGrid');
        if (grid) {
            observer.observe(grid, { childList: true });
        }
    }, 1000);
    
})();
