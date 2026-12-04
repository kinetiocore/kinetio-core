// ============================================================
// KINETIO CORE - NAVEGACIÓN MÓVIL COMPARTIDA
// Incluir en TODAS las páginas HTML antes de </body>
// ============================================================

(function() {
    'use strict';
    
    // Esperar a que el DOM esté listo
    function initMobileNav() {
        // 1. Agregar botón hamburguesa si no existe
        if (!document.querySelector('.menu-toggle')) {
            const btn = document.createElement('button');
            btn.className = 'menu-toggle';
            btn.innerHTML = '☰';
            btn.onclick = toggleSidebar;
            document.body.insertBefore(btn, document.body.firstChild);
        }
        
        // 2. Agregar overlay si no existe
        if (!document.querySelector('.sidebar-overlay')) {
            const overlay = document.createElement('div');
            overlay.className = 'sidebar-overlay';
            overlay.id = 'sidebarOverlay';
            overlay.onclick = toggleSidebar;
            document.body.appendChild(overlay);
        }
        
        // 3. Hacer el sidebar deslizable
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.id = 'sidebar';
        }
        
        // 4. Convertir user-info en dropdown
        convertUserDropdown();
        
        // 5. Agregar soporte táctil para kanban
        initTouchKanban();
    }
    
    // Toggle sidebar
    window.toggleSidebar = function() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        if (sidebar) sidebar.classList.toggle('open');
        if (overlay) overlay.classList.toggle('show');
    };
    
    // Cerrar sidebar al hacer clic en un menú
    document.addEventListener('click', function(e) {
        if (e.target.closest('.sidebar-menu li')) {
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('sidebarOverlay');
            if (sidebar) sidebar.classList.remove('open');
            if (overlay) overlay.classList.remove('show');
        }
    });
    
    // Convertir user-info en dropdown
    function convertUserDropdown() {
        const userInfo = document.querySelector('.user-info');
        if (!userInfo) return;
        
        const userName = document.getElementById('userName');
        const userRole = document.getElementById('userRole');
        const userAvatar = document.getElementById('userAvatar');
        const logoutBtn = document.querySelector('.logout-btn');
        
        if (!userName || !userAvatar) return;
        
        // Crear estructura dropdown
        const nombreCompleto = userName.textContent;
        const rol = userRole ? userRole.textContent : '';
        
        userInfo.innerHTML = '';
        userInfo.style.position = 'relative';
        userInfo.style.cursor = 'pointer';
        
        // Avatar (siempre visible)
        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'user-avatar';
        avatarDiv.id = 'userAvatar';
        avatarDiv.textContent = userAvatar.textContent;
        avatarDiv.onclick = function(e) {
            e.stopPropagation();
            toggleUserDropdown();
        };
        userInfo.appendChild(avatarDiv);
        
        // Dropdown content (oculto por defecto)
        const dropdown = document.createElement('div');
        dropdown.className = 'user-dropdown';
        dropdown.id = 'userDropdown';
        dropdown.innerHTML = `
            <div class="user-dropdown-name">${nombreCompleto}</div>
            <div class="user-dropdown-role">${rol}</div>
            <button class="logout-btn-dropdown" onclick="event.stopPropagation(); if(window.logout) window.logout();">🚪 Salir</button>
        `;
        dropdown.style.display = 'none';
        userInfo.appendChild(dropdown);
        
        // Cerrar al hacer clic fuera
        document.addEventListener('click', function(e) {
            if (!e.target.closest('.user-info')) {
                dropdown.style.display = 'none';
            }
        });
    }
    
    window.toggleUserDropdown = function() {
        const dropdown = document.getElementById('userDropdown');
        if (dropdown) {
            dropdown.style.display = dropdown.style.display === 'none' ? 'block' : 'none';
        }
    };
    
    // Soporte táctil para kanban (botones ← →)
    function initTouchKanban() {
        const cards = document.querySelectorAll('.pipeline-card[draggable="true"], .kanban-card[draggable="true"]');
        cards.forEach(card => {
            // Agregar botones de mover si no existen
            if (!card.querySelector('.move-buttons') && window.innerWidth <= 768) {
                const moveDiv = document.createElement('div');
                moveDiv.className = 'move-buttons';
                moveDiv.innerHTML = `
                    <button class="move-btn move-left" title="Mover anterior">←</button>
                    <button class="move-btn move-right" title="Mover siguiente">→</button>
                `;
                card.appendChild(moveDiv);
                
                moveDiv.querySelector('.move-left').onclick = function(e) {
                    e.stopPropagation();
                    moveCard(card, -1);
                };
                moveDiv.querySelector('.move-right').onclick = function(e) {
                    e.stopPropagation();
                    moveCard(card, 1);
                };
            }
        });
    }
    
    // Mover tarjeta entre etapas
    async function moveCard(card, direction) {
        const cardId = card.dataset.id;
        const currentEtapa = card.dataset.etapa;
        if (!cardId || !currentEtapa) return;
        
        const etapas = ['prospecto', 'contactado', 'reunion', 'cotizacion', 'negociacion', 'ganado', 'perdido'];
        const currentIndex = etapas.indexOf(currentEtapa);
        const newIndex = currentIndex + direction;
        
        if (newIndex < 0 || newIndex >= etapas.length) {
            alert('No se puede mover más allá de los límites');
            return;
        }
        
        const newEtapa = etapas[newIndex];
        
        try {
            // Intentar actualizar en tenants primero, luego en companies
            let { error } = await window.supabaseClient.from('tenants').update({ etapa_comercial: newEtapa }).eq('id', cardId);
            if (error) {
                const { error: error2 } = await window.supabaseClient.from('companies').update({ etapa_pipeline: newEtapa }).eq('id', cardId);
                if (error2) throw error2;
            }
            
            // Recargar página para reflejar cambios
            window.location.reload();
        } catch (error) {
            alert('Error al mover: ' + error.message);
        }
    }
    
    // Inicializar cuando el DOM esté listo
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMobileNav);
    } else {
        initMobileNav();
    }
})();
