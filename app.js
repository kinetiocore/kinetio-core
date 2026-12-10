(function () {
  'use strict';

  const SUPABASE_URL = 'https://fipcubgwvqabwpplpkvx.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_zaAj4M7TFUD2eTvrBl9jRA_nlRHjxCp';
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // Estado Global Único de la Aplicación
  const state = {
    user: null,
    profile: null,
    tenant: null,
    modules: null,
    isSuperAdmin: false,
    mode: 'operativo', // 'operativo' (Mi CRM) | 'holding' (Torre de Control Super Admin)
    activeRoute: 'dashboard',
    companies: [],
    tenants: [],
    users: [],
    events: []
  };

  const PLAN_PRICES = { basico: 79, pro: 149, enterprise: 299 };
  const PLAN_LABELS = { basico: 'Start (S/ 79)', pro: 'Pro (S/ 149)', enterprise: 'Business (S/ 299)' };

  const RUBRO_TEMPLATES = {
    generico: {
      nombre: 'Estándar Multi-Rubro',
      desc: 'Embudo clásico versátil para cualquier negocio o servicio.',
      etapas: ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'negociacion', 'ganado', 'perdido']
    },
    servicios_b2b: {
      nombre: 'Servicios B2B / Consultoría',
      desc: 'Ideal para agencias, consultoras, software y servicios corporativos.',
      etapas: ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'negociacion', 'ganado', 'perdido']
    },
    comercio_retail: {
      nombre: 'Comercio / Retail / Mayorista',
      desc: 'Enfocado en pedidos rápidos, cotizaciones y recompra recurrente.',
      etapas: ['prospecto', 'contactado', 'cotizacion_enviada', 'negociacion', 'ganado', 'perdido']
    },
    telecom_isp: {
      nombre: 'Telecomunicaciones / ISP',
      desc: 'Factibilidad técnica, instalación, soporte SLA y renovación.',
      etapas: ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'ganado', 'perdido']
    },
    gastronomia_qrpido: {
      nombre: 'Gastronomía / Aliados QRPido',
      desc: 'Catering, eventos corporativos, reservas y fidelización de clientes.',
      etapas: ['prospecto', 'contactado', 'cotizacion_enviada', 'ganado', 'perdido']
    }
  };

  const ERP_MODULES = [
    { key: 'modulo_inventario', name: 'Inventario & Kardex', desc: 'Control de stock, entradas, salidas y alertas de reposición.' },
    { key: 'modulo_facturacion', name: 'Cotizador & Cobranzas', desc: 'Presupuestos PDF con marca propia y control de cuentas por cobrar.' },
    { key: 'modulo_servicios', name: 'Servicios & Tickets Postventa', desc: 'Seguimiento de instalaciones, entregas y atención postventa.' },
    { key: 'modulo_isp', name: 'Gestión ISP / Telecom', desc: 'Control de nodos, planes de internet y soporte técnico.' },
    { key: 'modulo_pms', name: 'PMS Hotelero & Reservas', desc: 'Gestión de habitaciones, reservas y huéspedes.' },
    { key: 'modulo_rrhh', name: 'Equipo & Comisiones', desc: 'Metas por vendedor, asistencia y cálculo de comisiones.' }
  ];

  // ================= INICIALIZACIÓN =================
  document.addEventListener('DOMContentLoaded', async () => {
    bindAuthForm();
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await bootstrapApp(session.user);
    } else {
      showAuth();
    }
  });

  function bindAuthForm() {
    const form = document.getElementById('loginForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnLogin');
      const errBox = document.getElementById('authError');
      errBox.classList.add('hidden');
      btn.disabled = true;
      btn.textContent = 'Verificando credenciales...';

      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;

      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data.user) {
          await bootstrapApp(data.user);
        }
      } catch (err) {
        errBox.textContent = 'Error de acceso: ' + err.message;
        errBox.classList.remove('hidden');
        btn.disabled = false;
        btn.textContent = 'Iniciar Sesión';
      }
    });
  }

  function showAuth() {
    document.getElementById('authScreen').classList.remove('hidden');
    document.getElementById('appShell').classList.add('hidden');
  }

  async function bootstrapApp(user) {
    state.user = user;
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('appShell').classList.remove('hidden');

    // Cargar perfil
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profile) {
      state.profile = profile;
      state.isSuperAdmin = profile.rol === 'super_admin';
      document.getElementById('userName').textContent = profile.nombre_completo || user.email;
      document.getElementById('userRole').textContent = (profile.rol || 'usuario').replace('_', ' ');
      document.getElementById('userAvatar').textContent = (profile.nombre_completo || user.email).charAt(0).toUpperCase();
    }

    // Mostrar conmutador dual si es Super Admin
    const dualBox = document.getElementById('dualModeBox');
    if (state.isSuperAdmin) {
      dualBox.classList.remove('hidden');
    } else {
      dualBox.classList.add('hidden');
      state.mode = 'operativo';
    }

    await loadTenantContext();
    renderNavigation();
    await navigateTo('dashboard');
  }

  async function loadTenantContext() {
    if (!state.profile || !state.profile.id_tenant) return;
    const { data: tenant } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', state.profile.id_tenant)
      .single();

    if (tenant) {
      state.tenant = tenant;
      document.getElementById('activeTenantName').textContent = tenant.nombre_empresa || 'Mi Empresa';
    }

    const { data: mods } = await supabase
      .from('tenant_modules')
      .select('*')
      .eq('id_tenant', state.profile.id_tenant)
      .maybeSingle();

    state.modules = mods || {};
  }

  // ================= CONMUTADOR MODO DUAL =================
  window.switchWorkspaceMode = async function (newMode) {
    if (!state.isSuperAdmin && newMode === 'holding') return;
    state.mode = newMode;

    document.getElementById('btnModeOperativo').classList.toggle('active', newMode === 'operativo');
    document.getElementById('btnModeHolding').classList.toggle('active', newMode === 'holding');

    const pill = document.getElementById('modeIndicatorPill');
    const badge = document.getElementById('workspaceBadge');
    if (newMode === 'holding') {
      pill.textContent = 'Torre Holding (Super Admin)';
      pill.className = 'mode-pill holding';
      badge.textContent = 'Torre de Control';
    } else {
      pill.textContent = 'Modo Operativo CRM';
      pill.className = 'mode-pill operativo';
      badge.textContent = 'CRM Operativo';
    }

    renderNavigation();
    await navigateTo('dashboard');
    showToast(
      newMode === 'holding'
        ? 'Cambiado a Torre de Control Holding (Gestión Global)'
        : 'Cambiado a Mi Empresa CRM (' + (state.tenant?.nombre_empresa || 'Operativo') + ')',
      'success'
    );
  };

  // ================= NAVEGACIÓN UNIFICADA =================
  function renderNavigation() {
    const nav = document.getElementById('sidebarNav');
    let items = [];

    if (state.mode === 'holding') {
      items = [
        { section: 'HOLDING KINETIO STUDIO' },
        { id: 'dashboard', icon: '📊', label: 'Torre de Control & MRR' },
        { id: 'tenants', icon: '🏢', label: 'Empresas Clientes (Tenants)' },
        { id: 'modulos_holding', icon: '🧩', label: 'Módulos ERP & Planes' }
      ];
    } else {
      items = [
        { section: 'MI EMPRESA (CRM / ARM)' },
        { id: 'dashboard', icon: '📈', label: 'Resumen Ejecutivo' },
        { id: 'clientes', icon: '👥', label: 'Clientes & Prospectos' },
        { id: 'pipeline', icon: '🎯', label: 'Pipeline Comercial' },
        { id: 'calendario', icon: '📅', label: 'Agenda & Tareas' },
        { section: 'ADMINISTRACIÓN' },
        { id: 'usuarios', icon: '🛡️', label: 'Equipo & Roles' },
        { id: 'configuracion', icon: '⚙️', label: 'Rubro & Módulos ERP' }
      ];
    }

    nav.innerHTML = items.map(item => {
      if (item.section) {
        return `<div class="nav-section-title">${item.section}</div>`;
      }
      const activeClass = state.activeRoute === item.id ? 'active' : '';
      return `<button class="nav-item ${activeClass}" onclick="navigateTo('${item.id}')">
        <span>${item.icon}</span>
        <span>${item.label}</span>
      </button>`;
    }).join('');
  }

  window.navigateTo = async function (route) {
    state.activeRoute = route;
    renderNavigation();
    toggleMobileSidebar(false);

    const container = document.getElementById('viewContainer');
    container.innerHTML = `<div class="empty-box"><p>Cargando módulo...</p></div>`;

    if (state.mode === 'holding') {
      if (route === 'dashboard') await renderHoldingDashboard();
      else if (route === 'tenants') await renderHoldingTenants();
      else if (route === 'modulos_holding') await renderHoldingModules();
    } else {
      if (route === 'dashboard') await renderOperativoDashboard();
      else if (route === 'clientes') await renderOperativoClientes();
      else if (route === 'pipeline') await renderOperativoPipeline();
      else if (route === 'calendario') await renderOperativoCalendario();
      else if (route === 'usuarios') await renderOperativoUsuarios();
      else if (route === 'configuracion') await renderOperativoConfig();
    }
  };

  function setTopbar(title, subtitle) {
    document.getElementById('viewTitle').textContent = title;
    document.getElementById('viewSubtitle').textContent = subtitle;
  }

  // =========================================================================
  // MODO 1: TORRE DE CONTROL HOLDING (SUPER ADMIN)
  // =========================================================================
  async function renderHoldingDashboard() {
    setTopbar('Torre de Control — Kinetio Studio', 'Supervisión global de empresas clientes, ingresos MRR y pruebas activas');
    const { data: tenants } = await supabase.from('tenants').select('*').order('fecha_creacion', { ascending: false });
    state.tenants = tenants || [];

    const activos = state.tenants.filter(t => t.estado === 'activo');
    const enPrueba = state.tenants.filter(t => t.es_prueba === true || t.estado === 'prueba');
    const mrr = activos.reduce((acc, t) => acc + (PLAN_PRICES[t.plan] || 0), 0);

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">INGRESO MENSUAL RECURRENTE (MRR)</div>
          <div class="kpi-value">S/ ${mrr.toFixed(2)}</div>
          <div class="kpi-foot">${activos.length} empresas con suscripción activa</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">EMPRESAS REGISTRADAS (TENANTS)</div>
          <div class="kpi-value">${state.tenants.length}</div>
          <div class="kpi-foot">Aislamiento multi-tenant RLS activo</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">EN MARCHA BLANCA / PRUEBA</div>
          <div class="kpi-value">${enPrueba.length}</div>
          <div class="kpi-foot">Seguimiento de conversión a Plan Pro</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">ESTADO INFRAESTRUCTURA</div>
          <div class="kpi-value" style="color:var(--success);">100% Cloud</div>
          <div class="kpi-foot">Supabase + Vercel · Costo operativo S/ 0</div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>Empresas en el Ecosistema Kinetio Core</h2>
          <button class="btn-primary btn-sm" onclick="openNewTenantModal()">+ Nueva Empresa Cliente</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Empresa</th>
                <th>Plan Comercial</th>
                <th>Estado</th>
                <th>Límite Usuarios</th>
                <th>Creación</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${state.tenants.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:24px;">No hay empresas registradas aún.</td></tr>`
                : state.tenants.map(t => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(t.nombre_empresa || 'Sin nombre')}</strong>
                      <div style="font-size:12px; color:var(--text-secondary);">${t.id === state.profile?.id_tenant ? '⭐ Tenant Fundador (Uso propio)' : 'Cliente SaaS'}</div>
                    </td>
                    <td><span class="badge badge-info">${PLAN_LABELS[t.plan] || t.plan || 'Start'}</span></td>
                    <td><span class="badge ${t.estado === 'activo' ? 'badge-success' : 'badge-warning'}">${t.estado || 'activo'}</span></td>
                    <td>${t.limite_usuarios >= 999 ? 'Ilimitados' : (t.limite_usuarios || 3) + ' usuarios'}</td>
                    <td style="font-size:13px; color:var(--text-secondary);">${formatDate(t.fecha_creacion)}</td>
                    <td>
                      <button class="btn-secondary btn-sm" onclick="openEditTenantModal('${t.id}')">Gestionar</button>
                    </td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function renderHoldingTenants() {
    await renderHoldingDashboard();
    setTopbar('Empresas Clientes (Tenants)', 'Alta, edición de planes, límites y pruebas gratuitas por empresa');
  }

  async function renderHoldingModules() {
    setTopbar('Arquitectura Modular Plug & Play', 'Control de módulos ERP disponibles para activar por empresa cliente');
    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h2>Catálogo Oficial de Módulos Escalables (CRM → ERP)</h2>
        </div>
        <div class="panel-body">
          <p style="font-size:14px; color:var(--text-secondary); margin-bottom:18px;">
            Cada empresa inicia con el <strong>Núcleo CRM + ARM IA</strong>. Conforme crece, puedes habilitarle módulos ERP específicos desde su ficha de empresa sin cambiar de sistema.
          </p>
          <div class="modules-grid">
            ${ERP_MODULES.map(m => `
              <div class="module-card enabled">
                <div>
                  <div class="module-title">${m.name}</div>
                  <div class="module-desc">${m.desc}</div>
                </div>
                <div><span class="badge badge-info">Disponible Plug & Play</span></div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  window.openNewTenantModal = function () {
    const body = `
      <form id="formCreateTenant" class="form-grid">
        <div class="field-group">
          <label>Nombre de la Empresa Cliente *</label>
          <input type="text" id="newTenantName" required placeholder="Ej. Inversiones Lima SAC" />
        </div>
        <div class="field-group">
          <label>Plantilla de Rubro (Preconfiguración rápida)</label>
          <select id="newTenantRubro">
            ${Object.entries(RUBRO_TEMPLATES).map(([k, v]) => `<option value="${k}">${v.nombre}</option>`).join('')}
          </select>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Plan Comercial</label>
            <select id="newTenantPlan">
              <option value="basico">Plan Start — S/ 79/mes (3 usuarios)</option>
              <option value="pro" selected>Plan Pro — S/ 149/mes (10 usuarios)</option>
              <option value="enterprise">Plan Business — S/ 299/mes (Ilimitado)</option>
            </select>
          </div>
          <div class="field-group">
            <label>Estado Inicial</label>
            <select id="newTenantEstado">
              <option value="prueba">Prueba Gratuita (14 días)</option>
              <option value="activo">Activo (Suscripción pagada)</option>
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Crear Empresa Cliente</button>
        </div>
      </form>
    `;
    openModal('Registrar Nueva Empresa (Tenant)', body);

    document.getElementById('formCreateTenant').addEventListener('submit', async (e) => {
      e.preventDefault();
      const nombre = document.getElementById('newTenantName').value.trim();
      const plan = document.getElementById('newTenantPlan').value;
      const estado = document.getElementById('newTenantEstado').value;
      const limites = { basico: 3, pro: 10, enterprise: 999 };
      const storage = { basico: 5368709120, pro: 26843545600, enterprise: 107374182400 };

      try {
        const { data: newTenant, error } = await supabase
          .from('tenants')
          .insert([{
            nombre_empresa: nombre,
            plan: plan,
            estado: estado,
            estado_pago: estado === 'activo' ? 'al_dia' : 'pendiente',
            limite_usuarios: limites[plan] || 3,
            almacenamiento_limite: storage[plan] || 5368709120,
            es_prueba: estado === 'prueba',
            dias_prueba: 14
          }])
          .select()
          .single();

        if (error) throw error;

        if (newTenant) {
          await supabase.from('tenant_modules').insert([{ id_tenant: newTenant.id, modulo_inventario: false }]);
        }

        closeModal();
        showToast('Empresa cliente creada correctamente', 'success');
        await renderHoldingDashboard();
      } catch (err) {
        showToast('Error al crear empresa: ' + err.message, 'error');
      }
    });
  };

  window.openEditTenantModal = function (tenantId) {
    const t = state.tenants.find(x => x.id === tenantId);
    if (!t) return;

    const body = `
      <form id="formEditTenant" class="form-grid">
        <div class="field-group">
          <label>Nombre de la Empresa</label>
          <input type="text" id="editTenantName" value="${escapeHtml(t.nombre_empresa || '')}" required />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Plan Comercial</label>
            <select id="editTenantPlan">
              <option value="basico" ${t.plan === 'basico' ? 'selected' : ''}>Plan Start (S/ 79)</option>
              <option value="pro" ${t.plan === 'pro' ? 'selected' : ''}>Plan Pro (S/ 149)</option>
              <option value="enterprise" ${t.plan === 'enterprise' ? 'selected' : ''}>Plan Business (S/ 299)</option>
            </select>
          </div>
          <div class="field-group">
            <label>Estado</label>
            <select id="editTenantEstado">
              <option value="activo" ${t.estado === 'activo' ? 'selected' : ''}>Activo</option>
              <option value="prueba" ${t.estado === 'prueba' ? 'selected' : ''}>En Prueba</option>
              <option value="suspendido_temporal" ${t.estado === 'suspendido_temporal' ? 'selected' : ''}>Suspendido</option>
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Guardar Cambios</button>
        </div>
      </form>
    `;
    openModal('Gestionar Empresa: ' + (t.nombre_empresa || ''), body);

    document.getElementById('formEditTenant').addEventListener('submit', async (e) => {
      e.preventDefault();
      const plan = document.getElementById('editTenantPlan').value;
      const limites = { basico: 3, pro: 10, enterprise: 999 };
      try {
        const { error } = await supabase
          .from('tenants')
          .update({
            nombre_empresa: document.getElementById('editTenantName').value.trim(),
            plan: plan,
            estado: document.getElementById('editTenantEstado').value,
            limite_usuarios: limites[plan] || 3
          })
          .eq('id', tenantId);
        if (error) throw error;
        closeModal();
        showToast('Empresa actualizada', 'success');
        await renderHoldingDashboard();
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
    });
  };

  // =========================================================================
  // MODO 2: CRM OPERATIVO (MI EMPRESA — KINETIO STUDIO O CLIENTE)
  // =========================================================================
  async function renderOperativoDashboard() {
    setTopbar(
      'Resumen Ejecutivo — ' + (state.tenant?.nombre_empresa || 'Mi Empresa'),
      'Pulso comercial en tiempo real, cartera activa y prioridades del día'
    );

    const tenantId = state.profile?.id_tenant;
    const { data: companies } = await supabase
      .from('companies')
      .select('*')
      .eq('id_tenant', tenantId)
      .order('fecha_creacion', { ascending: false });
    state.companies = companies || [];

    const totalValor = state.companies.reduce((s, c) => s + (Number(c.valor_estimado) || 0), 0);
    const ganados = state.companies.filter(c => c.etapa_pipeline === 'ganado');
    const valorGanado = ganados.reduce((s, c) => s + (Number(c.valor_estimado) || 0), 0);
    const activos = state.companies.filter(c => c.etapa_pipeline !== 'ganado' && c.etapa_pipeline !== 'perdido');

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">CARTERA TOTAL EN PIPELINE</div>
          <div class="kpi-value">S/ ${totalValor.toFixed(2)}</div>
          <div class="kpi-foot">${state.companies.length} empresas / prospectos registrados</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">OPORTUNIDADES EN NEGOCIACIÓN</div>
          <div class="kpi-value">${activos.length}</div>
          <div class="kpi-foot">En seguimiento comercial activo</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">VENTAS CERRADAS (GANADAS)</div>
          <div class="kpi-value" style="color:var(--success);">S/ ${valorGanado.toFixed(2)}</div>
          <div class="kpi-foot">${ganados.length} clientes ganados</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">PLAN DE TU EMPRESA</div>
          <div class="kpi-value" style="font-size:20px;">${PLAN_LABELS[state.tenant?.plan] || 'Enterprise'}</div>
          <div class="kpi-foot">Motor ARM IA listo para Hito 3</div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>Últimos Prospectos y Clientes</h2>
          <div class="toolbar">
            <button class="btn-secondary btn-sm" onclick="navigateTo('pipeline')">Ver Tablero Kanban</button>
            <button class="btn-primary btn-sm" onclick="openNewClientModal()">+ Nuevo Cliente / Prospecto</button>
          </div>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Empresa / Razón Social</th>
                <th>RUC / DNI</th>
                <th>Etapa Comercial</th>
                <th>Valor Estimado</th>
                <th>Origen</th>
              </tr>
            </thead>
            <tbody>
              ${state.companies.length === 0
                ? `<tr><td colspan="5" style="text-align:center; padding:28px;">Aún no tienes clientes registrados en este espacio. Haz clic en <strong>+ Nuevo Cliente / Prospecto</strong> para empezar.</td></tr>`
                : state.companies.slice(0, 8).map(c => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(c.nombre_fantasia || c.razon_social)}</strong>
                      <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(c.razon_social)}</div>
                    </td>
                    <td>${escapeHtml(c.ruc_dni || '—')}</td>
                    <td><span class="badge badge-info">${escapeHtml(c.etapa_pipeline || 'prospecto')}</span></td>
                    <td><strong>S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}</strong></td>
                    <td><span class="badge badge-neutral">${escapeHtml(c.origen || 'Directo')}</span></td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function renderOperativoClientes() {
    setTopbar('Directorio de Clientes y Prospectos', 'Base centralizada de cuentas, datos fiscales y valor comercial');
    const tenantId = state.profile?.id_tenant;
    const { data: companies } = await supabase
      .from('companies')
      .select('*')
      .eq('id_tenant', tenantId)
      .order('fecha_creacion', { ascending: false });
    state.companies = companies || [];

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div class="toolbar" style="flex:1;">
            <input type="text" id="clientSearchInput" placeholder="Buscar por nombre, razón social o RUC/DNI..." style="max-width:340px;" oninput="filterClientsTable()" />
          </div>
          <button class="btn-primary btn-sm" onclick="openNewClientModal()">+ Nuevo Cliente / Prospecto</button>
        </div>
        <div id="clientsTableWrapper" class="table-responsive"></div>
      </div>
    `;
    renderClientsRows(state.companies);
  }

  function renderClientsRows(list) {
    const wrap = document.getElementById('clientsTableWrapper');
    if (!wrap) return;
    if (!list.length) {
      wrap.innerHTML = `<div class="empty-box"><h4>Sin registros todavía</h4><p>Agrega tu primer prospecto o cliente para comenzar a operar.</p></div>`;
      return;
    }
    wrap.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>Cliente / Empresa</th>
            <th>RUC / DNI</th>
            <th>Estado</th>
            <th>Etapa</th>
            <th>Valor (S/)</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(c => `
            <tr>
              <td>
                <strong>${escapeHtml(c.nombre_fantasia || c.razon_social)}</strong>
                <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(c.razon_social)}</div>
              </td>
              <td>${escapeHtml(c.ruc_dni || '—')}</td>
              <td><span class="badge ${c.estado === 'activo' ? 'badge-success' : 'badge-warning'}">${escapeHtml(c.estado || 'prospecto')}</span></td>
              <td><span class="badge badge-info">${escapeHtml(c.etapa_pipeline || 'prospecto')}</span></td>
              <td><strong>S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  window.filterClientsTable = function () {
    const q = (document.getElementById('clientSearchInput')?.value || '').toLowerCase().trim();
    const filtered = state.companies.filter(c =>
      (c.razon_social || '').toLowerCase().includes(q) ||
      (c.nombre_fantasia || '').toLowerCase().includes(q) ||
      (c.ruc_dni || '').includes(q)
    );
    renderClientsRows(filtered);
  };

  window.openNewClientModal = function () {
    const body = `
      <form id="formNewClient" class="form-grid">
        <div class="field-group">
          <label>Razón Social o Nombre Completo *</label>
          <input type="text" id="cliRazon" required placeholder="Ej. Comercial San Miguel SAC" />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Nombre Comercial (Opcional)</label>
            <input type="text" id="cliFantasia" placeholder="Ej. Bodega Don Pepe" />
          </div>
          <div class="field-group">
            <label>RUC o DNI *</label>
            <input type="text" id="cliRuc" required placeholder="8 u 11 dígitos" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Etapa Inicial</label>
            <select id="cliEtapa">
              <option value="prospecto">Prospecto</option>
              <option value="contactado">Contactado</option>
              <option value="reunion_agendada">Reunión Agendada</option>
              <option value="cotizacion_enviada">Cotización Enviada</option>
              <option value="ganado">Cliente Ganado</option>
            </select>
          </div>
          <div class="field-group">
            <label>Valor Estimado (S/)</label>
            <input type="number" id="cliValor" step="0.01" value="149" />
          </div>
        </div>
        <div class="field-group">
          <label>Origen del Lead</label>
          <select id="cliOrigen">
            <option value="Directo">Prospección Directa</option>
            <option value="QRPido">Escalado desde QRPido</option>
            <option value="WhatsApp">WhatsApp / Redes</option>
            <option value="Referido">Referido</option>
          </select>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Guardar Cliente</button>
        </div>
      </form>
    `;
    openModal('Nuevo Cliente / Prospecto', body);

    document.getElementById('formNewClient').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        id_tenant: state.profile.id_tenant,
        razon_social: document.getElementById('cliRazon').value.trim(),
        nombre_fantasia: document.getElementById('cliFantasia').value.trim(),
        ruc_dni: document.getElementById('cliRuc').value.trim(),
        etapa_pipeline: document.getElementById('cliEtapa').value,
        estado: document.getElementById('cliEtapa').value === 'ganado' ? 'activo' : 'prospecto',
        valor_estimado: parseFloat(document.getElementById('cliValor').value) || 0,
        origen: document.getElementById('cliOrigen').value,
        id_usuario_creador: state.user.id
      };

      try {
        const { error } = await supabase.from('companies').insert([payload]);
        if (error) throw error;
        closeModal();
        showToast('Cliente guardado correctamente', 'success');
        await navigateTo(state.activeRoute);
      } catch (err) {
        showToast('Error al guardar: ' + err.message, 'error');
      }
    });
  };

  async function renderOperativoPipeline() {
    setTopbar('Pipeline Comercial (Vista Rápida)', 'Avance de oportunidades por etapa — se potenciará con Drag & Drop y Ficha 360 en Hito 2');
    const tenantId = state.profile?.id_tenant;
    const { data: companies } = await supabase.from('companies').select('*').eq('id_tenant', tenantId);
    state.companies = companies || [];

    const stages = [
      { id: 'prospecto', label: 'Prospecto' },
      { id: 'contactado', label: 'Contactado' },
      { id: 'reunion_agendada', label: 'Reunión' },
      { id: 'cotizacion_enviada', label: 'Cotización' },
      { id: 'negociacion', label: 'Negociación' },
      { id: 'ganado', label: 'Ganado' }
    ];

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div style="margin-bottom:16px; display:flex; justify-content:flex-end;">
        <button class="btn-primary btn-sm" onclick="openNewClientModal()">+ Nueva Oportunidad</button>
      </div>
      <div class="kanban-wrapper">
        ${stages.map(st => {
          const items = state.companies.filter(c => c.etapa_pipeline === st.id);
          return `
            <div class="kanban-col">
              <div class="kanban-col-head">
                <span>${st.label}</span>
                <span class="badge badge-neutral">${items.length}</span>
              </div>
              ${items.length === 0
                ? `<div style="font-size:12px; color:var(--text-muted); padding:12px 4px;">Sin tarjetas</div>`
                : items.map(c => `
                  <div class="kanban-item">
                    <div style="font-weight:700; font-size:13px;">${escapeHtml(c.nombre_fantasia || c.razon_social)}</div>
                    <div style="font-size:12px; color:var(--text-secondary); margin:4px 0;">S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}</div>
                    <div style="display:flex; gap:6px; margin-top:8px;">
                      <button class="btn-secondary btn-sm" onclick="advanceStage('${c.id}', '${st.id}')">Avanzar →</button>
                    </div>
                  </div>
                `).join('')
              }
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  window.advanceStage = async function (companyId, currentStage) {
    const order = ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'negociacion', 'ganado'];
    const idx = order.indexOf(currentStage);
    if (idx === -1 || idx >= order.length - 1) return;
    const next = order[idx + 1];
    try {
      const { error } = await supabase
        .from('companies')
        .update({ etapa_pipeline: next, estado: next === 'ganado' ? 'activo' : 'prospecto', fecha_actualizacion: new Date().toISOString() })
        .eq('id', companyId);
      if (error) throw error;
      showToast('Oportunidad movida a: ' + next, 'success');
      await renderOperativoPipeline();
    } catch (err) {
      showToast('Error al mover: ' + err.message, 'error');
    }
  };

  async function renderOperativoCalendario() {
    setTopbar('Agenda & Tareas Colaborativas', 'Seguimientos programados de tu equipo');
    const tenantId = state.profile?.id_tenant;
    const { data: events } = await supabase
      .from('events')
      .select('*')
      .eq('id_tenant', tenantId)
      .order('fecha_inicio', { ascending: true });
    state.events = events || [];

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h2>Próximos Compromisos y Reuniones (${state.events.length})</h2>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Actividad</th>
                <th>Tipo</th>
                <th>Fecha y Hora</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${state.events.length === 0
                ? `<tr><td colspan="4" style="text-align:center; padding:24px;">No hay eventos programados aún.</td></tr>`
                : state.events.map(ev => `
                  <tr>
                    <td><strong>${escapeHtml(ev.titulo)}</strong><div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(ev.descripcion || '')}</div></td>
                    <td><span class="badge badge-info">${escapeHtml(ev.tipo || 'reunion')}</span></td>
                    <td>${formatDate(ev.fecha_inicio)}</td>
                    <td><span class="badge badge-neutral">${escapeHtml(ev.estado || 'programado')}</span></td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function renderOperativoUsuarios() {
    setTopbar('Equipo y Roles de Acceso', 'Control de permisos granular para tu organización');
    const tenantId = state.profile?.id_tenant;
    const { data: users } = await supabase.from('profiles').select('*').eq('id_tenant', tenantId);
    state.users = users || [];

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h2>Miembros Activos (${state.users.length})</h2>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Correo</th>
                <th>Rol Asignado</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              ${state.users.map(u => `
                <tr>
                  <td><strong>${escapeHtml(u.nombre_completo || 'Usuario')}</strong></td>
                  <td>${escapeHtml(u.email)}</td>
                  <td><span class="badge badge-purple">${escapeHtml(u.rol)}</span></td>
                  <td><span class="badge badge-success">${escapeHtml(u.estado || 'activo')}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function renderOperativoConfig() {
    setTopbar('Configuración de Rubro y Módulos ERP', 'Adapta Kinetio Core a tu giro de negocio en segundos');
    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h2>1. Plantillas de Rubro (Adaptabilidad Instantánea)</h2>
        </div>
        <div class="panel-body">
          <div class="modules-grid">
            ${Object.entries(RUBRO_TEMPLATES).map(([key, tpl]) => `
              <div class="module-card">
                <div>
                  <div class="module-title">${tpl.nombre}</div>
                  <div class="module-desc">${tpl.desc}</div>
                </div>
                <button class="btn-secondary btn-sm" onclick="showToast('Plantilla ${tpl.nombre} lista para tu pipeline', 'success')">Aplicar Plantilla</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>2. Módulos ERP Plug & Play</h2>
        </div>
        <div class="panel-body">
          <div class="modules-grid">
            ${ERP_MODULES.map(m => {
              const active = Boolean(state.modules && state.modules[m.key]);
              return `
                <div class="module-card ${active ? 'enabled' : ''}">
                  <div>
                    <div class="module-title">${m.name}</div>
                    <div class="module-desc">${m.desc}</div>
                  </div>
                  <div>
                    <span class="badge ${active ? 'badge-success' : 'badge-neutral'}">
                      ${active ? 'Activado en tu Plan' : 'Disponible para Upgrade'}
                    </span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  // ================= UTILIDADES UI =================
  window.toggleMobileSidebar = function (open) {
    const sb = document.getElementById('sidebar');
    const ov = document.getElementById('sidebarOverlay');
    if (open) {
      sb.classList.add('open');
      ov.classList.remove('hidden');
    } else {
      sb.classList.remove('open');
      ov.classList.add('hidden');
    }
  };

  window.openModal = function (title, htmlBody) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = htmlBody;
    document.getElementById('globalModal').classList.remove('hidden');
  };

  window.closeModal = function () {
    document.getElementById('globalModal').classList.add('hidden');
  };

  window.showToast = function (msg, type = 'info') {
    const box = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, 3200);
  };

  window.logout = async function () {
    await supabase.auth.signOut();
    showAuth();
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return iso;
    }
  }
})();
