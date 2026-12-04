// ============================================================
// KINETIO CORE - NAVEGACIÓN MÓVIL COMPARTIDA v2
// ============================================================

(function() {
    'use strict';
    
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
        
        // 4. Convertir user-info en dropdown (esperar a que cargue el nombre)
        setTimeout(convertUserDropdown, 500);
        
        // 5. Agregar soporte táctil para kanban
        initTouchKanban();
    }
    
    window.toggleSidebar = function() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebarOverlay');
        if (sidebar) sidebar.classList.toggle('open');
        if (overlay) overlay.classList.toggle('show');
    };
    
    document.addEventListener('click', function(e) {
        if (e.target.closest('.sidebar-menu li')) {
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('sidebarOverlay');
            if (sidebar) sidebar.classList.remove('open');
            if (overlay) overlay.classList.remove('show');
        }
    });
    
    function convertUserDropdown() {
        const userInfo = document.querySelector('.user-info');
        if (!userInfo) return;
        
        const userNameEl = document.getElementById('userName');
        const userRoleEl = document.getElementById('userRole');
        const userAvatar = document.getElementById('userAvatar');
        
        if (!userNameEl || !userAvatar) return;
        
        // Esperar a que el nombre se cargue (máx 3 segundos)
        let attempts = 0;
        const checkInterval = setInterval(function() {
            attempts++;
            const nombre = userNameEl.textContent.trim();
            if (nombre && nombre !== 'Cargando...' && attempts < 30) {
                clearInterval(checkInterval);
                buildDropdown(nombre, userRoleEl ? userRoleEl.textContent : '');
            } else if (attempts >= 30) {
                clearInterval(checkInterval);
                buildDropdown('Usuario', userRoleEl ? userRoleEl.textContent : '');
            }
        }, 100);
    }
    
    function buildDropdown(nombre, rol) {
        const userInfo = document.querySelector('.user-info');
        if (!userInfo) return;
        
        userInfo.innerHTML = '';
        userInfo.style.position = 'relative';
        userInfo.style.cursor = 'pointer';
        
        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'user-avatar';
        avatarDiv.id = 'userAvatar';
        avatarDiv.textContent = nombre.charAt(0).toUpperCase();
        avatarDiv.onclick = function(e) {
            e.stopPropagation();
            toggleUserDropdown();
        };
        userInfo.appendChild(avatarDiv);
        
        const dropdown = document.createElement('div');
        dropdown.className = 'user-dropdown';
        dropdown.id = 'userDropdown';
        dropdown.innerHTML = `
            <div class="user-dropdown-name">${nombre}</div>
            <div class="user-dropdown-role">${rol || 'Usuario'}</div>
            <button class="logout-btn-dropdown" onclick="event.stopPropagation(); if(window.logout) window.logout();">🚪 Salir</button>
        `;
        dropdown.style.display = 'none';
        userInfo.appendChild(dropdown);
        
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
    
    function initTouchKanban() {
        const cards = document.querySelectorAll('.pipeline-card[draggable="true"], .kanban-card[draggable="true"]');
        cards.forEach(card => {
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
    
    async function moveCard(card, direction) {
        const cardId = card.dataset.id;
        const currentEtapa = card.dataset.etapa;
        if (!cardId || !currentEtapa || !window.supabaseClient) return;
        
        const etapas = ['prospecto', 'contactado', 'reunion', 'cotizacion', 'negociacion', 'ganado', 'perdido'];
        const currentIndex = etapas.indexOf(currentEtapa);
        const newIndex = currentIndex + direction;
        
        if (newIndex < 0 || newIndex >= etapas.length) {
            alert('No se puede mover más allá de los límites');
            return;
        }
        
        const newEtapa = etapas[newIndex];
        
        try {
            let { error } = await window.supabaseClient.from('tenants').update({ etapa_comercial: newEtapa }).eq('id', cardId);
            if (error) {
                const { error: error2 } = await window.supabaseClient.from('companies').update({ etapa_pipeline: newEtapa }).eq('id', cardId);
                if (error2) throw error2;
            }
            window.location.reload();
        } catch (error) {
            alert('Error al mover: ' + error.message);
        }
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initMobileNav);
    } else {
        initMobileNav();
    }
})();
