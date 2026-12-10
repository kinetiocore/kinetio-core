(function () {
  'use strict';

  const SUPABASE_URL = 'https://fipcubgwvqabwpplpkvx.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_zaAj4M7TFUD2eTvrBl9jRA_nlRHjxCp';
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // Estado Global Único de Kinetio Core
  const state = {
    user: null,
    profile: null,
    tenant: null,
    modules: null,
    isSuperAdmin: false,
    mode: 'operativo', // 'operativo' (Mi CRM) | 'holding' (Torre de Control Super Admin)
    activeRoute: 'dashboard',
    selectedCompanyId: null,
    companies: [],
    tenants: [],
    users: [],
    events: [],
    draggedCompanyId: null
  };

  const PLAN_PRICES = { basico: 79, pro: 149, enterprise: 299 };
  const PLAN_LABELS = {
    basico: 'Start (S/ 79 · $22)',
    pro: 'Pro (S/ 149 · $42)',
    enterprise: 'Business (S/ 299 · $85)'
  };

  const PIPELINE_STAGES = [
    { id: 'prospecto', label: 'Prospecto', color: '#64748B' },
    { id: 'contactado', label: 'Contactado', color: '#0284C7' },
    { id: 'reunion_agendada', label: 'Reunión', color: '#8B5CF6' },
    { id: 'cotizacion_enviada', label: 'Cotización', color: '#D97706' },
    { id: 'negociacion', label: 'Negociación', color: '#6B1FB1' },
    { id: 'ganado', label: 'Ganado', color: '#16A34A' },
    { id: 'perdido', label: 'Perdido', color: '#DC2626' }
  ];

  const RUBRO_TEMPLATES = {
    generico: {
      nombre: 'Estándar Multi-Rubro',
      desc: 'Embudo clásico versátil para cualquier negocio, servicio o consultora.',
      etapas: ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'negociacion', 'ganado', 'perdido']
    },
    servicios_b2b: {
      nombre: 'Servicios B2B / Agencias',
      desc: 'Ideal para agencias digitales, consultoras, software y servicios corporativos.',
      etapas: ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'negociacion', 'ganado', 'perdido']
    },
    comercio_retail: {
      nombre: 'Comercio / Retail / Mayorista',
      desc: 'Enfocado en pedidos rápidos, cotizaciones por volumen y recompra.',
      etapas: ['prospecto', 'contactado', 'cotizacion_enviada', 'negociacion', 'ganado', 'perdido']
    },
    telecom_isp: {
      nombre: 'Telecomunicaciones / ISP',
      desc: 'Factibilidad técnica, instalación, soporte SLA y renovación de contratos.',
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
    { key: 'modulo_facturacion', name: 'Cotizador PDF & Cobranzas', desc: 'Presupuestos PDF con marca propia y control de cuentas por cobrar.' },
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
      pill.textContent = 'Modo Operativo';
      pill.className = 'mode-pill operativo';
      badge.textContent = 'ARM · CRM · ERP';
    }

    renderNavigation();
    await navigateTo('dashboard');
    showToast(
      newMode === 'holding'
        ? 'Torre de Control Holding activa'
        : 'Espacio Operativo CRM activo: ' + (state.tenant?.nombre_empresa || ''),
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
        { id: 'pipeline', icon: '🎯', label: 'Pipeline Kanban' },
        { id: 'calendario', icon: '📅', label: 'Agenda & Tareas' },
        { id: 'agentes_ia', icon: '✨', label: 'Agentes ARM (IA)' },
        { section: 'ADMINISTRACIÓN' },
        { id: 'usuarios', icon: '🛡️', label: 'Equipo & Roles' },
        { id: 'configuracion', icon: '⚙️', label: 'Rubro & Módulos ERP' }
      ];
    }

    nav.innerHTML = items.map(item => {
      if (item.section) {
        return `<div class="nav-section-title">${item.section}</div>`;
      }
      const activeClass = (state.activeRoute === item.id || (state.activeRoute === 'ficha' && item.id === 'clientes')) ? 'active' : '';
      return `<button class="nav-item ${activeClass}" onclick="navigateTo('${item.id}')">
        <span>${item.icon}</span>
        <span>${item.label}</span>
      </button>`;
    }).join('');
  }

  window.navigateTo = async function (route, paramId = null) {
    state.activeRoute = route;
    if (paramId) state.selectedCompanyId = paramId;
    renderNavigation();
    toggleMobileSidebar(false);

    const container = document.getElementById('viewContainer');
    container.innerHTML = `<div class="empty-box"><p>Cargando vista...</p></div>`;

    if (state.mode === 'holding') {
      if (route === 'dashboard') await renderHoldingDashboard();
      else if (route === 'tenants') await renderHoldingTenants();
      else if (route === 'modulos_holding') await renderHoldingModules();
    } else {
      if (route === 'dashboard') await renderOperativoDashboard();
      else if (route === 'clientes') await renderOperativoClientes();
      else if (route === 'ficha') await renderOperativoFicha360(state.selectedCompanyId);
      else if (route === 'pipeline') await renderOperativoPipeline();
      else if (route === 'calendario') await renderOperativoCalendario();
      else if (route === 'agentes_ia') await renderOperativoAgentesIA();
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
                      <div style="font-size:12px; color:var(--text-secondary);">${t.id === state.profile?.id_tenant ? '⭐ Tenant Fundador (Uso propio sin costo)' : 'Cliente SaaS'}</div>
                    </td>
                    <td><span class="badge badge-purple">${PLAN_LABELS[t.plan] || t.plan || 'Start'}</span></td>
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
                <div><span class="badge badge-purple">Disponible Plug & Play</span></div>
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
              <option value="basico">Plan Start — S/ 79 ($22) · 3 usuarios</option>
              <option value="pro" selected>Plan Pro — S/ 149 ($42) · 10 usuarios</option>
              <option value="enterprise">Plan Business — S/ 299 ($85) · Ilimitado</option>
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
              <option value="basico" ${t.plan === 'basico' ? 'selected' : ''}>Plan Start (S/ 79 · $22)</option>
              <option value="pro" ${t.plan === 'pro' ? 'selected' : ''}>Plan Pro (S/ 149 · $42)</option>
              <option value="enterprise" ${t.plan === 'enterprise' ? 'selected' : ''}>Plan Business (S/ 299 · $85)</option>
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
  // MODO 2: CRM OPERATIVO (HITO 2 COMPLETO: KANBAN + FICHA 360 + AGENDA)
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
          <div class="kpi-value" style="font-size:19px;">${PLAN_LABELS[state.tenant?.plan] || 'Business (S/ 299)'}</div>
          <div class="kpi-foot">Agentes ARM IA listos en Hito 3</div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>Últimos Prospectos y Clientes</h2>
          <div class="toolbar">
            <button class="btn-secondary btn-sm" onclick="navigateTo('pipeline')">Ver Pipeline Kanban</button>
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
                <th>Ficha</th>
              </tr>
            </thead>
            <tbody>
              ${state.companies.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:28px;">Aún no tienes clientes registrados en este espacio. Haz clic en <strong>+ Nuevo Cliente / Prospecto</strong> para empezar.</td></tr>`
                : state.companies.slice(0, 8).map(c => `
                  <tr>
                    <td>
                      <strong style="cursor:pointer; color:var(--brand-primary);" onclick="navigateTo('ficha', '${c.id}')">${escapeHtml(c.nombre_fantasia || c.razon_social)}</strong>
                      <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(c.razon_social)}</div>
                    </td>
                    <td>${escapeHtml(c.ruc_dni || '—')}</td>
                    <td><span class="badge badge-purple">${escapeHtml(c.etapa_pipeline || 'prospecto')}</span></td>
                    <td><strong>S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}</strong></td>
                    <td><span class="badge badge-neutral">${escapeHtml(c.origen || 'Directo')}</span></td>
                    <td>
                      <button class="btn-secondary btn-sm" onclick="navigateTo('ficha', '${c.id}')">Abrir 360°</button>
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

  async function renderOperativoClientes() {
    setTopbar('Directorio de Clientes y Prospectos', 'Haz clic en cualquier cliente para abrir su Ficha 360°, contactos y timeline');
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
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(c => `
            <tr>
              <td>
                <strong style="cursor:pointer; color:var(--brand-primary);" onclick="navigateTo('ficha', '${c.id}')">${escapeHtml(c.nombre_fantasia || c.razon_social)}</strong>
                <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(c.razon_social)}</div>
              </td>
              <td>${escapeHtml(c.ruc_dni || '—')}</td>
              <td><span class="badge ${c.estado === 'activo' ? 'badge-success' : 'badge-warning'}">${escapeHtml(c.estado || 'prospecto')}</span></td>
              <td><span class="badge badge-purple">${escapeHtml(c.etapa_pipeline || 'prospecto')}</span></td>
              <td><strong>S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}</strong></td>
              <td>
                <button class="btn-secondary btn-sm" onclick="navigateTo('ficha', '${c.id}')">Ficha 360°</button>
              </td>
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
            <label>RUC (11 dígitos) o DNI (8 dígitos) *</label>
            <input type="text" id="cliRuc" required pattern="[0-9]{8,11}" maxlength="11" placeholder="Ej. 20601234567" />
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
              <option value="negociacion">Negociación</option>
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
      const ruc = document.getElementById('cliRuc').value.trim();
      if (!/^[0-9]{8}$|^[0-9]{11}$/.test(ruc)) {
        showToast('El DNI debe tener 8 dígitos o el RUC 11 dígitos numéricos', 'error');
        return;
      }

      const payload = {
        id_tenant: state.profile.id_tenant,
        razon_social: document.getElementById('cliRazon').value.trim(),
        nombre_fantasia: document.getElementById('cliFantasia').value.trim(),
        ruc_dni: ruc,
        etapa_pipeline: document.getElementById('cliEtapa').value,
        estado: document.getElementById('cliEtapa').value === 'ganado' ? 'activo' : 'prospecto',
        valor_estimado: parseFloat(document.getElementById('cliValor').value) || 0,
        origen: document.getElementById('cliOrigen').value,
        id_usuario_creador: state.user.id
      };

      try {
        const { data: created, error } = await supabase.from('companies').insert([payload]).select().single();
        if (error) throw error;
        closeModal();
        showToast('Cliente guardado correctamente', 'success');
        if (created) {
          await navigateTo('ficha', created.id);
        } else {
          await navigateTo(state.activeRoute);
        }
      } catch (err) {
        showToast('Error al guardar: ' + err.message, 'error');
      }
    });
  };

  // =========================================================================
  // FICHA 360° COMPLETA DEL CLIENTE (DATOS + CONTACTOS + NOTAS + TAREAS + WA)
  // =========================================================================
  async function renderOperativoFicha360(companyId) {
    if (!companyId) {
      await navigateTo('clientes');
      return;
    }

    const { data: company, error } = await supabase
      .from('companies')
      .select('*')
      .eq('id', companyId)
      .single();

    if (error || !company) {
      showToast('No se pudo cargar la ficha del cliente', 'error');
      await navigateTo('clientes');
      return;
    }

    const [{ data: contacts }, { data: notes }] = await Promise.all([
      supabase.from('contacts').select('*').eq('id_empresa', companyId).order('es_contacto_principal', { ascending: false }),
      supabase.from('notes').select('*').eq('id_empresa', companyId).order('fecha_creacion', { ascending: false })
    ]);

    const contactList = contacts || [];
    const noteList = notes || [];
    const primaryContact = contactList[0] || null;

    setTopbar(
      company.nombre_fantasia || company.razon_social,
      `Ficha 360° · RUC/DNI: ${company.ruc_dni || 'Sin documento'} · Etapa: ${company.etapa_pipeline}`
    );

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <button class="btn-secondary btn-sm" onclick="navigateTo('clientes')">← Volver al Directorio</button>
        <div class="toolbar">
          <button class="btn-secondary btn-sm" onclick="openEditCompanyModal('${company.id}')">✏️ Editar Empresa</button>
          <button class="btn-danger btn-sm" onclick="deleteCompany('${company.id}')">Eliminar</button>
        </div>
      </div>

      <div class="ficha-grid">
        <!-- COLUMNA IZQUIERDA: DATOS DE EMPRESA Y CONTACTOS -->
        <div>
          <div class="panel-card">
            <div class="panel-header">
              <h2>Datos Comerciales</h2>
              <span class="badge ${company.estado === 'activo' ? 'badge-success' : 'badge-warning'}">${escapeHtml(company.estado || 'prospecto')}</span>
            </div>
            <div class="panel-body" style="display:flex; flex-direction:column; gap:12px; font-size:14px;">
              <div>
                <span style="color:var(--text-secondary); font-size:12px; display:block;">Razón Social</span>
                <strong>${escapeHtml(company.razon_social)}</strong>
              </div>
              <div class="form-row-2">
                <div>
                  <span style="color:var(--text-secondary); font-size:12px; display:block;">RUC / DNI</span>
                  <strong>${escapeHtml(company.ruc_dni || '—')}</strong>
                </div>
                <div>
                  <span style="color:var(--text-secondary); font-size:12px; display:block;">Valor Estimado</span>
                  <strong style="color:var(--brand-primary);">S/ ${(Number(company.valor_estimado) || 0).toFixed(2)}</strong>
                </div>
              </div>
              <div>
                <span style="color:var(--text-secondary); font-size:12px; display:block; margin-bottom:4px;">Etapa del Pipeline</span>
                <select onchange="updateCompanyStageInline('${company.id}', this.value)">
                  ${PIPELINE_STAGES.map(st => `<option value="${st.id}" ${company.etapa_pipeline === st.id ? 'selected' : ''}>${st.label}</option>`).join('')}
                </select>
              </div>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <h2>Contactos (${contactList.length})</h2>
              <button class="btn-primary btn-sm" onclick="openNewContactModal('${company.id}')">+ Contacto</button>
            </div>
            <div class="panel-body">
              ${contactList.length === 0
                ? `<p style="font-size:13px; color:var(--text-secondary);">Sin contactos aún. Agrega al tomador de decisión para habilitar WhatsApp directo.</p>`
                : contactList.map(ct => {
                    const cleanPhone = (ct.telefono || '').replace(/[^0-9]/g, '');
                    const waPhone = cleanPhone.startsWith('51') ? cleanPhone : (cleanPhone.length === 9 ? '51' + cleanPhone : cleanPhone);
                    const waText = encodeURIComponent(`Hola ${ct.nombre_completo}, te saluda ${state.profile?.nombre_completo || 'el equipo'} de ${state.tenant?.nombre_empresa || 'Kinetio'}. Te escribo respecto a nuestra propuesta para ${company.nombre_fantasia || company.razon_social}.`);
                    return `
                      <div class="contact-card-mini">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                          <div>
                            <strong style="font-size:14px;">${escapeHtml(ct.nombre_completo)}</strong>
                            ${ct.es_contacto_principal ? `<span class="badge badge-purple" style="margin-left:6px; font-size:10px;">Principal</span>` : ''}
                            <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(ct.cargo || 'Contacto')}</div>
                          </div>
                          <button class="btn-danger btn-sm" style="padding:2px 8px;" onclick="deleteContact('${ct.id}', '${company.id}')">×</button>
                        </div>
                        <div style="font-size:12px; margin-top:8px; color:var(--text-primary);">
                          ${ct.telefono ? `<div>📱 ${escapeHtml(ct.telefono)}</div>` : ''}
                          ${ct.email ? `<div>✉️ ${escapeHtml(ct.email)}</div>` : ''}
                        </div>
                        ${waPhone ? `
                          <div style="margin-top:10px;">
                            <a href="https://wa.me/${waPhone}?text=${waText}" target="_blank" rel="noopener" class="btn-success-soft btn-sm" style="text-decoration:none; width:100%;">
                              💬 Escribir por WhatsApp
                            </a>
                          </div>
                        ` : ''}
                      </div>
                    `;
                  }).join('')
              }
            </div>
          </div>
        </div>

        <!-- COLUMNA DERECHA: BITÁCORA CRONOLÓGICA Y TAREAS -->
        <div>
          <div class="panel-card">
            <div class="panel-header">
              <h2>Registrar Actividad, Nota o Tarea</h2>
            </div>
            <div class="panel-body">
              <form id="formNewNote" class="form-grid">
                <div class="form-row-2">
                  <div class="field-group">
                    <label>Tipo de Registro</label>
                    <select id="noteTipo">
                      <option value="nota">📝 Nota Interna</option>
                      <option value="llamada">📞 Llamada Realizada</option>
                      <option value="reunion">🤝 Reunión / Demo</option>
                      <option value="email">✉️ Correo Enviado</option>
                      <option value="tarea">⏰ Tarea / Seguimiento</option>
                    </select>
                  </div>
                  <div class="field-group">
                    <label>Fecha Límite (Si es tarea)</label>
                    <input type="datetime-local" id="noteVencimiento" />
                  </div>
                </div>
                <div class="field-group">
                  <textarea id="noteContenido" rows="3" required placeholder="Escribe aquí el resumen de la conversación, acuerdos o próximo paso..."></textarea>
                </div>
                <div style="display:flex; justify-content:flex-end;">
                  <button type="submit" class="btn-primary btn-sm">Guardar en Timeline</button>
                </div>
              </form>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <h2>Historial 360° (${noteList.length})</h2>
            </div>
            <div class="panel-body">
              ${noteList.length === 0
                ? `<div class="empty-box"><h4>Sin historial registrado</h4><p>Registra la primera llamada, nota o tarea arriba.</p></div>`
                : noteList.map(n => `
                  <div class="timeline-item ${n.es_tarea ? 'tarea' : ''} ${n.estado_tarea === 'completada' ? 'completada' : ''}">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                      <span class="badge ${n.es_tarea ? 'badge-warning' : 'badge-purple'}">${escapeHtml((n.tipo || 'nota').toUpperCase())}</span>
                      <span style="font-size:12px; color:var(--text-muted);">${formatDateTime(n.fecha_creacion)}</span>
                    </div>
                    <p style="font-size:14px; white-space:pre-wrap;">${escapeHtml(n.contenido)}</p>
                    ${n.es_tarea ? `
                      <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; font-size:12px;">
                        <span>Vence: <strong>${n.fecha_vencimiento ? formatDateTime(n.fecha_vencimiento) : 'Sin fecha'}</strong></span>
                        ${n.estado_tarea === 'completada'
                          ? `<span class="badge badge-success">Completada</span>`
                          : `<button class="btn-success-soft btn-sm" onclick="completeTaskNote('${n.id}', '${company.id}')">✓ Marcar Completada</button>`
                        }
                      </div>
                    ` : ''}
                  </div>
                `).join('')
              }
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('formNewNote').addEventListener('submit', async (e) => {
      e.preventDefault();
      const tipo = document.getElementById('noteTipo').value;
      const vencimiento = document.getElementById('noteVencimiento').value;
      const esTarea = tipo === 'tarea' || Boolean(vencimiento);

      const payload = {
        id_tenant: state.profile.id_tenant,
        id_empresa: company.id,
        id_contacto: primaryContact ? primaryContact.id : null,
        contenido: document.getElementById('noteContenido').value.trim(),
        tipo: tipo,
        es_tarea: esTarea,
        fecha_vencimiento: vencimiento ? new Date(vencimiento).toISOString() : null,
        estado_tarea: esTarea ? 'pendiente' : null,
        id_usuario_autor: state.user.id
      };

      try {
        const { error } = await supabase.from('notes').insert([payload]);
        if (error) throw error;
        showToast('Actividad registrada en el historial', 'success');
        await renderOperativoFicha360(company.id);
      } catch (err) {
        showToast('Error al guardar nota: ' + err.message, 'error');
      }
    });
  }

  window.updateCompanyStageInline = async function (companyId, newStage) {
    try {
      const { error } = await supabase
        .from('companies')
        .update({
          etapa_pipeline: newStage,
          estado: newStage === 'ganado' ? 'activo' : 'prospecto',
          fecha_actualizacion: new Date().toISOString()
        })
        .eq('id', companyId);
      if (error) throw error;
      showToast('Etapa comercial actualizada', 'success');
      await renderOperativoFicha360(companyId);
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  window.openEditCompanyModal = function (companyId) {
    const c = state.companies.find(x => x.id === companyId);
    if (!c) return;
    const body = `
      <form id="formEditComp" class="form-grid">
        <div class="field-group">
          <label>Razón Social *</label>
          <input type="text" id="edCompRazon" value="${escapeHtml(c.razon_social)}" required />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Nombre Comercial</label>
            <input type="text" id="edCompFantasia" value="${escapeHtml(c.nombre_fantasia || '')}" />
          </div>
          <div class="field-group">
            <label>RUC / DNI</label>
            <input type="text" id="edCompRuc" value="${escapeHtml(c.ruc_dni || '')}" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Valor Estimado (S/)</label>
            <input type="number" step="0.01" id="edCompValor" value="${Number(c.valor_estimado) || 0}" />
          </div>
          <div class="field-group">
            <label>Estado</label>
            <select id="edCompEstado">
              <option value="prospecto" ${c.estado === 'prospecto' ? 'selected' : ''}>Prospecto</option>
              <option value="activo" ${c.estado === 'activo' ? 'selected' : ''}>Cliente Activo</option>
              <option value="inactivo" ${c.estado === 'inactivo' ? 'selected' : ''}>Inactivo</option>
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Guardar Cambios</button>
        </div>
      </form>
    `;
    openModal('Editar Datos de Empresa', body);

    document.getElementById('formEditComp').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const { error } = await supabase
          .from('companies')
          .update({
            razon_social: document.getElementById('edCompRazon').value.trim(),
            nombre_fantasia: document.getElementById('edCompFantasia').value.trim(),
            ruc_dni: document.getElementById('edCompRuc').value.trim(),
            valor_estimado: parseFloat(document.getElementById('edCompValor').value) || 0,
            estado: document.getElementById('edCompEstado').value,
            fecha_actualizacion: new Date().toISOString()
          })
          .eq('id', companyId);
        if (error) throw error;
        closeModal();
        showToast('Empresa actualizada', 'success');
        await renderOperativoFicha360(companyId);
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
    });
  };

  window.deleteCompany = async function (companyId) {
    if (!confirm('¿Eliminar este cliente y todo su historial? Esta acción no se puede deshacer.')) return;
    try {
      const { error } = await supabase.from('companies').delete().eq('id', companyId);
      if (error) throw error;
      showToast('Cliente eliminado', 'success');
      await navigateTo('clientes');
    } catch (err) {
      showToast('Error al eliminar: ' + err.message, 'error');
    }
  };

  window.openNewContactModal = function (companyId) {
    const body = `
      <form id="formNewContact" class="form-grid">
        <div class="field-group">
          <label>Nombre Completo *</label>
          <input type="text" id="ctNombre" required placeholder="Ej. Carlos Mendoza" />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Cargo / Puesto</label>
            <input type="text" id="ctCargo" placeholder="Ej. Gerente Comercial" />
          </div>
          <div class="field-group">
            <label>Teléfono / WhatsApp *</label>
            <input type="tel" id="ctTel" required placeholder="Ej. 999888777" />
          </div>
        </div>
        <div class="field-group">
          <label>Correo Electrónico</label>
          <input type="email" id="ctEmail" placeholder="carlos@empresa.com" />
        </div>
        <label style="display:flex; align-items:center; gap:8px; font-size:13px; cursor:pointer;">
          <input type="checkbox" id="ctPrincipal" checked style="width:auto;" /> Marcar como contacto principal
        </label>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Guardar Contacto</button>
        </div>
      </form>
    `;
    openModal('Agregar Contacto', body);

    document.getElementById('formNewContact').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const { error } = await supabase.from('contacts').insert([{
          id_empresa: companyId,
          id_tenant: state.profile.id_tenant,
          nombre_completo: document.getElementById('ctNombre').value.trim(),
          cargo: document.getElementById('ctCargo').value.trim(),
          telefono: document.getElementById('ctTel').value.trim(),
          email: document.getElementById('ctEmail').value.trim(),
          es_contacto_principal: document.getElementById('ctPrincipal').checked
        }]);
        if (error) throw error;
        closeModal();
        showToast('Contacto agregado', 'success');
        await renderOperativoFicha360(companyId);
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
    });
  };

  window.deleteContact = async function (contactId, companyId) {
    if (!confirm('¿Eliminar este contacto?')) return;
    try {
      const { error } = await supabase.from('contacts').delete().eq('id', contactId);
      if (error) throw error;
      showToast('Contacto eliminado', 'success');
      await renderOperativoFicha360(companyId);
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  window.completeTaskNote = async function (noteId, companyId) {
    try {
      const { error } = await supabase.from('notes').update({ estado_tarea: 'completada' }).eq('id', noteId);
      if (error) throw error;
      showToast('Tarea completada', 'success');
      await renderOperativoFicha360(companyId);
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  // =========================================================================
  // PIPELINE KANBAN INTERACTIVO (ARRASTRAR Y SOLTAR + CLICK A FICHA 360)
  // =========================================================================
  async function renderOperativoPipeline() {
    setTopbar('Pipeline Comercial Kanban', 'Arrastra las tarjetas entre columnas o haz clic en ellas para abrir su Ficha 360°');
    const tenantId = state.profile?.id_tenant;
    const { data: companies } = await supabase.from('companies').select('*').eq('id_tenant', tenantId);
    state.companies = companies || [];

    const activeStages = PIPELINE_STAGES.filter(s => s.id !== 'perdido');

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <span style="font-size:13px; color:var(--text-secondary);">💡 Tip: Arrastra una tarjeta hacia la derecha conforme avanza la negociación.</span>
        <button class="btn-primary btn-sm" onclick="openNewClientModal()">+ Nueva Oportunidad</button>
      </div>
      <div class="kanban-wrapper">
        ${activeStages.map(st => {
          const items = state.companies.filter(c => c.etapa_pipeline === st.id);
          const sum = items.reduce((acc, x) => acc + (Number(x.valor_estimado) || 0), 0);
          return `
            <div class="kanban-col" data-stage="${st.id}"
                 ondragover="handleKanbanDragOver(event)"
                 ondragleave="handleKanbanDragLeave(event)"
                 ondrop="handleKanbanDrop(event, '${st.id}')">
              <div class="kanban-col-head">
                <span style="color:${st.color};">● ${st.label}</span>
                <span class="badge badge-neutral">${items.length}</span>
              </div>
              <div class="kanban-col-sum">Total: S/ ${sum.toFixed(2)}</div>
              ${items.length === 0
                ? `<div style="font-size:12px; color:var(--text-muted); padding:16px 4px; text-align:center;">Arrastra aquí</div>`
                : items.map(c => `
                  <div class="kanban-item" draggable="true"
                       style="border-left-color:${st.color};"
                       ondragstart="handleKanbanDragStart(event, '${c.id}')"
                       ondragend="handleKanbanDragEnd(event)">
                    <div style="font-weight:700; font-size:13px; cursor:pointer; color:var(--text-primary);" onclick="navigateTo('ficha', '${c.id}')">
                      ${escapeHtml(c.nombre_fantasia || c.razon_social)}
                    </div>
                    <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(c.razon_social)}</div>
                    <div style="font-weight:700; font-size:13px; color:var(--brand-primary); margin:8px 0;">
                      S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                      <button class="btn-secondary btn-sm" style="padding:4px 8px; font-size:11px;" onclick="navigateTo('ficha', '${c.id}')">Ficha 360°</button>
                      ${st.id !== 'ganado' ? `<button class="btn-secondary btn-sm" style="padding:4px 8px; font-size:11px;" onclick="advanceStage('${c.id}', '${st.id}')">Avanzar →</button>` : ''}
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

  window.handleKanbanDragStart = function (e, companyId) {
    state.draggedCompanyId = companyId;
    e.currentTarget.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  };

  window.handleKanbanDragEnd = function (e) {
    e.currentTarget.classList.remove('dragging');
    document.querySelectorAll('.kanban-col').forEach(col => col.classList.remove('drag-over'));
  };

  window.handleKanbanDragOver = function (e) {
    e.preventDefault();
    e.currentTarget.classList.add('drag-over');
  };

  window.handleKanbanDragLeave = function (e) {
    e.currentTarget.classList.remove('drag-over');
  };

  window.handleKanbanDrop = async function (e, targetStage) {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');
    const id = state.draggedCompanyId;
    state.draggedCompanyId = null;
    if (!id) return;

    try {
      const { error } = await supabase
        .from('companies')
        .update({
          etapa_pipeline: targetStage,
          estado: targetStage === 'ganado' ? 'activo' : 'prospecto',
          fecha_actualizacion: new Date().toISOString()
        })
        .eq('id', id);
      if (error) throw error;
      showToast('Oportunidad actualizada a: ' + targetStage, 'success');
      await renderOperativoPipeline();
    } catch (err) {
      showToast('Error al mover tarjeta: ' + err.message, 'error');
    }
  };

  window.advanceStage = async function (companyId, currentStage) {
    const order = ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'negociacion', 'ganado'];
    const idx = order.indexOf(currentStage);
    if (idx === -1 || idx >= order.length - 1) return;
    const next = order[idx + 1];
    try {
      const { error } = await supabase
        .from('companies')
        .update({
          etapa_pipeline: next,
          estado: next === 'ganado' ? 'activo' : 'prospecto',
          fecha_actualizacion: new Date().toISOString()
        })
        .eq('id', companyId);
      if (error) throw error;
      showToast('Oportunidad movida a: ' + next, 'success');
      await renderOperativoPipeline();
    } catch (err) {
      showToast('Error al mover: ' + err.message, 'error');
    }
  };

  // =========================================================================
  // AGENDA Y TAREAS COLABORATIVAS (CRUD COMPLETO)
  // =========================================================================
  async function renderOperativoCalendario() {
    setTopbar('Agenda & Tareas Colaborativas', 'Reuniones, llamadas y compromisos de seguimiento de tu equipo');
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
          <h2>Compromisos y Reuniones (${state.events.length})</h2>
          <button class="btn-primary btn-sm" onclick="openNewEventModal()">+ Agendar Reunión / Tarea</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Actividad</th>
                <th>Tipo</th>
                <th>Fecha y Hora</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${state.events.length === 0
                ? `<tr><td colspan="5" style="text-align:center; padding:28px;">No hay eventos programados aún. Haz clic en <strong>+ Agendar Reunión / Tarea</strong>.</td></tr>`
                : state.events.map(ev => `
                  <tr>
                    <td>
                      <strong>${escapeHtml(ev.titulo)}</strong>
                      <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(ev.descripcion || '')}</div>
                    </td>
                    <td><span class="badge badge-purple">${escapeHtml(ev.tipo || 'reunion')}</span></td>
                    <td>${formatDateTime(ev.fecha_inicio)}</td>
                    <td>
                      <span class="badge ${ev.estado === 'completado' ? 'badge-success' : 'badge-warning'}">
                        ${escapeHtml(ev.estado || 'programado')}
                      </span>
                    </td>
                    <td>
                      <div class="toolbar">
                        ${ev.estado !== 'completado' ? `<button class="btn-success-soft btn-sm" onclick="completeEvent('${ev.id}')">✓</button>` : ''}
                        <button class="btn-danger btn-sm" onclick="deleteEvent('${ev.id}')">×</button>
                      </div>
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

  window.openNewEventModal = function () {
    const now = new Date();
    now.setMinutes(0);
    now.setHours(now.getHours() + 1);
    const defaultStart = now.toISOString().slice(0, 16);

    const body = `
      <form id="formNewEvent" class="form-grid">
        <div class="field-group">
          <label>Título de la Actividad *</label>
          <input type="text" id="evTitulo" required placeholder="Ej. Demo Kinetio Core con Gerencia" />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Tipo</label>
            <select id="evTipo">
              <option value="reunion">Reunión / Demo</option>
              <option value="llamada">Llamada Comercial</option>
              <option value="seguimiento">Seguimiento</option>
              <option value="tarea">Tarea Interna</option>
            </select>
          </div>
          <div class="field-group">
            <label>Fecha y Hora *</label>
            <input type="datetime-local" id="evInicio" value="${defaultStart}" required />
          </div>
        </div>
        <div class="field-group">
          <label>Notas / Enlace de Reunión</label>
          <textarea id="evDesc" rows="2" placeholder="Link de Meet/Zoom o agenda..."></textarea>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Guardar en Agenda</button>
        </div>
      </form>
    `;
    openModal('Agendar Reunión o Tarea', body);

    document.getElementById('formNewEvent').addEventListener('submit', async (e) => {
      e.preventDefault();
      const startIso = new Date(document.getElementById('evInicio').value).toISOString();
      const endDate = new Date(document.getElementById('evInicio').value);
      endDate.setHours(endDate.getHours() + 1);

      try {
        const { error } = await supabase.from('events').insert([{
          id_tenant: state.profile.id_tenant,
          id_creador: state.user.id,
          titulo: document.getElementById('evTitulo').value.trim(),
          descripcion: document.getElementById('evDesc').value.trim(),
          tipo: document.getElementById('evTipo').value,
          fecha_inicio: startIso,
          fecha_fin: endDate.toISOString(),
          estado: 'programado',
          auto_completar: true
        }]);
        if (error) throw error;
        closeModal();
        showToast('Actividad agendada', 'success');
        await renderOperativoCalendario();
      } catch (err) {
        showToast('Error al agendar: ' + err.message, 'error');
      }
    });
  };

  window.completeEvent = async function (eventId) {
    try {
      const { error } = await supabase.from('events').update({ estado: 'completado' }).eq('id', eventId);
      if (error) throw error;
      showToast('Actividad marcada como completada', 'success');
      await renderOperativoCalendario();
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  window.deleteEvent = async function (eventId) {
    if (!confirm('¿Eliminar esta actividad de la agenda?')) return;
    try {
      const { error } = await supabase.from('events').delete().eq('id', eventId);
      if (error) throw error;
      showToast('Actividad eliminada', 'success');
      await renderOperativoCalendario();
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  // =========================================================================
  // VISTA PREPARADA HITO 3: AGENTES ARM CON IA GRATUITA
  // =========================================================================
  async function renderOperativoAgentesIA() {
    setTopbar('Agentes ARM (Inteligencia Autónoma)', 'Tu equipo de agentes IA trabajando 24/7 sin llenar formularios manuales');
    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h2>Arquitectura Multi-Agente Kinetio ARM (Próximo Hito 3)</h2>
          <span class="badge badge-purple">Motor Gemini API · Costo S/ 0</span>
        </div>
        <div class="panel-body">
          <p style="font-size:14px; color:var(--text-secondary); margin-bottom:20px;">
            En el <strong>Hito 3</strong> activaremos estos 4 Agentes Autónomos directamente conectados a tu base de datos en la nube (sin depender de tu laptop encendida):
          </p>
          <div class="modules-grid">
            <div class="module-card enabled">
              <div>
                <div class="module-title">🤖 Agente 1: Capturador Cero-Fricción</div>
                <div class="module-desc">Pegas un chat de WhatsApp o correo y el agente extrae empresa, contacto, RUC/DNI, monto y crea el lead solo.</div>
              </div>
              <span class="badge badge-info">Listo para conectar en Hito 3</span>
            </div>
            <div class="module-card enabled">
              <div>
                <div class="module-title">🎯 Agente 2: Calificador & Priorizador</div>
                <div class="module-desc">Analiza tu embudo cada mañana y te dice exactamente las 3 acciones que más dinero te van a cerrar hoy.</div>
              </div>
              <span class="badge badge-info">Listo para conectar en Hito 3</span>
            </div>
            <div class="module-card enabled">
              <div>
                <div class="module-title">💬 Agente 3: Copiloto de Cierre WhatsApp</div>
                <div class="module-desc">Lee el historial 360° del cliente y redacta el mensaje exacto de seguimiento listo para enviar por WhatsApp o Email.</div>
              </div>
              <span class="badge badge-info">Listo para conectar en Hito 3</span>
            </div>
            <div class="module-card enabled">
              <div>
                <div class="module-title">🛡️ Agente 4: Guardián Postventa & Upgrade</div>
                <div class="module-desc">Detecta clientes fríos antes de que se vayan (Churn) e identifica cuentas listas para subir de plan (Upsell).</div>
              </div>
              <span class="badge badge-info">Listo para conectar en Hito 3</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // EQUIPO Y ROLES + CONFIGURACIÓN DE RUBRO
  // =========================================================================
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
                <button class="btn-secondary btn-sm" onclick="showToast('Plantilla ${tpl.nombre} aplicada a tu espacio', 'success')">Aplicar Plantilla</button>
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

  function formatDateTime(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('es-PE', {
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
      });
    } catch {
      return iso;
    }
  }
})();
