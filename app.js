(function () {
  'use strict';

  const SUPABASE_URL = 'https://fipcubgwvqabwpplpkvx.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_zaAj4M7TFUD2eTvrBl9jRA_nlRHjxCp';
  const APP_VERSION = '1.3.5';
  const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  // Estado Global Único de Kinetio Core
  const state = {
    user: null,
    profile: null,
    homeTenantId: null,
    activeTenantId: null,
    tenant: null,
    modules: null,
    isSuperAdmin: false,
    isAuditor: false,
    isSupportView: false,
    mode: 'operativo', // 'operativo' | 'holding'
    activeRoute: 'dashboard',
    selectedCompanyId: null,
    companies: [],
    tenants: [],
    users: [],
    events: [],
    tasks: [],
    mentions: [],
    pendingMentionIds: [],
    pendingNoteAttachment: null,
    pendingNoteAttachmentName: '',
    draggedCompanyId: null,
    calDate: new Date(),
    calView: 'mes',
    calUserFilter: 'all',
    lastMagicResult: null,
    magicImageBase64: null,
    magicImageMime: null,
    quoteItems: null,
    currentFichaContext: null,
    importPreviewRows: [],
    sessionUsers: [],
    customFields: [],
    simMode: 'simple',
    sedeFilter: 'all'
  };

  const PLAN_PRICES = { basico: 79, pro: 139, enterprise: 299 };
  const PLAN_LABELS = {
    basico: 'Start (S/ 79 · $23)',
    pro: 'Pro (S/ 139 · $40)',
    enterprise: 'Business (S/ 299 · $86)'
  };

  const PIPELINE_STAGES = [
    { id: 'prospecto', label: 'Prospecto', color: '#64748B', prob: 0.10 },
    { id: 'contactado', label: 'Contactado', color: '#0284C7', prob: 0.25 },
    { id: 'reunion_agendada', label: 'Reunión', color: '#8B5CF6', prob: 0.45 },
    { id: 'cotizacion_enviada', label: 'Cotización', color: '#D97706', prob: 0.65 },
    { id: 'negociacion', label: 'Negociación', color: '#6B1FB1', prob: 0.85 },
    { id: 'recontacto', label: '⏸️ Recontacto', color: '#0D9488', prob: 0.15 },
    { id: 'ganado', label: 'Ganado', color: '#16A34A', prob: 1.00 },
    { id: 'perdido', label: 'Perdido', color: '#DC2626', prob: 0.00 }
  ];

  const ROLE_DEFINITIONS = [
    {
      code: 'super_admin',
      name: 'Super Admin (Holding)',
      scope: 'Todas las empresas (Multi-Tenant) + Modo Soporte',
      canExport: true,
      canEdit: true,
      canDelete: true,
      canManageUsers: true
    },
    {
      code: 'admin',
      name: 'Admin Empresa',
      scope: 'Control total de su empresa, usuarios, importación y exportación',
      canExport: true,
      canEdit: true,
      canDelete: true,
      canManageUsers: true
    },
    {
      code: 'coordinador',
      name: 'Coordinador Comercial',
      scope: 'Ve todo el equipo, audita Forecast/Churn y reasigna tratos',
      canExport: true,
      canEdit: true,
      canDelete: false,
      canManageUsers: false
    },
    {
      code: 'vendedor',
      name: 'Vendedor Ejecutivo',
      scope: 'Opera sus oportunidades, IA y cotizaciones (Sin exportación masiva)',
      canExport: false,
      canEdit: true,
      canDelete: false,
      canManageUsers: false
    },
    {
      code: 'postventa',
      name: 'Postventa / Soporte',
      scope: 'Clientes Ganados, Ficha 360°, Calendario y Guardián Churn',
      canExport: false,
      canEdit: true,
      canDelete: false,
      canManageUsers: false
    },
    {
      code: 'auditor',
      name: 'Auditor Externo (Solo Lectura)',
      scope: 'Revisa CRM + Torre Holding en modo solo lectura (sin crear, editar ni eliminar)',
      canExport: false,
      canEdit: false,
      canDelete: false,
      canManageUsers: false
    },
    {
      code: 'invitado',
      name: 'Invitado (Solo Lectura)',
      scope: 'Auditoría y consulta de métricas sin crear ni modificar registros',
      canExport: false,
      canEdit: false,
      canDelete: false,
      canManageUsers: false
    }
  ];

  const RUBRO_TEMPLATES = {
    generico: {
      nombre: 'Estándar Multi-Rubro',
      desc: 'Embudo clásico versátil para cualquier negocio, servicio o consultora.'
    },
    servicios_b2b: {
      nombre: 'Servicios B2B / Agencias',
      desc: 'Ideal para agencias digitales, consultoras, software y servicios corporativos.'
    },
    comercio_retail: {
      nombre: 'Comercio / Retail / Mayorista',
      desc: 'Enfocado en pedidos rápidos, cotizaciones por volumen y recompra.'
    },
    telecom_isp: {
      nombre: 'Telecomunicaciones / ISP',
      desc: 'Factibilidad técnica, instalación, soporte SLA y renovación de contratos.'
    },
    gastronomia_qrpido: {
      nombre: 'Gastronomía / Aliados QRPido',
      desc: 'Catering, eventos corporativos, reservas y fidelización de clientes.'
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

  // =========================================================================
  // KINETIO CORE v1.1.0: METADATA HOLDING, SEDES, CONTEXTO IA Y CONTROL DE ACCESO
  // =========================================================================
  function getTenantMeta(tenantId) {
    try {
      const all = JSON.parse(localStorage.getItem('kinetio_tenant_meta_v1') || '{}');
      return all[tenantId] || {};
    } catch {
      return {};
    }
  }

  function saveTenantMeta(tenantId, metaObj) {
    try {
      const all = JSON.parse(localStorage.getItem('kinetio_tenant_meta_v1') || '{}');
      const prev = all[tenantId] || {};
      const history = Array.isArray(prev.historial) ? prev.historial : [];
      if (metaObj.logEvent) {
        history.unshift({ fecha: new Date().toISOString(), evento: metaObj.logEvent });
      }
      const { logEvent, ...rest } = metaObj;
      all[tenantId] = { ...prev, ...rest, historial: history.slice(0, 15) };
      localStorage.setItem('kinetio_tenant_meta_v1', JSON.stringify(all));
    } catch {}
  }

  function getCompanySede(companyId) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_company_sede_v1') || '{}');
      return map[companyId] || 'Sede Principal';
    } catch {
      return 'Sede Principal';
    }
  }

  function saveCompanySede(companyId, sedeName) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_company_sede_v1') || '{}');
      map[companyId] = (sedeName || 'Sede Principal').trim() || 'Sede Principal';
      localStorage.setItem('kinetio_company_sede_v1', JSON.stringify(map));
    } catch {}
  }

  function getCompanyAiContext(tenantId) {
    try {
      return JSON.parse(localStorage.getItem(`kinetio_company_ai_ctx_${tenantId}`) || 'null') || {
        oferta: '',
        precios_planes: '',
        diferencial: '',
        tono: 'Cercano, ejecutivo y orientado a ayudar'
      };
    } catch {
      return { oferta: '', precios_planes: '', diferencial: '', tono: 'Cercano, ejecutivo y orientado a ayudar' };
    }
  }

  function saveCompanyAiContext(tenantId, ctxObj) {
    try {
      localStorage.setItem(`kinetio_company_ai_ctx_${tenantId}`, JSON.stringify(ctxObj));
    } catch {}
  }

  function getTrialDaysRemaining(tenant) {
    if (!tenant || (!tenant.es_prueba && tenant.estado !== 'prueba')) return null;
    const totalDays = Number(tenant.dias_prueba) || 7;
    const createdMs = tenant.fecha_creacion ? new Date(tenant.fecha_creacion).getTime() : Date.now();
    const elapsedDays = Math.floor((Date.now() - createdMs) / (1000 * 60 * 60 * 24));
    return Math.max(0, totalDays - elapsedDays);
  }


  // =========================================================================
  // HITO 8 (v1.2.0): COBRANZA RÁPIDA, RECOMPRA PREDICTIVA Y RESUMEN WHATSAPP
  // =========================================================================
  function getCompanyCobroStatus(companyId) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_cobro_v1') || '{}');
      return map[companyId] || 'al_dia';
    } catch {
      return 'al_dia';
    }
  }

  function saveCompanyCobroStatus(companyId, status) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_cobro_v1') || '{}');
      map[companyId] = status === 'por_cobrar' ? 'por_cobrar' : 'al_dia';
      localStorage.setItem('kinetio_cobro_v1', JSON.stringify(map));
    } catch {}
  }

  function getCompanyRecompraConfig(companyId) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_recompra_v1') || '{}');
      return map[companyId] || { frecuencia_dias: 0, pedido_habitual: '' };
    } catch {
      return { frecuencia_dias: 0, pedido_habitual: '' };
    }
  }

  function saveCompanyRecompraConfig(companyId, cfg) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_recompra_v1') || '{}');
      map[companyId] = {
        frecuencia_dias: Number(cfg.frecuencia_dias) || 0,
        pedido_habitual: String(cfg.pedido_habitual || '').trim()
      };
      localStorage.setItem('kinetio_recompra_v1', JSON.stringify(map));
    } catch {}
  }


  // =========================================================================
  // CAMPOS PERSONALIZADOS SIN CÓDIGO (ADAPTABILIDAD INSTANTÁNEA POR EMPRESA)
  // =========================================================================
  function getTenantCustomFields(tenantId) {
    try {
      const list = JSON.parse(localStorage.getItem(`kinetio_custom_fields_${tenantId}`) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveTenantCustomFields(tenantId, fields) {
    try {
      localStorage.setItem(`kinetio_custom_fields_${tenantId}`, JSON.stringify(fields));
    } catch {}
  }

  function getCompanyCustomFieldValues(companyId) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_cf_values_v1') || '{}');
      return map[companyId] || {};
    } catch {
      return {};
    }
  }

  function saveCompanyCustomFieldValue(companyId, fieldKey, val) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_cf_values_v1') || '{}');
      if (!map[companyId]) map[companyId] = {};
      map[companyId][fieldKey] = String(val || '').trim();
      localStorage.setItem('kinetio_cf_values_v1', JSON.stringify(map));
    } catch {}
  }

  function getEffectiveRole() {
    if (state.isSuperAdmin) return 'super_admin';
    if (state.isAuditor) return 'auditor';
    const r = (state.profile?.rol || 'invitado').toLowerCase().trim(); return (r === 'usuario' || r === 'user') ? 'invitado' : r;
  }

  function canAccessHoldingView() {
    return Boolean(state.isSuperAdmin || state.isAuditor);
  }

  function getRolePerms() {
    const r = getEffectiveRole();
    return ROLE_DEFINITIONS.find(x => x.code === r) || ROLE_DEFINITIONS[3];
  }

  // ================= PALETA DE COLORES AUTOMÁTICA Y PERSONALIZABLE POR USUARIO =================
  const USER_CALENDAR_PALETTE = [
    { name: 'Morado Kinetio', bg: '#F5EEFF', border: '#6B1FB1', text: '#581794' },
    { name: 'Azul Cielo',     bg: '#E0F2FE', border: '#0284C7', text: '#0369A1' },
    { name: 'Verde Esmeralda',bg: '#DCFCE7', border: '#16A34A', text: '#15803D' },
    { name: 'Ámbar Dorado',   bg: '#FEF3C7', border: '#D97706', text: '#92400E' },
    { name: 'Turquesa',       bg: '#CCFBF1', border: '#0D9488', text: '#0F766E' },
    { name: 'Rosa Coral',     bg: '#FFE4E6', border: '#E11D48', text: '#BE123C' },
    { name: 'Índigo',         bg: '#E0E7FF', border: '#4F46E5', text: '#3730A3' },
    { name: 'Naranja Terracota', bg: '#FFEDD5', border: '#EA580C', text: '#9A3412' },
    { name: 'Cian',           bg: '#CFFAFE', border: '#0891B2', text: '#155E75' },
    { name: 'Gris Pizarra',   bg: '#F1F5F9', border: '#475569', text: '#1E293B' }
  ];

  function getUserColorScheme(userId) {
    if (!userId) return USER_CALENDAR_PALETTE[0];
    try {
      const customMap = JSON.parse(localStorage.getItem('kinetio_user_cal_colors') || '{}');
      if (typeof customMap[userId] === 'number' && USER_CALENDAR_PALETTE[customMap[userId]]) {
        return USER_CALENDAR_PALETTE[customMap[userId]];
      }
    } catch {}

    // Asignación automática distinta por orden en el equipo o hash determinista del ID
    const idxInTeam = state.users.findIndex(u => u.id === userId);
    if (idxInTeam !== -1) {
      return USER_CALENDAR_PALETTE[idxInTeam % USER_CALENDAR_PALETTE.length];
    }
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      hash = (hash * 31 + userId.charCodeAt(i)) % USER_CALENDAR_PALETTE.length;
    }
    return USER_CALENDAR_PALETTE[Math.abs(hash) % USER_CALENDAR_PALETTE.length];
  }

  window.openCalendarColorModal = function () {
    const uid = state.user?.id;
    const current = getUserColorScheme(uid);
    const body = `
      <div class="form-grid">
        <p style="font-size:13px; color:var(--text-secondary);">
          Por defecto, cada integrante del equipo recibe un color automático distinto al crearse. Si deseas, elige tu color personal para tus reuniones en el calendario:
        </p>
        <div class="color-swatch-row" style="justify-content:center; padding:12px 0;">
          ${USER_CALENDAR_PALETTE.map((c, idx) => `
            <button type="button"
              class="color-swatch-btn ${c.border === current.border ? 'selected' : ''}"
              style="background:${c.border};"
              title="${c.name}"
              onclick="selectMyCalendarColor(${idx})">
            </button>
          `).join('')}
        </div>
        <div style="text-align:center; font-size:13px;">
          Color activo: <span class="badge" style="background:${current.bg}; color:${current.text}; border:1px solid ${current.border};">${current.name}</span>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-primary" onclick="closeModal()">Listo</button>
        </div>
      </div>
    `;
    openModal('🎨 Mi Color en el Calendario', body);
  };

  window.selectMyCalendarColor = async function (paletteIdx) {
    const uid = state.user?.id;
    if (!uid) return;
    try {
      const customMap = JSON.parse(localStorage.getItem('kinetio_user_cal_colors') || '{}');
      customMap[uid] = paletteIdx;
      localStorage.setItem('kinetio_user_cal_colors', JSON.stringify(customMap));
    } catch {}
    closeModal();
    showToast('Color de calendario actualizado', 'success');
    if (state.activeRoute === 'calendario') {
      await renderOperativoCalendario();
    } else if (state.activeRoute === 'usuarios') {
      await renderOperativoUsuarios();
    }
  };

  // ================= HELPER PARA LLAMAR A LOS AGENTES IA =================
  async function callArmAgent(agent, payload) {
    const resp = await fetch('/api/arm-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agent, payload })
    });
    const data = await resp.json();
    if (!resp.ok) {
      throw new Error(data.error || 'No se pudo conectar con el Agente ARM');
    }
    return data.result;
  }

  // ================= INICIALIZACIÓN =================
  document.addEventListener('DOMContentLoaded', async () => {
    bindAuthForm();
    try {
      const savedEmail = localStorage.getItem('kinetio_remember_email');
      if (savedEmail && document.getElementById('loginEmail')) {
        document.getElementById('loginEmail').value = savedEmail;
      }
    } catch {}
    document.addEventListener('click', (e) => {
      const wrap = document.querySelector('.notif-wrapper');
      const dd = document.getElementById('notifDropdown');
      if (wrap && dd && !wrap.contains(e.target)) {
        dd.classList.add('hidden');
      }
      const uWrap = document.querySelector('.user-menu-wrapper');
      const uDd = document.getElementById('userAccountDropdown');
      if (uWrap && uDd && !uWrap.contains(e.target)) {
        uDd.classList.add('hidden');
      }
    });

    supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setTimeout(() => {
          openMyAccountSettingsModal(true);
        }, 400);
      }
    });

    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await bootstrapApp(session.user);
    } else {
      showAuth();
    }
  });


  window.toggleLoginPasswordVisibility = function () {
    const inp = document.getElementById('loginPassword');
    const btn = document.getElementById('btnTogglePassword');
    if (!inp) return;
    const nextType = inp.type === 'password' ? 'text' : 'password';
    inp.type = nextType;
    if (btn) btn.textContent = nextType === 'text' ? '🙈' : '👁️';
  };

  window.handleForgotPassword = async function () {
    const emailInput = document.getElementById('loginEmail');
    const errBox = document.getElementById('authError');
    const infoBox = document.getElementById('authInfo');
    if (errBox) errBox.classList.add('hidden');
    if (infoBox) infoBox.classList.add('hidden');

    const email = (emailInput?.value || '').trim();
    if (!email) {
      if (errBox) {
        errBox.textContent = 'Escribe primero tu correo electrónico para enviarte el enlace de recuperación.';
        errBox.classList.remove('hidden');
      }
      emailInput?.focus();
      return;
    }

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      });
      if (error) throw error;
      if (infoBox) {
        infoBox.textContent = `Se envió un enlace de recuperación a ${email}. Revisa tu bandeja de entrada o spam.`;
        infoBox.classList.remove('hidden');
      }
      showToast('Enlace de recuperación enviado', 'success');
    } catch (err) {
      if (errBox) {
        errBox.textContent = 'No se pudo enviar el correo de recuperación: ' + err.message;
        errBox.classList.remove('hidden');
      }
    }
  };

  window.handleGoogleLogin = async function () {
    const errBox = document.getElementById('authError');
    if (errBox) errBox.classList.add('hidden');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin
        }
      });
      if (error) throw error;
    } catch (err) {
      if (errBox) {
        errBox.textContent = 'Error al iniciar con Google: ' + err.message;
        errBox.classList.remove('hidden');
      }
    }
  };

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
        const remember = document.getElementById('rememberSession')?.checked;
        try {
          if (remember) localStorage.setItem('kinetio_remember_email', email);
          else localStorage.removeItem('kinetio_remember_email');
        } catch {}
        let loginTargetEmail = email;
        try {
          const resLookup = await fetch('/api/manage-users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'resolve_login_email', login_email: email })
          });
          if (resLookup.ok) {
            const lookupData = await resLookup.json();
            if (lookupData?.resolved_email) {
              loginTargetEmail = lookupData.resolved_email;
            }
          }
        } catch {}
        const { data, error } = await supabase.auth.signInWithPassword({ email: loginTargetEmail, password });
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

    // Pintar el título exacto de la pestaña actual al instante (evita parpadeo de "Resumen Ejecutivo")
    try {
      const earlyHash = parseRouteFromHash().route || sessionStorage.getItem('kinetio_last_route') || 'dashboard';
      applyImmediateRouteTitle(earlyHash);
    } catch {}

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    let authUser = user;
    try {
      const { data: uRes } = await supabase.auth.getUser();
      if (uRes?.user) authUser = uRes.user;
    } catch {}
    state.user = authUser;

    const fallbackName = authUser.user_metadata?.nombre_completo || (authUser.email || 'Usuario').split('@')[0];
    const normalizedRole = (() => {
      const raw = String(profile?.rol || authUser.user_metadata?.rol || 'invitado').toLowerCase().trim();
      if (raw === 'usuario' || raw === 'user' || !raw) return 'invitado';
      return raw;
    })();

    state.profile = {
      ...(profile || {}),
      id: authUser.id,
      email: authUser.email || profile?.email || '',
      nombre_completo: profile?.nombre_completo || fallbackName,
      rol: normalizedRole,
      id_tenant: profile?.id_tenant || authUser.user_metadata?.id_tenant || state.activeTenantId
    };

    state.homeTenantId = state.profile.id_tenant;
    state.activeTenantId = state.profile.id_tenant;
    state.isSuperAdmin = normalizedRole === 'super_admin';
    state.isAuditor = normalizedRole === 'auditor' || normalizedRole === 'auditor_holding' || normalizedRole === 'revisor';

    document.getElementById('userName').textContent = state.profile.nombre_completo;
    document.getElementById('userRole').textContent = state.isAuditor
      ? 'AUDITOR (SOLO LECTURA)'
      : (normalizedRole === 'invitado' ? 'INVITADO (SOLO LECTURA)' : normalizedRole.replace('_', ' '));
    document.getElementById('userAvatar').textContent = state.profile.nombre_completo.charAt(0).toUpperCase();
    const dropMail = document.getElementById('userDropEmail');
    if (dropMail) dropMail.textContent = authUser.email || state.profile.email || '';

    const dualBox = document.getElementById('dualModeBox');
    if (canAccessHoldingView()) {
      dualBox.classList.remove('hidden');
    } else {
      dualBox.classList.add('hidden');
      state.mode = 'operativo';
    }

    await loadTenantContext();

    if (!state.isSuperAdmin && state.tenant) {
      const isSuspended = state.tenant.estado === 'suspendido_temporal';
      const remDays = getTrialDaysRemaining(state.tenant);
      const isTrialExpired = (state.tenant.es_prueba || state.tenant.estado === 'prueba') && remDays === 0;

      if (isSuspended || isTrialExpired) {
        const container = document.getElementById('viewContainer');
        document.getElementById('sidebarNav').innerHTML = '';
        setTopbar('Suscripción en Pausa', state.tenant.nombre_empresa || 'Cuenta Suspendida');
        container.innerHTML = `
          <div class="panel-card" style="max-width:560px; margin:40px auto; text-align:center; padding:32px 24px;">
            <div style="font-size:42px; margin-bottom:12px;">⏸️</div>
            <h2 style="font-size:20px; margin-bottom:8px;">
              ${isSuspended ? 'Acceso Temporalmente Suspendido' : 'Tu Prueba Guiada de 7 Días ha Finalizado'}
            </h2>
            <p style="font-size:14px; color:var(--text-secondary); margin-bottom:20px;">
              ${isSuspended
                ? 'La suscripción de tu empresa presenta un saldo pendiente o pausa administrativa. Regulariza tu plan para reactivar el acceso inmediato de todo tu equipo.'
                : 'Esperamos que hayas comprobado el potencial de Kinetio Core ARM. Activa tu plan comercial (Start S/ 79, Pro S/ 139 o Business S/ 299) para conservar toda tu cartera y continuar operando.'
              }
            </p>
            <div class="toolbar" style="justify-content:center;">
              <a href="https://wa.me/51942135455?text=${encodeURIComponent('Hola Kinetio Studio, necesito activar o reactivar el plan de ' + (state.tenant.nombre_empresa || 'mi empresa') + ' en Kinetio Core.')}" target="_blank" rel="noopener" class="btn-primary" style="text-decoration:none;">
                💬 Activar por WhatsApp
              </a>
              <a href="mailto:soporte@kinetiostudio.com?subject=${encodeURIComponent('Activación / Reactivación Plan — ' + (state.tenant.nombre_empresa || ''))}" class="btn-secondary" style="text-decoration:none;">
                ✉️ Soporte Correo
              </a>
              <button type="button" class="btn-secondary" onclick="logout()">Cerrar Sesión</button>
            </div>
          </div>
        `;
        return;
      }
    }

    await loadUserMentions();

    // Restaurar modo (Operativo / Holding) y pestaña exacta al recargar (F5)
    try {
      const savedMode = sessionStorage.getItem('kinetio_mode');
      if (savedMode === 'holding' && canAccessHoldingView()) {
        state.mode = 'holding';
        document.getElementById('btnModeOperativo')?.classList.remove('active');
        document.getElementById('btnModeHolding')?.classList.add('active');
        const pill = document.getElementById('modeIndicatorPill');
        if (pill) {
          pill.textContent = 'Torre Holding (Super Admin)';
          pill.className = 'mode-pill holding';
        }
      }
    } catch {}

    renderNavigation();

    const fromHash = parseRouteFromHash();
    let initialRoute = fromHash.route;
    let initialParam = fromHash.paramId;

    if (!initialRoute) {
      try {
        initialRoute = sessionStorage.getItem('kinetio_last_route') || 'dashboard';
        initialParam = sessionStorage.getItem('kinetio_last_company_id') || null;
      } catch {
        initialRoute = 'dashboard';
      }
    }
    if (initialRoute === 'ficha' && !initialParam) {
      try { initialParam = sessionStorage.getItem('kinetio_last_company_id') || null; } catch {}
      if (!initialParam) initialRoute = 'clientes';
    }

    await navigateTo(initialRoute || 'dashboard', initialParam);
    startSilentVersionChecker();
  }

  // Escuchar botones Atrás/Adelante del navegador
  window.addEventListener('hashchange', () => {
    if (!state.user) return;
    const { route, paramId } = parseRouteFromHash();
    if (route && (route !== state.activeRoute || (paramId && paramId !== state.selectedCompanyId))) {
      navigateTo(route, paramId);
    }
  });

  // Detector silencioso de nuevas actualizaciones desplegadas en Vercel (costo S/ 0)
  let updateBannerShown = false;
  function startSilentVersionChecker() {
    if (window.__kinetioVersionTimer) return;
    const checkNow = async () => {
      if (updateBannerShown || document.hidden) return;
      try {
        const res = await fetch(`/index.html?vcheck=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const txt = await res.text();
        const m = txt.match(/<meta\s+name=["']kinetio-version["']\s+content=["']([^"']+)["']/i);
        const remoteVer = m ? m[1].trim() : null;
        if (remoteVer && remoteVer !== APP_VERSION) {
          updateBannerShown = true;
          showUpdateAvailableBanner(remoteVer);
        }
      } catch {}
    };
    window.__kinetioVersionTimer = setInterval(checkNow, 5 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkNow();
    });
  }

  function showUpdateAvailableBanner(remoteVer) {
    if (document.getElementById('kinetioUpdateBanner')) return;
    const banner = document.createElement('div');
    banner.id = 'kinetioUpdateBanner';
    banner.style.cssText = 'position:fixed; bottom:20px; left:20px; z-index:90; background:#0F172A; color:#FFFFFF; padding:12px 16px; border-radius:12px; box-shadow:0 12px 28px rgba(15,23,42,0.22); display:flex; align-items:center; gap:12px; font-size:13px; max-width:92vw; border:1px solid #334155;';
    banner.innerHTML = `
      <span>✨ <strong>Nueva actualización (v${escapeHtml(remoteVer)})</strong> disponible.</span>
      <button type="button" onclick="window.location.reload()" style="background:#6B1FB1; color:#FFFFFF; border:none; padding:6px 12px; border-radius:8px; font-weight:700; font-size:12px; cursor:pointer; white-space:nowrap;">Actualizar ahora</button>
      <button type="button" onclick="this.parentElement.remove()" style="background:none; border:none; color:#94A3B8; font-size:16px; cursor:pointer; padding:0 4px;" aria-label="Cerrar">×</button>
    `;
    document.body.appendChild(banner);
  }

  async function loadTenantContext() {
    const tid = state.activeTenantId;
    if (!tid) return;
    const { data: tenant } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', tid)
      .single();

    if (tenant) {
      state.tenant = tenant;
      document.getElementById('activeTenantName').textContent = tenant.nombre_empresa || 'Mi Empresa';
      const dropTen = document.getElementById('userDropTenant');
      if (dropTen) dropTen.textContent = tenant.nombre_empresa || 'Kinetio Core';
    }

    const supBanner = document.getElementById('supportBanner');
    const supLabel = document.getElementById('supportTenantLabel');
    if (state.isSupportView && tenant) {
      supLabel.textContent = tenant.nombre_empresa;
      supBanner.classList.remove('hidden');
    } else {
      supBanner.classList.add('hidden');
    }

    const [{ data: mods }, mergedUsers] = await Promise.all([
      supabase.from('tenant_modules').select('*').eq('id_tenant', tid).maybeSingle(),
      fetchTenantUsersFromServer(tid)
    ]);

    state.modules = mods || {};
    state.users = mergedUsers;
  }

  // ================= SISTEMA DE NOTIFICACIONES Y @MENCIONES =================
  async function loadUserMentions() {
    if (!state.user) return;
    try {
      const { data: mentions } = await supabase
        .from('note_mentions')
        .select('*')
        .eq('id_usuario_mencionado', state.user.id)
        .order('fecha_mencion', { ascending: false })
        .limit(20);

      state.mentions = mentions || [];
      renderNotificationsUI();
    } catch {
      state.mentions = [];
    }
  }

  function renderNotificationsUI() {
    const unread = state.mentions.filter(m => !m.leido);
    const badge = document.getElementById('notifBadgeCount');
    const listBody = document.getElementById('notifListBody');
    if (!badge || !listBody) return;

    if (unread.length > 0) {
      badge.textContent = unread.length;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }

    if (state.mentions.length === 0) {
      listBody.innerHTML = `<div style="padding:18px; text-align:center; font-size:12px; color:var(--text-muted);">Sin menciones ni alertas por ahora. Usa <strong>@nombre</strong> en cualquier nota para etiquetar a tu equipo.</div>`;
      return;
    }

    listBody.innerHTML = state.mentions.map(m => {
      const author = state.users.find(u => u.id === m.id_usuario_mencionador);
      return `
        <div class="notif-item ${!m.leido ? 'unread' : ''}" onclick="openMentionTarget('${m.id}', '${m.id_nota}')">
          <div style="font-weight:700; color:var(--brand-primary); margin-bottom:2px;">
            @${escapeHtml(author?.nombre_completo || 'Equipo')} te mencionó
          </div>
          <div style="color:var(--text-secondary); font-size:11px;">${formatDateTime(m.fecha_mencion)}</div>
        </div>
      `;
    }).join('');
  }

  window.toggleNotifDropdown = async function () {
    const dd = document.getElementById('notifDropdown');
    if (!dd) return;
    dd.classList.toggle('hidden');
    if (!dd.classList.contains('hidden')) {
      await loadUserMentions();
    }
  };

  window.openMentionTarget = async function (mentionId, noteId) {
    document.getElementById('notifDropdown')?.classList.add('hidden');
    try {
      await supabase.from('note_mentions').update({ leido: true }).eq('id', mentionId);
      const { data: note } = await supabase.from('notes').select('id_empresa').eq('id', noteId).maybeSingle();
      await loadUserMentions();
      if (note && note.id_empresa) {
        await navigateTo('ficha', note.id_empresa);
      }
    } catch (err) {
      showToast('No se pudo abrir la mención: ' + err.message, 'error');
    }
  };

  window.markAllMentionsRead = async function () {
    if (!state.user) return;
    try {
      await supabase
        .from('note_mentions')
        .update({ leido: true })
        .eq('id_usuario_mencionado', state.user.id)
        .eq('leido', false);
      await loadUserMentions();
      showToast('Notificaciones marcadas como leídas', 'success');
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  // ================= CONMUTADOR MODO DUAL + MODO SOPORTE TENANT =================
  window.switchWorkspaceMode = async function (newMode, preserveRoute = false) {
    if (!canAccessHoldingView() && newMode === 'holding') return;
    state.mode = newMode;
    try { sessionStorage.setItem('kinetio_mode', newMode); } catch {}

    document.getElementById('btnModeOperativo').classList.toggle('active', newMode === 'operativo');
    document.getElementById('btnModeHolding').classList.toggle('active', newMode === 'holding');

    const pill = document.getElementById('modeIndicatorPill');
    const badge = document.getElementById('workspaceBadge');
    if (newMode === 'holding') {
      pill.textContent = 'Torre Holding (Super Admin)';
      pill.className = 'mode-pill holding';
      badge.textContent = 'Torre de Control';
    } else {
      pill.textContent = state.isSupportView ? 'Modo Soporte Empresa' : 'Modo Operativo';
      pill.className = 'mode-pill operativo';
      badge.textContent = 'CRM / ARM / ERP';
    }

    renderNavigation();
    if (!preserveRoute) await navigateTo('dashboard');
  };

  window.enterSupportTenantView = async function (tenantId) {
    if (!canAccessHoldingView()) return;
    state.activeTenantId = tenantId;
    state.isSupportView = tenantId !== state.homeTenantId;
    await loadTenantContext();
    await switchWorkspaceMode('operativo');
    showToast('Auditando entorno de: ' + (state.tenant?.nombre_empresa || 'Cliente'), 'info');
  };

  window.exitSupportTenantView = async function () {
    state.activeTenantId = state.homeTenantId;
    state.isSupportView = false;
    await loadTenantContext();
    await switchWorkspaceMode('holding');
    showToast('Regresaste a tu Torre Holding', 'success');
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
        { id: 'dashboard', icon: '📈', label: 'Resumen & Forecast' },
        { id: 'agentes_ia', icon: '✨', label: 'Agentes ARM (IA)' },
        { id: 'clientes', icon: '👥', label: 'Clientes & Prospectos' },
        { id: 'pipeline', icon: '🎯', label: 'Pipeline Kanban' },
        { id: 'cotizador', icon: '📄', label: 'Propuestas & Cotizador' },
        { id: 'calendario', icon: '📅', label: 'Calendario Equipo' },
        { id: 'tareas', icon: '✅', label: 'Tareas & Recontactos' },
        { section: 'ADMINISTRACIÓN & AYUDA' },
        { id: 'usuarios', icon: '🛡️', label: 'Equipo & Matriz Roles' },
        { id: 'configuracion', icon: '⚙️', label: 'Rubro & Módulos ERP' },
        { id: 'ayuda', icon: '🎓', label: 'Centro de Ayuda & IA' }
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

  function parseRouteFromHash() {
    const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
    if (!raw) return { route: null, paramId: null };
    const parts = raw.split('/').filter(Boolean);
    return { route: parts[0] || null, paramId: parts[1] || null };
  }

  function getValidRoutesForMode(mode) {
    if (mode === 'holding') return ['dashboard', 'tenants', 'modulos_holding'];
    return ['dashboard', 'agentes_ia', 'clientes', 'ficha', 'pipeline', 'cotizador', 'calendario', 'tareas', 'usuarios', 'configuracion', 'ayuda'];
  }

  window.navigateTo = async function (route, paramId = null) {
    const valid = getValidRoutesForMode(state.mode);
    if (!valid.includes(route)) route = 'dashboard';
    state.activeRoute = route;
    if (paramId) state.selectedCompanyId = paramId;

    const targetHash = (route === 'ficha' && state.selectedCompanyId)
      ? `#/ficha/${state.selectedCompanyId}`
      : `#/${route}`;

    try {
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
      sessionStorage.setItem('kinetio_last_route', route);
      if (state.selectedCompanyId) {
        sessionStorage.setItem('kinetio_last_company_id', state.selectedCompanyId);
      }
    } catch {}
    renderNavigation();
    toggleMobileSidebar(false);
    applyImmediateRouteTitle(route);

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="skeleton-view" aria-busy="true" aria-label="Cargando contenido">
        <div class="skeleton-kpi-grid">
          <div class="skeleton-kpi-card"><div class="skeleton-box" style="height:12px; width:55%;"></div><div class="skeleton-box" style="height:28px; width:72%;"></div><div class="skeleton-box" style="height:10px; width:45%;"></div></div>
          <div class="skeleton-kpi-card"><div class="skeleton-box" style="height:12px; width:50%;"></div><div class="skeleton-box" style="height:28px; width:65%;"></div><div class="skeleton-box" style="height:10px; width:40%;"></div></div>
          <div class="skeleton-kpi-card"><div class="skeleton-box" style="height:12px; width:60%;"></div><div class="skeleton-box" style="height:28px; width:55%;"></div><div class="skeleton-box" style="height:10px; width:48%;"></div></div>
          <div class="skeleton-kpi-card"><div class="skeleton-box" style="height:12px; width:52%;"></div><div class="skeleton-box" style="height:28px; width:60%;"></div><div class="skeleton-box" style="height:10px; width:42%;"></div></div>
        </div>
        <div class="skeleton-panel">
          <div class="skeleton-box" style="height:18px; width:34%;"></div>
          <div class="skeleton-box" style="height:14px; width:100%;"></div>
          <div class="skeleton-box" style="height:14px; width:92%;"></div>
          <div class="skeleton-box" style="height:14px; width:86%;"></div>
        </div>
      </div>
    `;

    if (state.mode === 'holding') {
      if (route === 'dashboard') await renderHoldingDashboard();
      else if (route === 'tenants') await renderHoldingTenants();
      else if (route === 'modulos_holding') await renderHoldingModules();
    } else {
      if (route === 'dashboard') await renderOperativoDashboard();
      else if (route === 'clientes') await renderOperativoClientes();
      else if (route === 'ficha') await renderOperativoFicha360(state.selectedCompanyId);
      else if (route === 'pipeline') await renderOperativoPipeline();
      else if (route === 'cotizador') await renderOperativoCotizador(paramId);
      else if (route === 'calendario') await renderOperativoCalendario();
      else if (route === 'tareas') await renderOperativoTareas();
      else if (route === 'agentes_ia') await renderOperativoAgentesIA();
      else if (route === 'usuarios') await renderOperativoUsuarios();
      else if (route === 'configuracion') await renderOperativoConfig();
      else if (route === 'ayuda') await renderOperativoAyuda();
    }
  };

  const ROUTE_DEFAULT_TITLES = {
    dashboard: ['Resumen Ejecutivo & Forecast', 'Proyección ponderada de cierre, ticket promedio (ARPU) y prioridades IA'],
    agentes_ia: ['Agentes ARM (Inteligencia Autónoma)', 'Tu equipo de especialistas IA con identidad propia operando 24/7'],
    clientes: ['Directorio de Clientes y Prospectos', 'Importación masiva inteligente y gestión centralizada'],
    ficha: ['Ficha 360° del Cliente', 'Cargando historial comercial, contactos y tareas...'],
    pipeline: ['Pipeline Comercial & Forecast Ponderado', 'Arrastra tarjetas entre etapas · Incluye columna de Recontacto Programado'],
    cotizador: ['Propuestas Ejecutivas & Cotizador PDF (10 Modelos)', 'Elige entre 10 plantillas multi-rubro con tu Kit de Marca'],
    calendario: ['Calendario Colaborativo de Equipo', 'Identificación por color de usuario y detección automática de cruces'],
    tareas: ['Tareas & Recontactos Programados', 'Pendientes operativos y alertas de reactivación'],
    usuarios: ['Equipo & Matriz Granular de Roles', 'Alta, edición, activación y baja de colaboradores'],
    configuracion: ['Configuración de Rubro, Contexto IA y Módulos ERP', 'Personaliza tu IA, plantilla de rubro y campos personalizados'],
    ayuda: ['Centro de Ayuda, Onboarding (15 Min) & Soporte IA', 'Guía rápida interactiva y especialista técnico 24/7'],
    tenants: ['Empresas Clientes (Tenants)', 'Alta, edición de planes, límites y acceso directo de soporte'],
    modulos_holding: ['Arquitectura Modular Plug & Play', 'Control de módulos ERP disponibles por empresa cliente']
  };

  function applyImmediateRouteTitle(route) {
    const pair = ROUTE_DEFAULT_TITLES[route];
    if (pair) {
      setTopbar(pair[0], pair[1]);
    }
  }

  function setTopbar(title, subtitle) {
    document.getElementById('viewTitle').textContent = title;
    document.getElementById('viewSubtitle').textContent = subtitle;
  }

  // =========================================================================
  // MODO 1: TORRE DE CONTROL HOLDING (SUPER ADMIN + ENTRAR COMO SOPORTE)
  // =========================================================================
  async function renderHoldingDashboard() {
    setTopbar('Torre de Control — Kinetio Studio (v1.3.5)', 'Supervisión global de empresas clientes, grupos empresariales, pruebas de 7 días y soporte');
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
          <div class="kpi-label">PRUEBAS GUIADAS (7 DÍAS)</div>
          <div class="kpi-value" style="color:var(--warning);">${enPrueba.length}</div>
          <div class="kpi-foot">Seguimiento de conversión comercial</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">VERSIÓN & INFRAESTRUCTURA</div>
          <div class="kpi-value" style="color:var(--success);">v1.3.5</div>
          <div class="kpi-foot">Supabase + Vercel + Gemini IA · Costo S/ 0</div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>Empresas en el Ecosistema Kinetio Core (${state.tenants.length})</h2>
          ${state.isSuperAdmin ? `<button type="button" class="btn-primary btn-sm" onclick="openNewTenantModal()">+ Nueva Empresa Cliente</button>` : `<span class="badge badge-info">👁️ Modo Auditoría (Solo Lectura)</span>`}
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Empresa & Grupo / Holding</th>
                <th>Plan Comercial</th>
                <th>Estado & Vigencia</th>
                <th>Cupo Usuarios</th>
                <th>Ciclo de Vida (Fechas)</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${state.tenants.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:24px;">No hay empresas registradas aún.</td></tr>`
                : state.tenants.map(t => {
                  const meta = getTenantMeta(t.id);
                  const remDays = getTrialDaysRemaining(t);
                  const isFounder = t.id === state.homeTenantId;
                  const stateBadgeClass = t.estado === 'activo'
                    ? 'badge-success'
                    : (t.estado === 'suspendido_temporal' ? 'badge-danger' : 'badge-warning');
                  const stateLabel = t.estado === 'suspendido_temporal'
                    ? '⛔ Suspendido'
                    : (remDays !== null ? `⏳ Prueba (${remDays}d rest.)` : (t.estado || 'activo'));
                  return `
                    <tr>
                      <td>
                        <strong>${escapeHtml(t.nombre_empresa || 'Sin nombre')}</strong>
                        <div style="font-size:12px; color:var(--text-secondary);">
                          ${isFounder ? '⭐ Tenant Fundador (Uso propio sin costo)' : 'Cliente SaaS'}
                          ${meta.grupo ? ` · <span class="badge badge-info" style="font-size:10px; padding:1px 7px;">🏢 Grupo: ${escapeHtml(meta.grupo)}</span>` : ''}
                        </div>
                      </td>
                      <td><span class="badge badge-purple">${PLAN_LABELS[t.plan] || t.plan || 'Start'}</span></td>
                      <td><span class="badge ${stateBadgeClass}">${stateLabel}</span></td>
                      <td>${t.limite_usuarios >= 999 ? 'Ilimitados' : (t.limite_usuarios || 3) + ' usuarios'}</td>
                      <td style="font-size:12px; color:var(--text-secondary);">
                        <div><strong>Alta:</strong> ${formatDate(t.fecha_creacion)}</div>
                        ${meta.renovacion ? `<div><strong>Renovación:</strong> ${formatDate(meta.renovacion)}</div>` : ''}
                      </td>
                      <td>
                        <div class="toolbar">
                          <button type="button" class="btn-secondary btn-sm" onclick="enterSupportTenantView('${t.id}')">👁️ Entrar como Soporte</button>
                          ${state.isSuperAdmin ? `<button type="button" class="btn-secondary btn-sm" onclick="openEditTenantModal('${t.id}')">Gestionar</button>` : ``}
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.setSimDisplayMode = function (mode, baseArpu, bruto) {
    state.simMode = mode;
    const bSimple = document.getElementById('btnSimSimple');
    const bEjec = document.getElementById('btnSimEjec');
    if (bSimple) {
      bSimple.style.background = mode === 'simple' ? 'var(--brand-primary)' : '#fff';
      bSimple.style.color = mode === 'simple' ? '#fff' : 'var(--text-primary)';
    }
    if (bEjec) {
      bEjec.style.background = mode === 'ejecutivo' ? 'var(--brand-primary)' : '#fff';
      bEjec.style.color = mode === 'ejecutivo' ? '#fff' : 'var(--text-primary)';
    }
    const arpuLbl = document.getElementById('simArpuLabel');
    const s1Title = document.getElementById('simSlider1Title');
    const s2Title = document.getElementById('simSlider2Title');
    if (arpuLbl) arpuLbl.textContent = mode === 'simple' ? 'Venta Promedio: S/' : 'ARPU Base: S/';
    if (s1Title) s1Title.textContent = mode === 'simple' ? 'Clientes Nuevos por Mes:' : 'Cierres Extra Esperados por Mes:';
    if (s2Title) s2Title.textContent = mode === 'simple' ? 'Cotizaciones Rescatadas con Seguimiento:' : 'Aceleración de Cartera Actual:';
    window.recalcRoiSimulator(baseArpu, bruto);
  };

  window.recalcRoiSimulator = function (baseArpuParam, currentPipelineBruto) {
    const rawArpu = document.getElementById('simArpuInput')?.value;
    const parsedArpu = parseFloat(rawArpu);
    const baseArpu = !isNaN(parsedArpu) ? Math.max(0, parsedArpu) : (Number(baseArpuParam) || 139);
    const extraDeals = parseInt(document.getElementById('simExtraDeals')?.value ?? '3', 10);
    const boostPct = parseInt(document.getElementById('simConvBoost')?.value ?? '15', 10);
    const lbl1 = document.getElementById('simExtraDealsVal');
    const lbl2 = document.getElementById('simConvBoostVal');
    const box = document.getElementById('simResultBox');
    if (!box) return;
    if (lbl1) lbl1.textContent = `+${extraDeals} clientes/mes`;
    if (lbl2) lbl2.textContent = state.simMode === 'simple' ? `+${boostPct}% cotizaciones` : `+${boostPct}% conversión`;

    const hasRealPipeline = Number(currentPipelineBruto) > 0;
    const effectivePipeline = hasRealPipeline ? Number(currentPipelineBruto) : (10 * baseArpu);
    const extraMonthly = extraDeals * baseArpu;
    const pipelineLift = Math.round(effectivePipeline * (boostPct / 100));
    const total90Days = (extraMonthly * 3) + pipelineLift;
    const usdApprox = total90Days > 0 ? Math.ceil(total90Days / 3.5) : 0;

    const headlineLabel = state.simMode === 'simple'
      ? 'Ventas Extra Estimadas en 3 Meses (90 Días)'
      : 'Ingreso Adicional Proyectado (90 Días)';

    const sourceNote = hasRealPipeline
      ? `de tus cotizaciones abiertas (S/ ${effectivePipeline.toLocaleString('es-PE')}).`
      : `sobre cartera base de referencia (S/ ${effectivePipeline.toLocaleString('es-PE')}).`;

    box.innerHTML = `
      <div style="font-size:11px; font-weight:700; color:var(--brand-primary); text-transform:uppercase; letter-spacing:0.05em;">${headlineLabel}</div>
      <div style="font-size:28px; font-weight:800; color:var(--text-primary); margin:4px 0;">+ S/ ${total90Days.toLocaleString('es-PE')} <span style="font-size:14px; font-weight:600; color:var(--text-secondary);">($ ${usdApprox.toLocaleString('en-US')} USD)</span></div>
      <div style="font-size:12.5px; color:var(--text-secondary);">
        Incluye <strong>S/ ${(extraMonthly * 3).toLocaleString('es-PE')}</strong> por clientes nuevos + <strong>S/ ${pipelineLift.toLocaleString('es-PE')}</strong> ${sourceNote}
      </div>
    `;
  };

  async function renderHoldingTenants() {
    await renderHoldingDashboard();
    setTopbar('Empresas Clientes (Tenants)', 'Alta, edición de planes, límites y acceso directo de soporte');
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

      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h2>3. Flujos Automáticos Kinetio (Reglas sin Código)</h2>
            <span style="font-size:12px; color:var(--text-secondary);">Automatiza tareas y alertas comerciales cuando tus oportunidades avanzan de etapa</span>
          </div>
          <span class="badge badge-purple">No-Code Activo</span>
        </div>
        <div class="panel-body" style="display:flex; flex-direction:column; gap:10px;">
          ${getKinetioAutoFlows(state.activeTenantId).map(fl => `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; padding:14px; border:1px solid var(--border-color); border-radius:10px; background:${fl.enabled ? '#FAF5FF' : 'var(--bg-page)'};">
              <div>
                <strong style="font-size:14px; color:var(--text-primary);">${escapeHtml(fl.name)}</strong>
                <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">
                  <strong>Si:</strong> ${escapeHtml(fl.triggerLabel)} → <strong>Entonces:</strong> ${escapeHtml(fl.actionLabel)}
                </div>
              </div>
              <button type="button" class="${fl.enabled ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="toggleKinetioAutoFlow('${fl.id}')">
                ${fl.enabled ? '✓ Flujo Activo' : 'Activar Flujo'}
              </button>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'formCompanyAiContext') {
      e.preventDefault();
      saveCompanyAiContext(state.activeTenantId, {
        oferta: document.getElementById('aiCtxOferta')?.value.trim() || '',
        precios_planes: document.getElementById('aiCtxPrecios')?.value.trim() || '',
        diferencial: document.getElementById('aiCtxDiferencial')?.value.trim() || '',
        tono: 'Cercano, ejecutivo y orientado a ayudar'
      });
      showToast('Perfil comercial guardado: tus especialistas IA ya usan esta información', 'success');
    }
  });

  window.toggleKinetioAutoFlow = async function (flowId) {
    const flows = getKinetioAutoFlows(state.activeTenantId);
    const target = flows.find(f => f.id === flowId);
    if (target) {
      target.enabled = !target.enabled;
      saveKinetioAutoFlows(state.activeTenantId, flows);
      showToast(target.enabled ? `Flujo "${target.name}" activado` : `Flujo "${target.name}" pausado`, 'success');
      await renderOperativoConfig();
    }
  };

  window.openNewTenantModal = function () {
    const body = `
      <form id="formCreateTenant" class="form-grid">
        <div class="form-row-2">
          <div class="field-group">
            <label>Nombre de la Empresa Cliente *</label>
            <input type="text" id="newTenantName" required placeholder="Ej. Inversiones Lima SAC" />
          </div>
          <div class="field-group">
            <label>Grupo Empresarial / Holding (Opcional)</label>
            <input type="text" id="newTenantGroup" placeholder="Ej. Grupo Andino / Multi-País" />
          </div>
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
              <option value="basico">Plan Start — S/ 79 ($23) · 3 usuarios</option>
              <option value="pro" selected>Plan Pro — S/ 139 ($40) · 10 usuarios</option>
              <option value="enterprise">Plan Business / Corp — S/ 299 ($86) · 50+ usuarios</option>
            </select>
          </div>
          <div class="field-group">
            <label>Estado Inicial</label>
            <select id="newTenantEstado">
              <option value="prueba" selected>⏳ Prueba Guiada (7 días)</option>
              <option value="activo">✓ Activo (Suscripción pagada)</option>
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
      const grupo = document.getElementById('newTenantGroup').value.trim();
      const plan = document.getElementById('newTenantPlan').value;
      const estado = document.getElementById('newTenantEstado').value;
      const limites = { basico: 3, pro: 10, enterprise: 999 };
      const storage = { basico: 5368709120, pro: 26843545600, enterprise: 107374182400 };
      const nextMonthIso = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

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
            dias_prueba: 7
          }])
          .select()
          .single();

        if (error) throw error;
        if (newTenant) {
          await supabase.from('tenant_modules').insert([{ id_tenant: newTenant.id, modulo_inventario: false }]);
          saveTenantMeta(newTenant.id, {
            grupo,
            renovacion: estado === 'activo' ? nextMonthIso : '',
            logEvent: `Empresa creada en plan ${plan.toUpperCase()} (${estado})`
          });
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
    const meta = getTenantMeta(tenantId);
    const isFounder = tenantId === state.homeTenantId;
    const histList = Array.isArray(meta.historial) ? meta.historial : [];

    const body = `
      <form id="formEditTenant" class="form-grid">
        <div class="form-row-2">
          <div class="field-group">
            <label>Nombre de la Empresa</label>
            <input type="text" id="editTenantName" value="${escapeHtml(t.nombre_empresa || '')}" required />
          </div>
          <div class="field-group">
            <label>Grupo Empresarial / Holding</label>
            <input type="text" id="editTenantGroup" value="${escapeHtml(meta.grupo || '')}" placeholder="Ej. Grupo Reyes" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Plan Comercial</label>
            <select id="editTenantPlan">
              <option value="basico" ${t.plan === 'basico' ? 'selected' : ''}>Plan Start (S/ 79 · $23)</option>
              <option value="pro" ${t.plan === 'pro' ? 'selected' : ''}>Plan Pro (S/ 139 · $40)</option>
              <option value="enterprise" ${t.plan === 'enterprise' ? 'selected' : ''}>Plan Business / Corp (S/ 299 · $86)</option>
            </select>
          </div>
          <div class="field-group">
            <label>Estado de Suscripción</label>
            <select id="editTenantEstado">
              <option value="activo" ${t.estado === 'activo' ? 'selected' : ''}>✓ Activo (Al día)</option>
              <option value="prueba" ${t.estado === 'prueba' ? 'selected' : ''}>⏳ En Prueba (7 días)</option>
              <option value="suspendido_temporal" ${t.estado === 'suspendido_temporal' ? 'selected' : ''}>⛔ Suspendido (Bloquea acceso)</option>
            </select>
          </div>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Fecha de Alta</label>
            <input type="text" value="${formatDate(t.fecha_creacion)}" disabled style="background:var(--bg-subtle);" />
          </div>
          <div class="field-group">
            <label>Próxima Renovación / Corte</label>
            <input type="date" id="editTenantRenovacion" value="${escapeHtml(meta.renovacion || '')}" />
          </div>
        </div>

        ${histList.length > 0 ? `
          <div style="background:var(--bg-subtle); padding:10px 12px; border-radius:8px; font-size:12px;">
            <strong style="display:block; margin-bottom:4px;">Histórico de Movimientos:</strong>
            ${histList.slice(0, 4).map(h => `<div>• ${formatDate(h.fecha)}: ${escapeHtml(h.evento)}</div>`).join('')}
          </div>
        ` : ''}

        <div class="modal-actions" style="justify-content:space-between; flex-wrap:wrap;">
          ${!isFounder
            ? `<button type="button" class="btn-danger btn-sm" onclick="confirmDeleteTenant('${t.id}', '${escapeHtml(t.nombre_empresa || '')}')">🗑️ Dar de Baja / Eliminar Empresa</button>`
            : `<span style="font-size:11px; color:var(--text-muted);">⭐ Tenant Fundador protegido</span>`
          }
          <div class="toolbar">
            <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
            <button type="submit" class="btn-primary">Guardar Cambios</button>
          </div>
        </div>
      </form>
    `;
    openModal('Gestionar Empresa: ' + (t.nombre_empresa || ''), body);

    document.getElementById('formEditTenant').addEventListener('submit', async (e) => {
      e.preventDefault();
      const plan = document.getElementById('editTenantPlan').value;
      const newEstado = document.getElementById('editTenantEstado').value;
      const newGrupo = document.getElementById('editTenantGroup').value.trim();
      const newRenov = document.getElementById('editTenantRenovacion').value;
      const limites = { basico: 3, pro: 10, enterprise: 999 };
      try {
        const { error } = await supabase
          .from('tenants')
          .update({
            nombre_empresa: document.getElementById('editTenantName').value.trim(),
            plan: plan,
            estado: newEstado,
            estado_pago: newEstado === 'activo' ? 'al_dia' : 'pendiente',
            es_prueba: newEstado === 'prueba',
            limite_usuarios: limites[plan] || 3
          })
          .eq('id', tenantId);
        if (error) throw error;

        saveTenantMeta(tenantId, {
          grupo: newGrupo,
          renovacion: newRenov,
          logEvent: `Actualizado a plan ${plan.toUpperCase()} · estado: ${newEstado}`
        });

        closeModal();
        showToast('Empresa actualizada correctamente', 'success');
        await renderHoldingDashboard();
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
    });
  };

  window.confirmDeleteTenant = async function (tenantId, tenantName) {
    const typed = prompt(`⚠️ ACCIÓN IRREVERSIBLE: Esto eliminará la empresa "${tenantName}", sus usuarios, clientes e historial.\n\nEscribe el nombre exacto de la empresa (${tenantName}) para confirmar la baja definitiva:`);
    if (typed === null) return;
    if (typed.trim().toLowerCase() !== tenantName.trim().toLowerCase()) {
      showToast('El nombre ingresado no coincide. Baja cancelada.', 'error');
      return;
    }

    try {
      const resp = await fetch('/api/manage-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete_tenant', id_tenant: tenantId })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'No se pudo eliminar la empresa');

      closeModal();
      showToast(`Empresa "${tenantName}" dada de baja y eliminada`, 'success');
      await renderHoldingDashboard();
    } catch (err) {
      showToast('Error al eliminar empresa: ' + err.message, 'error');
    }
  };

  // =========================================================================
  // CÁLCULO DE MÉTRICAS COMERCIALES (FORECAST PONDERADO, ARPU, ROTTING DEALS)
  // =========================================================================
  function getDaysInactive(company) {
    const refDate = company.fecha_actualizacion || company.fecha_creacion;
    if (!refDate) return 0;
    const diffMs = Date.now() - new Date(refDate).getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  }

  function computeCommercialMetrics(companiesList) {
    const activeDeals = companiesList.filter(c => c.etapa_pipeline !== 'perdido');
    const bruto = activeDeals.reduce((s, c) => s + (Number(c.valor_estimado) || 0), 0);

    const forecastPonderado = activeDeals.reduce((s, c) => {
      const st = PIPELINE_STAGES.find(x => x.id === c.etapa_pipeline);
      const prob = st ? st.prob : 0.1;
      return s + (Number(c.valor_estimado) || 0) * prob;
    }, 0);

    const ganados = companiesList.filter(c => c.etapa_pipeline === 'ganado');
    const valorGanado = ganados.reduce((s, c) => s + (Number(c.valor_estimado) || 0), 0);
    const arpu = ganados.length > 0 ? (valorGanado / ganados.length) : 0;

    // Excluir 'ganado', 'perdido' y 'recontacto' (pausa programada) de las alertas rojas de trato estancado
    const estancados = companiesList.filter(c => {
      if (c.etapa_pipeline === 'ganado' || c.etapa_pipeline === 'perdido' || c.etapa_pipeline === 'recontacto') return false;
      return getDaysInactive(c) >= 5;
    });

    const enRecontacto = companiesList.filter(c => c.etapa_pipeline === 'recontacto');

    return { bruto, forecastPonderado, ganados, valorGanado, arpu, estancados, enRecontacto };
  }

  // =========================================================================
  // HITO 7: TERMÓMETRO DE CIERRE, FLUJOS AUTOMÁTICOS Y CATÁLOGO RÁPIDO
  // =========================================================================
  const DEFAULT_AUTO_FLOWS = [
    {
      id: 'flow_cotizacion_48h',
      name: 'Seguimiento Automático de Cotización (48h)',
      triggerLabel: 'Cuando una oportunidad pasa a "Cotización"',
      actionLabel: 'Crea tarea automática de llamada de seguimiento en 48 horas',
      enabled: true
    },
    {
      id: 'flow_negociacion_vip',
      name: 'Alerta de Cierre Prioritario (> S/ 200)',
      triggerLabel: 'Cuando una oportunidad ≥ S/ 200 entra a "Negociación"',
      actionLabel: 'Registra alerta de cierre prioritario y tarea en 24 horas',
      enabled: true
    },
    {
      id: 'flow_ganado_postventa',
      name: 'Activación Automática de Entrega / Postventa',
      triggerLabel: 'Cuando una oportunidad pasa a "Ganado"',
      actionLabel: 'Crea checklist de Onboarding y activa seguimiento Postventa',
      enabled: true
    }
  ];

  function getKinetioAutoFlows(tenantId) {
    try {
      const saved = JSON.parse(localStorage.getItem(`kinetio_autoflows_${tenantId}`) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return DEFAULT_AUTO_FLOWS.map(f => ({ ...f }));
  }

  function saveKinetioAutoFlows(tenantId, flows) {
    try {
      localStorage.setItem(`kinetio_autoflows_${tenantId}`, JSON.stringify(flows));
    } catch {}
  }

  async function executeAutoFlowOnStageChange(companyId, companyName, newStage, valor = 0) {
    const flows = getKinetioAutoFlows(state.activeTenantId);
    const activeMap = Object.fromEntries(flows.map(f => [f.id, f.enabled]));

    try {
      if (newStage === 'cotizacion_enviada' && activeMap.flow_cotizacion_48h) {
        const due48 = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        await supabase.from('notes').insert([{
          id_tenant: state.activeTenantId,
          id_empresa: companyId,
          contenido: `[Flujo Automático] Seguimiento de cotización enviada a ${companyName}`,
          tipo: 'tarea',
          es_tarea: true,
          fecha_vencimiento: due48,
          estado_tarea: 'pendiente',
          id_usuario_autor: state.user.id
        }]);
        showToast('⚡ Flujo Automático: Tarea de seguimiento a 48h creada', 'info');
      } else if (newStage === 'negociacion' && Number(valor) >= 200 && activeMap.flow_negociacion_vip) {
        const due24 = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
        await supabase.from('notes').insert([{
          id_tenant: state.activeTenantId,
          id_empresa: companyId,
          contenido: `[Flujo Automático · Cierre Prioritario] Confirmar aprobación final y fecha de firma con ${companyName}`,
          tipo: 'tarea',
          es_tarea: true,
          fecha_vencimiento: due24,
          estado_tarea: 'pendiente',
          id_usuario_autor: state.user.id
        }]);
        showToast('⚡ Flujo Automático: Alerta de cierre prioritario activada', 'info');
      } else if (newStage === 'ganado' && activeMap.flow_ganado_postventa) {
        const due24 = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
        await supabase.from('notes').insert([{
          id_tenant: state.activeTenantId,
          id_empresa: companyId,
          contenido: `[Flujo Automático · Postventa] Iniciar Onboarding y entrega de servicio para ${companyName}`,
          tipo: 'tarea',
          es_tarea: true,
          fecha_vencimiento: due24,
          estado_tarea: 'pendiente',
          id_usuario_autor: state.user.id
        }]);
        showToast('⚡ Flujo Automático: Checklist de Onboarding Postventa activado', 'info');
      }
    } catch {}
  }

  function computeDealThermometer(company, contactCount = 0, notesList = []) {
    const stage = company.etapa_pipeline || 'prospecto';
    if (stage === 'ganado') {
      return {
        score: 100,
        tierClass: 'thermo-high',
        icon: '🟢',
        label: '100 pts · Cerrado',
        friction: 'Cuenta ganada activa.',
        nextStep: 'Verificar checklist de entrega y programar revisión de satisfacción a 7 días.'
      };
    }
    if (stage === 'perdido') {
      return {
        score: 0,
        tierClass: 'thermo-low',
        icon: '⚪',
        label: '0 pts · Perdido',
        friction: 'Oportunidad cerrada sin venta.',
        nextStep: 'Registrar motivo de pérdida para futuras campañas de reactivación.'
      };
    }

    let score = 20;
    const stageBonus = {
      prospecto: 10,
      contactado: 20,
      reunion_agendada: 35,
      cotizacion_enviada: 48,
      negociacion: 60,
      recontacto: 18
    };
    score += stageBonus[stage] || 10;

    if (company.ruc_dni && /^[0-9]{8}$|^[0-9]{11}$/.test(String(company.ruc_dni).trim())) score += 8;
    if (Number(company.valor_estimado) > 0) score += 7;
    if (contactCount > 0) score += 10;
    if (notesList.length > 0) score += 8;

    const daysIdle = getDaysInactive(company);
    if (stage !== 'recontacto') {
      if (daysIdle >= 7) score -= 22;
      else if (daysIdle >= 5) score -= 14;
      else if (daysIdle <= 2) score += 5;
    }

    score = Math.max(8, Math.min(98, score));

    let tierClass = 'thermo-mid';
    let icon = '🟡';
    if (score >= 70) { tierClass = 'thermo-high'; icon = '🟢'; }
    else if (score < 45) { tierClass = 'thermo-low'; icon = '🔴'; }

    let friction = 'Avance saludable en el embudo.';
    let nextStep = 'Confirmar reunión de cierre con el tomador de decisión.';

    if (stage === 'recontacto') {
      friction = 'En pausa programada por fecha futura acordada.';
      nextStep = 'Revisar fecha de recontacto y preparar mensaje de reactivación con contexto.';
    } else if (daysIdle >= 5) {
      friction = `Lleva ${daysIdle} días sin actividad registrada (riesgo de enfriamiento).`;
      nextStep = 'Enviar seguimiento breve por WhatsApp hoy para reactivar conversación.';
    } else if (contactCount === 0 && notesList.length === 0) {
      friction = 'Falta registrar contacto directo o primera llamada.';
      nextStep = 'Registrar teléfono/WhatsApp del decisor y agendar llamada de calificación.';
    } else if (stage === 'prospecto' || stage === 'contactado') {
      friction = 'Falta agendar reunión de diagnóstico o envío de propuesta.';
      nextStep = 'Agendar videollamada o visita de 15 min para presentar solución.';
    } else if (stage === 'cotizacion_enviada') {
      friction = 'Propuesta enviada pendiente de validación económica.';
      nextStep = 'Llamar para confirmar recepción de cotización y resolver dudas de IGV/plazos.';
    } else if (stage === 'negociacion') {
      friction = 'En recta final de aprobación.';
      nextStep = 'Cerrar fecha de inicio y enviar datos de suscripción/facturación.';
    }

    return {
      score,
      tierClass,
      icon,
      label: `${score} pts`,
      friction,
      nextStep
    };
  }

  function filterCompaniesByRole(list) {
    const role = getEffectiveRole();
    if (role === 'postventa') {
      return list.filter(c => c.etapa_pipeline === 'ganado' || c.estado === 'activo');
    }
    return list;
  }

  // =========================================================================
  // PROGRAMADOR DE RECONTACTO (ETAPA EN PAUSA CON FECHA FUTURA Y CONTEXTO)
  // =========================================================================
  window.openRecontactoModal = function (companyId, companyName, originView = 'ficha') {
    const d30 = new Date();
    d30.setDate(d30.getDate() + 30);
    const defaultDateStr = d30.toISOString().slice(0, 10) + 'T10:00';

    const body = `
      <form id="formRecontacto" class="form-grid">
        <div style="background:#F0FDFA; border:1px solid #99F6E4; color:#0F766E; padding:12px 14px; border-radius:8px; font-size:13px;">
          ⏸️ <strong>Pausar y Programar Recontacto:</strong> La oportunidad saldrá de las alertas diarias de estancamiento y el sistema te recordará retomar contacto en la fecha elegida con todo su historial previo.
        </div>

        <div class="field-group">
          <label>Atajos Rápidos de Fecha</label>
          <div class="toolbar">
            <button type="button" class="btn-secondary btn-sm" onclick="setRecontactoDays(15)">+15 días</button>
            <button type="button" class="btn-secondary btn-sm" onclick="setRecontactoDays(30)">+1 mes</button>
            <button type="button" class="btn-secondary btn-sm" onclick="setRecontactoDays(90)">+3 meses</button>
            <button type="button" class="btn-secondary btn-sm" onclick="setRecontactoJan2027()">Ene 2027</button>
          </div>
        </div>

        <div class="field-group">
          <label>Fecha y Hora para Volver a Contactar *</label>
          <input type="datetime-local" id="rcFecha" value="${defaultDateStr}" required />
        </div>

        <div class="field-group">
          <label>Motivo de Pausa / Qué retomar al llamar *</label>
          <textarea id="rcMotivo" rows="3" required placeholder="Ej. Cliente interesado en Plan Pro, pero evaluará presupuesto en Enero 2027 tras cierre contable. Retomar propuesta de S/ 139."></textarea>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal(); ${originView === 'ficha' ? `renderOperativoFicha360('${companyId}')` : `renderOperativoPipeline()`}">Cancelar</button>
          <button type="submit" class="btn-primary">⏸️ Programar Recontacto</button>
        </div>
      </form>
    `;

    openModal('Programar Recontacto — ' + companyName, body);

    document.getElementById('formRecontacto').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fechaVal = document.getElementById('rcFecha').value;
      const motivo = document.getElementById('rcMotivo').value.trim();
      const targetIso = new Date(fechaVal).toISOString();

      try {
        const { error: upErr } = await supabase
          .from('companies')
          .update({
            etapa_pipeline: 'recontacto',
            estado: 'prospecto',
            fecha_actualizacion: new Date().toISOString()
          })
          .eq('id', companyId);

        if (upErr) throw upErr;

        // Registrar tarea futura vinculada + nota en historial
        await supabase.from('notes').insert([{
          id_tenant: state.activeTenantId,
          id_empresa: companyId,
          contenido: `[RECONTACTO PROGRAMADO] ${motivo}`,
          tipo: 'tarea',
          es_tarea: true,
          fecha_vencimiento: targetIso,
          estado_tarea: 'pendiente',
          id_usuario_autor: state.user.id
        }]);

        closeModal();
        showToast('Recontacto programado para ' + formatDate(targetIso), 'success');
        if (originView === 'ficha') await renderOperativoFicha360(companyId);
        else await renderOperativoPipeline();
      } catch (err) {
        showToast('Error al programar recontacto: ' + err.message, 'error');
      }
    });
  };

  window.setRecontactoDays = function (days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const inp = document.getElementById('rcFecha');
    if (inp) inp.value = d.toISOString().slice(0, 10) + 'T10:00';
  };

  window.setRecontactoJan2027 = function () {
    const inp = document.getElementById('rcFecha');
    if (inp) inp.value = '2027-01-15T10:00';
  };

  // =========================================================================
  // MODO 2: CRM OPERATIVO — RESUMEN EJECUTIVO, FORECAST, ARPU & RECONTACTOS
  // =========================================================================
  async function renderOperativoDashboard() {
    setTopbar(
      'Resumen Ejecutivo & Forecast — ' + (state.tenant?.nombre_empresa || 'Mi Empresa'),
      'Proyección ponderada de cierre, ticket promedio (ARPU), alertas de recontacto y prioridades IA'
    );

    const tenantId = state.activeTenantId;
    const [{ data: companies }, { data: events }, { data: tasks }] = await Promise.all([
      supabase.from('companies').select('*').eq('id_tenant', tenantId).order('fecha_creacion', { ascending: false }),
      supabase.from('events').select('*').eq('id_tenant', tenantId).eq('estado', 'programado').order('fecha_inicio', { ascending: true }),
      supabase.from('notes').select('*').eq('id_tenant', tenantId).eq('es_tarea', true).order('fecha_vencimiento', { ascending: true })
    ]);

    state.companies = filterCompaniesByRole(companies || []);
    state.events = events || [];
    state.tasks = tasks || [];

    const pendingTasks = state.tasks.filter(t => t.estado_tarea === 'pendiente');
    const metrics = computeCommercialMetrics(state.companies);
    const perms = getRolePerms();

    // Detectar recontactos pendientes (tareas con [RECONTACTO PROGRAMADO] pendientes)
    const recontactAlerts = pendingTasks.filter(t => (t.contenido || '').includes('[RECONTACTO PROGRAMADO]'));

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">FORECAST PONDERADO (CIERRE REAL)</div>
          <div class="kpi-value" style="color:var(--brand-primary);">S/ ${metrics.forecastPonderado.toFixed(2)}</div>
          <div class="kpi-foot">De S/ ${metrics.bruto.toFixed(2)} en cartera bruta</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">VENTAS GANADAS & ARPU</div>
          <div class="kpi-value" style="color:var(--success);">S/ ${metrics.valorGanado.toFixed(2)}</div>
          <div class="kpi-foot">${metrics.ganados.length} ganados · ARPU: <strong>S/ ${metrics.arpu.toFixed(0)}</strong></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">EN RECONTACTO / EN PAUSA</div>
          <div class="kpi-value" style="color:#0D9488;">${metrics.enRecontacto.length}</div>
          <div class="kpi-foot">${recontactAlerts.length} recordatorios programados</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">ALERTA TRATOS ESTANCADOS</div>
          <div class="kpi-value" style="color:${metrics.estancados.length > 0 ? 'var(--danger)' : 'var(--text-primary)'};">${metrics.estancados.length}</div>
          <div class="kpi-foot">Más de 5 días sin actividad activa</div>
        </div>
      </div>

      <!-- HITO 8: PULSO DE COBRANZA, ATRIBUCIÓN DE ORIGEN Y RESUMEN WHATSAPP -->
      ${(() => {
        const porCobrarList = metrics.ganados.filter(c => getCompanyCobroStatus(c.id) === 'por_cobrar');
        const montoPorCobrar = porCobrarList.reduce((s, c) => s + (Number(c.valor_estimado) || 0), 0);
        const convRate = state.companies.length > 0 ? Math.round((metrics.ganados.length / state.companies.length) * 100) : 0;

        // Atribución de origen
        const originCounts = {};
        state.companies.forEach(c => {
          const orig = c.origen || 'Directo';
          if (!originCounts[orig]) originCounts[orig] = { total: 0, ganados: 0, monto: 0 };
          originCounts[orig].total++;
          if (c.etapa_pipeline === 'ganado') {
            originCounts[orig].ganados++;
            originCounts[orig].monto += (Number(c.valor_estimado) || 0);
          }
        });
        const originEntries = Object.entries(originCounts).sort((a, b) => b[1].total - a[1].total);

        // Alertas de recompra predictiva en clientes ganados
        const recompraAlerts = metrics.ganados.filter(c => {
          const rc = getCompanyRecompraConfig(c.id);
          if (!rc.frecuencia_dias || rc.frecuencia_dias <= 0) return false;
          return getDaysInactive(c) >= rc.frecuencia_dias;
        });

        return `
          <div class="panel-card">
            <div class="panel-header">
              <div>
                <h2>⚡ Pulso Comercial del Día, Cobranza y Origen de Ventas</h2>
                <span style="font-size:12px; color:var(--text-secondary);">Conversión global: <strong>${convRate}%</strong> · Por cobrar: <strong style="color:${montoPorCobrar > 0 ? 'var(--warning)' : 'var(--success)'};">S/ ${montoPorCobrar.toFixed(2)}</strong> (${porCobrarList.length} cuentas)</span>
              </div>
              <button type="button" class="btn-success-soft btn-sm" onclick="copyDailyWhatsAppExecutiveSummary()">📲 Copiar Resumen del Día (WhatsApp)</button>
            </div>
            <div class="panel-body">
              <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center;">
                <span style="font-size:12px; font-weight:700; color:var(--text-secondary);">De dónde vienen tus clientes:</span>
                ${originEntries.length === 0
                  ? `<span style="font-size:12px; color:var(--text-muted);">Registra tus primeros clientes para ver la atribución por canal.</span>`
                  : originEntries.map(([orig, info]) => `
                    <span class="badge badge-neutral" style="padding:5px 12px;">
                      <strong>${escapeHtml(orig)}:</strong>&nbsp;${info.total} leads · ${info.ganados} cierres (S/ ${info.monto.toFixed(0)})
                    </span>
                  `).join('')
                }
              </div>
            </div>
          </div>

          ${recompraAlerts.length > 0 ? `
            <div class="panel-card" style="border-color:#FDE68A;">
              <div class="panel-header" style="background:#FFFBEB;">
                <h2 style="color:#B45309;">🔄 Alertas de Recompra Predictiva (${recompraAlerts.length})</h2>
                <span style="font-size:12px; color:#B45309;">Clientes habituales que superaron su ciclo normal de pedido</span>
              </div>
              <div class="table-responsive">
                <table>
                  <thead>
                    <tr>
                      <th>Cliente</th>
                      <th>Ciclo Habitual</th>
                      <th>Pedido / Servicio Frecuente</th>
                      <th>Acción ("Tú apruebas")</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${recompraAlerts.map(c => {
                      const rc = getCompanyRecompraConfig(c.id);
                      const days = getDaysInactive(c);
                      return `
                        <tr>
                          <td><strong style="cursor:pointer; color:var(--brand-primary);" onclick="navigateTo('ficha', '${c.id}')">${escapeHtml(c.nombre_fantasia || c.razon_social)}</strong></td>
                          <td><span class="badge badge-warning">Cada ${rc.frecuencia_dias}d · Lleva ${days}d</span></td>
                          <td style="font-size:13px;">${escapeHtml(rc.pedido_habitual || 'Servicio / pedido regular')}</td>
                          <td>
                            <button type="button" class="btn-primary btn-sm" onclick="navigateTo('ficha', '${c.id}')">💬 Aprobar y Recordar</button>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          ` : ''}
        `;
      })()}

      ${recontactAlerts.length > 0 ? `
        <div class="panel-card" style="border-color:#99F6E4;">
          <div class="panel-header" style="background:#F0FDFA;">
            <h2 style="color:#0F766E;">⏸️ Agenda de Recontactos Programados (${recontactAlerts.length})</h2>
            <span style="font-size:12px; color:#0F766E;">Prospectos que pidieron retomar contacto en fecha futura</span>
          </div>
          <div class="table-responsive">
            <table>
              <thead>
                <tr>
                  <th>Prospecto / Empresa</th>
                  <th>Fecha Programada</th>
                  <th>Contexto / Histórico para retomar</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${recontactAlerts.slice(0, 5).map(rc => {
                  const comp = state.companies.find(c => c.id === rc.id_empresa);
                  const isDue = rc.fecha_vencimiento && new Date(rc.fecha_vencimiento) <= new Date(Date.now() + 3 * 86400000);
                  return `
                    <tr>
                      <td>
                        <strong style="cursor:pointer; color:var(--brand-primary);" onclick="navigateTo('ficha', '${rc.id_empresa}')">
                          ${escapeHtml(comp ? (comp.nombre_fantasia || comp.razon_social) : 'Cliente')}
                        </strong>
                      </td>
                      <td>
                        <span class="badge ${isDue ? 'badge-warning' : 'badge-info'}">
                          ${rc.fecha_vencimiento ? formatDate(rc.fecha_vencimiento) : 'Programado'}
                        </span>
                      </td>
                      <td style="font-size:13px;">${escapeHtml(rc.contenido.replace('[RECONTACTO PROGRAMADO]', '').trim())}</td>
                      <td>
                        <button class="btn-primary btn-sm" onclick="navigateTo('ficha', '${rc.id_empresa}')">Abrir Historial y Retomar</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : ''}


      <!-- SIMULADOR EJECUTIVO DUAL (MODO SIMPLE PYME / MODO EJECUTIVO B2B) -->
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h2>📊 Simulador de Crecimiento (Proyección a 90 Días)</h2>
            <span style="font-size:12px; color:var(--text-secondary);">Calcula cuánto más puedes vender en 3 meses sin contratar más personal</span>
          </div>
          <div class="toolbar">
            <div style="display:flex; border:1px solid var(--border-color); border-radius:8px; overflow:hidden;">
              <button type="button" id="btnSimSimple" class="btn-sm" style="border:none; cursor:pointer; background:${state.simMode === 'simple' ? 'var(--brand-primary)' : '#fff'}; color:${state.simMode === 'simple' ? '#fff' : 'var(--text-primary)'}; font-weight:600;" onclick="setSimDisplayMode('simple', ${Math.max(139, Math.round(metrics.arpu || 139))}, ${metrics.bruto})">🌱 Simple (Pyme)</button>
              <button type="button" id="btnSimEjec" class="btn-sm" style="border:none; cursor:pointer; background:${state.simMode === 'ejecutivo' ? 'var(--brand-primary)' : '#fff'}; color:${state.simMode === 'ejecutivo' ? '#fff' : 'var(--text-primary)'}; font-weight:600;" onclick="setSimDisplayMode('ejecutivo', ${Math.max(139, Math.round(metrics.arpu || 139))}, ${metrics.bruto})">📊 Ejecutivo (B2B)</button>
            </div>
            <div style="display:inline-flex; align-items:center; gap:6px; background:var(--brand-light); color:var(--brand-primary); padding:5px 12px; border-radius:999px; font-size:12px; font-weight:700;" title="Edita el monto promedio por venta o cliente">
              <span id="simArpuLabel">${state.simMode === 'simple' ? 'Venta Promedio: S/' : 'ARPU Base: S/'}</span>
              <input type="number" id="simArpuInput" min="0" step="1" value="${Math.max(139, Math.round(metrics.arpu || 139))}" style="width:76px; padding:3px 6px; font-size:12px; font-weight:800; color:var(--brand-primary); border:1px solid var(--brand-border); border-radius:6px; text-align:right;" oninput="recalcRoiSimulator(null, ${metrics.bruto})" />
            </div>
          </div>
        </div>
        <div class="panel-body">
          <div class="sim-grid">
            <div class="form-grid">
              <div class="field-group">
                <label><span id="simSlider1Title">${state.simMode === 'simple' ? 'Clientes Nuevos por Mes:' : 'Cierres Extra Esperados por Mes:'}</span> <strong id="simExtraDealsVal" style="color:var(--brand-primary);">+3 clientes/mes</strong></label>
                <input type="range" id="simExtraDeals" min="0" max="25" value="3" oninput="recalcRoiSimulator(${Math.max(139, Math.round(metrics.arpu || 139))}, ${metrics.bruto})" />
              </div>
              <div class="field-group">
                <label><span id="simSlider2Title">${state.simMode === 'simple' ? 'Cotizaciones Rescatadas con Seguimiento:' : 'Aceleración de Cartera Actual:'}</span> <strong id="simConvBoostVal" style="color:var(--brand-primary);">+15%</strong></label>
                <input type="range" id="simConvBoost" min="0" max="50" step="5" value="15" oninput="recalcRoiSimulator(${Math.max(139, Math.round(metrics.arpu || 139))}, ${metrics.bruto})" />
              </div>
            </div>
            <div id="simResultBox" style="background:var(--brand-light); border:1px solid var(--brand-border); border-radius:12px; padding:18px;"></div>
          </div>
        </div>
      </div>

      <!-- TARJETA RÁPIDA DE AGENTES ARM EN VIVO -->
      <div class="ai-hero-card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <span class="ai-badge-live">✨ CEREBRO ARM ACTIVO</span>
            <h2 style="font-size:17px; margin-top:8px;">¿Por dónde empezamos hoy para maximizar tu Forecast?</h2>
            <p style="font-size:13px; color:var(--text-secondary);">Captura un chat/foto en segundos o pide al Agente 2 tus 3 cierres y recontactos prioritarios de hoy.</p>
          </div>
          <div class="toolbar">
            ${perms.canEdit ? `<button class="btn-secondary btn-sm" onclick="navigateTo('agentes_ia')">⚡ Captura Mágica (Texto/Foto)</button>` : ''}
            <button id="btnDashPrioritize" class="btn-primary btn-sm" onclick="runDailyPrioritizer('dashPrioritizerOut', 'btnDashPrioritize')">🎯 Ver Mis 3 Prioridades Hoy</button>
          </div>
        </div>
        <div id="dashPrioritizerOut" class="ai-output-box hidden"></div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>Salud de Cartera y Avance de Tareas</h2>
          <div class="toolbar">
            <button class="btn-secondary btn-sm" onclick="navigateTo('pipeline')">Ver Pipeline Kanban</button>
            ${perms.canEdit ? `<button class="btn-primary btn-sm" onclick="openNewClientModal()">+ Nuevo Cliente / Prospecto</button>` : ''}
          </div>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Empresa / Razón Social</th>
                <th>Etapa & Probabilidad</th>
                <th>Valor Estimado</th>
                <th>Avance Tareas</th>
                <th>Salud / Actividad</th>
                <th>Ficha</th>
              </tr>
            </thead>
            <tbody>
              ${state.companies.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:28px;">Aún no tienes clientes registrados. Usa <strong>Importar Excel/CSV</strong>, <strong>Captura Mágica IA</strong> o <strong>+ Nuevo Cliente</strong>.</td></tr>`
                : state.companies.slice(0, 10).map(c => {
                    const stObj = PIPELINE_STAGES.find(x => x.id === c.etapa_pipeline) || PIPELINE_STAGES[0];
                    const compTasks = state.tasks.filter(t => t.id_empresa === c.id);
                    const doneTasks = compTasks.filter(t => t.estado_tarea === 'completada');
                    const pct = compTasks.length > 0 ? Math.round((doneTasks.length / compTasks.length) * 100) : 0;
                    const daysIdle = getDaysInactive(c);
                    const isStale = c.etapa_pipeline !== 'ganado' && c.etapa_pipeline !== 'perdido' && c.etapa_pipeline !== 'recontacto' && daysIdle >= 5;

                    return `
                      <tr>
                        <td>
                          <strong style="cursor:pointer; color:var(--brand-primary);" onclick="navigateTo('ficha', '${c.id}')">${escapeHtml(c.nombre_fantasia || c.razon_social)}</strong>
                          <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(c.ruc_dni || 'Sin RUC/DNI')}</div>
                        </td>
                        <td>
                          <span class="badge ${c.etapa_pipeline === 'recontacto' ? 'badge-info' : 'badge-purple'}">${stObj.label} (${Math.round(stObj.prob * 100)}%)</span>
                        </td>
                        <td><strong>S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}</strong></td>
                        <td style="min-width:130px;">
                          <div style="font-size:11px; color:var(--text-secondary); margin-bottom:4px;">${doneTasks.length}/${compTasks.length} hitos (${pct}%)</div>
                          <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
                        </td>
                        <td>
                          ${c.etapa_pipeline === 'recontacto'
                            ? `<span class="badge badge-info">⏸️ En Pausa</span>`
                            : (isStale
                              ? `<span class="badge badge-danger">⚠️ ${daysIdle}d sin mov.</span>`
                              : `<span class="badge badge-success">Activo (${daysIdle}d)</span>`)
                          }
                        </td>
                        <td>
                          <button class="btn-secondary btn-sm" onclick="navigateTo('ficha', '${c.id}')">Ficha 360°</button>
                        </td>
                      </tr>
                    `;
                  }).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
    if (typeof window.recalcRoiSimulator === 'function') {
      window.recalcRoiSimulator(Math.max(139, Math.round(metrics.arpu || 139)), metrics.bruto);
    }
  }


  window.copyDailyWhatsAppExecutiveSummary = async function () {
    const metrics = computeCommercialMetrics(state.companies);
    const porCobrar = metrics.ganados.filter(c => getCompanyCobroStatus(c.id) === 'por_cobrar');
    const montoPorCobrar = porCobrar.reduce((s, c) => s + (Number(c.valor_estimado) || 0), 0);
    const pendingTasks = state.tasks.filter(t => t.estado_tarea === 'pendiente').length;
    const recompraCount = metrics.ganados.filter(c => {
      const rc = getCompanyRecompraConfig(c.id);
      return rc.frecuencia_dias > 0 && getDaysInactive(c) >= rc.frecuencia_dias;
    }).length;

    const today = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
    const msg = `📊 *Resumen Ejecutivo — ${state.tenant?.nombre_empresa || 'Mi Empresa'}* (${today})\n\n` +
      `• *Cartera Activa:* S/ ${metrics.bruto.toFixed(2)} (Forecast real: S/ ${metrics.forecastPonderado.toFixed(2)})\n` +
      `• *Ventas Ganadas:* ${metrics.ganados.length} clientes (S/ ${metrics.valorGanado.toFixed(2)})\n` +
      `• *Por Cobrar:* ${porCobrar.length} cuentas (S/ ${montoPorCobrar.toFixed(2)})\n` +
      `• *Alertas de Recompra:* ${recompraCount} clientes listos para reposición\n` +
      `• *Tareas Pendientes:* ${pendingTasks} actividades\n\n` +
      `_Generado desde Kinetio Core_`;
    await copyTextToClipboard(msg);
  };

  // =========================================================================
  // DIRECTORIO DE CLIENTES + IMPORTADOR UNIVERSAL DUAL (PLANTILLA + IA)
  // =========================================================================
  async function renderOperativoClientes() {
    setTopbar('Directorio de Clientes y Prospectos', 'Importación masiva inteligente (Plantilla Oficial o cualquier CSV/Excel) y gestión centralizada');
    const tenantId = state.activeTenantId;
    const { data: companies } = await supabase
      .from('companies')
      .select('*')
      .eq('id_tenant', tenantId)
      .order('fecha_creacion', { ascending: false });
    state.companies = filterCompaniesByRole(companies || []);
    const perms = getRolePerms();

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header clients-toolbar-header">
          <div class="clients-filter-group">
            <input type="text" id="clientSearchInput" placeholder="Buscar nombre, RUC o sede..." oninput="filterClientsTable()" />
            <select id="clientSedeFilter" onchange="filterClientsTable()">
              <option value="all">📍 Todas las Sedes</option>
              ${Array.from(new Set(state.companies.map(c => getCompanySede(c.id)))).map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar">
            ${perms.canEdit ? `<button class="btn-secondary btn-sm btn-nowrap" onclick="openUniversalImporterModal()">📥 Importar Excel / CSV</button>` : ''}
            ${perms.canExport
              ? `<button class="btn-secondary btn-sm btn-nowrap" onclick="exportClientsCSV()">📤 Exportar CSV</button>`
              : `<span class="badge badge-neutral btn-nowrap" title="Solo Admin o Coordinador pueden exportar masivamente">🔒 Exportación protegida</span>`
            }
            ${perms.canEdit ? `<button class="btn-primary btn-sm btn-nowrap" onclick="openNewClientModal()">+ Nuevo Cliente</button>` : ''}
          </div>
        </div>
        <div id="clientsTableWrapper" class="table-responsive"></div>
      </div>
    `;
    renderClientsRows(state.companies);
  }

  window.openUniversalImporterModal = function () {
    state.importPreviewRows = [];
    const body = `
      <div class="form-grid">
        <div style="background:var(--bg-subtle); border:1px solid var(--border-color); border-radius:10px; padding:14px;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <strong style="font-size:14px;">Opción A: Usar Plantilla Oficial Kinetio Core</strong>
              <div style="font-size:12px; color:var(--text-secondary);">Descarga nuestro formato de 13 columnas con ejemplos listos para llenar en Excel.</div>
            </div>
            <button type="button" class="btn-secondary btn-sm" onclick="downloadOfficialImportTemplate()">📄 Descargar Plantilla CSV</button>
          </div>
        </div>

        <div style="border:1.5px dashed var(--brand-primary); background:#FAF5FF; border-radius:10px; padding:16px;">
          <strong style="font-size:14px; color:var(--brand-primary);">Opción B: Importador Universal Inteligente (Cualquier Formato)</strong>
          <p style="font-size:12px; color:var(--text-secondary); margin-top:4px; margin-bottom:12px;">
            Sube tu archivo <strong>.CSV</strong> exportado de HubSpot, Bitrix, Wispro, Real Software o pega directamente filas copiadas desde Excel. La IA ordenará y limpiará las columnas automáticamente.
          </p>
          <div class="toolbar" style="margin-bottom:10px;">
            <input type="file" id="csvUploadFile" accept=".csv,.txt" class="hidden" onchange="handleCsvFileUpload(event)" />
            <button type="button" class="btn-primary btn-sm" onclick="document.getElementById('csvUploadFile').click()">📂 Seleccionar Archivo CSV</button>
            <span style="font-size:12px; color:var(--text-muted);">o pega abajo desde Excel</span>
          </div>
          <textarea id="rawImportText" rows="3" placeholder="Pega aquí las filas copiadas de Excel o CSV (incluyendo los encabezados de columna)..."></textarea>
          <div style="display:flex; justify-content:flex-end; margin-top:10px;">
            <button type="button" id="btnAnalyzeImport" class="btn-primary btn-sm" onclick="analyzeUniversalImportData()">✨ Ordenar y Validar con IA</button>
          </div>
        </div>

        <div id="importPreviewContainer" class="hidden"></div>
      </div>
    `;
    openModal('Importador Universal de Clientes (Plantilla o IA)', body);
  };

  window.downloadOfficialImportTemplate = function () {
    const headers = [
      'Razon_Social',
      'Nombre_Comercial',
      'RUC_o_DNI',
      'Rubro_Sector',
      'Etapa_Comercial',
      'Valor_Estimado_Soles',
      'Origen_Lead',
      'Contacto_Principal_Nombre',
      'Contacto_Cargo',
      'Contacto_Telefono_WhatsApp',
      'Contacto_Email',
      'Notas_Historicas',
      'Proxima_Accion_Tarea'
    ];
    const row1 = [
      '"Transportes del Sur SAC"',
      '"TransSur"',
      '"20601234567"',
      '"Logística"',
      '"cotizacion_enviada"',
      '299',
      '"Referido"',
      '"Carlos Mendoza"',
      '"Gerente Operaciones"',
      '"999888777"',
      '"cmendoza@transsur.pe"',
      '"Interesado en Plan Business para 15 usuarios"',
      '"Llamar el viernes para cerrar propuesta"'
    ].join(',');
    const row2 = [
      '"Restaurante Sabor Criollo EIRL"',
      '"Sabor Criollo"',
      '"20554433221"',
      '"Gastronomía"',
      '"recontacto"',
      '139',
      '"QRPido"',
      '"María Fernanda Torres"',
      '"Administradora"',
      '"987654321"',
      '"administracion@saborcriollo.pe"',
      '"Pidió volver a contactar en Enero 2027"',
      '"Retomar contacto en Enero 2027"'
    ].join(',');

    const csv = '\uFEFF' + [headers.join(','), row1, row2].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Plantilla_Oficial_Kinetio_Core.csv';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Plantilla oficial descargada (13 columnas)', 'success');
  };

  window.handleCsvFileUpload = function (e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const ta = document.getElementById('rawImportText');
      if (ta) ta.value = ev.target.result || '';
      showToast('Archivo cargado. Haz clic en "Ordenar y Validar con IA"', 'success');
    };
    reader.readAsText(file, 'UTF-8');
  };

  function parseTabularLines(raw) {
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];
    const sep = lines[0].includes('\t') ? '\t' : (lines[0].includes(';') ? ';' : ',');
    const parseLine = (line) => {
      const result = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === sep && !inQuotes) {
          result.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      result.push(cur.trim());
      return result;
    };

    const headers = parseLine(lines[0]);
    const rows = [];
    for (let i = 1; i < Math.min(lines.length, 41); i++) {
      const vals = parseLine(lines[i]);
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h || `Col_${idx + 1}`] = vals[idx] || '';
      });
      rows.push(obj);
    }
    return rows;
  }

  window.analyzeUniversalImportData = async function () {
    const raw = (document.getElementById('rawImportText')?.value || '').trim();
    if (!raw) {
      showToast('Sube un archivo CSV o pega primero las filas de tu Excel', 'error');
      return;
    }

    const parsedRows = parseTabularLines(raw);
    if (parsedRows.length === 0) {
      showToast('No se detectaron filas válidas (asegúrate de incluir encabezados y al menos 1 fila de datos)', 'error');
      return;
    }

    const btn = document.getElementById('btnAnalyzeImport');
    const previewBox = document.getElementById('importPreviewContainer');
    btn.disabled = true;
    btn.textContent = 'Mapeando columnas con IA...';

    try {
      const res = await callArmAgent('importar_mapeo', { rows: parsedRows });
      const registros = Array.isArray(res.registros) ? res.registros : [];
      state.importPreviewRows = registros;

      const existingRucs = new Set(state.companies.map(c => (c.ruc_dni || '').trim()).filter(Boolean));

      previewBox.classList.remove('hidden');
      previewBox.innerHTML = `
        <div style="background:var(--success-bg); color:var(--success); padding:10px 14px; border-radius:8px; font-size:12px; font-weight:600; margin-bottom:10px;">
          ✅ Mapeo completado: ${escapeHtml(res.mapeo_detectado || 'Columnas normalizadas al formato Kinetio Core')} (${registros.length} registros listos)
        </div>
        <div class="table-responsive" style="max-height:240px; border:1px solid var(--border-color); border-radius:8px;">
          <table>
            <thead>
              <tr>
                <th>Empresa / Razón Social</th>
                <th>RUC / DNI</th>
                <th>Contacto & Teléfono</th>
                <th>Etapa</th>
                <th>Valor (S/)</th>
              </tr>
            </thead>
            <tbody>
              ${registros.map(r => {
                const isDup = r.ruc_dni && existingRucs.has(String(r.ruc_dni).trim());
                return `
                  <tr>
                    <td>
                      <strong>${escapeHtml(r.razon_social || 'Sin nombre')}</strong>
                      ${isDup ? `<span class="badge badge-warning" style="font-size:10px; margin-left:4px;">RUC ya existe</span>` : ''}
                    </td>
                    <td>${escapeHtml(r.ruc_dni || '—')}</td>
                    <td>${escapeHtml(r.contacto_nombre || '—')} ${r.contacto_telefono ? '(' + escapeHtml(r.contacto_telefono) + ')' : ''}</td>
                    <td><span class="badge badge-purple">${escapeHtml(r.etapa_pipeline || 'prospecto')}</span></td>
                    <td>S/ ${Number(r.valor_estimado) || 0}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div class="modal-actions">
          <button type="button" id="btnConfirmBatchImport" class="btn-primary" onclick="executeBatchImportToSupabase()">🚀 Importar ${registros.length} Clientes Ahora</button>
        </div>
      `;
    } catch (err) {
      showToast('Error al mapear archivo: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ Ordenar y Validar con IA';
    }
  };

  window.executeBatchImportToSupabase = async function () {
    if (!state.importPreviewRows.length) return;
    const btn = document.getElementById('btnConfirmBatchImport');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Importando a base de datos...';
    }

    let importedCount = 0;
    for (const r of state.importPreviewRows) {
      if (!r.razon_social) continue;
      try {
        const etapa = PIPELINE_STAGES.some(s => s.id === r.etapa_pipeline) ? r.etapa_pipeline : 'prospecto';
        const { data: comp, error } = await supabase
          .from('companies')
          .insert([{
            id_tenant: state.activeTenantId,
            razon_social: String(r.razon_social).trim(),
            nombre_fantasia: String(r.nombre_fantasia || '').trim(),
            ruc_dni: String(r.ruc_dni || '').replace(/[^0-9]/g, '') || null,
            etapa_pipeline: etapa,
            estado: etapa === 'ganado' ? 'activo' : 'prospecto',
            valor_estimado: Number(r.valor_estimado) || 0,
            origen: String(r.origen || 'Importación CSV/IA').trim(),
            id_usuario_creador: state.user.id
          }])
          .select()
          .single();

        if (!error && comp) {
          importedCount++;
          if (r.contacto_nombre || r.contacto_telefono || r.contacto_email) {
            await supabase.from('contacts').insert([{
              id_empresa: comp.id,
              id_tenant: state.activeTenantId,
              nombre_completo: String(r.contacto_nombre || r.razon_social).trim(),
              cargo: String(r.contacto_cargo || '').trim(),
              telefono: String(r.contacto_telefono || '').trim(),
              email: String(r.contacto_email || '').trim(),
              es_contacto_principal: true
            }]);
          }
          if (r.nota_inicial) {
            await supabase.from('notes').insert([{
              id_tenant: state.activeTenantId,
              id_empresa: comp.id,
              contenido: '[Importado] ' + String(r.nota_inicial).trim(),
              tipo: 'nota',
              es_tarea: false,
              id_usuario_autor: state.user.id
            }]);
          }
        }
      } catch {
        // continuar con el siguiente registro
      }
    }

    closeModal();
    showToast(`¡Importación exitosa! Se cargaron ${importedCount} clientes`, 'success');
    await renderOperativoClientes();
  };

  window.exportClientsCSV = function () {
    const perms = getRolePerms();
    if (!perms.canExport) {
      showToast('Tu rol no tiene permisos para exportar la base de datos', 'error');
      return;
    }
    const headers = [
      'Razon_Social',
      'Nombre_Comercial',
      'RUC_o_DNI',
      'Etapa_Comercial',
      'Probabilidad_Cierre',
      'Valor_Estimado_Soles',
      'Forecast_Ponderado_Soles',
      'Estado',
      'Origen_Lead',
      'Dias_Sin_Movimiento',
      'Fecha_Registro'
    ];
    const rows = state.companies.map(c => {
      const stObj = PIPELINE_STAGES.find(x => x.id === c.etapa_pipeline) || PIPELINE_STAGES[0];
      const val = Number(c.valor_estimado) || 0;
      const pond = Math.round(val * stObj.prob * 100) / 100;
      return [
        `"${(c.razon_social || '').replace(/"/g, '""')}"`,
        `"${(c.nombre_fantasia || '').replace(/"/g, '""')}"`,
        `"${c.ruc_dni || ''}"`,
        `"${stObj.label}"`,
        `"${Math.round(stObj.prob * 100)}%"`,
        val.toFixed(2),
        pond.toFixed(2),
        `"${c.estado || ''}"`,
        `"${(c.origen || '').replace(/"/g, '""')}"`,
        getDaysInactive(c),
        `"${formatDate(c.fecha_creacion)}"`
      ].join(',');
    });

    const totalBruto = state.companies.reduce((s, c) => s + (Number(c.valor_estimado) || 0), 0);
    const summaryRow = [
      '"TOTAL CARTERA"',
      `"${state.companies.length} registros"`,
      '""',
      '""',
      '""',
      totalBruto.toFixed(2),
      '""',
      '""',
      '""',
      '""',
      `"${formatDate(new Date().toISOString())}"`
    ].join(',');

    const csvContent = '\uFEFF' + [headers.join(','), ...rows, summaryRow].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Kinetio_Core_Reporte_Cartera_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Reporte Excel/CSV exportado con totales y forecast', 'success');
  };

  function renderClientsRows(list) {
    const wrap = document.getElementById('clientsTableWrapper');
    if (!wrap) return;
    if (!list.length) {
      const perms = getRolePerms();
      wrap.innerHTML = `
        <div class="empty-box">
          <h4>Sin clientes registrados todavía</h4>
          <p style="margin-bottom:16px;">Empieza en segundos creando tu primer prospecto, importando un Excel o pegando un chat de WhatsApp.</p>
          ${perms.canEdit ? `
            <div class="toolbar" style="justify-content:center;">
              <button type="button" class="btn-primary btn-sm" onclick="openNewClientModal()">+ Nuevo Cliente</button>
              <button type="button" class="btn-secondary btn-sm" onclick="openUniversalImporterModal()">📥 Importar Excel / CSV</button>
              <button type="button" class="btn-secondary btn-sm" onclick="navigateTo('agentes_ia')">⚡ Captura Mágica IA</button>
            </div>
          ` : ''}
        </div>
      `;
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
                <div style="font-size:12px; color:var(--text-secondary);">
                  ${escapeHtml(c.razon_social)} · <span style="color:var(--brand-primary); font-weight:600;">📍 ${escapeHtml(getCompanySede(c.id))}</span>
                </div>
              </td>
              <td>${escapeHtml(c.ruc_dni || '—')}</td>
              <td><span class="badge ${c.estado === 'activo' ? 'badge-success' : 'badge-warning'}">${escapeHtml(c.estado || 'prospecto')}</span></td>
              <td><span class="badge ${c.etapa_pipeline === 'recontacto' ? 'badge-info' : 'badge-purple'}">${escapeHtml(c.etapa_pipeline || 'prospecto')}</span></td>
              <td><strong>S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}</strong></td>
              <td>
                <div class="toolbar">
                  <button class="btn-secondary btn-sm" onclick="navigateTo('ficha', '${c.id}')">Ficha 360°</button>
                  ${getRolePerms().canDelete ? `<button class="btn-danger btn-sm" title="Eliminar cliente" onclick="deleteCompanyFromDirectory('${c.id}', '${escapeHtml(c.nombre_fantasia || c.razon_social)}')">🗑️</button>` : ''}
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  window.filterClientsTable = function () {
    const q = (document.getElementById('clientSearchInput')?.value || '').toLowerCase().trim();
    const sedeVal = document.getElementById('clientSedeFilter')?.value || 'all';
    const filtered = state.companies.filter(c => {
      const cSede = getCompanySede(c.id);
      const matchSede = sedeVal === 'all' || cSede === sedeVal;
      const matchText = !q ||
        (c.razon_social || '').toLowerCase().includes(q) ||
        (c.nombre_fantasia || '').toLowerCase().includes(q) ||
        (c.ruc_dni || '').includes(q) ||
        cSede.toLowerCase().includes(q);
      return matchSede && matchText;
    });
    renderClientsRows(filtered);
  };


  window.deleteCompanyFromDirectory = async function (companyId, companyName) {
    if (!confirm(`¿Eliminar a "${companyName}" y todo su historial? Esta acción no se puede deshacer.`)) return;
    try {
      const { error } = await supabase.from('companies').delete().eq('id', companyId);
      if (error) throw error;
      showToast('Cliente eliminado correctamente', 'success');
      await renderOperativoClientes();
    } catch (err) {
      showToast('Error al eliminar cliente: ' + err.message, 'error');
    }
  };

  window.openNewClientModal = function () {
    const perms = getRolePerms();
    if (!perms.canEdit) {
      showToast('Tu rol es de solo lectura', 'error');
      return;
    }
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
              <option value="prospecto">Prospecto (10%)</option>
              <option value="contactado">Contactado (25%)</option>
              <option value="reunion_agendada">Reunión Agendada (45%)</option>
              <option value="cotizacion_enviada">Cotización Enviada (65%)</option>
              <option value="negociacion">Negociación (85%)</option>
              <option value="recontacto">⏸️ Recontacto / En Pausa (15%)</option>
              <option value="ganado">Cliente Ganado (100%)</option>
            </select>
          </div>
          <div class="field-group">
            <label>Valor Estimado (S/)</label>
            <input type="number" id="cliValor" step="1" value="139" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Origen del Lead</label>
            <select id="cliOrigen">
              <option value="Directo">Prospección Directa</option>
              <option value="QRPido">Escalado desde QRPido</option>
              <option value="WhatsApp">WhatsApp / Redes</option>
              <option value="Referido">Referido</option>
            </select>
          </div>
          <div class="field-group">
            <label>Sede / Local / País</label>
            <input type="text" id="cliSede" value="Sede Principal" placeholder="Ej. Local San Miguel / Santiago" />
          </div>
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

      const dup = state.companies.find(x => (x.ruc_dni || '').trim() === ruc);
      if (dup) {
        showToast(`Ya existe un cliente con el documento ${ruc}: ${dup.razon_social}`, 'error');
        return;
      }

      const payload = {
        id_tenant: state.activeTenantId,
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
        if (created) saveCompanySede(created.id, document.getElementById('cliSede')?.value || 'Sede Principal');
        closeModal();
        showToast('Cliente guardado correctamente', 'success');
        if (created) {
          if (payload.etapa_pipeline === 'recontacto') {
            openRecontactoModal(created.id, created.nombre_fantasia || created.razon_social, 'ficha');
          } else {
            await navigateTo('ficha', created.id);
          }
        } else {
          await navigateTo(state.activeRoute);
        }
      } catch (err) {
        showToast('Error al guardar: ' + err.message, 'error');
      }
    });
  };

  // =========================================================================
  // FICHA 360° CON @MENCIONES AL EQUIPO + RECONTACTO PROGRAMADO + COPILOTO IA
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
    const perms = getRolePerms();
    state.pendingMentionIds = [];
    state.pendingNoteAttachment = null;
    state.pendingNoteAttachmentName = '';

    const tasksOfComp = noteList.filter(n => n.es_tarea);
    const doneTasksOfComp = tasksOfComp.filter(n => n.estado_tarea === 'completada');
    const pctProgress = tasksOfComp.length > 0 ? Math.round((doneTasksOfComp.length / tasksOfComp.length) * 100) : 0;

    state.currentFichaContext = { company, contact: primaryContact, allContacts: contactList, notes: noteList };

    setTopbar(
      company.nombre_fantasia || company.razon_social,
      `Ficha 360° · RUC/DNI: ${company.ruc_dni || 'Sin documento'} · Avance de Hitos: ${pctProgress}%`
    );

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <button class="btn-secondary btn-sm" onclick="navigateTo('clientes')">← Volver al Directorio</button>
        <div class="toolbar">
          <button type="button" id="btnFichaBrainStatus" class="btn-primary btn-sm" onclick="toggleFichaStatusBrainBox()">🧠 Consultar Estatus IA</button>
          ${perms.canEdit ? `<button id="btnCopilotoFicha" class="btn-secondary btn-sm" onclick="runFichaCopiloto()">✨ Redactar Seguimiento IA</button>` : ''}
          <button class="btn-secondary btn-sm" onclick="navigateTo('cotizador', '${company.id}')">📄 Crear Propuesta PDF</button>
          ${perms.canEdit ? `<button class="btn-secondary btn-sm" onclick="openNewEventModal('${escapeHtml(company.nombre_fantasia || company.razon_social)}')">📅 Agendar Reunión</button>` : ''}
          ${perms.canEdit ? `<button class="btn-secondary btn-sm" onclick="openEditCompanyModal('${company.id}')">✏️ Editar</button>` : ''}
          ${perms.canDelete ? `<button class="btn-danger btn-sm" onclick="deleteCompany('${company.id}')">Eliminar</button>` : ''}
        </div>
      </div>

      <div id="fichaCopilotoBox" class="ai-hero-card hidden"></div>

      <div id="fichaBrainStatusBox" class="ai-hero-card hidden">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
          <span class="ai-badge-live">🧠 Cerebro ARM · Consulta de Estatus 360°</span>
          <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('fichaBrainStatusBox').classList.add('hidden')">Cerrar</button>
        </div>
        <p style="font-size:12.5px; color:var(--text-secondary); margin-bottom:10px;">
          Pregunta sobre el avance, acuerdos, pagos o pendientes de <strong>${escapeHtml(company.nombre_fantasia || company.razon_social)}</strong>:
        </p>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
          <button type="button" class="btn-secondary btn-sm" onclick="askFichaStatusBrain('Dame un resumen ejecutivo del estatus actual, últimos acuerdos y qué falta hacer con este cliente.')">Resumen de estatus</button>
          <button type="button" class="btn-secondary btn-sm" onclick="askFichaStatusBrain('¿Qué comprobantes, pagos o cotizaciones se han registrado en su historial?')">Pagos y cotizaciones</button>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <input type="text" id="fichaBrainInput" style="flex:1; min-width:220px;" placeholder="Ej. ¿En qué quedó la última llamada y qué falta para cerrar?" />
          <button type="button" id="btnAskFichaBrain" class="btn-primary btn-sm" onclick="askFichaStatusBrain()">Consultar</button>
        </div>
        <div id="fichaBrainOutput" class="ai-output-box hidden"></div>
        <div id="fichaBrainActions" class="hidden" style="margin-top:8px; display:flex; justify-content:flex-end;">
          <button type="button" class="btn-secondary btn-sm" onclick="copyFichaBrainAnswer()">📋 Copiar para Delegar</button>
        </div>
      </div>

      ${(company.etapa_pipeline === 'contactado' || company.etapa_pipeline === 'cotizacion_enviada') && perms.canEdit ? `
        <div class="ai-hero-card" style="padding:14px 18px; margin-bottom:14px; border-color:#BAE6FD; background:linear-gradient(135deg, #F0F9FF 0%, #FFFFFF 100%);">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <span class="badge badge-info" style="margin-bottom:4px;">⚡ Seguimiento Guiado ("Tú apruebas")</span>
              <div style="font-size:13px; color:var(--text-primary);">
                Genera un mensaje puntual de WhatsApp o una secuencia completa de 3 toques (Día 1, Día 3 y Día 5) lista para aprobar y enviar.
              </div>
            </div>
            <div class="toolbar">
              <button type="button" id="btnProactiveFollowup" class="btn-secondary btn-sm" onclick="runProactiveContactadoFollowup()">💬 Mensaje Rápido</button>
              <button type="button" id="btnSeq3Toques" class="btn-primary btn-sm" onclick="runSecuencia3ToquesIA()">📋 Secuencia 3 Toques (Día 1·3·5)</button>
            </div>
          </div>
          <div id="proactiveFollowupBox" class="hidden" style="margin-top:12px;"></div>
        </div>
      ` : ''}

      ${(() => {
        const th = computeDealThermometer(company, contactList.length, noteList);
        return `
          <div class="next-step-banner">
            <div style="flex:1; min-width:240px;">
              <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px; flex-wrap:wrap;">
                <span class="thermo-pill ${th.tierClass}">${th.icon} Termómetro de Cierre: ${th.label}</span>
                <span style="font-size:12px; color:var(--text-secondary);">${escapeHtml(th.friction)}</span>
              </div>
              <div style="font-size:13.5px; color:var(--text-primary);">
                <strong>Siguiente Paso Sugerido:</strong> ${escapeHtml(th.nextStep)}
              </div>
            </div>
            <div class="toolbar">
              ${perms.canEdit ? `<button type="button" class="btn-primary btn-sm" onclick="acceptSuggestedNextStep('${company.id}', ${JSON.stringify(th.nextStep)})">✓ Agendar Siguiente Paso</button>` : ''}
              <button type="button" id="btnDeepThermo" class="btn-secondary btn-sm" onclick="runDeepThermometerAI()">🔬 Diagnóstico IA</button>
            </div>
          </div>
          <div id="deepThermoResultBox" class="ai-output-box hidden" style="margin-bottom:14px;"></div>
        `;
      })()}

      <div class="ficha-grid">
        <div>
          <div class="panel-card">
            <div class="panel-header">
              <h2>Datos Comerciales</h2>
              <span class="badge ${company.estado === 'activo' ? 'badge-success' : (company.etapa_pipeline === 'recontacto' ? 'badge-info' : 'badge-warning')}">
                ${company.etapa_pipeline === 'recontacto' ? 'en pausa' : escapeHtml(company.estado || 'prospecto')}
              </span>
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
                <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
                  <span style="color:var(--text-secondary);">Avance Progresivo de Tareas</span>
                  <strong>${doneTasksOfComp.length}/${tasksOfComp.length} (${pctProgress}%)</strong>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pctProgress}%;"></div></div>
              </div>
              <div>
                <span style="color:var(--text-secondary); font-size:12px; display:block; margin-bottom:4px;">Etapa del Pipeline</span>
                <select ${!perms.canEdit ? 'disabled' : ''} onchange="updateCompanyStageInline('${company.id}', '${escapeHtml(company.nombre_fantasia || company.razon_social)}', this.value)">
                  ${PIPELINE_STAGES.map(st => `<option value="${st.id}" ${company.etapa_pipeline === st.id ? 'selected' : ''}>${st.label} (${Math.round(st.prob * 100)}%)</option>`).join('')}
                </select>
              </div>
              ${(() => {
                const cfs = getTenantCustomFields(state.activeTenantId);
                if (!cfs.length) return '';
                const vals = getCompanyCustomFieldValues(company.id);
                return `
                  <div style="border-top:1px solid var(--border-color); padding-top:10px; margin-top:2px; display:flex; flex-direction:column; gap:8px;">
                    <span style="font-size:11px; font-weight:700; color:var(--brand-primary); text-transform:uppercase;">Campos Personalizados</span>
                    ${cfs.map(cf => `
                      <div class="field-group">
                        <label style="font-size:11.5px; color:var(--text-secondary);">${escapeHtml(cf.label)}</label>
                        <input type="text" value="${escapeHtml(vals[cf.key] || '')}" placeholder="Completar..." ${!perms.canEdit ? 'disabled' : ''} onchange="updateCompanyCustomFieldInline('${company.id}', '${cf.key}', this.value)" style="padding:6px 10px; font-size:13px;" />
                      </div>
                    `).join('')}
                  </div>
                `;
              })()}
            </div>
          </div>

          ${(company.etapa_pipeline === 'ganado' || company.estado === 'activo') ? (() => {
            const pvKey = `kinetio_pv_${company.id}`;
            let pvDone = [];
            try { pvDone = JSON.parse(localStorage.getItem(pvKey) || '[]'); } catch { pvDone = []; }
            const pvSteps = [
              { id: 'pv1', label: 'Bienvenida y entrega de credenciales' },
              { id: 'pv2', label: 'Configuración inicial y carga de datos' },
              { id: 'pv3', label: 'Capacitación rápida (< 15 min)' },
              { id: 'pv4', label: 'Control de satisfacción (Día 7)' }
            ];
            const pvPct = Math.round((pvDone.length / pvSteps.length) * 100);
            return `
              <div class="panel-card" style="border-color:#BBF7D0;">
                <div class="panel-header" style="background:#F0FDF4;">
                  <h2 style="color:#15803D;">📦 Entrega & Postventa (${pvPct}%)</h2>
                </div>
                <div class="panel-body" style="display:flex; flex-direction:column; gap:10px;">
                  <div class="progress-track" style="margin-bottom:2px;"><div class="progress-fill" style="width:${pvPct}%; background:var(--success);"></div></div>
                  ${pvSteps.map(st => {
                    const chk = pvDone.includes(st.id);
                    return `
                      <label style="display:flex; align-items:center; gap:8px; font-size:12.5px; cursor:pointer;">
                        <input type="checkbox" ${chk ? 'checked' : ''} style="width:auto;" onchange="togglePostventaCheck('${company.id}', '${st.id}')" />
                        <span style="${chk ? 'text-decoration:line-through; color:var(--text-muted);' : ''}">${st.label}</span>
                      </label>
                    `;
                  }).join('')}

                  <div style="border-top:1px solid #DCFCE7; padding-top:10px; margin-top:4px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                      <strong style="font-size:12.5px; color:var(--text-primary);">💳 Estado de Cobro:</strong>
                      <select style="width:auto; padding:4px 8px; font-size:12px;" ${!perms.canEdit ? 'disabled' : ''} onchange="updateCompanyCobroInline('${company.id}', this.value)">
                        <option value="al_dia" ${getCompanyCobroStatus(company.id) === 'al_dia' ? 'selected' : ''}>✓ Al día / Pagado</option>
                        <option value="por_cobrar" ${getCompanyCobroStatus(company.id) === 'por_cobrar' ? 'selected' : ''}>⏳ Por Cobrar</option>
                      </select>
                    </div>
                    ${(() => {
                      const rc = getCompanyRecompraConfig(company.id);
                      return `
                        <div style="font-size:12px; color:var(--text-secondary); margin-bottom:6px;">
                          <strong>🔄 Ciclo de Recompra Predictiva:</strong>
                        </div>
                        <div style="display:flex; gap:6px; margin-bottom:6px;">
                          <select id="rcFreqSelect" style="width:125px; padding:5px 8px; font-size:12px;" ${!perms.canEdit ? 'disabled' : ''}>
                            <option value="0" ${rc.frecuencia_dias === 0 ? 'selected' : ''}>Única vez</option>
                            <option value="15" ${rc.frecuencia_dias === 15 ? 'selected' : ''}>Cada 15 días</option>
                            <option value="30" ${rc.frecuencia_dias === 30 ? 'selected' : ''}>Cada 30 días</option>
                            <option value="60" ${rc.frecuencia_dias === 60 ? 'selected' : ''}>Cada 60 días</option>
                            <option value="90" ${rc.frecuencia_dias === 90 ? 'selected' : ''}>Cada 90 días</option>
                          </select>
                          <input type="text" id="rcHabitualInput" value="${escapeHtml(rc.pedido_habitual || '')}" placeholder="Pedido habitual..." style="flex:1; padding:5px 8px; font-size:12px;" ${!perms.canEdit ? 'disabled' : ''} />
                        </div>
                        ${perms.canEdit ? `
                          <div class="toolbar">
                            <button type="button" class="btn-secondary btn-sm" onclick="saveCompanyRecompraInline('${company.id}')">💾 Guardar Ciclo</button>
                            <button type="button" id="btnRecompraIA" class="btn-primary btn-sm" onclick="runRecompraPredictivaIA('${company.id}')">💬 Recordatorio Recompra IA</button>
                          </div>
                          <div id="recompraIaBox" class="hidden" style="margin-top:8px;"></div>
                        ` : ''}
                      `;
                    })()}
                  </div>
                </div>
              </div>
            `;
          })() : ''}

          <div class="panel-card">
            <div class="panel-header">
              <h2>Contactos (${contactList.length})</h2>
              ${perms.canEdit ? `<button class="btn-primary btn-sm" onclick="openNewContactModal('${company.id}')">+ Contacto</button>` : ''}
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
                          ${perms.canDelete ? `<button class="btn-danger btn-sm" style="padding:2px 8px;" onclick="deleteContact('${ct.id}', '${company.id}')">×</button>` : ''}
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

        <div>
          ${perms.canEdit ? `
            <div class="panel-card">
              <div class="panel-header">
                <h2>Registrar Nota, Hito o Tarea (Escribe <strong>@</strong> para etiquetar al equipo)</h2>
              </div>
              <div class="panel-body">
                <form id="formNewNote" class="form-grid">
                  <div class="form-row-2">
                    <div class="field-group">
                      <label>Tipo de Registro</label>
                      <select id="noteTipo">
                        <option value="nota">📝 Nota Interna</option>
                        <option value="llamada">📞 Llamada Realizada</option>
                        <option value="reunion">🤝 Resumen de Reunión</option>
                        <option value="email">✉️ Correo Enviado</option>
                        <option value="tarea">✅ Tarea / Hito Progresivo</option>
                      </select>
                    </div>
                    <div class="field-group">
                      <label>Fecha Límite (Si es tarea)</label>
                      <input type="datetime-local" id="noteVencimiento" />
                    </div>
                  </div>
                  <div class="field-group">
                    <div id="mentionAutocompleteBox" class="mention-popup hidden"></div>
                    <textarea id="noteContenido" rows="3" required oninput="handleNoteMentionTyping(this)" onpaste="handleNotePasteAttachment(event)" placeholder="Escribe aquí el avance o próximo paso... Usa @ para alertar a un compañero o pega una imagen/voucher con Ctrl+V."></textarea>
                  </div>
                  <div id="noteAttachmentPreview" class="hidden" style="padding:8px 12px; border:1px dashed var(--brand-primary); border-radius:8px; background:var(--brand-light); display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <img id="noteAttachmentThumb" src="" alt="Adjunto" style="height:44px; width:44px; object-fit:cover; border-radius:6px; border:1px solid var(--border-color);" />
                      <div>
                        <strong id="noteAttachmentLabel" style="font-size:12px; color:var(--brand-primary); display:block;">📎 Imagen adjunta lista</strong>
                        <span style="font-size:11px; color:var(--text-secondary);">Se guardará con ícono de vista previa y descarga</span>
                      </div>
                    </div>
                    <button type="button" class="btn-danger btn-sm" onclick="clearNoteAttachment()">Quitar</button>
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div class="toolbar">
                      <input type="file" id="noteAttachmentFile" accept="image/*" class="hidden" onchange="handleNoteFileAttachment(event)" />
                      <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('noteAttachmentFile').click()">📎 Adjuntar Voucher / Imagen</button>
                      <span id="taggedUsersChips" style="font-size:12px; color:var(--brand-primary); font-weight:600;"></span>
                    </div>
                    <button type="submit" class="btn-primary btn-sm">Guardar y Notificar</button>
                  </div>
                </form>
              </div>
            </div>
          ` : ''}

          <div class="panel-card">
            <div class="panel-header">
              <h2>Hilo Cronológico 360° (${noteList.length})</h2>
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
                    <p style="font-size:14px; white-space:pre-wrap;">${highlightMentionsHtml(n.contenido)}</p>
                    ${(() => {
                      const attUrl = n.archivo_adjunto_url || getNoteLocalAttachment(n.id);
                      if (!attUrl) return '';
                      return `
                        <div style="margin-top:8px;">
                          <button type="button" class="btn-secondary btn-sm" style="background:#FAF5FF; border-color:var(--brand-border); color:var(--brand-primary);" onclick="openNoteAttachmentViewer('${n.id}')">
                            📎 Comprobante / Imagen adjunta &nbsp;·&nbsp; 👁️ Ver / Descargar
                          </button>
                        </div>
                      `;
                    })()}
                    ${n.es_tarea ? `
                      <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; font-size:12px;">
                        <span>Vence: <strong>${n.fecha_vencimiento ? formatDateTime(n.fecha_vencimiento) : 'Sin fecha'}</strong></span>
                        ${n.estado_tarea === 'completada'
                          ? `<span class="badge badge-success">✓ Completada</span>`
                          : (perms.canEdit ? `<button class="btn-success-soft btn-sm" onclick="completeTaskNote('${n.id}', '${company.id}')">✓ Marcar Completada</button>` : `<span class="badge badge-warning">Pendiente</span>`)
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

    const noteForm = document.getElementById('formNewNote');
    if (noteForm) {
      noteForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const tipo = document.getElementById('noteTipo').value;
        const vencimiento = document.getElementById('noteVencimiento').value;
        const esTarea = tipo === 'tarea' || Boolean(vencimiento);
        const contentVal = document.getElementById('noteContenido').value.trim();

        const payload = {
          id_tenant: state.activeTenantId,
          id_empresa: company.id,
          id_contacto: primaryContact ? primaryContact.id : null,
          contenido: contentVal,
          tipo: tipo,
          es_tarea: esTarea,
          fecha_vencimiento: vencimiento ? new Date(vencimiento).toISOString() : null,
          estado_tarea: esTarea ? 'pendiente' : null,
          id_usuario_autor: state.user.id
        };

        if (state.pendingNoteAttachment) {
          payload.archivo_adjunto_url = state.pendingNoteAttachment;
        }

        try {
          let insertedNote = null;
          const res1 = await supabase.from('notes').insert([payload]).select().single();
          if (res1.error) {
            // Si la columna archivo_adjunto_url aún no existe en la tabla notes, guardar sin esa columna y respaldar la imagen localmente
            const { archivo_adjunto_url, ...fallbackPayload } = payload;
            const res2 = await supabase.from('notes').insert([fallbackPayload]).select().single();
            if (res2.error) throw res2.error;
            insertedNote = res2.data;
          } else {
            insertedNote = res1.data;
          }

          if (insertedNote && state.pendingNoteAttachment) {
            saveNoteLocalAttachment(insertedNote.id, state.pendingNoteAttachment);
          }

          await supabase.from('companies').update({ fecha_actualizacion: new Date().toISOString() }).eq('id', company.id);

          if (insertedNote && state.pendingMentionIds.length > 0) {
            const uniqueIds = Array.from(new Set(state.pendingMentionIds));
            const mentionRows = uniqueIds.map(uid => ({
              id_nota: insertedNote.id,
              id_usuario_mencionado: uid,
              id_usuario_mencionador: state.user.id,
              leido: false
            }));
            await supabase.from('note_mentions').insert(mentionRows);
          }

          showToast(state.pendingMentionIds.length > 0 ? 'Actividad guardada y equipo notificado' : 'Actividad registrada en el hilo', 'success');
          await renderOperativoFicha360(company.id);
        } catch (err) {
          showToast('Error al guardar nota: ' + err.message, 'error');
        }
      });
    }
  }


  window.acceptSuggestedNextStep = async function (companyId, stepText) {
    try {
      const tomorrow = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
      const { error } = await supabase.from('notes').insert([{
        id_tenant: state.activeTenantId,
        id_empresa: companyId,
        contenido: `[Siguiente Paso] ${stepText}`,
        tipo: 'tarea',
        es_tarea: true,
        fecha_vencimiento: tomorrow,
        estado_tarea: 'pendiente',
        id_usuario_autor: state.user.id
      }]);
      if (error) throw error;
      showToast('Siguiente paso agendado como tarea para mañana', 'success');
      await renderOperativoFicha360(companyId);
    } catch (err) {
      showToast('Error al agendar paso: ' + err.message, 'error');
    }
  };

  window.runDeepThermometerAI = async function () {
    const ctx = state.currentFichaContext;
    if (!ctx) return;
    const btn = document.getElementById('btnDeepThermo');
    const out = document.getElementById('deepThermoResultBox');
    btn.disabled = true;
    btn.textContent = 'Evaluando trato...';
    try {
      const res = await callArmAgent('termometro_cierre', {
        company: {
          nombre: ctx.company.nombre_fantasia || ctx.company.razon_social,
          etapa: ctx.company.etapa_pipeline,
          valor: ctx.company.valor_estimado,
          dias_sin_movimiento: getDaysInactive(ctx.company)
        },
        contacts: ctx.contact ? [ctx.contact] : [],
        notes: ctx.notes.slice(0, 6).map(n => n.contenido)
      });
      out.innerHTML = `<strong>🌡️ Diagnóstico del Termómetro (${res.puntaje || 70}/100 pts):</strong> ${escapeHtml(res.diagnostico || '')}\n<strong>⚠️ Factor Clave:</strong> ${escapeHtml(res.factor_riesgo || '')}\n<strong>✅ Acción Recomendada:</strong> ${escapeHtml(res.siguiente_paso || '')}`;
      out.classList.remove('hidden');
    } catch (err) {
      showToast('Error en Termómetro IA: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '🔬 Diagnóstico IA';
    }
  };

  window.togglePostventaCheck = async function (companyId, stepId) {
    const pvKey = `kinetio_pv_${companyId}`;
    let list = [];
    try { list = JSON.parse(localStorage.getItem(pvKey) || '[]'); } catch { list = []; }
    if (list.includes(stepId)) list = list.filter(x => x !== stepId);
    else list.push(stepId);
    localStorage.setItem(pvKey, JSON.stringify(list));
    await renderOperativoFicha360(companyId);
  };


  function getNoteLocalAttachment(noteId) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_note_attachments_v1') || '{}');
      return map[noteId] || null;
    } catch {
      return null;
    }
  }

  function saveNoteLocalAttachment(noteId, dataUrl) {
    try {
      const map = JSON.parse(localStorage.getItem('kinetio_note_attachments_v1') || '{}');
      map[noteId] = dataUrl;
      localStorage.setItem('kinetio_note_attachments_v1', JSON.stringify(map));
    } catch {}
  }

  function compressImageDataUrl(file, callback) {
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const maxW = 1100;
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.round((h * maxW) / w);
          w = maxW;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.80);
        callback(compressed);
      };
      img.onerror = function () {
        callback(ev.target.result);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function setNoteAttachmentFromFile(file) {
    compressImageDataUrl(file, (dataUrl) => {
      state.pendingNoteAttachment = dataUrl;
      state.pendingNoteAttachmentName = file.name || 'Captura_Adjunta.jpg';
      const box = document.getElementById('noteAttachmentPreview');
      const thumb = document.getElementById('noteAttachmentThumb');
      const lbl = document.getElementById('noteAttachmentLabel');
      if (thumb) thumb.src = dataUrl;
      if (lbl) lbl.textContent = `📎 ${state.pendingNoteAttachmentName}`;
      if (box) box.classList.remove('hidden');
      showToast('Imagen adjuntada a la nota', 'success');
    });
  }

  window.handleNotePasteAttachment = function (e) {
    const items = e.clipboardData?.items || [];
    for (let item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          setNoteAttachmentFromFile(file);
        }
        break;
      }
    }
  };

  window.handleNoteFileAttachment = function (e) {
    const file = e.target.files?.[0];
    if (file) setNoteAttachmentFromFile(file);
  };

  window.clearNoteAttachment = function () {
    state.pendingNoteAttachment = null;
    state.pendingNoteAttachmentName = '';
    document.getElementById('noteAttachmentPreview')?.classList.add('hidden');
    const inp = document.getElementById('noteAttachmentFile');
    if (inp) inp.value = '';
  };

  window.openNoteAttachmentViewer = function (noteId) {
    const ctxNotes = state.currentFichaContext?.notes || [];
    const foundNote = ctxNotes.find(x => x.id === noteId);
    const dataUrl = foundNote?.archivo_adjunto_url || getNoteLocalAttachment(noteId);
    if (!dataUrl) {
      showToast('No se encontró la imagen adjunta', 'error');
      return;
    }
    const body = `
      <div class="form-grid" style="text-align:center;">
        <div style="background:var(--bg-subtle); padding:10px; border-radius:10px; border:1px solid var(--border-color);">
          <img src="${dataUrl}" alt="Comprobante adjunto" style="max-width:100%; max-height:62vh; border-radius:8px; object-fit:contain;" />
        </div>
        <div class="modal-actions" style="justify-content:space-between;">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cerrar</button>
          <a href="${dataUrl}" download="Kinetio_Adjunto_${noteId.slice(0, 8)}.jpg" class="btn-primary" style="text-decoration:none;">⬇️ Descargar Imagen</a>
        </div>
      </div>
    `;
    openModal('👁️ Vista Previa de Comprobante / Adjunto', body);
  };


  window.runProactiveContactadoFollowup = async function () {
    const ctx = state.currentFichaContext;
    if (!ctx) return;
    const btn = document.getElementById('btnProactiveFollowup');
    const box = document.getElementById('proactiveFollowupBox');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Preparando mensaje...';
    }
    try {
      const res = await callArmAgent('seguimiento_proactivo', {
        companyProfile: getCompanyAiContext(state.activeTenantId),
        company: {
          nombre: ctx.company.nombre_fantasia || ctx.company.razon_social,
          etapa: ctx.company.etapa_pipeline,
          valor: ctx.company.valor_estimado,
          sede: getCompanySede(ctx.company.id)
        },
        contact: ctx.contact ? {
          nombre: ctx.contact.nombre_completo,
          cargo: ctx.contact.cargo
        } : null,
        notes: ctx.notes.slice(0, 6).map(n => n.contenido)
      });

      const waMsg = res.whatsapp_mensaje || '';
      const cleanPhone = (ctx.contact?.telefono || '').replace(/[^0-9]/g, '');
      const waPhone = cleanPhone.startsWith('51') ? cleanPhone : (cleanPhone.length === 9 ? '51' + cleanPhone : cleanPhone);
      const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}` : '';

      if (box) {
        box.classList.remove('hidden');
        box.innerHTML = `
          <div style="font-size:12px; color:#0369A1; font-weight:600; margin-bottom:6px;">🎯 Enfoque sugerido: ${escapeHtml(res.enfoque || '')}</div>
          <div class="ai-output-box" style="margin-top:0;">${escapeHtml(waMsg)}</div>
          <div class="toolbar" style="margin-top:8px;">
            <button type="button" class="btn-secondary btn-sm" onclick="copyTextToClipboard(${JSON.stringify(waMsg)})">📋 Copiar Mensaje</button>
            ${waUrl
              ? `<button type="button" class="btn-success-soft btn-sm" onclick="sendAndLogProactiveWhatsApp('${ctx.company.id}', ${JSON.stringify(waUrl)}, ${JSON.stringify(waMsg)})">🚀 Enviar por WhatsApp y Registrar</button>`
              : `<span style="font-size:11px; color:var(--text-muted);">Agrega teléfono al contacto para abrir WhatsApp directo</span>`
            }
          </div>
        `;
      }
    } catch (err) {
      showToast('Error en seguimiento proactivo: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '💬 Sugerir WhatsApp de Avance';
      }
    }
  };

  window.sendAndLogProactiveWhatsApp = async function (companyId, waUrl, waMsg) {
    window.open(waUrl, '_blank', 'noopener');
    try {
      await supabase.from('notes').insert([{
        id_tenant: state.activeTenantId,
        id_empresa: companyId,
        contenido: `[Seguimiento WhatsApp IA] ${waMsg}`,
        tipo: 'llamada',
        es_tarea: false,
        id_usuario_autor: state.user.id
      }]);
      await supabase.from('companies').update({ fecha_actualizacion: new Date().toISOString() }).eq('id', companyId);
      showToast('Seguimiento registrado en el historial 360°', 'success');
      await renderOperativoFicha360(companyId);
    } catch {}
  };


  window.updateCompanyCobroInline = function (companyId, val) {
    saveCompanyCobroStatus(companyId, val);
    showToast(val === 'por_cobrar' ? 'Marcado como Por Cobrar' : 'Cobro marcado Al día', 'success');
  };

  window.saveCompanyRecompraInline = function (companyId) {
    const freq = parseInt(document.getElementById('rcFreqSelect')?.value || '0', 10);
    const ped = document.getElementById('rcHabitualInput')?.value || '';
    saveCompanyRecompraConfig(companyId, { frecuencia_dias: freq, pedido_habitual: ped });
    showToast('Ciclo de recompra guardado', 'success');
  };

  window.runRecompraPredictivaIA = async function (companyId) {
    const ctx = state.currentFichaContext;
    if (!ctx) return;
    const btn = document.getElementById('btnRecompraIA');
    const box = document.getElementById('recompraIaBox');
    const rc = getCompanyRecompraConfig(companyId);
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Redactando...';
    }
    try {
      const res = await callArmAgent('recompra_predictiva', {
        companyProfile: getCompanyAiContext(state.activeTenantId),
        company: { nombre: ctx.company.nombre_fantasia || ctx.company.razon_social },
        contact: ctx.contact ? { nombre: ctx.contact.nombre_completo } : null,
        frecuencia_dias: rc.frecuencia_dias || 30,
        dias_inactivo: getDaysInactive(ctx.company),
        pedido_habitual: rc.pedido_habitual || 'su pedido o servicio habitual'
      });
      const waMsg = res.whatsapp_mensaje || '';
      const cleanPhone = (ctx.contact?.telefono || '').replace(/[^0-9]/g, '');
      const waPhone = cleanPhone.startsWith('51') ? cleanPhone : (cleanPhone.length === 9 ? '51' + cleanPhone : cleanPhone);
      const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}` : '';
      if (box) {
        box.classList.remove('hidden');
        box.innerHTML = `
          <div class="ai-output-box" style="margin-top:0; font-size:12.5px;">${escapeHtml(waMsg)}</div>
          <div class="toolbar" style="margin-top:6px;">
            <button type="button" class="btn-secondary btn-sm" onclick="copyTextToClipboard(${JSON.stringify(waMsg)})">📋 Copiar</button>
            ${waUrl ? `<button type="button" class="btn-success-soft btn-sm" onclick="sendAndLogProactiveWhatsApp('${companyId}', ${JSON.stringify(waUrl)}, ${JSON.stringify(waMsg)})">🚀 Aprobar y Enviar</button>` : ''}
          </div>
        `;
      }
    } catch (err) {
      showToast('Error al generar recordatorio: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '💬 Recordatorio Recompra IA';
      }
    }
  };

  window.runSecuencia3ToquesIA = async function () {
    const ctx = state.currentFichaContext;
    if (!ctx) return;
    const btn = document.getElementById('btnSeq3Toques');
    const box = document.getElementById('proactiveFollowupBox');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Generando 3 toques...';
    }
    try {
      const res = await callArmAgent('secuencia_3_toques', {
        companyProfile: getCompanyAiContext(state.activeTenantId),
        company: {
          nombre: ctx.company.nombre_fantasia || ctx.company.razon_social,
          etapa: ctx.company.etapa_pipeline,
          valor: ctx.company.valor_estimado
        },
        contact: ctx.contact ? { nombre: ctx.contact.nombre_completo, cargo: ctx.contact.cargo } : null,
        notes: ctx.notes.slice(0, 6).map(n => n.contenido)
      });

      const cleanPhone = (ctx.contact?.telefono || '').replace(/[^0-9]/g, '');
      const waPhone = cleanPhone.startsWith('51') ? cleanPhone : (cleanPhone.length === 9 ? '51' + cleanPhone : cleanPhone);
      const steps = [
        { label: 'Día 1 · Confirmación e Interés', msg: res.dia_1 || '' },
        { label: 'Día 3 · Valor y Dudas', msg: res.dia_3 || '' },
        { label: 'Día 5 · Cierre o Pausa Amable', msg: res.dia_5 || '' }
      ];

      if (box) {
        box.classList.remove('hidden');
        box.innerHTML = `
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px;">
            ${steps.map(st => {
              const waUrl = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(st.msg)}` : '';
              return `
                <div style="background:#FFFFFF; border:1px solid var(--border-color); border-radius:8px; padding:10px;">
                  <strong style="font-size:12px; color:var(--brand-primary); display:block; margin-bottom:4px;">${st.label}</strong>
                  <p style="font-size:12.5px; color:var(--text-primary); margin-bottom:8px; white-space:pre-wrap;">${escapeHtml(st.msg)}</p>
                  <div class="toolbar">
                    <button type="button" class="btn-secondary btn-sm" onclick="copyTextToClipboard(${JSON.stringify(st.msg)})">📋 Copiar</button>
                    ${waUrl ? `<button type="button" class="btn-success-soft btn-sm" onclick="sendAndLogProactiveWhatsApp('${ctx.company.id}', ${JSON.stringify(waUrl)}, ${JSON.stringify(st.msg)})">🚀 Aprobar y Enviar</button>` : ''}
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }
    } catch (err) {
      showToast('Error al generar secuencia: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '📋 Secuencia 3 Toques (Día 1·3·5)';
      }
    }
  };

  window.toggleFichaStatusBrainBox = function () {
    const box = document.getElementById('fichaBrainStatusBox');
    if (!box) return;
    box.classList.toggle('hidden');
    if (!box.classList.contains('hidden')) {
      const out = document.getElementById('fichaBrainOutput');
      if (out && out.classList.contains('hidden')) {
        askFichaStatusBrain('Dame un resumen ejecutivo del estatus actual, últimos acuerdos y qué falta hacer con este cliente.');
      }
    }
  };

  window.askFichaStatusBrain = async function (presetQ = null) {
    const ctx = state.currentFichaContext;
    if (!ctx) return;
    const inp = document.getElementById('fichaBrainInput');
    if (presetQ && inp) inp.value = presetQ;
    const question = (inp?.value || '').trim() || 'Dame un resumen ejecutivo del estatus actual, últimos acuerdos y qué falta hacer con este cliente.';

    const btn = document.getElementById('btnAskFichaBrain');
    const out = document.getElementById('fichaBrainOutput');
    const acts = document.getElementById('fichaBrainActions');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Analizando...';
    }

    try {
      const answer = await callArmAgent('estatus_cliente', {
        question,
        company: {
          razon_social: ctx.company.razon_social,
          nombre_comercial: ctx.company.nombre_fantasia,
          ruc_dni: ctx.company.ruc_dni,
          etapa: ctx.company.etapa_pipeline,
          estado: ctx.company.estado,
          valor_estimado: ctx.company.valor_estimado,
          origen: ctx.company.origen,
          dias_sin_movimiento: getDaysInactive(ctx.company)
        },
        contacts: (ctx.allContacts || []).map(c => ({
          nombre: c.nombre_completo,
          cargo: c.cargo,
          telefono: c.telefono,
          email: c.email
        })),
        notes: (ctx.notes || []).map(n => ({
          fecha: n.fecha_creacion,
          tipo: n.tipo,
          contenido: n.contenido,
          es_tarea: n.es_tarea,
          estado_tarea: n.estado_tarea,
          vence: n.fecha_vencimiento,
          tiene_adjunto: Boolean(n.archivo_adjunto_url || getNoteLocalAttachment(n.id))
        }))
      });

      if (out) {
        out.textContent = answer;
        out.classList.remove('hidden');
      }
      if (acts) acts.classList.remove('hidden');
    } catch (err) {
      showToast('Error al consultar estatus IA: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Consultar';
      }
    }
  };

  window.copyFichaBrainAnswer = async function () {
    const txt = document.getElementById('fichaBrainOutput')?.textContent || '';
    if (!txt) return;
    await copyTextToClipboard(txt);
  };

  window.updateCompanyStageInline = async function (companyId, companyName, newStage) {
    if (newStage === 'recontacto') {
      openRecontactoModal(companyId, companyName, 'ficha');
      return;
    }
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
      const fComp = state.companies.find(x => x.id === companyId);
      await executeAutoFlowOnStageChange(companyId, companyName, newStage, fComp?.valor_estimado || 0);
      showToast('Etapa comercial actualizada', 'success');
      await renderOperativoFicha360(companyId);
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  window.handleNoteMentionTyping = function (textarea) {
    const box = document.getElementById('mentionAutocompleteBox');
    if (!box) return;
    const val = textarea.value;
    const cursorPos = textarea.selectionStart || val.length;
    const textBefore = val.slice(0, cursorPos);
    const match = textBefore.match(/@([a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_]*)$/);

    if (!match) {
      box.classList.add('hidden');
      return;
    }

    const term = match[1].toLowerCase();
    const candidates = state.users.filter(u =>
      (u.nombre_completo || '').toLowerCase().includes(term) ||
      (u.email || '').toLowerCase().includes(term)
    );

    if (candidates.length === 0) {
      box.classList.add('hidden');
      return;
    }

    box.classList.remove('hidden');
    box.innerHTML = candidates.map(u => {
      const display = u.nombre_completo || u.email.split('@')[0];
      return `
        <div class="mention-option" onclick="selectMentionUser('${u.id}', '${escapeHtml(display)}')">
          <strong>@${escapeHtml(display)}</strong>
          <span style="font-size:11px; color:var(--text-muted);">${escapeHtml(u.rol)}</span>
        </div>
      `;
    }).join('');
  };

  window.selectMentionUser = function (userId, displayName) {
    const ta = document.getElementById('noteContenido');
    const box = document.getElementById('mentionAutocompleteBox');
    if (!ta) return;

    const val = ta.value;
    const cursorPos = ta.selectionStart || val.length;
    const textBefore = val.slice(0, cursorPos);
    const textAfter = val.slice(cursorPos);
    const replaced = textBefore.replace(/@([a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_]*)$/, `@${displayName} `);

    ta.value = replaced + textAfter;
    ta.focus();
    if (box) box.classList.add('hidden');

    if (!state.pendingMentionIds.includes(userId)) {
      state.pendingMentionIds.push(userId);
    }
    const chipsBox = document.getElementById('taggedUsersChips');
    if (chipsBox) {
      chipsBox.textContent = `🔔 Se notificará a ${state.pendingMentionIds.length} miembro(s) del equipo`;
    }
  };

  function highlightMentionsHtml(text) {
    const escaped = escapeHtml(text);
    return escaped.replace(/(@[a-zA-Z0-9áéíóúÁÉÍÓÚñÑ_ ]{2,28})/g, '<strong style="color:var(--brand-primary); background:var(--brand-light); padding:1px 5px; border-radius:4px;">$1</strong>');
  }

  // =========================================================================
  // PIPELINE KANBAN CON FORECAST PONDERADO, RECONTACTO Y ALERTAS DE ESTANCAMIENTO
  // =========================================================================
  async function renderOperativoPipeline() {
    setTopbar('Pipeline Comercial & Forecast Ponderado', 'Arrastra tarjetas entre etapas · Incluye columna de Recontacto Programado');
    const tenantId = state.activeTenantId;
    const { data: companies } = await supabase.from('companies').select('*').eq('id_tenant', tenantId);
    state.companies = filterCompaniesByRole(companies || []);
    const metrics = computeCommercialMetrics(state.companies);
    const perms = getRolePerms();

    const activeStages = PIPELINE_STAGES.filter(s => s.id !== 'perdido');

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:var(--bg-surface); padding:12px 16px; border-radius:10px; border:1px solid var(--border-color);">
        <div class="toolbar" style="gap:18px; font-size:13px;">
          <span>Cartera Bruta: <strong>S/ ${metrics.bruto.toFixed(2)}</strong></span>
          <span>Forecast Ponderado: <strong style="color:var(--brand-primary);">S/ ${metrics.forecastPonderado.toFixed(2)}</strong></span>
          <span>ARPU Ganado: <strong style="color:var(--success);">S/ ${metrics.arpu.toFixed(0)}</strong></span>
        </div>
        <div class="toolbar">
          ${perms.canEdit ? `<button class="btn-primary btn-sm" onclick="openNewClientModal()">+ Nueva Oportunidad</button>` : ''}
        </div>
      </div>

      <div class="kanban-wrapper">
        ${activeStages.map(st => {
          const items = state.companies.filter(c => c.etapa_pipeline === st.id);
          const sum = items.reduce((acc, x) => acc + (Number(x.valor_estimado) || 0), 0);
          const weighted = sum * st.prob;
          return `
            <div class="kanban-col" data-stage="${st.id}"
                 ondragover="handleKanbanDragOver(event)"
                 ondragleave="handleKanbanDragLeave(event)"
                 ondrop="handleKanbanDrop(event, '${st.id}')">
              <div class="kanban-col-head">
                <span style="color:${st.color};">● ${st.label} (${Math.round(st.prob * 100)}%)</span>
                <span class="badge badge-neutral">${items.length}</span>
              </div>
              <div class="kanban-col-sum">Bruto: S/ ${sum.toFixed(0)} · Pond.: S/ ${weighted.toFixed(0)}</div>
              ${items.length === 0
                ? `<div style="font-size:12px; color:var(--text-muted); padding:16px 4px; text-align:center;">Arrastra aquí</div>`
                : items.map(c => {
                  const daysIdle = getDaysInactive(c);
                  const isStale = st.id !== 'ganado' && st.id !== 'recontacto' && daysIdle >= 5;
                  return `
                    <div class="kanban-item ${isStale ? 'rotting' : ''}" draggable="${perms.canEdit ? 'true' : 'false'}"
                         style="border-left-color:${isStale ? '#DC2626' : st.color};"
                         ondragstart="handleKanbanDragStart(event, '${c.id}')"
                         ondragend="handleKanbanDragEnd(event)">
                      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:4px;">
                        <div style="font-weight:700; font-size:13px; cursor:pointer; color:var(--text-primary);" onclick="navigateTo('ficha', '${c.id}')">
                          ${escapeHtml(c.nombre_fantasia || c.razon_social)}
                        </div>
                        ${(() => {
                          const th = computeDealThermometer(c, 1, []);
                          return `<span class="thermo-pill ${th.tierClass}" title="${escapeHtml(th.friction)}">${th.icon} ${th.score}</span>`;
                        })()}
                      </div>
                      <div style="font-size:11px; color:var(--text-secondary); margin-top:2px;">${escapeHtml(c.razon_social)}</div>
                      <div style="font-weight:700; font-size:13px; color:var(--brand-primary); margin:8px 0;">
                        S/ ${(Number(c.valor_estimado) || 0).toFixed(2)}
                      </div>
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        <button class="btn-secondary btn-sm" style="padding:4px 8px; font-size:11px;" onclick="navigateTo('ficha', '${c.id}')">Ficha 360°</button>
                        ${perms.canEdit && st.id !== 'ganado' ? `<button class="btn-secondary btn-sm" style="padding:4px 8px; font-size:11px;" onclick="advanceStage('${c.id}', '${st.id}')">Avanzar →</button>` : ''}
                      </div>
                    </div>
                  `;
                }).join('')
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

    if (targetStage === 'recontacto') {
      const comp = state.companies.find(x => x.id === id);
      openRecontactoModal(id, comp ? (comp.nombre_fantasia || comp.razon_social) : 'Cliente', 'pipeline');
      return;
    }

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
      const movedComp = state.companies.find(x => x.id === id);
      await executeAutoFlowOnStageChange(id, movedComp ? (movedComp.nombre_fantasia || movedComp.razon_social) : 'Cliente', targetStage, movedComp?.valor_estimado || 0);
      showToast('Oportunidad actualizada a: ' + targetStage, 'success');
      await renderOperativoPipeline();
    } catch (err) {
      showToast('Error al mover tarjeta: ' + err.message, 'error');
    }
  };

  window.advanceStage = async function (companyId, currentStage) {
    const order = ['prospecto', 'contactado', 'reunion_agendada', 'cotizacion_enviada', 'negociacion', 'ganado'];
    if (currentStage === 'recontacto') {
      // Reactivar desde recontacto directo a negociación
      try {
        await supabase.from('companies').update({ etapa_pipeline: 'negociacion', fecha_actualizacion: new Date().toISOString() }).eq('id', companyId);
        showToast('Oportunidad reactivada a Negociación', 'success');
        await renderOperativoPipeline();
      } catch (err) {
        showToast('Error: ' + err.message, 'error');
      }
      return;
    }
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
      const advComp = state.companies.find(x => x.id === companyId);
      await executeAutoFlowOnStageChange(companyId, advComp ? (advComp.nombre_fantasia || advComp.razon_social) : 'Cliente', next, advComp?.valor_estimado || 0);
      showToast('Oportunidad movida a: ' + next, 'success');
      await renderOperativoPipeline();
    } catch (err) {
      showToast('Error al mover: ' + err.message, 'error');
    }
  };

  // =========================================================================
  // EQUIPO Y MATRIZ GRANULAR DE ROLES (PERSISTENCIA GLOBAL + ALTA Y BAJA/ELIMINAR)
  // =========================================================================
  function getStoredTeamUsers(tenantId) {
    try {
      const all = JSON.parse(localStorage.getItem('kinetio_team_members_v1') || '{}');
      return Array.isArray(all[tenantId]) ? all[tenantId] : [];
    } catch {
      return [];
    }
  }

  function saveStoredTeamUser(tenantId, userObj) {
    try {
      const all = JSON.parse(localStorage.getItem('kinetio_team_members_v1') || '{}');
      const list = Array.isArray(all[tenantId]) ? all[tenantId] : [];
      const idx = list.findIndex(x => (x.id && userObj.id && x.id === userObj.id) || (x.email && userObj.email && x.email.toLowerCase() === userObj.email.toLowerCase()));
      if (idx !== -1) list[idx] = { ...list[idx], ...userObj };
      else list.push(userObj);
      all[tenantId] = list;
      localStorage.setItem('kinetio_team_members_v1', JSON.stringify(all));

      // Asegurar que no esté en la lista de eliminados
      const delAll = JSON.parse(localStorage.getItem('kinetio_team_deleted_v1') || '{}');
      if (Array.isArray(delAll[tenantId])) {
        delAll[tenantId] = delAll[tenantId].filter(k => k !== (userObj.email || '').toLowerCase() && k !== userObj.id);
        localStorage.setItem('kinetio_team_deleted_v1', JSON.stringify(delAll));
      }
    } catch {}
  }

  function removeStoredTeamUser(tenantId, userId, userEmail) {
    try {
      const emailKey = (userEmail || '').toLowerCase();
      const all = JSON.parse(localStorage.getItem('kinetio_team_members_v1') || '{}');
      if (Array.isArray(all[tenantId])) {
        all[tenantId] = all[tenantId].filter(x => x.id !== userId && (x.email || '').toLowerCase() !== emailKey);
        localStorage.setItem('kinetio_team_members_v1', JSON.stringify(all));
      }
      state.sessionUsers = state.sessionUsers.filter(x => x.id !== userId && (x.email || '').toLowerCase() !== emailKey);

      const delAll = JSON.parse(localStorage.getItem('kinetio_team_deleted_v1') || '{}');
      const delList = Array.isArray(delAll[tenantId]) ? delAll[tenantId] : [];
      if (userId && !delList.includes(userId)) delList.push(userId);
      if (emailKey && !delList.includes(emailKey)) delList.push(emailKey);
      delAll[tenantId] = delList;
      localStorage.setItem('kinetio_team_deleted_v1', JSON.stringify(delAll));
    } catch {}
  }

  function mergeTenantUsersList(tenantId, dbUsers = []) {
    let deletedKeys = [];
    try {
      const delAll = JSON.parse(localStorage.getItem('kinetio_team_deleted_v1') || '{}');
      deletedKeys = Array.isArray(delAll[tenantId]) ? delAll[tenantId] : [];
    } catch {}

    const storedList = getStoredTeamUsers(tenantId);
    const prevUsers = Array.isArray(state.users) ? state.users : [];
    const mergedMap = new Map();

    const addCandidate = (u) => {
      if (!u) return;
      const k = (u.email || u.id || '').toLowerCase();
      if (!k) return;
      if (deletedKeys.includes(k) || deletedKeys.includes(u.id)) return;
      mergedMap.set(k, { ...mergedMap.get(k), ...u });
    };

    // 1. Incluir siempre al usuario autenticado actual si pertenece al tenant o es Super Admin
    if (state.profile && (state.profile.id_tenant === tenantId || state.isSuperAdmin)) {
      addCandidate({ ...state.profile, id_tenant: state.profile.id_tenant || tenantId });
    }

    // 2. Usuarios ya cargados previamente en memoria
    prevUsers.forEach(u => {
      if (!u.id_tenant || u.id_tenant === tenantId) addCandidate(u);
    });

    // 3. Usuarios devueltos por servidor / Supabase
    dbUsers.forEach(u => addCandidate(u));

    // 4. Usuarios guardados localmente para este tenant
    storedList.forEach(su => addCandidate(su));

    // 5. Usuarios agregados en la sesión actual
    state.sessionUsers.forEach(su => {
      if (!su.id_tenant || su.id_tenant === tenantId) addCandidate(su);
    });

    return Array.from(mergedMap.values()).sort((a, b) =>
      String(a.nombre_completo || '').localeCompare(String(b.nombre_completo || ''))
    );
  }

  async function fetchTenantUsersFromServer(tenantId) {
    const serverPromise = fetch('/api/manage-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'list', id_tenant: tenantId })
    })
      .then(async r => (r.ok ? await r.json() : { users: [] }))
      .catch(() => ({ users: [] }));

    const directDbPromise = supabase
      .from('profiles')
      .select('*')
      .eq('id_tenant', tenantId)
      .order('nombre_completo', { ascending: true })
      .then(res => res.data || [])
      .catch(() => []);

    const [srvRes, directUsers] = await Promise.all([serverPromise, directDbPromise]);
    const srvUsers = Array.isArray(srvRes?.users) ? srvRes.users : [];
    const combined = [...directUsers, ...srvUsers];

    // Persistir en caché local todos los usuarios válidos recibidos de la BD para evitar cualquier parpadeo
    combined.forEach(u => {
      if (u && (u.email || u.id)) {
        saveStoredTeamUser(tenantId, { ...u, id_tenant: u.id_tenant || tenantId });
      }
    });

    return mergeTenantUsersList(tenantId, combined);
  }

  async function renderOperativoUsuarios() {
    setTopbar('Equipo & Matriz Granular de Roles', 'Alta, edición, activación y baja de colaboradores');
    const tenantId = state.activeTenantId;
    state.users = await fetchTenantUsersFromServer(tenantId);

    const perms = getRolePerms();
    const limitUsers = state.tenant?.limite_usuarios || 3;
    const shownUsersCount = Math.max(state.users.length, state.profile ? 1 : 0);
    const limitLabel = limitUsers >= 999 ? 'Ilimitado' : `${shownUsersCount} / ${limitUsers} usuarios`;

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h2>Colaboradores en ${escapeHtml(state.tenant?.nombre_empresa || 'la Empresa')} (${state.users.length})</h2>
            <span style="font-size:12px; color:var(--text-secondary);">Haz clic en el estado (Activo/Inactivo) para pausar acceso o en 🗑️ para quitar al colaborador.</span>
          </div>
          <div class="toolbar">
            <span class="badge badge-purple">Cupo Plan: ${limitLabel}</span>
            ${perms.canManageUsers ? `<button type="button" class="btn-primary btn-sm" onclick="openNewUserModal()">+ Agregar Colaborador</button>` : ''}
          </div>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Colaborador</th>
                <th>Correo Electrónico</th>
                <th>Rol Operativo</th>
                <th>Estado Acceso</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${state.users.map(u => {
                const isActivo = (u.estado || 'activo') === 'activo';
                const canManageThis = perms.canManageUsers && u.id !== state.user?.id && u.rol !== 'super_admin';
                return `
                  <tr>
                    <td>
                      <div style="display:inline-flex; align-items:center; gap:8px;">
                        <span class="color-dot-indicator" style="background:${getUserColorScheme(u.id).border};" title="Color en Calendario"></span>
                        <strong>${escapeHtml(u.nombre_completo || 'Usuario')}</strong>
                      </div>
                    </td>
                    <td>
                      <div>${escapeHtml(u.email)}</div>
                      ${u.correo_respaldo ? `<div style="font-size:11px; color:var(--brand-primary);">🛡️ Respaldo: ${escapeHtml(u.correo_respaldo)}</div>` : ''}
                    </td>
                    <td>
                      ${canManageThis
                        ? `<select style="width:auto; padding:5px 10px; font-size:12px;" onchange="changeUserRole('${u.id}', '${escapeHtml(u.email)}', this.value)">
                            ${ROLE_DEFINITIONS.filter(r => r.code !== 'super_admin').map(r => `<option value="${r.code}" ${u.rol === r.code ? 'selected' : ''}>${r.name}</option>`).join('')}
                          </select>`
                        : `<span class="badge badge-purple">${escapeHtml(u.rol)}</span>`
                      }
                    </td>
                    <td>
                      ${canManageThis
                        ? `<button type="button" class="badge ${isActivo ? 'badge-success' : 'badge-warning'}" style="border:none; cursor:pointer;" title="Clic para cambiar estado" onclick="toggleUserActiveStatus('${u.id}', '${escapeHtml(u.email)}', '${isActivo ? 'inactivo' : 'activo'}')">
                            ${isActivo ? '✓ activo' : '⏸ inactivo (Activar)'}
                          </button>`
                        : `<span class="badge ${isActivo ? 'badge-success' : 'badge-warning'}">${escapeHtml(u.estado || 'activo')}</span>`
                      }
                    </td>
                    <td>
                      <div class="toolbar">
                        <button type="button" class="btn-secondary btn-sm" title="Copiar invitación y enlace de acceso" onclick="copyUserWelcomeCredentials('${escapeHtml(u.nombre_completo || 'Colaborador')}', '${escapeHtml(u.email)}', '${escapeHtml(u.rol)}')">📋 Invitar</button>
                        ${canManageThis
                          ? `<button type="button" class="btn-danger btn-sm" title="Eliminar colaborador" onclick="deleteTeamMember('${u.id}', '${escapeHtml(u.email)}', '${escapeHtml(u.nombre_completo || u.email)}')">🗑️</button>`
                          : ''
                        }
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>Matriz de Visibilidad y Permisos por Rol (Estándar Kinetio Core)</h2>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Rol / Perfil</th>
                <th>Alcance y Visibilidad</th>
                <th>Crear / Editar</th>
                <th>Exportar Base</th>
                <th>Eliminar / Admin</th>
              </tr>
            </thead>
            <tbody>
              ${ROLE_DEFINITIONS.map(r => `
                <tr>
                  <td><strong>${r.name}</strong></td>
                  <td style="font-size:13px; color:var(--text-secondary);">${r.scope}</td>
                  <td><span class="badge ${r.canEdit ? 'badge-success' : 'badge-neutral'}">${r.canEdit ? 'Permitido' : 'Solo Lectura'}</span></td>
                  <td><span class="badge ${r.canExport ? 'badge-success' : 'badge-danger'}">${r.canExport ? 'Permitido' : 'Bloqueado'}</span></td>
                  <td><span class="badge ${r.canDelete ? 'badge-success' : 'badge-neutral'}">${r.canDelete ? 'Sí' : 'No'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.openNewUserModal = function () {
    const limitUsers = state.tenant?.limite_usuarios || 3;
    if (limitUsers < 999 && state.users.length >= limitUsers) {
      showToast(`Tu plan actual permite hasta ${limitUsers} usuarios. Actualiza a Plan Pro o Business para sumar más.`, 'error');
      return;
    }

    const body = `
      <form id="formCreateCollaborator" class="form-grid">
        <div class="field-group">
          <label>Nombre Completo *</label>
          <input type="text" id="newCollabName" required placeholder="Ej. Alessio Reyes" />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Correo Electrónico *</label>
            <input type="email" id="newCollabEmail" required placeholder="alessio.reyes.2001@gmail.com" />
          </div>
          <div class="field-group">
            <label>Contraseña Inicial (mín. 6 caracteres) *</label>
            <input type="text" id="newCollabPass" required minlength="6" value="Peru1234" />
          </div>
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label>Rol Operativo en ${escapeHtml(state.tenant?.nombre_empresa || 'la Empresa')} *</label>
            <select id="newCollabRole">
              <option value="vendedor" selected>Vendedor Ejecutivo (Opera sus oportunidades e IA, sin exportación masiva)</option>
              <option value="coordinador">Coordinador Comercial (Ve todo el equipo, audita Forecast/Churn)</option>
              <option value="admin">Admin Empresa (Control total de la empresa y usuarios)</option>
              <option value="postventa">Postventa / Soporte (Clientes Ganados y Guardián Churn)</option>
              <option value="invitado">Invitado / Solo Lectura (Solo su empresa)</option>
              <option value="auditor">Auditor Externo (Revisa CRM + Torre Holding sin editar)</option>
            </select>
          </div>
          <div class="field-group">
            <label>Correo de Respaldo (Opcional · Admin)</label>
            <input type="email" id="newCollabBackupEmail" placeholder="respaldo@gmail.com" />
          </div>
        </div>
        <div style="background:var(--bg-subtle); padding:10px 12px; border-radius:8px; font-size:12px; color:var(--text-secondary);">
          🎨 Se le asignará automáticamente un color distinto en el Calendario Colaborativo (editable por el usuario en cualquier momento).
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" id="btnSaveCollab" class="btn-primary">Crear Acceso Ahora</button>
        </div>
      </form>
    `;
    openModal('Agregar Nuevo Colaborador al Equipo', body);

    document.getElementById('formCreateCollaborator').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveCollab');
      btn.disabled = true;
      btn.textContent = 'Creando cuenta...';

      const payload = {
        nombre_completo: document.getElementById('newCollabName').value.trim(),
        email: document.getElementById('newCollabEmail').value.trim().toLowerCase(),
        password: document.getElementById('newCollabPass').value,
        rol: document.getElementById('newCollabRole').value,
        correo_respaldo: (document.getElementById('newCollabBackupEmail')?.value || '').trim().toLowerCase(),
        id_tenant: state.activeTenantId
      };

      const fallbackId = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : 'usr_' + Date.now();

      let createdUserObj = {
        id: fallbackId,
        id_tenant: state.activeTenantId,
        nombre_completo: payload.nombre_completo,
        email: payload.email,
        rol: payload.rol,
        correo_respaldo: payload.correo_respaldo || '',
        estado: 'activo'
      };

      try {
        const resp = await fetch('/api/manage-users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'create', ...payload })
        });
        const rawText = await resp.text();
        let data = {};
        try { data = JSON.parse(rawText); } catch { data = { error: rawText }; }

        if (resp.ok && data?.user) {
          createdUserObj = {
            ...createdUserObj,
            ...data.user,
            id_tenant: data.user.id_tenant || state.activeTenantId,
            estado: 'activo'
          };
        } else {
          await supabase.from('profiles').upsert([createdUserObj], { onConflict: 'id' });
        }
      } catch {}

      saveStoredTeamUser(state.activeTenantId, createdUserObj);
      state.sessionUsers.push(createdUserObj);

      closeModal();
      copyUserWelcomeCredentials(payload.nombre_completo, payload.email, payload.rol, payload.password);
      showToast(`¡Colaborador ${payload.nombre_completo} creado! Invitación copiada al portapapeles`, 'success');
      await renderOperativoUsuarios();
    });
  };

  window.toggleUserActiveStatus = async function (targetUserId, targetEmail, newStatus) {
    try {
      await fetch('/api/manage-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update', user_id: targetUserId, updates: { estado: newStatus } })
      });
      const u = state.users.find(x => x.id === targetUserId || (x.email || '').toLowerCase() === (targetEmail || '').toLowerCase());
      if (u) {
        u.estado = newStatus;
        saveStoredTeamUser(state.activeTenantId, u);
      }
      showToast(`Estado actualizado a: ${newStatus.toUpperCase()}`, 'success');
      await renderOperativoUsuarios();
    } catch (err) {
      showToast('Error al cambiar estado: ' + err.message, 'error');
    }
  };

  window.changeUserRole = async function (targetUserId, targetEmail, newRole) {
    try {
      await fetch('/api/manage-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update', user_id: targetUserId, updates: { rol: newRole } })
      });
      const u = state.users.find(x => x.id === targetUserId || (x.email || '').toLowerCase() === (targetEmail || '').toLowerCase());
      if (u) {
        u.rol = newRole;
        saveStoredTeamUser(state.activeTenantId, u);
      }
      showToast('Rol actualizado correctamente', 'success');
      await renderOperativoUsuarios();
    } catch (err) {
      showToast('Error al cambiar rol: ' + err.message, 'error');
    }
  };


  window.copyUserWelcomeCredentials = async function (nombre, email, rol, passHint = '') {
    const empresa = state.tenant?.nombre_empresa || 'Kinetio Core';
    const msg = `¡Hola ${nombre}! 👋 Te damos la bienvenida a *${empresa}* en *Kinetio Core ARM*.\n\n🔗 *Acceso:* https://kinetio-core.vercel.app/\n✉️ *Usuario:* ${email}\n🔑 *Clave inicial:* ${passHint || '(Usa tu clave asignada o solicítala al Admin)'}\n🛡️ *Rol:* ${rol}\n\n💡 En la sección *Centro de Ayuda & IA* tienes una guía rápida de 15 minutos y soporte técnico 24/7.`;
    await copyTextToClipboard(msg);
  };

  window.deleteTeamMember = async function (targetUserId, targetEmail, displayName) {
    if (!confirm(`¿Eliminar definitivamente a "${displayName}" del equipo de esta empresa?`)) return;
    try {
      await fetch('/api/manage-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', user_id: targetUserId })
      });
    } catch {}
    removeStoredTeamUser(state.activeTenantId, targetUserId, targetEmail);
    showToast(`Colaborador "${displayName}" eliminado del equipo`, 'success');
    await renderOperativoUsuarios();
  };

  // =========================================================================
  // AGENTES ARM IA (NOMBRES PROPIOS DISTINTIVOS + CONSULTA EN LENGUAJE NATURAL)
  // =========================================================================
  async function renderOperativoAgentesIA() {
    state.magicImageBase64 = null;
    state.magicImageMime = null;
    setTopbar('Agentes ARM (Inteligencia Autónoma)', 'Tu equipo de especialistas IA con identidad propia operando 24/7');

    const tenantId = state.activeTenantId;
    if (!state.companies.length) {
      const { data: companies } = await supabase.from('companies').select('*').eq('id_tenant', tenantId);
      state.companies = filterCompaniesByRole(companies || []);
    }
    if (!state.tasks.length) {
      const { data: tasks } = await supabase.from('notes').select('*').eq('id_tenant', tenantId).eq('es_tarea', true).eq('estado_tarea', 'pendiente');
      state.tasks = tasks || [];
    }

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h2>⚡ Radar de Captura Express ("Pegar Texto o Imagen")</h2>
            <p style="font-size:12px; color:var(--text-secondary); margin-top:2px;">Pega un chat de WhatsApp, o pega/sube una foto de tarjeta de presentación, captura de chat o ficha RUC.</p>
          </div>
          <span class="ai-badge-live">Multimodal · Gemini Vision</span>
        </div>
        <div class="panel-body">
          <div class="field-group">
            <textarea id="magicCaptureInput" rows="3" onpaste="handleMagicPasteImage(event)" placeholder="Pega texto aquí o presiona Ctrl+V para pegar una captura de pantalla / foto..."></textarea>
          </div>
          <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div class="toolbar">
              <input type="file" id="magicImageFile" accept="image/*" class="hidden" onchange="handleMagicFileSelect(event)" />
              <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('magicImageFile').click()">🖼️ Subir Foto / Captura</button>
              <span style="font-size:12px; color:var(--text-muted);">o pega una imagen con Ctrl + V</span>
            </div>
            <button id="btnRunMagicCapture" class="btn-primary" onclick="runMagicCaptureAgent()">✨ Extraer Datos con IA</button>
          </div>
          <div id="magicImagePreviewBox" class="hidden" style="margin-top:12px; padding:10px; border:1px dashed var(--brand-primary); border-radius:8px; background:var(--brand-light); display:flex; align-items:center; justify-content:space-between; gap:12px;">
            <div style="display:flex; align-items:center; gap:12px;">
              <img id="magicImageThumb" src="" alt="Vista previa" style="max-height:72px; border-radius:6px; border:1px solid var(--border-color);" />
              <span style="font-size:12px; font-weight:600; color:var(--brand-primary);">Imagen lista para analizar con IA</span>
            </div>
            <button type="button" class="btn-danger btn-sm" onclick="clearMagicImage()">Quitar</button>
          </div>
          <div id="magicCapturePreview" class="hidden" style="margin-top:18px; padding-top:18px; border-top:1px solid var(--border-color);"></div>
        </div>
      </div>

      <div class="form-row-2" style="align-items:start;">
        <div class="panel-card">
          <div class="panel-header agent-card-header">
            <h2>🧭 Brújula de Cierre Diario</h2>
            <button id="btnAgent2" class="btn-primary btn-sm btn-nowrap" onclick="runDailyPrioritizer('agent2Output', 'btnAgent2')">Priorizar Hoy</button>
          </div>
          <div class="panel-body">
            <p style="font-size:13px; color:var(--text-secondary);">Analiza tus oportunidades activas, recontactos programados y tareas pendientes para indicarte las 3 acciones que más ingresos mueven hoy.</p>
            <div id="agent2Output" class="ai-output-box hidden"></div>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-header agent-card-header">
            <h2>🛡️ Centinela de Retención & Expansión</h2>
            <button id="btnAgent4" class="btn-primary btn-sm btn-nowrap" onclick="runGuardianAgent()">Auditar Cartera</button>
          </div>
          <div class="panel-body">
            <p style="font-size:13px; color:var(--text-secondary);">Detecta clientes en riesgo de abandono, recontactos listos para reactivar y cuentas listas para subir de plan o módulo.</p>
            <div id="agent4Output" class="ai-output-box hidden"></div>
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header agent-card-header">
          <h2>🔮 Oráculo de Cartera (Consulta en Lenguaje Natural)</h2>
          <span class="ai-badge-live btn-nowrap">Consulta en Vivo</span>
        </div>
        <div class="panel-body">
          <p style="font-size:13px; color:var(--text-secondary); margin-bottom:12px;">
            Pregunta en español natural sobre tus clientes, montos, recontactos o etapas (ej. <em>"¿Qué clientes tengo en cotización o negociación y cuánto suman?"</em>).
          </p>
          <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
            <input type="text" id="oracleQuestionInput" style="flex:1; min-width:240px;" placeholder="Escribe tu pregunta sobre tu cartera comercial..." />
            <button id="btnOracleQuery" class="btn-primary btn-sm btn-nowrap" onclick="runPortfolioOracleQuery()">Preguntar a la Cartera</button>
          </div>
          <div id="oracleAnswerBox" class="ai-output-box hidden"></div>
        </div>
      </div>
    `;
  }

  window.runPortfolioOracleQuery = async function () {
    const q = (document.getElementById('oracleQuestionInput')?.value || '').trim() || 'Resume el estado de mi cartera actual, montos por etapa y próximas acciones.';
    const btn = document.getElementById('btnOracleQuery');
    const out = document.getElementById('oracleAnswerBox');
    btn.disabled = true;
    btn.textContent = 'Consultando...';
    try {
      const compactCompanies = state.companies.map(c => ({
        empresa: c.nombre_fantasia || c.razon_social,
        ruc_dni: c.ruc_dni,
        etapa: c.etapa_pipeline,
        valor: c.valor_estimado,
        dias_sin_movimiento: getDaysInactive(c)
      }));
      const text = await callArmAgent('oraculo_cartera', {
        question: q,
        companies: compactCompanies,
        tasks: [{ tarea: 'Consulta del usuario: ' + q, vence: 'Hoy' }]
      });
      out.innerHTML = formatAiMarkdown(text);
      out.classList.remove('hidden');
    } catch (err) {
      showToast('Error en Oráculo de Cartera: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Preguntar a la Cartera';
    }
  };

  window.handleMagicPasteImage = function (e) {
    const items = e.clipboardData?.items || [];
    for (let item of items) {
      if (item.type && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) loadMagicImageFile(file);
        break;
      }
    }
  };

  window.handleMagicFileSelect = function (e) {
    const file = e.target.files?.[0];
    if (file) loadMagicImageFile(file);
  };

  function loadMagicImageFile(file) {
    const reader = new FileReader();
    reader.onload = function (ev) {
      state.magicImageBase64 = ev.target.result;
      state.magicImageMime = file.type || 'image/png';
      const box = document.getElementById('magicImagePreviewBox');
      const img = document.getElementById('magicImageThumb');
      if (img && box) {
        img.src = state.magicImageBase64;
        box.classList.remove('hidden');
      }
      showToast('Imagen cargada para análisis IA', 'success');
    };
    reader.readAsDataURL(file);
  }

  window.clearMagicImage = function () {
    state.magicImageBase64 = null;
    state.magicImageMime = null;
    document.getElementById('magicImagePreviewBox')?.classList.add('hidden');
    const inp = document.getElementById('magicImageFile');
    if (inp) inp.value = '';
  };

  window.runMagicCaptureAgent = async function () {
    const rawText = (document.getElementById('magicCaptureInput')?.value || '').trim();
    if (!rawText && !state.magicImageBase64) {
      showToast('Pega un texto o sube/pega una imagen para analizar', 'error');
      return;
    }

    const btn = document.getElementById('btnRunMagicCapture');
    const preview = document.getElementById('magicCapturePreview');
    btn.disabled = true;
    btn.textContent = state.magicImageBase64 ? 'Leyendo imagen y texto con IA...' : 'Analizando texto con IA...';

    try {
      const res = await callArmAgent('captura_magica', {
        rawText,
        imageBase64: state.magicImageBase64,
        imageMimeType: state.magicImageMime
      });
      state.lastMagicResult = res;

      preview.classList.remove('hidden');
      preview.innerHTML = `
        <h3 style="font-size:15px; margin-bottom:12px; color:var(--brand-primary);">✅ Datos Detectados por el Agente 1 (Verifica y guarda en 1 clic):</h3>
        <div class="form-grid">
          <div class="form-row-2">
            <div class="field-group">
              <label>Razón Social / Empresa *</label>
              <input type="text" id="mgRazon" value="${escapeHtml(res.razon_social || '')}" required />
            </div>
            <div class="field-group">
              <label>Nombre Comercial</label>
              <input type="text" id="mgFantasia" value="${escapeHtml(res.nombre_fantasia || '')}" />
            </div>
          </div>
          <div class="form-row-2">
            <div class="field-group">
              <label>RUC / DNI</label>
              <input type="text" id="mgRuc" value="${escapeHtml(res.ruc_dni || '')}" />
            </div>
            <div class="field-group">
              <label>Valor Estimado (S/)</label>
              <input type="number" step="1" id="mgValor" value="${Number(res.valor_estimado) || 139}" />
            </div>
          </div>
          <div class="form-row-2">
            <div class="field-group">
              <label>Contacto Detectado</label>
              <input type="text" id="mgCtNombre" value="${escapeHtml(res.contacto_nombre || '')}" />
            </div>
            <div class="field-group">
              <label>Teléfono / WhatsApp</label>
              <input type="text" id="mgCtTel" value="${escapeHtml(res.contacto_telefono || '')}" />
            </div>
          </div>
          <div class="field-group">
            <label>Resumen de Necesidad (Se guardará en el Timeline)</label>
            <textarea id="mgResumen" rows="2">${escapeHtml(res.resumen_necesidad || '')}</textarea>
          </div>
          <div class="field-group">
            <label>Próxima Tarea Sugerida por la IA</label>
            <input type="text" id="mgTarea" value="${escapeHtml(res.proxima_tarea || '')}" />
          </div>
          <div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px;">
            <button type="button" class="btn-primary" onclick="commitMagicCaptureToSupabase()">💾 Crear Empresa + Contacto + Tarea Ahora</button>
          </div>
        </div>
      `;
      showToast('Datos extraídos correctamente por el Agente 1', 'success');
    } catch (err) {
      showToast('Error Agente 1: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ Extraer Datos con IA';
    }
  };

  window.commitMagicCaptureToSupabase = async function () {
    const razon = (document.getElementById('mgRazon')?.value || '').trim();
    if (!razon) {
      showToast('Ingresa al menos la Razón Social o nombre del cliente', 'error');
      return;
    }

    try {
      const { data: comp, error: compErr } = await supabase
        .from('companies')
        .insert([{
          id_tenant: state.activeTenantId,
          razon_social: razon,
          nombre_fantasia: (document.getElementById('mgFantasia')?.value || '').trim(),
          ruc_dni: (document.getElementById('mgRuc')?.value || '').trim() || null,
          etapa_pipeline: 'prospecto',
          estado: 'prospecto',
          valor_estimado: parseFloat(document.getElementById('mgValor')?.value) || 0,
          origen: 'WhatsApp (IA)',
          id_usuario_creador: state.user.id
        }])
        .select()
        .single();

      if (compErr) throw compErr;

      const ctNombre = (document.getElementById('mgCtNombre')?.value || '').trim();
      const ctTel = (document.getElementById('mgCtTel')?.value || '').trim();
      let contactId = null;

      if (ctNombre || ctTel) {
        const { data: ct } = await supabase
          .from('contacts')
          .insert([{
            id_empresa: comp.id,
            id_tenant: state.activeTenantId,
            nombre_completo: ctNombre || razon,
            cargo: state.lastMagicResult?.contacto_cargo || '',
            telefono: ctTel,
            email: state.lastMagicResult?.contacto_email || '',
            es_contacto_principal: true
          }])
          .select()
          .single();
        if (ct) contactId = ct.id;
      }

      const resumen = (document.getElementById('mgResumen')?.value || '').trim();
      if (resumen) {
        await supabase.from('notes').insert([{
          id_tenant: state.activeTenantId,
          id_empresa: comp.id,
          id_contacto: contactId,
          contenido: '[Captura Mágica IA] ' + resumen,
          tipo: 'nota',
          es_tarea: false,
          id_usuario_autor: state.user.id
        }]);
      }

      const tarea = (document.getElementById('mgTarea')?.value || '').trim();
      if (tarea) {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(10, 0, 0, 0);
        await supabase.from('notes').insert([{
          id_tenant: state.activeTenantId,
          id_empresa: comp.id,
          id_contacto: contactId,
          contenido: tarea,
          tipo: 'tarea',
          es_tarea: true,
          fecha_vencimiento: tomorrow.toISOString(),
          estado_tarea: 'pendiente',
          id_usuario_autor: state.user.id
        }]);
      }

      showToast('¡Ficha 360°, contacto y tarea creados automáticamente!', 'success');
      await navigateTo('ficha', comp.id);
    } catch (err) {
      showToast('Error al guardar en base de datos: ' + err.message, 'error');
    }
  };

  window.runDailyPrioritizer = async function (outputBoxId, btnId) {
    const btn = document.getElementById(btnId);
    const out = document.getElementById(outputBoxId);
    if (!btn || !out) return;

    btn.disabled = true;
    const origText = btn.textContent;
    btn.textContent = 'Analizando prioridades...';

    try {
      const compactCompanies = state.companies.map(c => ({
        empresa: c.nombre_fantasia || c.razon_social,
        etapa: c.etapa_pipeline,
        valor: c.valor_estimado,
        dias_sin_movimiento: getDaysInactive(c)
      }));
      const compactTasks = state.tasks.filter(t => t.estado_tarea === 'pendiente').slice(0, 10).map(t => ({
        tarea: t.contenido,
        vence: t.fecha_vencimiento
      }));

      const text = await callArmAgent('priorizador_diario', {
        companies: compactCompanies,
        tasks: compactTasks
      });

      out.innerHTML = formatAiMarkdown(text);
      out.classList.remove('hidden');
    } catch (err) {
      showToast('Error Agente 2: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
    }
  };

  window.runGuardianAgent = async function () {
    const btn = document.getElementById('btnAgent4');
    const out = document.getElementById('agent4Output');
    btn.disabled = true;
    btn.textContent = 'Auditando cuentas...';

    try {
      const compactCompanies = state.companies.map(c => ({
        empresa: c.nombre_fantasia || c.razon_social,
        etapa: c.etapa_pipeline,
        valor: c.valor_estimado,
        estado: c.estado,
        dias_inactivo: getDaysInactive(c)
      }));

      const text = await callArmAgent('guardian_postventa', { companies: compactCompanies });
      out.innerHTML = formatAiMarkdown(text);
      out.classList.remove('hidden');
    } catch (err) {
      showToast('Error Agente 4: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Auditar Retención y Reactivación';
    }
  };

  window.runFichaCopiloto = async function () {
    const ctx = state.currentFichaContext;
    if (!ctx) return;

    const btn = document.getElementById('btnCopilotoFicha');
    const box = document.getElementById('fichaCopilotoBox');
    btn.disabled = true;
    btn.textContent = 'Redactando propuestas...';

    try {
      const res = await callArmAgent('copiloto_cierre', {
        companyProfile: getCompanyAiContext(state.activeTenantId),
        company: {
          nombre: ctx.company.nombre_fantasia || ctx.company.razon_social,
          etapa: ctx.company.etapa_pipeline,
          valor: ctx.company.valor_estimado
        },
        contact: ctx.contact ? {
          nombre: ctx.contact.nombre_completo,
          cargo: ctx.contact.cargo
        } : null,
        notes: ctx.notes.slice(0, 6).map(n => n.contenido)
      });

      const waMsg = res.whatsapp_mensaje || '';
      const cleanPhone = (ctx.contact?.telefono || '').replace(/[^0-9]/g, '');
      const waPhone = cleanPhone.startsWith('51') ? cleanPhone : (cleanPhone.length === 9 ? '51' + cleanPhone : cleanPhone);
      const waLink = waPhone ? `https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}` : '';

      box.classList.remove('hidden');
      box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <span class="ai-badge-live">💬 Agente 3: Copiloto de Cierre</span>
          <button class="btn-secondary btn-sm" onclick="document.getElementById('fichaCopilotoBox').classList.add('hidden')">Cerrar</button>
        </div>
        <div class="form-row-2">
          <div>
            <strong style="font-size:13px;">Opción 1: Mensaje Listo para WhatsApp</strong>
            <div class="ai-output-box" style="margin-top:6px;">${escapeHtml(waMsg)}</div>
            <div style="margin-top:8px; display:flex; gap:8px;">
              <button class="btn-secondary btn-sm" onclick="copyTextToClipboard(${JSON.stringify(waMsg)})">📋 Copiar Texto</button>
              ${waLink ? `<a href="${waLink}" target="_blank" rel="noopener" class="btn-success-soft btn-sm" style="text-decoration:none;">🚀 Abrir en WhatsApp</a>` : ''}
            </div>
          </div>
          <div>
            <strong style="font-size:13px;">Opción 2: Correo Formal (Asunto: ${escapeHtml(res.email_asunto || '')})</strong>
            <div class="ai-output-box" style="margin-top:6px;">${escapeHtml(res.email_cuerpo || '')}</div>
            <div style="margin-top:8px;">
              <button class="btn-secondary btn-sm" onclick="copyTextToClipboard(${JSON.stringify((res.email_asunto ? 'Asunto: ' + res.email_asunto + '\n\n' : '') + (res.email_cuerpo || ''))})">📋 Copiar Correo</button>
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      showToast('Error Agente 3: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ Redactar Seguimiento IA';
    }
  };

  window.copyTextToClipboard = async function (txt) {
    try {
      await navigator.clipboard.writeText(txt);
      showToast('Texto copiado al portapapeles', 'success');
    } catch {
      showToast('No se pudo copiar automáticamente', 'error');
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
            <input type="number" step="1" id="edCompValor" value="${Number(c.valor_estimado) || 0}" />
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
          id_tenant: state.activeTenantId,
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

  window.completeTaskNote = async function (noteId, companyId = null) {
    try {
      const { error } = await supabase.from('notes').update({ estado_tarea: 'completada' }).eq('id', noteId);
      if (error) throw error;
      showToast('Tarea completada', 'success');
      if (companyId) await renderOperativoFicha360(companyId);
      else await renderOperativoTareas();
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  // ================= CALENDARIO COLABORATIVO (COLORES POR USUARIO + VISTA MÓVIL) =================
  async function renderOperativoCalendario() {
    setTopbar(
      'Calendario Colaborativo de Equipo',
      'Identificación por color de usuario, vista móvil optimizada y detección automática de cruces'
    );

    const tenantId = state.activeTenantId;
    const [{ data: events }, mergedUsers] = await Promise.all([
      supabase.from('events').select('*').eq('id_tenant', tenantId).order('fecha_inicio', { ascending: true }),
      fetchTenantUsersFromServer(tenantId)
    ]);

    state.events = events || [];
    state.users = mergedUsers;

    const now = new Date();
    const expiredIds = state.events
      .filter(ev => ev.estado === 'programado' && ev.auto_completar && ev.fecha_fin && new Date(ev.fecha_fin) < now)
      .map(ev => ev.id);

    if (expiredIds.length > 0) {
      await supabase.from('events').update({ estado: 'completado' }).in('id', expiredIds);
      state.events.forEach(ev => {
        if (expiredIds.includes(ev.id)) ev.estado = 'completado';
      });
    }

    const filteredEvents = state.calUserFilter === 'all'
      ? state.events
      : state.events.filter(ev =>
          ev.id_creador === state.calUserFilter ||
          (Array.isArray(ev.participantes_internos) && ev.participantes_internos.includes(state.calUserFilter))
        );

    const year = state.calDate.getFullYear();
    const month = state.calDate.getMonth();
    const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const perms = getRolePerms();
    const myColor = getUserColorScheme(state.user?.id);

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="cal-toolbar">
        <div class="toolbar">
          <button class="btn-secondary btn-sm" onclick="changeCalMonth(-1)">◀</button>
          <strong style="font-size:16px; min-width:136px; text-align:center;">${monthNames[month]} ${year}</strong>
          <button class="btn-secondary btn-sm" onclick="changeCalMonth(1)">▶</button>
          <button class="btn-secondary btn-sm" onclick="resetCalToday()">Hoy</button>
        </div>

        <div class="toolbar">
          <button type="button" class="btn-secondary btn-sm" onclick="openCalendarColorModal()" title="Cambiar mi color en el calendario">
            <span class="color-dot-indicator" style="background:${myColor.border};"></span>
            <span>Mi Color</span>
          </button>

          <div style="display:flex; border:1px solid var(--border-color); border-radius:8px; overflow:hidden;">
            <button class="btn-sm" style="border:none; cursor:pointer; background:${state.calView === 'mes' ? 'var(--brand-primary)' : '#fff'}; color:${state.calView === 'mes' ? '#fff' : 'var(--text-primary)'}; font-weight:600;" onclick="setCalView('mes')">Mes</button>
            <button class="btn-sm" style="border:none; cursor:pointer; background:${state.calView === 'lista' ? 'var(--brand-primary)' : '#fff'}; color:${state.calView === 'lista' ? '#fff' : 'var(--text-primary)'}; font-weight:600;" onclick="setCalView('lista')">Agenda</button>
          </div>

          ${perms.canEdit ? `<button class="btn-primary btn-sm" onclick="openNewEventModal()">+ Nueva Reunión</button>` : ''}
        </div>
      </div>

      <!-- LEYENDA DE COLORES POR USUARIO (FILTRO RÁPIDO CON 1 TOQUE) -->
      <div class="cal-legend-bar">
        <div class="cal-legend-users">
          <button type="button" class="cal-user-chip-color ${state.calUserFilter === 'all' ? 'active-filter' : ''}" onclick="setCalUserFilter('all')">
            <span>👥 Todos (${state.events.length})</span>
          </button>
          ${state.users.map(u => {
            const uCol = getUserColorScheme(u.id);
            const firstName = (u.nombre_completo || u.email || 'Usuario').split(' ')[0];
            return `
              <button type="button" class="cal-user-chip-color ${state.calUserFilter === u.id ? 'active-filter' : ''}" onclick="setCalUserFilter('${u.id}')">
                <span class="color-dot-indicator" style="background:${uCol.border};"></span>
                <span>${escapeHtml(firstName)}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      ${state.calView === 'mes' ? renderCalendarMonthGrid(year, month, filteredEvents) : renderCalendarListView(filteredEvents)}

      ${perms.canEdit ? `<button type="button" class="cal-fab-mobile" onclick="openNewEventModal()" title="Nueva reunión">+</button>` : ''}
    `;
  }

  function renderCalendarMonthGrid(year, month, eventsList) {
    const firstDay = new Date(year, month, 1);
    let startWeekday = firstDay.getDay();
    startWeekday = startWeekday === 0 ? 6 : startWeekday - 1;

    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    const todayStr = new Date().toISOString().slice(0, 10);

    const dayHeaders = ['LU', 'MA', 'MI', 'JU', 'VI', 'SÁ', 'DO'];
    let cellsHtml = '';

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      cellsHtml += `<div class="cal-cell other-month"><div class="cal-cell-top"><span class="cal-day-num">${d}</span></div></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const isToday = dateStr === todayStr;
      const dayEvents = eventsList.filter(ev => (ev.fecha_inicio || '').slice(0, 10) === dateStr);
      const visibleEvents = dayEvents.slice(0, 3);
      const extraCount = dayEvents.length - visibleEvents.length;

      cellsHtml += `
        <div class="cal-cell ${isToday ? 'today' : ''}" onclick="openDayAgendaModal('${dateStr}')">
          <div class="cal-cell-top">
            <span class="cal-day-num">${day}</span>
            <button class="cal-add-mini" title="Agendar este día" onclick="event.stopPropagation(); openNewEventModal('', '${dateStr}')">+</button>
          </div>
          ${visibleEvents.map(ev => {
            const uCol = getUserColorScheme(ev.id_creador);
            const isCompleted = ev.estado === 'completado';
            const startT = formatTimeOnly(ev.fecha_inicio);
            const endT = formatTimeOnly(ev.fecha_fin);
            const timeRange = startT ? (endT && endT !== startT ? `${startT}–${endT}` : startT) : '';
            const fullTooltip = `${timeRange ? timeRange + ' · ' : ''}${ev.titulo}`;
            const pillStyle = isCompleted
              ? `background:#F1F5F9; color:#64748B; border-left-color:#94A3B8; text-decoration:line-through; opacity:0.75;`
              : `background:${uCol.bg}; color:${uCol.text}; border-left-color:${uCol.border};`;
            return `
              <div class="cal-event-pill" style="${pillStyle}" onclick="event.stopPropagation(); openEventDetailModal('${ev.id}')" title="${escapeHtml(fullTooltip)}">
                ${timeRange ? `<span class="cal-pill-time">${escapeHtml(timeRange)}</span> ` : ''}<span>${escapeHtml(ev.titulo)}</span>
              </div>
            `;
          }).join('')}
          ${extraCount > 0 ? `<div class="cal-more-pill" onclick="event.stopPropagation(); openDayAgendaModal('${dateStr}')">+${extraCount}</div>` : ''}
        </div>
      `;
    }

    const totalCells = startWeekday + daysInMonth;
    const remainder = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let i = 1; i <= remainder; i++) {
      cellsHtml += `<div class="cal-cell other-month"><div class="cal-cell-top"><span class="cal-day-num">${i}</span></div></div>`;
    }

    return `
      <div class="cal-grid-header">
        ${dayHeaders.map(d => `<div class="cal-day-name">${d}</div>`).join('')}
      </div>
      <div class="cal-grid-body">
        ${cellsHtml}
      </div>
    `;
  }

  window.openDayAgendaModal = function (dateStr) {
    const dayEvents = state.events.filter(ev => (ev.fecha_inicio || '').slice(0, 10) === dateStr);
    const perms = getRolePerms();
    const formattedDay = formatDate(dateStr + 'T12:00:00');

    const body = `
      <div class="form-grid">
        ${dayEvents.length === 0
          ? `<p style="font-size:13px; color:var(--text-secondary); text-align:center; padding:12px 0;">No hay reuniones programadas para el ${formattedDay}.</p>`
          : dayEvents.map(ev => {
              const uCol = getUserColorScheme(ev.id_creador);
              const creator = state.users.find(u => u.id === ev.id_creador);
              const isPresencial = (ev.descripcion || '').includes('[PRESENCIAL]');
              return `
                <div onclick="openEventDetailModal('${ev.id}')" style="padding:12px; border-radius:8px; background:${uCol.bg}; border-left:4px solid ${uCol.border}; cursor:pointer;">
                  <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; color:${uCol.text}; font-weight:700;">
                    <span>${formatTimeOnly(ev.fecha_inicio)} – ${formatTimeOnly(ev.fecha_fin)} · ${isPresencial ? '📍 Presencial' : '💻 Online'}</span>
                    <span>${escapeHtml(creator?.nombre_completo?.split(' ')[0] || '')}</span>
                  </div>
                  <div style="font-weight:700; font-size:14px; color:#0F172A; margin-top:4px;">${escapeHtml(ev.titulo)}</div>
                </div>
              `;
            }).join('')
        }
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cerrar</button>
          ${perms.canEdit ? `<button type="button" class="btn-primary" onclick="openNewEventModal('', '${dateStr}')">+ Agendar en este día</button>` : ''}
        </div>
      </div>
    `;
    openModal('Agenda del ' + formattedDay, body);
  };

  function renderCalendarListView(eventsList) {
    return `
      <div class="panel-card">
        <div class="panel-header">
          <h2>Cronograma Completo de Equipo (${eventsList.length} eventos)</h2>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Fecha y Horario</th>
                <th>Evento / Reunión</th>
                <th>Modalidad / Ubicación</th>
                <th>Responsable (Color)</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${eventsList.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:28px;">No hay eventos registrados para este filtro.</td></tr>`
                : eventsList.map(ev => {
                    const creator = state.users.find(u => u.id === ev.id_creador);
                    const uCol = getUserColorScheme(ev.id_creador);
                    const isPresencial = (ev.descripcion || '').includes('[PRESENCIAL]');
                    return `
                      <tr>
                        <td>
                          <strong>${formatDate(ev.fecha_inicio)}</strong>
                          <div style="font-size:12px; color:var(--text-secondary);">
                            ${formatTimeOnly(ev.fecha_inicio)} – ${formatTimeOnly(ev.fecha_fin)}
                          </div>
                        </td>
                        <td>
                          <strong style="cursor:pointer; color:var(--brand-primary);" onclick="openEventDetailModal('${ev.id}')">${escapeHtml(ev.titulo)}</strong>
                          <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml((ev.descripcion || '').replace('[PRESENCIAL]', '').replace('[ONLINE]', '').trim())}</div>
                        </td>
                        <td>
                          <span class="badge ${isPresencial ? 'badge-warning' : 'badge-info'}">
                            ${isPresencial ? '📍 Presencial' : '💻 Online'}
                          </span>
                          ${ev.link_reunion ? `<div style="font-size:12px; margin-top:4px;">${escapeHtml(ev.link_reunion)}</div>` : ''}
                        </td>
                        <td>
                          <div style="display:inline-flex; align-items:center; gap:6px; font-size:13px; font-weight:600;">
                            <span class="color-dot-indicator" style="background:${uCol.border};"></span>
                            <span>${escapeHtml(creator?.nombre_completo || 'Equipo')}</span>
                          </div>
                          <div style="font-size:11px; color:var(--text-secondary);">${(ev.participantes_internos || []).length} participantes</div>
                        </td>
                        <td>
                          <span class="badge ${ev.estado === 'completado' ? 'badge-success' : 'badge-purple'}">${escapeHtml(ev.estado || 'programado')}</span>
                        </td>
                        <td>
                          <button class="btn-secondary btn-sm" onclick="openEventDetailModal('${ev.id}')">Detalle</button>
                        </td>
                      </tr>
                    `;
                  }).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.changeCalMonth = async function (delta) {
    state.calDate.setMonth(state.calDate.getMonth() + delta);
    await renderOperativoCalendario();
  };

  window.resetCalToday = async function () {
    state.calDate = new Date();
    await renderOperativoCalendario();
  };

  window.setCalUserFilter = async function (val) {
    state.calUserFilter = val;
    await renderOperativoCalendario();
  };

  window.setCalView = async function (view) {
    state.calView = view;
    await renderOperativoCalendario();
  };

  window.openNewEventModal = function (prefillClient = '', prefillDate = '') {
    const baseDate = prefillDate || new Date().toISOString().slice(0, 10);
    const defaultStart = `${baseDate}T10:00`;
    const defaultEnd = `${baseDate}T11:00`;

    const body = `
      <form id="formNewEvent" class="form-grid">
        <div id="conflictWarningBox" class="conflict-banner hidden"></div>

        <div class="field-group">
          <label>Título de la Reunión / Evento *</label>
          <input type="text" id="evTitulo" required value="${prefillClient ? 'Reunión con ' + escapeHtml(prefillClient) : ''}" placeholder="Ej. Demo Comercial — Empresa ABC" />
        </div>

        <div class="form-row-2">
          <div class="field-group">
            <label>Tipo de Actividad</label>
            <select id="evTipo">
              <option value="reunion">🤝 Reunión Comercial / Demo</option>
              <option value="llamada">📞 Llamada / Videollamada</option>
              <option value="visita">🏢 Visita Técnica / Presencial</option>
              <option value="capacitacion">🎓 Onboarding / Capacitación</option>
              <option value="evento">📌 Evento Interno</option>
            </select>
          </div>
          <div class="field-group">
            <label>Modalidad</label>
            <select id="evModalidad" onchange="toggleEventModalityFields()">
              <option value="ONLINE">💻 Online (Meet / Zoom / Teams)</option>
              <option value="PRESENCIAL">📍 Presencial (Dirección y Referencia)</option>
            </select>
          </div>
        </div>

        <div class="form-row-2">
          <div class="field-group">
            <label>Inicio *</label>
            <input type="datetime-local" id="evInicio" value="${defaultStart}" required onchange="checkScheduleConflict()" />
          </div>
          <div class="field-group">
            <label>Fin (Duración) *</label>
            <input type="datetime-local" id="evFin" value="${defaultEnd}" required onchange="checkScheduleConflict()" />
          </div>
        </div>

        <div id="onlineFieldsBox" class="field-group">
          <label>Enlace de Videollamada (Meet / Zoom)</label>
          <input type="url" id="evLinkOnline" placeholder="https://meet.google.com/..." />
        </div>

        <div id="presencialFieldsBox" class="form-grid hidden">
          <div class="field-group">
            <label>Dirección Exacta *</label>
            <input type="text" id="evDireccion" placeholder="Ej. Av. La Marina 2340, San Miguel" />
          </div>
          <div class="field-group">
            <label>Referencia / Piso / Oficina</label>
            <input type="text" id="evReferencia" placeholder="Ej. Frente a Plaza San Miguel, Torre B Piso 4" />
          </div>
        </div>

        <div class="field-group">
          <label>Participantes Internos (Equipo — evita cruces de agenda)</label>
          <div class="team-checkbox-grid">
            ${state.users.map(u => {
              const uCol = getUserColorScheme(u.id);
              return `
                <label class="team-checkbox-item">
                  <input type="checkbox" name="evTeamMember" value="${u.id}" ${u.id === state.user?.id ? 'checked' : ''} style="width:auto;" onchange="checkScheduleConflict()" />
                  <span class="color-dot-indicator" style="background:${uCol.border};"></span>
                  <span>${escapeHtml(u.nombre_completo || u.email)}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>

        <div class="field-group">
          <label>Invitados Externos (Correos o nombres separados por coma)</label>
          <input type="text" id="evExternos" placeholder="Ej. gerente@cliente.com, Juan Pérez" />
        </div>

        <div class="field-group">
          <label>Agenda / Notas Previas</label>
          <textarea id="evDesc" rows="2" placeholder="Temas a tratar o requerimientos..."></textarea>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Agendar en Calendario</button>
        </div>
      </form>
    `;
    openModal('Agendar Evento Colaborativo', body);
    checkScheduleConflict();

    document.getElementById('formNewEvent').addEventListener('submit', async (e) => {
      e.preventDefault();
      const startVal = document.getElementById('evInicio').value;
      const endVal = document.getElementById('evFin').value;
      const startDate = new Date(startVal);
      const endDate = new Date(endVal);

      if (endDate <= startDate) {
        showToast('La hora de fin debe ser posterior a la hora de inicio', 'error');
        return;
      }

      const modalidad = document.getElementById('evModalidad').value;
      const linkOnline = document.getElementById('evLinkOnline').value.trim();
      const direccion = document.getElementById('evDireccion').value.trim();
      const referencia = document.getElementById('evReferencia').value.trim();
      const rawNotes = document.getElementById('evDesc').value.trim();

      const locationText = modalidad === 'PRESENCIAL'
        ? `${direccion}${referencia ? ' (Ref: ' + referencia + ')' : ''}`
        : linkOnline;

      const fullDesc = `[${modalidad}] ${rawNotes}`.trim();

      const selectedTeam = Array.from(document.querySelectorAll('input[name="evTeamMember"]:checked')).map(cb => cb.value);
      const externosArr = document.getElementById('evExternos').value
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);

      try {
        const { error } = await supabase.from('events').insert([{
          id_tenant: state.activeTenantId,
          id_creador: state.user.id,
          titulo: document.getElementById('evTitulo').value.trim(),
          descripcion: fullDesc,
          tipo: document.getElementById('evTipo').value,
          fecha_inicio: startDate.toISOString(),
          fecha_fin: endDate.toISOString(),
          link_reunion: locationText || null,
          participantes_internos: selectedTeam,
          participantes_externos: externosArr,
          estado: 'programado',
          auto_completar: true
        }]);
        if (error) throw error;
        closeModal();
        showToast('Evento agendado en el calendario de equipo', 'success');
        if (state.activeRoute === 'calendario') {
          await renderOperativoCalendario();
        }
      } catch (err) {
        showToast('Error al agendar: ' + err.message, 'error');
      }
    });
  };

  window.toggleEventModalityFields = function () {
    const mod = document.getElementById('evModalidad')?.value;
    const onlineBox = document.getElementById('onlineFieldsBox');
    const presBox = document.getElementById('presencialFieldsBox');
    if (mod === 'PRESENCIAL') {
      onlineBox.classList.add('hidden');
      presBox.classList.remove('hidden');
    } else {
      onlineBox.classList.remove('hidden');
      presBox.classList.add('hidden');
    }
  };

  window.checkScheduleConflict = function () {
    const startVal = document.getElementById('evInicio')?.value;
    const endVal = document.getElementById('evFin')?.value;
    const warnBox = document.getElementById('conflictWarningBox');
    if (!startVal || !endVal || !warnBox) return;

    const sNew = new Date(startVal).getTime();
    const eNew = new Date(endVal).getTime();
    const selectedUsers = Array.from(document.querySelectorAll('input[name="evTeamMember"]:checked')).map(cb => cb.value);

    const overlaps = state.events.filter(ev => {
      if (ev.estado === 'cancelado' || ev.estado === 'completado') return false;
      const sEv = new Date(ev.fecha_inicio).getTime();
      const eEv = new Date(ev.fecha_fin || ev.fecha_inicio).getTime();
      const timeOverlap = sNew < eEv && eNew > sEv;
      if (!timeOverlap) return false;
      const evUsers = [ev.id_creador, ...(ev.participantes_internos || [])];
      return selectedUsers.some(uid => evUsers.includes(uid));
    });

    if (overlaps.length > 0) {
      warnBox.innerHTML = `⚠️ <strong>Cruce de horario detectado:</strong> Ya existe "${escapeHtml(overlaps[0].titulo)}" (${formatTimeOnly(overlaps[0].fecha_inicio)} - ${formatTimeOnly(overlaps[0].fecha_fin)}) con uno de los participantes seleccionados.`;
      warnBox.classList.remove('hidden');
    } else {
      warnBox.classList.add('hidden');
    }
  };

  window.openEventDetailModal = function (eventId) {
    const ev = state.events.find(x => x.id === eventId);
    if (!ev) return;
    const isPresencial = (ev.descripcion || '').includes('[PRESENCIAL]');
    const cleanDesc = (ev.descripcion || '').replace('[PRESENCIAL]', '').replace('[ONLINE]', '').trim();
    const creator = state.users.find(u => u.id === ev.id_creador);
    const uCol = getUserColorScheme(ev.id_creador);
    const teamNames = (ev.participantes_internos || [])
      .map(uid => state.users.find(u => u.id === uid)?.nombre_completo)
      .filter(Boolean);

    const body = `
      <div style="display:flex; flex-direction:column; gap:14px; font-size:14px;">
        <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
          <span class="badge" style="background:${uCol.bg}; color:${uCol.text}; border:1px solid ${uCol.border};">
            ● ${escapeHtml(creator?.nombre_completo || 'Equipo')}
          </span>
          <span class="badge ${isPresencial ? 'badge-warning' : 'badge-info'}">${isPresencial ? '📍 Presencial' : '💻 Online'}</span>
          <span class="badge ${ev.estado === 'completado' ? 'badge-success' : 'badge-purple'}">${escapeHtml(ev.estado || 'programado')}</span>
        </div>

        <div>
          <span style="font-size:12px; color:var(--text-secondary); display:block;">Fecha y Horario</span>
          <strong>${formatDate(ev.fecha_inicio)} · ${formatTimeOnly(ev.fecha_inicio)} a ${formatTimeOnly(ev.fecha_fin)}</strong>
        </div>

        ${ev.link_reunion ? `
          <div>
            <span style="font-size:12px; color:var(--text-secondary); display:block;">${isPresencial ? 'Dirección y Referencia' : 'Enlace de Reunión'}</span>
            ${!isPresencial && ev.link_reunion.startsWith('http')
              ? `<a href="${escapeHtml(ev.link_reunion)}" target="_blank" rel="noopener" style="color:var(--brand-primary); font-weight:600;">${escapeHtml(ev.link_reunion)}</a>`
              : `<strong>${escapeHtml(ev.link_reunion)}</strong>`
            }
          </div>
        ` : ''}

        <div>
          <span style="font-size:12px; color:var(--text-secondary); display:block;">Equipo Participante</span>
          <strong>${teamNames.length ? escapeHtml(teamNames.join(', ')) : 'Solo creador'}</strong>
        </div>

        ${(ev.participantes_externos || []).length > 0 ? `
          <div>
            <span style="font-size:12px; color:var(--text-secondary); display:block;">Invitados Externos</span>
            <strong>${escapeHtml(ev.participantes_externos.join(', '))}</strong>
          </div>
        ` : ''}

        ${cleanDesc ? `
          <div>
            <span style="font-size:12px; color:var(--text-secondary); display:block;">Notas / Agenda</span>
            <p style="background:var(--bg-page); padding:10px; border-radius:8px; margin-top:4px;">${escapeHtml(cleanDesc)}</p>
          </div>
        ` : ''}

        <div class="modal-actions">
          <button type="button" class="btn-danger btn-sm" onclick="deleteEvent('${ev.id}')">Eliminar</button>
          ${ev.estado !== 'completado' ? `<button type="button" class="btn-success-soft btn-sm" onclick="completeEvent('${ev.id}')">✓ Marcar Realizada</button>` : ''}
          <button type="button" class="btn-secondary btn-sm" onclick="closeModal()">Cerrar</button>
        </div>
      </div>
    `;
    openModal(ev.titulo, body);
  };

  window.completeEvent = async function (eventId) {
    try {
      const { error } = await supabase.from('events').update({ estado: 'completado' }).eq('id', eventId);
      if (error) throw error;
      closeModal();
      showToast('Reunión marcada como realizada', 'success');
      await renderOperativoCalendario();
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  window.deleteEvent = async function (eventId) {
    if (!confirm('¿Eliminar esta reunión del calendario?')) return;
    try {
      const { error } = await supabase.from('events').delete().eq('id', eventId);
      if (error) throw error;
      closeModal();
      showToast('Reunión eliminada', 'success');
      await renderOperativoCalendario();
    } catch (err) {
      showToast('Error: ' + err.message, 'error');
    }
  };

  async function renderOperativoTareas() {
    setTopbar('Tareas & Recontactos Programados', 'Pendientes operativos y alertas de reactivación vinculadas a cada cuenta');
    const tenantId = state.activeTenantId;
    const [{ data: tasks }, { data: companies }] = await Promise.all([
      supabase.from('notes').select('*').eq('id_tenant', tenantId).eq('es_tarea', true).order('fecha_vencimiento', { ascending: true }),
      supabase.from('companies').select('id, razon_social, nombre_fantasia').eq('id_tenant', tenantId)
    ]);

    state.tasks = tasks || [];
    const compMap = {};
    (companies || []).forEach(c => { compMap[c.id] = c.nombre_fantasia || c.razon_social; });

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <h2>Listado de Tareas y Recontactos (${state.tasks.length})</h2>
          <div class="toolbar">
            ${getRolePerms().canEdit ? `<button type="button" class="btn-primary btn-sm" onclick="openNewTaskModal()">+ Nueva Tarea</button>` : `<span class="badge badge-neutral">Solo Lectura</span>`}
            <button type="button" class="btn-secondary btn-sm" onclick="navigateTo('clientes')">Ver Clientes</button>
          </div>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Cliente / Empresa</th>
                <th>Tarea / Motivo Recontacto</th>
                <th>Vencimiento</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              ${state.tasks.length === 0
                ? `<tr><td colspan="5" style="text-align:center; padding:28px;">No hay tareas de seguimiento registradas aún.</td></tr>`
                : state.tasks.map(t => `
                  <tr>
                    <td>
                      <strong style="cursor:pointer; color:var(--brand-primary);" onclick="navigateTo('ficha', '${t.id_empresa}')">
                        ${escapeHtml(compMap[t.id_empresa] || 'Cliente')}
                      </strong>
                    </td>
                    <td>${highlightMentionsHtml(t.contenido)}</td>
                    <td>${t.fecha_vencimiento ? formatDateTime(t.fecha_vencimiento) : 'Sin fecha'}</td>
                    <td>
                      <span class="badge ${t.estado_tarea === 'completada' ? 'badge-success' : 'badge-warning'}">
                        ${escapeHtml(t.estado_tarea || 'pendiente')}
                      </span>
                    </td>
                    <td>
                      ${t.estado_tarea !== 'completada'
                        ? `<button class="btn-success-soft btn-sm" onclick="completeTaskNote('${t.id}')">✓ Completar</button>`
                        : `<span style="font-size:12px; color:var(--text-muted);">Listo</span>`
                      }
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


  window.openNewTaskModal = function () {
    if (!getRolePerms().canEdit) {
      showToast('Tu rol es de solo lectura', 'error');
      return;
    }
    const tomorrowStr = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10) + 'T10:00';
    const compOptions = state.companies.length
      ? state.companies.map(c => `<option value="${c.id}">${escapeHtml(c.nombre_fantasia || c.razon_social)}</option>`).join('')
      : `<option value="">-- Selecciona o crea un cliente primero --</option>`;

    const body = `
      <form id="formNewTaskDirect" class="form-grid">
        <div class="field-group">
          <label>Cliente / Empresa Asociada *</label>
          <select id="tskCompanyId" required>${compOptions}</select>
        </div>
        <div class="field-group">
          <label>Descripción de la Tarea / Seguimiento *</label>
          <input type="text" id="tskContent" required placeholder="Ej. Llamar para confirmar reunión de cierre" />
        </div>
        <div class="field-group">
          <label>Fecha y Hora de Vencimiento *</label>
          <input type="datetime-local" id="tskDue" value="${tomorrowStr}" required />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">Guardar Tarea</button>
        </div>
      </form>
    `;
    openModal('Nueva Tarea de Seguimiento', body);

    document.getElementById('formNewTaskDirect').addEventListener('submit', async (e) => {
      e.preventDefault();
      const companyId = document.getElementById('tskCompanyId').value;
      if (!companyId) {
        showToast('Selecciona un cliente válido', 'error');
        return;
      }
      try {
        const { error } = await supabase.from('notes').insert([{
          id_tenant: state.activeTenantId,
          id_empresa: companyId,
          contenido: document.getElementById('tskContent').value.trim(),
          tipo: 'tarea',
          es_tarea: true,
          fecha_vencimiento: new Date(document.getElementById('tskDue').value).toISOString(),
          estado_tarea: 'pendiente',
          id_usuario_autor: state.user.id
        }]);
        if (error) throw error;
        closeModal();
        showToast('Tarea creada correctamente', 'success');
        await renderOperativoTareas();
      } catch (err) {
        showToast('Error al crear tarea: ' + err.message, 'error');
      }
    });
  };

  async function renderOperativoConfig() {
    setTopbar('Configuración de Rubro, Contexto IA y Módulos ERP', 'Personaliza el conocimiento comercial de tu IA, plantilla de rubro y flujos automáticos');
    const activeRubro = localStorage.getItem(`kinetio_rubro_${state.activeTenantId}`) || 'generico';
    const aiCtx = getCompanyAiContext(state.activeTenantId);
    const perms = getRolePerms();

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h2>🧠 Perfil Comercial de mi Empresa (Contexto para la IA)</h2>
            <span style="font-size:12px; color:var(--text-secondary);">Carga tus productos, precios y argumentos de venta para que todos los Agentes ARM personalicen sus mensajes</span>
          </div>
          <span class="ai-badge-live">Entrenamiento Instantáneo</span>
        </div>
        <div class="panel-body">
          <form id="formCompanyAiContext" class="form-grid">
            <div class="field-group">
              <label>¿Qué productos o servicios ofrecemos? *</label>
              <textarea id="aiCtxOferta" rows="2" placeholder="Ej. Software CRM/ERP modular para empresas en Perú y LATAM con IA integrada para captación por WhatsApp...">${escapeHtml(aiCtx.oferta || '')}</textarea>
            </div>
            <div class="form-row-2">
              <div class="field-group">
                <label>Planes, Precios o Promociones Vigentes</label>
                <input type="text" id="aiCtxPrecios" value="${escapeHtml(aiCtx.precios_planes || '')}" placeholder="Ej. Plan Start S/ 79, Pro S/ 139, Business S/ 299 (Setup S/ 0)" />
              </div>
              <div class="field-group">
                <label>Principal Diferencial frente a la Competencia</label>
                <input type="text" id="aiCtxDiferencial" value="${escapeHtml(aiCtx.diferencial || '')}" placeholder="Ej. Tarifa fija por empresa y adopción en 15 min" />
              </div>
            </div>
            <div style="display:flex; justify-content:flex-end;">
              <button type="submit" class="btn-primary btn-sm">💾 Guardar Contexto Comercial IA</button>
            </div>
          </form>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>1. Plantillas de Rubro (Adaptabilidad Instantánea)</h2>
          <span class="badge badge-purple">Rubro Activo: ${escapeHtml(RUBRO_TEMPLATES[activeRubro]?.nombre || 'Estándar Multi-Rubro')}</span>
        </div>
        <div class="panel-body">
          <div class="rubros-grid">
            ${Object.entries(RUBRO_TEMPLATES).map(([key, tpl]) => {
              const isSelected = key === activeRubro;
              return `
                <div class="module-card ${isSelected ? 'enabled' : ''}">
                  <div>
                    <div class="module-title">${tpl.nombre}</div>
                    <div class="module-desc">${tpl.desc}</div>
                  </div>
                  <button type="button" class="${isSelected ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="applyRubroTemplate('${key}')">
                    ${isSelected ? '✓ Plantilla Activa' : 'Aplicar Plantilla'}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <h2>2. Módulos ERP Plug & Play (Escalabilidad Progresiva)</h2>
        </div>
        <div class="panel-body">
          <div class="modules-grid">
            ${ERP_MODULES.map(m => {
              const isCoreIncluded = m.key === 'modulo_facturacion' && (!state.modules || state.modules[m.key] !== false);
              const active = isCoreIncluded || Boolean(state.modules && state.modules[m.key]);
              const waReqUrl = `https://wa.me/51942135455?text=${encodeURIComponent('Hola Kinetio Studio, deseo solicitar la activación del módulo "' + m.name + '" para ' + (state.tenant?.nombre_empresa || 'mi empresa') + '.')}`;
              return `
                <div class="module-card ${active ? 'enabled' : ''}">
                  <div>
                    <div class="module-title">${m.name}</div>
                    <div class="module-desc">${m.desc}</div>
                  </div>
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                    <span class="badge ${active ? 'badge-success' : 'badge-neutral'}">
                      ${active ? '✓ Activo' : 'Disponible'}
                    </span>
                    ${perms.canManageUsers
                      ? `<button type="button" class="btn-secondary btn-sm" onclick="toggleTenantErpModule('${m.key}', ${!active})">${active ? 'Desactivar' : 'Activar Módulo'}</button>`
                      : (!active ? `<a href="${waReqUrl}" target="_blank" rel="noopener" class="btn-secondary btn-sm" style="text-decoration:none;">💬 Solicitar activación</a>` : `<span style="font-size:11.5px; color:var(--success); font-weight:600;">Incluido en tu plan</span>`)
                    }
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-header">
          <div>
            <h2>3. Campos Personalizados Sin Código (Ficha 360°)</h2>
            <span style="font-size:12px; color:var(--text-secondary);">Agrega campos propios de tu operación o país al instante, sin depender de programación</span>
          </div>
          <span class="badge badge-purple">No-Code</span>
        </div>
        <div class="panel-body">
          ${perms.canManageUsers ? `
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
              <input type="text" id="newCustomFieldLabel" style="flex:1; min-width:220px;" placeholder="Ej. Dirección de entrega, Código cliente, País / Delegación..." />
              <button type="button" class="btn-primary btn-sm btn-nowrap" onclick="addTenantCustomField()">+ Agregar Campo</button>
            </div>
          ` : `
            <div style="display:flex; align-items:center; gap:8px; background:var(--bg-subtle); border:1px solid var(--border-color); padding:10px 14px; border-radius:8px; font-size:12.5px; color:var(--text-secondary); margin-bottom:12px;">
              <span>🔒</span>
              <span><strong>Requiere rol Administrador:</strong> Solo un Administrador puede crear o eliminar campos personalizados. Si necesitas uno nuevo, solicítalo al administrador de tu empresa.</span>
            </div>
          `}
          ${(() => {
            const cfs = getTenantCustomFields(state.activeTenantId);
            if (!cfs.length) {
              return `<p style="font-size:13px; color:var(--text-muted);">${perms.canManageUsers ? 'Aún no has creado campos personalizados. Los que agregues aparecerán automáticamente en cada Ficha 360°.' : 'No hay campos personalizados configurados aún para tu empresa.'}</p>`;
            }
            return `<div style="display:flex; flex-wrap:wrap; gap:8px;">
              ${cfs.map(cf => `
                <span class="badge badge-purple" style="padding:6px 12px; gap:8px;">
                  <span>${escapeHtml(cf.label)}</span>
                  ${perms.canManageUsers ? `<button type="button" style="background:none; border:none; color:var(--brand-primary); font-weight:800; cursor:pointer;" onclick="removeTenantCustomField('${cf.key}')">×</button>` : ''}
                </span>
              `).join('')}
            </div>`;
          })()}
        </div>
      </div>
    `;
  }

  window.updateCompanyCustomFieldInline = function (companyId, fieldKey, val) {
    saveCompanyCustomFieldValue(companyId, fieldKey, val);
    showToast('Campo personalizado guardado', 'success');
  };

  window.addTenantCustomField = async function () {
    const inp = document.getElementById('newCustomFieldLabel');
    const label = (inp?.value || '').trim();
    if (!label) {
      showToast('Escribe el nombre del campo nuevo', 'error');
      return;
    }
    const list = getTenantCustomFields(state.activeTenantId);
    const key = 'cf_' + Date.now();
    list.push({ key, label });
    saveTenantCustomFields(state.activeTenantId, list);
    showToast(`Campo "${label}" agregado a tus Fichas 360°`, 'success');
    await renderOperativoConfig();
  };

  window.removeTenantCustomField = async function (fieldKey) {
    const list = getTenantCustomFields(state.activeTenantId).filter(x => x.key !== fieldKey);
    saveTenantCustomFields(state.activeTenantId, list);
    showToast('Campo personalizado eliminado', 'success');
    await renderOperativoConfig();
  };

  window.downloadFullTenantBackupJSON = function () {
    if (!getRolePerms().canExport) {
      showToast('Solo Admin o Coordinador pueden descargar respaldos completos', 'error');
      return;
    }
    const backup = {
      exported_at: new Date().toISOString(),
      version: 'Kinetio Core v1.3.5 Enterprise',
      tenant: state.tenant?.nombre_empresa || 'Mi Empresa',
      companies: state.companies,
      tasks: state.tasks,
      events: state.events,
      custom_fields: getTenantCustomFields(state.activeTenantId)
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Kinetio_Backup_${(state.tenant?.nombre_empresa || 'Empresa').replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Respaldo completo JSON descargado', 'success');
  };

  window.applyRubroTemplate = async function (rubroKey) {
    localStorage.setItem(`kinetio_rubro_${state.activeTenantId}`, rubroKey);
    showToast(`Plantilla "${RUBRO_TEMPLATES[rubroKey]?.nombre}" aplicada a tu empresa`, 'success');
    await renderOperativoConfig();
  };

  window.toggleTenantErpModule = async function (moduleKey, enableVal) {
    try {
      const { error } = await supabase
        .from('tenant_modules')
        .upsert({ id_tenant: state.activeTenantId, [moduleKey]: enableVal }, { onConflict: 'id_tenant' });
      if (error) throw error;
      if (!state.modules) state.modules = {};
      state.modules[moduleKey] = enableVal;
      showToast(enableVal ? 'Módulo ERP activado' : 'Módulo ERP desactivado', 'success');
      await renderOperativoConfig();
    } catch (err) {
      showToast('No se pudo actualizar el módulo: ' + err.message, 'error');
    }
  };

  // =========================================================================
  // HITO 9 (v1.3.0): 10 MODELOS DE PROPUESTA COMERCIAL + KIT DE MARCA EN PDF
  // =========================================================================
  const PROPOSAL_TEMPLATES = [
    {
      id: 'dosier_corporativo',
      name: '01 · Dosier Ejecutivo',
      docTitle: 'PRESENTACIÓN Y PROPUESTA COMERCIAL',
      summary: 'Incluye Quiénes Somos, Metodología de Trabajo, Propuesta Económica, Condiciones y Firma.',
      showIntro: true,
      introTag: '01 · PROPUESTA DE VALOR',
      introTitle: 'Acompañamos el crecimiento de tu operación con resultados medibles',
      introLead: 'Presentamos una solución diseñada a la medida de tus objetivos comerciales y operativos, combinando agilidad en la implementación, acompañamiento cercano y transparencia total en la inversión.',
      cards: [
        { title: 'Enfoque Práctico', desc: 'Implementación rápida orientada a generar impacto real desde la primera semana.' },
        { title: 'Escalabilidad Modular', desc: 'Crece a tu ritmo sumando capacidades sin migraciones traumáticas.' },
        { title: 'Soporte Cercano', desc: 'Acompañamiento técnico y comercial continuo con tiempos de respuesta claros.' }
      ],
      stepsTag: '02 · METODOLOGÍA DE IMPLEMENTACIÓN',
      stepsTitle: 'Cuatro pasos simples para ponerlo en marcha',
      steps: [
        { title: 'Diagnóstico y Alineamiento', desc: 'Validamos alcance, metas y responsables del proyecto.' },
        { title: 'Configuración a Medida', desc: 'Preparamos el entorno y personalizamos cada entregable.' },
        { title: 'Capacitación Rápida', desc: 'Entrenamiento práctico para adopción inmediata del equipo.' },
        { title: 'Seguimiento y Mejora', desc: 'Monitoreo de resultados y optimización continua.' }
      ],
      clauses: `• Validez de la Propuesta: Los precios y condiciones se mantienen vigentes durante el plazo indicado en cabecera.
• Forma de Pago: Transferencia bancaria, Yape/Plin empresarial o medio acordado dentro de los primeros 5 días calendario.
• Confidencialidad: Toda la información intercambiada entre ambas partes es estrictamente confidencial.
• Aceptación: La aprobación de esta propuesta por correo o firma da inicio inmediato al cronograma acordado.`
    },
    {
      id: 'cotizacion_express',
      name: '02 · Cotización Express',
      docTitle: 'COTIZACIÓN COMERCIAL',
      summary: 'Formato directo de 1 página, ágil y limpio para envíos rápidos por WhatsApp o correo.',
      showIntro: false,
      clauses: `• Validez: Según plazo indicado en cabecera.
• Entrega / Inicio: Inmediato tras confirmación de pago u orden de servicio.
• Condición de Pago: Contado o según acuerdo comercial vigente.`
    },
    {
      id: 'servicios_b2b',
      name: '03 · Servicios B2B',
      docTitle: 'PROPUESTA DE SERVICIOS Y CONSULTORÍA B2B',
      summary: 'Estructura consultiva con diagnóstico, fases de ejecución, entregables y acuerdo de servicio.',
      showIntro: true,
      introTag: '01 · DIAGNÓSTICO Y OBJETIVO',
      introTitle: 'Solución consultiva orientada a eficiencia y retorno de inversión',
      introLead: 'Nuestro equipo especializado trabajará junto a tu organización para estructurar procesos, eliminar cuellos de botella y asegurar resultados verificables en cada hito.',
      cards: [
        { title: 'Diagnóstico Preciso', desc: 'Levantamiento inicial de brechas, indicadores y prioridades.' },
        { title: 'Entregables Claros', desc: 'Cada fase cierra con documentación y validación conjunta.' },
        { title: 'Transferencia de Conocimiento', desc: 'Tu equipo queda capacitado para operar con autonomía.' }
      ],
      stepsTag: '02 · FASES DE EJECUCIÓN',
      stepsTitle: 'Plan de trabajo estructurado por hitos',
      steps: [
        { title: 'Fase 1: Levantamiento', desc: 'Auditoría de situación actual y definición de KPIs.' },
        { title: 'Fase 2: Diseño de Solución', desc: 'Arquitectura de procesos y plan de acción detallado.' },
        { title: 'Fase 3: Despliegue', desc: 'Puesta en marcha supervisada junto a tu equipo.' },
        { title: 'Fase 4: Cierre y KPIs', desc: 'Evaluación de impacto y recomendaciones de continuidad.' }
      ],
      clauses: `• Cronograma: Las fechas de entrega se computan desde la aprobación de la propuesta y entrega de insumos iniciales.
• Forma de Pago: 50% al inicio del servicio y 50% contra conformidad de entrega final (o facturación mensual según alcance).
• Propiedad Intelectual: Todos los entregables desarrollados pertenecen al cliente una vez cancelado el servicio.`
    },
    {
      id: 'suscripcion_saas',
      name: '04 · Propuesta SaaS',
      docTitle: 'PROPUESTA DE SUSCRIPCIÓN DE SOFTWARE (SAAS)',
      summary: 'Enfocado en planes recurrentes, onboarding guiado, propiedad de datos y SLA cloud.',
      showIntro: true,
      introTag: '01 · PLATAFORMA EN LA NUBE',
      introTitle: 'Tecnología ágil con adopción rápida y cobro transparente',
      introLead: 'Ponemos a disposición de tu empresa una plataforma cloud lista para operar desde PC y móvil, sin instalaciones complejas ni costos ocultos por mantenimiento de servidores.',
      cards: [
        { title: 'Adopción < 15 Minutos', desc: 'Interfaz intuitiva diseñada para el uso diario real del equipo.' },
        { title: 'Actualizaciones Incluidas', desc: 'Mejoras continuas y respaldo seguro en la nube sin costo extra.' },
        { title: 'Propiedad 100% de Datos', desc: 'Tu información es tuya y exportable en formato estándar cuando desees.' }
      ],
      stepsTag: '02 · PUESTA EN MARCHA',
      stepsTitle: 'Activación rápida en 4 pasos',
      steps: [
        { title: 'Creación de Entorno', desc: 'Habilitación de accesos, roles y marca propia.' },
        { title: 'Carga de Datos', desc: 'Importación ordenada de tu cartera o catálogo actual.' },
        { title: 'Onboarding Guiado', desc: 'Sesión práctica para administradores y usuarios.' },
        { title: 'Soporte Continuo', desc: 'Acompañamiento técnico y revisiones periódicas.' }
      ],
      clauses: `• Implementación (Setup): Según detalle económico de la tabla superior.
• Modalidad de Pago: Suscripción recurrente prepagada dentro de los primeros 5 días calendario de cada ciclo.
• Revisión Anual: Las tarifas se mantienen fijas durante el periodo contratado; cualquier ajuste futuro se notifica con 30 días de anticipación.
• Disponibilidad Cloud: Servicio alojado en infraestructura cloud Tier-1; los datos pertenecen al 100% al cliente.`
    },
    {
      id: 'comercio_mayorista',
      name: '05 · Proforma Mayorista',
      docTitle: 'PROFORMA COMERCIAL Y PEDIDO MAYORISTA',
      summary: 'Ideal para ventas de productos, lotes, stock, condiciones de despacho y garantía.',
      showIntro: true,
      introTag: '01 · CONDICIONES DE SUMINISTRO',
      introTitle: 'Abastecimiento confiable con precios competitivos por volumen',
      introLead: 'Detallamos la proforma de productos solicitados con stock verificado y alternativas de despacho ágil para garantizar la continuidad de tu punto de venta.',
      cards: [
        { title: 'Stock Verificado', desc: 'Disponibilidad confirmada al momento de la emisión.' },
        { title: 'Despacho Coordinado', desc: 'Envíos a domicilio, recojo en almacén o agencia a provincia.' },
        { title: 'Garantía Comercial', desc: 'Respaldo directo ante cualquier falla de fábrica o empaque.' }
      ],
      stepsTag: '',
      stepsTitle: '',
      steps: [],
      clauses: `• Reserva de Stock: El stock se separa únicamente con la confirmación del abono o adelanto acordado.
• Despacho y Flete: Coordinado dentro de las 24–48 horas hábiles posteriores a la confirmación del pago.
• Comprobante: Emisión de Boleta o Factura Electrónica según datos fiscales del cliente.`
    },
    {
      id: 'telecom_isp',
      name: '06 · Telecom / ISP',
      docTitle: 'PROPUESTA TÉCNICO-COMERCIAL DE CONECTIVIDAD / VAS',
      summary: 'Orientada a ISPs, enlaces dedicados, servicios VAS/OTT, factibilidad, instalación y SLA.',
      showIntro: true,
      introTag: '01 · SOLUCIÓN DE CONECTIVIDAD Y SERVICIOS',
      introTitle: 'Infraestructura estable, soporte SLA y continuidad operativa',
      introLead: 'Presentamos nuestra oferta técnico-comercial diseñada para asegurar alta disponibilidad, baja latencia y acompañamiento técnico especializado para tu red o sede.',
      cards: [
        { title: 'Alta Disponibilidad (SLA)', desc: 'Monitoreo proactivo y canales de escalamiento técnico directo.' },
        { title: 'Instalación Certificada', desc: 'Pruebas de rendimiento y entrega con acta de conformidad.' },
        { title: 'Escalabilidad de Ancho/VAS', desc: 'Ampliación ágil de capacidad o servicios de valor agregado.' }
      ],
      stepsTag: '02 · DESPLIEGUE TÉCNICO',
      stepsTitle: 'Ruta de activación del servicio',
      steps: [
        { title: 'Validación de Factibilidad', desc: 'Confirmación técnica de cobertura y requerimientos.' },
        { title: 'Instalación / Aprovisionamiento', desc: 'Configuración en sitio o remota por personal técnico.' },
        { title: 'Pruebas de Aceptación', desc: 'Verificación de estabilidad, velocidad y accesos.' },
        { title: 'Operación y Soporte', desc: 'Inicio de facturación y soporte técnico continuo.' }
      ],
      clauses: `• Factibilidad Técnica: Sujeta a verificación final en campo o nodo al momento de la orden de servicio.
• Plazo de Instalación: Coordinado según cronograma técnico tras aprobación de la propuesta.
• Soporte Técnico: Atención de incidencias conforme al nivel de SLA contratado.`
    },
    {
      id: 'agencia_marketing',
      name: '07 · Agencia / Marketing',
      docTitle: 'PROPUESTA DE ESTRATEGIA DIGITAL Y MARKETING',
      summary: 'Estructura para retainers mensuales, pauta, contenido, métricas y entregables creativos.',
      showIntro: true,
      introTag: '01 · ESTRATEGIA DE CRECIMIENTO',
      introTitle: 'Impulsamos tu visibilidad, generación de leads y posicionamiento de marca',
      introLead: 'Diseñamos un plan integral de contenidos, pauta y optimización enfocado en atraer clientes calificados y medir el retorno real de cada campaña.',
      cards: [
        { title: 'Contenido que Convierte', desc: 'Piezas alineadas a tu identidad visual y propuesta de valor.' },
        { title: 'Optimización Continua', desc: 'Ajustes semanales basados en métricas de costo por lead.' },
        { title: 'Reporte Transparente', desc: 'Informe mensual claro de resultados y próximos pasos.' }
      ],
      stepsTag: '',
      stepsTitle: '',
      steps: [],
      clauses: `• Inversión en Pauta: El presupuesto publicitario en plataformas (Meta/Google/TikTok) se abona directamente a cada plataforma salvo acuerdo distinto.
• Aprobación de Contenido: Las parrillas y piezas se aprueban previamente antes de su publicación.
• Periodicidad: Servicio mensual renovable con reporte ejecutivo al cierre de cada ciclo.`
    },
    {
      id: 'eventos_catering',
      name: '08 · Eventos & Catering',
      docTitle: 'PROPUESTA DE SERVICIO DE CATERING Y EVENTOS',
      summary: 'Pensada para restaurantes, catering corporativo, reservas, logística y número de asistentes.',
      showIntro: true,
      introTag: '01 · EXPERIENCIA GASTRONÓMICA',
      introTitle: 'Atención impecable, insumos frescos y puntualidad garantizada',
      introLead: 'Preparamos una propuesta diseñada para que tus invitados disfruten de una experiencia memorable, con logística coordinada de principio a fin.',
      cards: [
        { title: 'Insumos Seleccionados', desc: 'Preparación fresca y presentación cuidada para cada asistente.' },
        { title: 'Puntualidad y Montaje', desc: 'Coordinación previa de horarios, menaje y entrega.' },
        { title: 'Flexibilidad de Menú', desc: 'Adaptación a preferencias dietéticas confirmadas con anticipación.' }
      ],
      stepsTag: '',
      stepsTitle: '',
      steps: [],
      clauses: `• Reserva de Fecha: Se confirma con el 50% de adelanto al menos 72 horas antes del evento.
• Saldo Final: Cancelación del 50% restante el día del evento o según acuerdo corporativo.
• Cambios de Asistentes: Ajustes en cantidad de personas hasta 48 horas antes de la fecha pactada.`
    },
    {
      id: 'proyecto_llave_mano',
      name: '09 · Llave en Mano',
      docTitle: 'PROPUESTA DE PROYECTO LLAVE EN MANO',
      summary: 'Para obras, instalaciones, desarrollos o implementaciones con pagos por hitos (50/30/20).',
      showIntro: true,
      introTag: '01 · ALCANCE LLAVE EN MANO',
      introTitle: 'Ejecución integral con control de hitos, calidad y garantía',
      introLead: 'Asumimos la gestión completa del proyecto desde la planificación hasta la entrega operativa, asegurando cumplimiento de plazos y estándares acordados.',
      cards: [
        { title: 'Un Solo Responsable', desc: 'Coordinación centralizada de recursos, avances y entregas.' },
        { title: 'Control por Hitos', desc: 'Validación formal en cada etapa clave del proyecto.' },
        { title: 'Garantía Post-Entrega', desc: 'Respaldo técnico tras la puesta en producción.' }
      ],
      stepsTag: '02 · HITOS DE ENTREGA',
      stepsTitle: 'Esquema de ejecución y conformidad',
      steps: [
        { title: 'Hito 1: Kick-off y Plan', desc: 'Aprobación de diseño/alcance y adelanto inicial (50%).' },
        { title: 'Hito 2: Avance Intermedio', desc: 'Entrega parcial verificable y segundo pago (30%).' },
        { title: 'Hito 3: Entrega Final', desc: 'Pruebas, capacitación y acta de conformidad (20%).' },
        { title: 'Hito 4: Garantía', desc: 'Acompañamiento post-entrega para estabilización.' }
      ],
      clauses: `• Forma de Pago por Hitos: 50% al inicio, 30% al avance intermedio y 20% contra entrega final.
• Cambios de Alcance: Cualquier requerimiento adicional fuera del detalle cotizado será presupuestado aparte previa aprobación.
• Garantía: Cobertura de soporte correctivo sobre lo entregado según plazo acordado.`
    },
    {
      id: 'renovacion_upgrade',
      name: '10 · Renovación / Upgrade',
      docTitle: 'PROPUESTA DE RENOVACIÓN Y UPGRADE PREFERENCIAL',
      summary: 'Especial para clientes activos que renuevan contrato o escalan a un plan superior.',
      showIntro: true,
      introTag: '01 · EVOLUCIÓN DE NUESTRA ALIANZA',
      introTitle: 'Beneficios preferenciales por continuidad y ampliación de capacidades',
      introLead: 'Agradecemos la confianza depositada en nuestro equipo. Presentamos las condiciones preferenciales para renovar tu servicio y desbloquear nuevas capacidades que impulsen tu siguiente etapa.',
      cards: [
        { title: 'Tarifa Preferencial', desc: 'Condiciones especiales por fidelidad y continuidad.' },
        { title: 'Cero Interrupciones', desc: 'Transición inmediata conservando el 100% de tu historial.' },
        { title: 'Nuevas Capacidades', desc: 'Acceso prioritario a funciones y soporte ampliado.' }
      ],
      stepsTag: '',
      stepsTitle: '',
      steps: [],
      clauses: `• Vigencia del Upgrade: Activación inmediata al confirmar esta propuesta sin pérdida de datos ni tiempos muertos.
• Condiciones Preferenciales: Válidas para renovaciones confirmadas antes de la fecha de vencimiento del ciclo actual.
• Facturación: Mantiene el mismo calendario de pago acordado previamente.`
    }
  ];

  function getTenantBrandKit(tenantId) {
    const isFounder = tenantId === state.homeTenantId;
    const defaults = {
      nombreMarca: state.tenant?.nombre_empresa || 'Kinetio Studio',
      eslogan: isFounder ? 'BY KINETIO STUDIO' : 'SOLUCIONES COMERCIALES A MEDIDA',
      colorPrimario: '#6B1FB1',
      colorSecundario: '#0F172A',
      rucEmisor: '',
      pieContacto: isFounder
        ? 'Kinetio Studio · San Miguel, Lima, Perú · kinetiostudio.com · contacto@kinetiostudio.com · WhatsApp: +51 942 135 455'
        : `${state.tenant?.nombre_empresa || 'Mi Empresa'} · Lima, Perú`,
      firmaNombre: state.profile?.nombre_completo || 'Dirección Comercial',
      firmaCargo: 'Dirección Comercial',
      logoDataUrl: ''
    };
    try {
      const saved = JSON.parse(localStorage.getItem(`kinetio_brand_kit_${tenantId}`) || 'null');
      return saved ? { ...defaults, ...saved } : defaults;
    } catch {
      return defaults;
    }
  }

  function saveTenantBrandKit(tenantId, kit) {
    try {
      localStorage.setItem(`kinetio_brand_kit_${tenantId}`, JSON.stringify(kit));
    } catch {}
  }

  window.openBrandKitModal = function () {
    const kit = getTenantBrandKit(state.activeTenantId);
    const body = `
      <form id="formBrandKit" class="form-grid">
        <p style="font-size:12.5px; color:var(--text-secondary);">
          Personaliza el logo, colores y pie de página de tus propuestas PDF. Todas las plantillas (Modelos 01 al 10) aplicarán automáticamente tu identidad visual.
        </p>

        <div class="form-row-2">
          <div class="field-group">
            <label>Nombre de Marca en PDF *</label>
            <input type="text" id="bkNombre" value="${escapeHtml(kit.nombreMarca)}" required />
          </div>
          <div class="field-group">
            <label>Eslogan / Subtítulo Corporativo</label>
            <input type="text" id="bkEslogan" value="${escapeHtml(kit.eslogan)}" placeholder="Ej. Soluciones B2B a Medida" />
          </div>
        </div>

        <div class="form-row-2">
          <div class="field-group">
            <label>Color Primario de Marca</label>
            <div style="display:flex; gap:8px; align-items:center;">
              <input type="color" id="bkColor1" value="${escapeHtml(kit.colorPrimario || '#6B1FB1')}" style="width:48px; height:38px; padding:2px; cursor:pointer;" />
              <input type="text" id="bkColor1Hex" value="${escapeHtml(kit.colorPrimario || '#6B1FB1')}" oninput="document.getElementById('bkColor1').value=this.value" />
            </div>
          </div>
          <div class="field-group">
            <label>Color Secundario / Títulos</label>
            <div style="display:flex; gap:8px; align-items:center;">
              <input type="color" id="bkColor2" value="${escapeHtml(kit.colorSecundario || '#0F172A')}" style="width:48px; height:38px; padding:2px; cursor:pointer;" />
              <input type="text" id="bkColor2Hex" value="${escapeHtml(kit.colorSecundario || '#0F172A')}" oninput="document.getElementById('bkColor2').value=this.value" />
            </div>
          </div>
        </div>

        <div class="field-group">
          <label>Logo de la Empresa (PNG / JPG / SVG)</label>
          <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap; padding:10px; border:1px dashed var(--border-color); border-radius:8px; background:var(--bg-subtle);">
            <div id="bkLogoPreviewWrap" style="width:52px; height:52px; border-radius:8px; background:#fff; border:1px solid var(--border-color); display:flex; align-items:center; justify-content:center; overflow:hidden;">
              ${kit.logoDataUrl ? `<img src="${kit.logoDataUrl}" style="max-width:100%; max-height:100%; object-fit:contain;" />` : `<span style="font-size:20px; font-weight:800; color:${escapeHtml(kit.colorPrimario)};">${escapeHtml((kit.nombreMarca || 'K').charAt(0).toUpperCase())}</span>`}
            </div>
            <input type="file" id="bkLogoFile" accept="image/*" class="hidden" onchange="handleBrandKitLogoSelect(event)" />
            <input type="hidden" id="bkLogoDataUrl" value="${escapeHtml(kit.logoDataUrl || '')}" />
            <div class="toolbar">
              <button type="button" class="btn-secondary btn-sm" onclick="document.getElementById('bkLogoFile').click()">🖼️ Subir Logo</button>
              <button type="button" class="btn-danger btn-sm" onclick="clearBrandKitLogo()">Quitar</button>
            </div>
          </div>
        </div>

        <div class="form-row-2">
          <div class="field-group">
            <label>Firma: Nombre del Ejecutivo</label>
            <input type="text" id="bkFirmaNombre" value="${escapeHtml(kit.firmaNombre)}" />
          </div>
          <div class="field-group">
            <label>Firma: Cargo / Puesto</label>
            <input type="text" id="bkFirmaCargo" value="${escapeHtml(kit.firmaCargo)}" />
          </div>
        </div>

        <div class="form-row-2">
          <div class="field-group">
            <label>RUC Emisor (Opcional)</label>
            <input type="text" id="bkRuc" value="${escapeHtml(kit.rucEmisor || '')}" placeholder="Ej. 20601234567" />
          </div>
          <div class="field-group">
            <label>Datos de Contacto en Pie de Página</label>
            <input type="text" id="bkPie" value="${escapeHtml(kit.pieContacto)}" placeholder="Dirección · Web · Correo · WhatsApp" />
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" class="btn-primary">💾 Guardar Kit de Marca</button>
        </div>
      </form>
    `;

    openModal('🎨 Kit de Marca para Propuestas PDF', body);

    document.getElementById('bkColor1')?.addEventListener('input', (e) => {
      const hex = document.getElementById('bkColor1Hex');
      if (hex) hex.value = e.target.value;
    });
    document.getElementById('bkColor2')?.addEventListener('input', (e) => {
      const hex = document.getElementById('bkColor2Hex');
      if (hex) hex.value = e.target.value;
    });

    document.getElementById('formBrandKit').addEventListener('submit', async (e) => {
      e.preventDefault();
      saveTenantBrandKit(state.activeTenantId, {
        nombreMarca: document.getElementById('bkNombre').value.trim(),
        eslogan: document.getElementById('bkEslogan').value.trim(),
        colorPrimario: document.getElementById('bkColor1').value || '#6B1FB1',
        colorSecundario: document.getElementById('bkColor2').value || '#0F172A',
        rucEmisor: document.getElementById('bkRuc').value.trim(),
        pieContacto: document.getElementById('bkPie').value.trim(),
        firmaNombre: document.getElementById('bkFirmaNombre').value.trim(),
        firmaCargo: document.getElementById('bkFirmaCargo').value.trim(),
        logoDataUrl: document.getElementById('bkLogoDataUrl').value || ''
      });
      closeModal();
      showToast('Kit de Marca guardado para tus propuestas PDF', 'success');
      if (state.activeRoute === 'cotizador') {
        await renderOperativoCotizador();
      }
    });
  };

  window.handleBrandKitLogoSelect = function (e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const maxDim = 420;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        // Mantener PNG transparente para logos sin fondo negro
        const dataUrl = canvas.toDataURL('image/png');
        const hiddenInp = document.getElementById('bkLogoDataUrl');
        const wrap = document.getElementById('bkLogoPreviewWrap');
        if (hiddenInp) hiddenInp.value = dataUrl;
        if (wrap) wrap.innerHTML = `<img src="${dataUrl}" style="max-width:100%; max-height:100%; object-fit:contain;" />`;
      };
      img.onerror = function () {
        const dataUrl = ev.target.result;
        const hiddenInp = document.getElementById('bkLogoDataUrl');
        const wrap = document.getElementById('bkLogoPreviewWrap');
        if (hiddenInp) hiddenInp.value = dataUrl;
        if (wrap) wrap.innerHTML = `<img src="${dataUrl}" style="max-width:100%; max-height:100%; object-fit:contain;" />`;
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  window.clearBrandKitLogo = function () {
    const hiddenInp = document.getElementById('bkLogoDataUrl');
    const wrap = document.getElementById('bkLogoPreviewWrap');
    if (hiddenInp) hiddenInp.value = '';
    if (wrap) wrap.innerHTML = `<span style="font-size:18px; color:var(--text-muted);">Sin logo</span>`;
  };

  async function renderOperativoCotizador(prefillCompanyId = null) {
    setTopbar(
      'Propuestas Ejecutivas & Cotizador PDF (10 Modelos)',
      'Elige entre 10 plantillas multi-rubro con tu Kit de Marca (logo y colores), Soles/Dólares e IGV 18%'
    );

    const tenantId = state.activeTenantId;
    if (!state.companies.length) {
      const { data: companies } = await supabase.from('companies').select('*').eq('id_tenant', tenantId).order('fecha_creacion', { ascending: false });
      state.companies = filterCompaniesByRole(companies || []);
    }

    const selectedComp = prefillCompanyId ? state.companies.find(c => c.id === prefillCompanyId) : (state.companies[0] || null);
    const brandKit = getTenantBrandKit(tenantId);

    const isHoldingFounderQuote = state.isSuperAdmin && tenantId === state.homeTenantId;
    if (!state.quoteItems) {
      const savedCat = getCustomQuoteCatalog();
      if (isHoldingFounderQuote) {
        state.quoteItems = [
          {
            concepto: 'Suscripción Kinetio Core — Plan Pro (Mensual)',
            descripcion: 'Hasta 10 usuarios · Contactos ilimitados · Agentes IA ilimitados · Calendario Equipo · 25 GB Storage',
            cantidad: 1,
            precioPen: 139
          },
          {
            concepto: 'Implementación y Onboarding Guiado',
            descripcion: 'Configuración de rubro, carga inicial y capacitación rápida de 15 minutos',
            cantidad: 1,
            precioPen: 0
          }
        ];
      } else if (savedCat.length > 0) {
        state.quoteItems = [{ ...savedCat[0], cantidad: 1 }];
      } else {
        state.quoteItems = [
          {
            concepto: 'Servicio / Producto Principal',
            descripcion: 'Descripción del alcance, características o entregable principal',
            cantidad: 1,
            precioPen: 250
          }
        ];
      }
    }

    const initialTpl = PROPOSAL_TEMPLATES[0];

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="ficha-grid" style="grid-template-columns: 1fr 400px;">
        <div>
          <div class="panel-card">
            <div class="panel-header">
              <h2>1. Datos del Cliente y Modelo de Propuesta (10 Plantillas)</h2>
              <button type="button" class="btn-secondary btn-sm" onclick="openBrandKitModal()">
                <span class="color-dot-indicator" style="background:${escapeHtml(brandKit.colorPrimario)};"></span>
                <span>🎨 Kit de Marca PDF</span>
              </button>
            </div>
            <div class="panel-body form-grid">
              <div class="form-row-2">
                <div class="field-group">
                  <label>Seleccionar Cliente Registrado</label>
                  <select id="qtClientSelect" onchange="onQuoteClientChange(this.value)">
                    <option value="">-- Personalizado / Nuevo --</option>
                    ${state.companies.map(c => `<option value="${c.id}" ${selectedComp && selectedComp.id === c.id ? 'selected' : ''}>${escapeHtml(c.nombre_fantasia || c.razon_social)} (${escapeHtml(c.ruc_dni || 'S/D')})</option>`).join('')}
                  </select>
                </div>
                <div class="field-group">
                  <label>Modelo de Propuesta (1 al 10)</label>
                  <select id="qtDocType" onchange="onProposalTemplateChange(this.value)">
                    ${PROPOSAL_TEMPLATES.map(tpl => `<option value="${tpl.id}">${tpl.name}</option>`).join('')}
                  </select>
                </div>
              </div>

              <div id="qtTemplateSummaryBox" style="background:var(--bg-subtle); border-left:3px solid ${escapeHtml(brandKit.colorPrimario)}; padding:8px 12px; border-radius:6px; font-size:12px; color:var(--text-secondary);">
                <strong>Plantilla activa:</strong> ${escapeHtml(initialTpl.summary)} · <strong>Marca:</strong> ${escapeHtml(brandKit.nombreMarca)}
              </div>

              <div class="form-row-2">
                <div class="field-group">
                  <label>Razón Social / Cliente *</label>
                  <input type="text" id="qtClientName" value="${escapeHtml(selectedComp ? (selectedComp.razon_social || selectedComp.nombre_fantasia) : '')}" placeholder="Ej. Inversiones Lima SAC" />
                </div>
                <div class="field-group">
                  <label>RUC / DNI</label>
                  <input type="text" id="qtClientRuc" value="${escapeHtml(selectedComp?.ruc_dni || '')}" placeholder="Ej. 20601234567" />
                </div>
              </div>

              <div class="form-row-2">
                <div class="field-group">
                  <label>Atención a (Contacto)</label>
                  <input type="text" id="qtContactName" placeholder="Ej. Gerencia General" />
                </div>
                <div class="field-group">
                  <label>Validez de la Propuesta</label>
                  <select id="qtValidity">
                    <option value="7 días calendario">7 días calendario</option>
                    <option value="15 días calendario" selected>15 días calendario</option>
                    <option value="30 días calendario">30 días calendario</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <h2>2. Ítems de la Propuesta Económica</h2>
              <div class="toolbar">
                ${(state.isSuperAdmin && state.activeTenantId === state.homeTenantId && getRolePerms().canEdit) ? `
                  <button type="button" class="btn-secondary btn-sm" onclick="addQuotePreset('start')">+ Plan Start (S/ 79)</button>
                  <button type="button" class="btn-secondary btn-sm" onclick="addQuotePreset('pro')">+ Plan Pro (S/ 139)</button>
                  <button type="button" class="btn-secondary btn-sm" onclick="addQuotePreset('business')">+ Business (S/ 299)</button>
                ` : ''}
                <button type="button" class="btn-secondary btn-sm" onclick="openCustomCatalogModal()">📦 Mi Catálogo</button>
                ${getRolePerms().canEdit ? `<button type="button" class="btn-primary btn-sm" onclick="addQuoteBlankItem()">+ Ítem Libre</button>` : ''}
              </div>
            </div>
            <div class="panel-body">
              <div id="quoteItemsList" style="display:flex; flex-direction:column; gap:12px;"></div>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <h2>3. Alcances, Condiciones y Cláusulas del Modelo</h2>
            </div>
            <div class="panel-body">
              <textarea id="qtClauses" rows="5">${escapeHtml(initialTpl.clauses)}</textarea>
            </div>
          </div>
        </div>

        <div>
          <div class="panel-card" style="position:sticky; top:92px;">
            <div class="panel-header">
              <h2>Moneda, Impuestos y Emisión PDF</h2>
            </div>
            <div class="panel-body form-grid">
              <div class="form-row-2">
                <div class="field-group">
                  <label>Moneda de Emisión</label>
                  <select id="qtCurrency" onchange="recalcQuoteSummary()">
                    <option value="PEN" selected>Soles (S/ PEN)</option>
                    <option value="USD">Dólares ($ USD Ref.)</option>
                  </select>
                </div>
                <div class="field-group">
                  <label>T.C. Referencial (A favor)</label>
                  <input type="number" id="qtExchangeRate" step="0.05" value="3.50" onchange="recalcQuoteSummary()" />
                </div>
              </div>

              <div class="field-group">
                <label>Tratamiento de IGV (18%)</label>
                <select id="qtIgvMode" onchange="recalcQuoteSummary()">
                  <option value="mas_igv" selected>Más IGV (+18%)</option>
                  <option value="incluido">IGV Incluido (18%)</option>
                  <option value="exonerado">Exonerado / Sin IGV (0%)</option>
                </select>
              </div>

              <div id="quoteTotalsBox" style="background:var(--bg-subtle); border-radius:10px; padding:16px; margin-top:6px; display:flex; flex-direction:column; gap:8px; font-size:14px;"></div>

              <button type="button" class="btn-primary btn-full" style="margin-top:8px; padding:14px;" onclick="generateExecutiveProposalPDF()">
                🖨️ Generar Propuesta PDF con mi Marca
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    renderQuoteItemsEditor();
    recalcQuoteSummary();
  }

  window.onProposalTemplateChange = function (tplId) {
    const tpl = PROPOSAL_TEMPLATES.find(x => x.id === tplId) || PROPOSAL_TEMPLATES[0];
    const kit = getTenantBrandKit(state.activeTenantId);
    const sumBox = document.getElementById('qtTemplateSummaryBox');
    const clBox = document.getElementById('qtClauses');
    if (sumBox) {
      sumBox.innerHTML = `<strong>Plantilla activa:</strong> ${escapeHtml(tpl.summary)} · <strong>Marca:</strong> ${escapeHtml(kit.nombreMarca)}`;
    }
    if (clBox && tpl.clauses) {
      clBox.value = tpl.clauses;
    }
  };

  window.onQuoteClientChange = function (companyId) {
    const c = state.companies.find(x => x.id === companyId);
    document.getElementById('qtClientName').value = c ? (c.razon_social || c.nombre_fantasia) : '';
    document.getElementById('qtClientRuc').value = c?.ruc_dni || '';
  };

  window.addQuotePreset = function (tier) {
    const presets = {
      start: {
        concepto: 'Suscripción Kinetio Core — Plan Start (Mensual)',
        descripcion: 'Hasta 3 usuarios · 1,000 contactos · Pipeline Kanban · Calendario Equipo · Agente IA (50 capturas/mes)',
        cantidad: 1,
        precioPen: 79
      },
      pro: {
        concepto: 'Suscripción Kinetio Core — Plan Pro (Mensual)',
        descripcion: 'Hasta 10 usuarios · Contactos ilimitados · Agentes IA ilimitados · 1 Módulo ERP incluido',
        cantidad: 1,
        precioPen: 139
      },
      business: {
        concepto: 'Suscripción Kinetio Core — Plan Business / Enterprise (Mensual)',
        descripcion: 'Usuarios ilimitados · Todos los módulos ERP activables · API/Webhooks · Soporte VIP prioritario',
        cantidad: 1,
        precioPen: 299
      }
    };
    if (presets[tier]) {
      state.quoteItems.push({ ...presets[tier] });
      renderQuoteItemsEditor();
      recalcQuoteSummary();
    }
  };

  function getCustomQuoteCatalog() {
    try {
      return JSON.parse(localStorage.getItem(`kinetio_catalog_${state.activeTenantId}`) || '[]');
    } catch {
      return [];
    }
  }

  window.saveCurrentItemToCatalog = function (idx) {
    const it = state.quoteItems[idx];
    if (!it || !it.concepto) return;
    const cat = getCustomQuoteCatalog();
    cat.push({ concepto: it.concepto, descripcion: it.descripcion || '', precioPen: Number(it.precioPen) || 0 });
    localStorage.setItem(`kinetio_catalog_${state.activeTenantId}`, JSON.stringify(cat));
    showToast(`"${it.concepto}" guardado en tu Catálogo Rápido`, 'success');
  };

  window.openCustomCatalogModal = function () {
    const cat = getCustomQuoteCatalog();
    const body = `
      <div class="form-grid">
        <p style="font-size:13px; color:var(--text-secondary);">
          Guarda tus productos o servicios frecuentes usando el botón <strong>💾 Catálogo</strong> en cualquier ítem de la cotización para reutilizarlos en 1 clic.
        </p>
        ${cat.length === 0
          ? `<div class="empty-box" style="padding:20px;"><p>Aún no has guardado ítems propios en tu catálogo.</p></div>`
          : cat.map((c, idx) => `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 12px; border:1px solid var(--border-color); border-radius:8px;">
              <div>
                <strong style="font-size:13.5px;">${escapeHtml(c.concepto)}</strong>
                <div style="font-size:12px; color:var(--text-secondary);">${escapeHtml(c.descripcion)} · <strong>S/ ${c.precioPen}</strong></div>
              </div>
              <div class="toolbar">
                <button type="button" class="btn-primary btn-sm" onclick="insertFromCatalog(${idx})">+ Agregar</button>
                <button type="button" class="btn-danger btn-sm" onclick="deleteFromCatalog(${idx})">×</button>
              </div>
            </div>
          `).join('')
        }
        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cerrar</button>
        </div>
      </div>
    `;
    openModal('📦 Catálogo Rápido de Productos y Servicios', body);
  };

  window.insertFromCatalog = function (idx) {
    const cat = getCustomQuoteCatalog();
    if (cat[idx]) {
      state.quoteItems.push({ ...cat[idx], cantidad: 1 });
      renderQuoteItemsEditor();
      recalcQuoteSummary();
      closeModal();
      showToast('Ítem agregado desde tu catálogo', 'success');
    }
  };

  window.deleteFromCatalog = function (idx) {
    const cat = getCustomQuoteCatalog();
    cat.splice(idx, 1);
    localStorage.setItem(`kinetio_catalog_${state.activeTenantId}`, JSON.stringify(cat));
    openCustomCatalogModal();
  };

  window.addQuoteBlankItem = function () {
    state.quoteItems.push({
      concepto: 'Servicio / Producto Adicional',
      descripcion: 'Detalle del alcance o entregable',
      cantidad: 1,
      precioPen: 100
    });
    renderQuoteItemsEditor();
    recalcQuoteSummary();
  };

  window.removeQuoteItem = function (idx) {
    state.quoteItems.splice(idx, 1);
    renderQuoteItemsEditor();
    recalcQuoteSummary();
  };

  window.updateQuoteItemField = function (idx, field, value) {
    if (!state.quoteItems[idx]) return;
    if (field === 'cantidad' || field === 'precioPen') {
      state.quoteItems[idx][field] = parseFloat(value) || 0;
    } else {
      state.quoteItems[idx][field] = value;
    }
    recalcQuoteSummary();
  };

  function renderQuoteItemsEditor() {
    const listBox = document.getElementById('quoteItemsList');
    if (!listBox) return;
    if (!state.quoteItems.length) {
      listBox.innerHTML = `<div class="empty-box"><p>Agrega al menos un servicio o producto arriba.</p></div>`;
      return;
    }

    const canEdit = getRolePerms().canEdit;
    listBox.innerHTML = state.quoteItems.map((it, idx) => `
      <div style="border:1px solid var(--border-color); border-radius:10px; padding:14px; background:var(--bg-page);">
        <div style="display:flex; justify-content:space-between; gap:10px; margin-bottom:8px;">
          <input type="text" value="${escapeHtml(it.concepto)}" placeholder="Concepto o Servicio" ${!canEdit ? 'disabled' : ''} oninput="updateQuoteItemField(${idx}, 'concepto', this.value)" style="font-weight:600;" />
          ${canEdit ? `<button type="button" class="btn-secondary btn-sm btn-nowrap" title="Guardar en mi catálogo" onclick="saveCurrentItemToCatalog(${idx})">💾 Catálogo</button>` : ''}
          ${canEdit ? `<button type="button" class="btn-danger btn-sm" onclick="removeQuoteItem(${idx})">×</button>` : ''}
        </div>
        <div style="margin-bottom:8px;">
          <input type="text" value="${escapeHtml(it.descripcion)}" placeholder="Descripción breve de lo que incluye" ${!canEdit ? 'disabled' : ''} oninput="updateQuoteItemField(${idx}, 'descripcion', this.value)" style="font-size:12px;" />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label style="font-size:11px;">Cantidad</label>
            <input type="number" min="1" value="${it.cantidad}" ${!canEdit ? 'disabled' : ''} oninput="updateQuoteItemField(${idx}, 'cantidad', this.value)" />
          </div>
          <div class="field-group">
            <label style="font-size:11px;">Precio Unitario Base (S/ sin decimales)</label>
            <input type="number" step="1" value="${it.precioPen}" ${!canEdit ? 'disabled' : ''} oninput="updateQuoteItemField(${idx}, 'precioPen', this.value)" />
          </div>
        </div>
      </div>
    `).join('');
  }

  function computeQuoteNumbers() {
    const currency = document.getElementById('qtCurrency')?.value || 'PEN';
    const tc = parseFloat(document.getElementById('qtExchangeRate')?.value) || 3.5;
    const igvMode = document.getElementById('qtIgvMode')?.value || 'mas_igv';

    const computedItems = state.quoteItems.map(it => {
      const unitDisplay = currency === 'USD'
        ? (it.precioPen === 0 ? 0 : Math.ceil(it.precioPen / tc))
        : Math.round(it.precioPen);
      const lineTotal = unitDisplay * (it.cantidad || 1);
      return { ...it, unitDisplay, lineTotal };
    });

    const rawSum = computedItems.reduce((acc, x) => acc + x.lineTotal, 0);
    let subtotal = rawSum;
    let igv = 0;
    let total = rawSum;

    if (igvMode === 'mas_igv') {
      subtotal = rawSum;
      igv = Math.round(subtotal * 0.18 * 100) / 100;
      total = subtotal + igv;
    } else if (igvMode === 'incluido') {
      total = rawSum;
      subtotal = Math.round((total / 1.18) * 100) / 100;
      igv = Math.round((total - subtotal) * 100) / 100;
    } else {
      subtotal = rawSum;
      igv = 0;
      total = rawSum;
    }

    const symbol = currency === 'USD' ? '$ ' : 'S/ ';
    return { currency, tc, igvMode, symbol, computedItems, subtotal, igv, total };
  }

  window.recalcQuoteSummary = function () {
    const box = document.getElementById('quoteTotalsBox');
    if (!box) return;
    const calc = computeQuoteNumbers();

    box.innerHTML = `
      <div style="display:flex; justify-content:space-between;">
        <span style="color:var(--text-secondary);">Subtotal / Base Imponible:</span>
        <strong>${calc.symbol}${calc.subtotal.toFixed(2)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between;">
        <span style="color:var(--text-secondary);">IGV (18%):</span>
        <strong>${calc.symbol}${calc.igv.toFixed(2)}</strong>
      </div>
      <div style="display:flex; justify-content:space-between; padding-top:8px; border-top:1px solid var(--border-color); font-size:17px; color:var(--brand-primary);">
        <strong>TOTAL PROPUESTA:</strong>
        <strong>${calc.symbol}${calc.total.toFixed(2)}</strong>
      </div>
      ${calc.currency === 'PEN'
        ? `<div style="font-size:11px; color:var(--text-muted); text-align:right;">Ref. Dólares (T.C. ${calc.tc.toFixed(2)}): $ ${Math.ceil(calc.total / calc.tc)}.00 USD</div>`
        : `<div style="font-size:11px; color:var(--text-muted); text-align:right;">Tarifa redondeada a favor (T.C. ref. S/ ${calc.tc.toFixed(2)})</div>`
      }
    `;
  };

  window.generateExecutiveProposalPDF = function () {
    const clientName = (document.getElementById('qtClientName')?.value || 'Cliente Corporativo').trim();
    const clientRuc = (document.getElementById('qtClientRuc')?.value || '').trim();
    const contactName = (document.getElementById('qtContactName')?.value || 'Gerencia').trim();
    const validity = document.getElementById('qtValidity')?.value || '15 días calendario';
    const tplId = document.getElementById('qtDocType')?.value || 'dosier_corporativo';
    const tpl = PROPOSAL_TEMPLATES.find(x => x.id === tplId) || PROPOSAL_TEMPLATES[0];
    const clauses = (document.getElementById('qtClauses')?.value || '').trim();
    const calc = computeQuoteNumbers();
    const kit = getTenantBrandKit(state.activeTenantId);
    const todayFormatted = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' });
    const pColor = kit.colorPrimario || '#6B1FB1';
    const sColor = kit.colorSecundario || '#0F172A';

    const logoBlockHtml = kit.logoDataUrl
      ? `<img src="${kit.logoDataUrl}" alt="Logo" style="max-width:44px; max-height:44px; object-fit:contain;" />`
      : (state.activeTenantId === state.homeTenantId
          ? `<svg width="28" height="28" viewBox="0 0 120 120" fill="none">
              <path d="M52 14H26C19.3726 14 14 19.3726 14 26V94C14 100.627 19.3726 106 26 106H94C100.627 106 106 100.627 106 94V44" stroke="${pColor}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M38 32V88" stroke="${pColor}" stroke-width="11" stroke-linecap="round"/>
              <path d="M40 62L84 26" stroke="${pColor}" stroke-width="11" stroke-linecap="round"/>
              <path d="M52 54L86 88" stroke="${pColor}" stroke-width="11" stroke-linecap="round"/>
            </svg>`
          : `<span style="font-size:22px; font-weight:800; color:${pColor};">${escapeHtml((kit.nombreMarca || 'E').charAt(0).toUpperCase())}</span>`
        );

    const introSectionHtml = tpl.showIntro ? `
      <div class="section">
        <div class="section-tag">${escapeHtml(tpl.introTag || '01 · PRESENTACIÓN')}</div>
        <h2>${escapeHtml(tpl.introTitle || '')}</h2>
        <p class="lead">${escapeHtml(tpl.introLead || '')}</p>
        ${Array.isArray(tpl.cards) && tpl.cards.length ? `
          <div class="grid-3">
            ${tpl.cards.map(c => `
              <div class="info-box">
                <h4>${escapeHtml(c.title)}</h4>
                <p>${escapeHtml(c.desc)}</p>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
      ${Array.isArray(tpl.steps) && tpl.steps.length ? `
        <div class="section">
          <div class="section-tag">${escapeHtml(tpl.stepsTag || '02 · METODOLOGÍA')}</div>
          <h2>${escapeHtml(tpl.stepsTitle || '')}</h2>
          <div class="grid-2">
            ${tpl.steps.map((st, i) => `
              <div class="step-card">
                <span class="step-num">${i + 1}</span>
                <div>
                  <h4>${escapeHtml(st.title)}</h4>
                  <p>${escapeHtml(st.desc)}</p>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    ` : '';

    const econTag = tpl.showIntro ? (tpl.steps?.length ? '03 · PROPUESTA ECONÓMICA' : '02 · PROPUESTA ECONÓMICA') : 'DETALLE ECONÓMICO';
    const condTag = tpl.showIntro ? (tpl.steps?.length ? '04 · CONDICIONES COMERCIALES' : '03 · CONDICIONES COMERCIALES') : 'CONDICIONES COMERCIALES';

    const htmlDoc = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(tpl.docTitle)} — ${escapeHtml(clientName)} | ${escapeHtml(kit.nombreMarca)}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@700;800&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Inter', sans-serif; color: ${sColor}; background: #FFFFFF; line-height: 1.55; padding: 36px 44px; max-width: 960px; margin: 0 auto; }
    .print-bar { background: #F8FAFC; border: 1px solid #CBD5E1; padding: 12px 18px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 26px; }
    .btn-print { background: ${pColor}; color: #FFF; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 20px; border-bottom: 3px solid ${pColor}; margin-bottom: 24px; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .logo-box { width: 52px; height: 52px; border: 1.5px solid #E2E8F0; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: #FFF; }
    .brand h1 { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 22px; font-weight: 800; color: ${sColor}; }
    .brand span { font-size: 11px; font-weight: 700; color: ${pColor}; letter-spacing: 0.1em; text-transform: uppercase; display: block; }
    .doc-meta { text-align: right; font-size: 12px; color: #475569; }
    .doc-meta strong { display: block; font-size: 14px; color: ${pColor}; margin-bottom: 2px; }
    .client-banner { background: #F8FAFC; border: 1px solid #E2E8F0; border-left: 4px solid ${pColor}; border-radius: 10px; padding: 16px 20px; margin-bottom: 26px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 13px; }
    .section { margin-bottom: 26px; }
    .section-tag { font-size: 11px; font-weight: 800; color: ${pColor}; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 6px; }
    h2 { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 18px; margin-bottom: 10px; color: ${sColor}; }
    .lead { font-size: 13.5px; color: #334155; margin-bottom: 16px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
    .grid-2 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .info-box { border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px; background: #FFFFFF; }
    .info-box h4 { font-size: 13px; color: ${pColor}; margin-bottom: 6px; }
    .info-box p { font-size: 12px; color: #475569; }
    .step-card { display: flex; gap: 12px; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px; align-items: flex-start; }
    .step-num { width: 26px; height: 26px; border-radius: 50%; background: ${pColor}; color: #FFF; font-weight: 800; font-size: 12px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .step-card h4 { font-size: 13px; margin-bottom: 4px; }
    .step-card p { font-size: 12px; color: #475569; }
    .clean-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12.5px; }
    .clean-table th { background: #F1F5F9; padding: 10px 12px; text-align: left; border-bottom: 2px solid ${pColor}; font-weight: 700; }
    .clean-table td { padding: 10px 12px; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
    .totals-wrap { display: flex; justify-content: flex-end; margin-top: 16px; }
    .totals-box { width: 320px; background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 14px 18px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .totals-final { display: flex; justify-content: space-between; padding-top: 8px; border-top: 2px solid ${pColor}; font-size: 16px; font-weight: 800; color: ${pColor}; margin-top: 6px; }
    .clauses-box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 16px; font-size: 12px; color: #334155; white-space: pre-line; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 32px; }
    .sign-box { border-top: 1.5px solid #94A3B8; padding-top: 8px; font-size: 12px; color: #475569; }
    .sign-box strong { display: block; color: ${sColor}; font-size: 13px; }
    .footer { margin-top: 30px; padding-top: 12px; border-top: 1px solid #E2E8F0; display: flex; justify-content: space-between; font-size: 11px; color: #64748B; gap: 12px; flex-wrap: wrap; }
    @media print { .print-bar { display: none; } body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <span style="font-size:13px; font-weight:600; color:${pColor};">Modelo: ${escapeHtml(tpl.name)} · Haz clic en Imprimir y elige "Guardar como PDF"</span>
    <button class="btn-print" onclick="window.print()">🖨️ Imprimir / Guardar PDF</button>
  </div>

  <div class="header">
    <div class="brand">
      <div class="logo-box">${logoBlockHtml}</div>
      <div>
        <h1>${escapeHtml(kit.nombreMarca)}</h1>
        ${kit.eslogan ? `<span>${escapeHtml(kit.eslogan)}</span>` : ''}
        ${kit.rucEmisor ? `<div style="font-size:11px; color:#64748B;">RUC: ${escapeHtml(kit.rucEmisor)}</div>` : ''}
      </div>
    </div>
    <div class="doc-meta">
      <strong>${escapeHtml(tpl.docTitle)}</strong>
      <div>Fecha: ${todayFormatted}</div>
      <div>Validez: ${escapeHtml(validity)}</div>
    </div>
  </div>

  <div class="client-banner">
    <div>
      <div style="color:#64748B; font-size:11px; text-transform:uppercase; font-weight:700;">Preparado para</div>
      <strong style="font-size:15px;">${escapeHtml(clientName)}</strong>
      ${clientRuc ? `<div>RUC / DNI: ${escapeHtml(clientRuc)}</div>` : ''}
    </div>
    <div>
      <div style="color:#64748B; font-size:11px; text-transform:uppercase; font-weight:700;">Atención & Ejecutivo</div>
      <div>Atención: <strong>${escapeHtml(contactName)}</strong></div>
      <div>Ejecutivo: ${escapeHtml(kit.firmaNombre)} · ${escapeHtml(kit.nombreMarca)}</div>
    </div>
  </div>

  ${introSectionHtml}

  <div class="section">
    <div class="section-tag">${econTag}</div>
    <h2>Inversión y Alcance (${calc.currency})</h2>
    <table class="clean-table">
      <thead>
        <tr>
          <th>Concepto / Servicio</th>
          <th style="text-align:center;">Cant.</th>
          <th style="text-align:right;">Valor Unit.</th>
          <th style="text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${calc.computedItems.map(it => `
          <tr>
            <td>
              <strong>${escapeHtml(it.concepto)}</strong>
              ${it.descripcion ? `<div style="font-size:11.5px; color:#475569; margin-top:2px;">${escapeHtml(it.descripcion)}</div>` : ''}
            </td>
            <td style="text-align:center;">${it.cantidad}</td>
            <td style="text-align:right;">${calc.symbol}${it.unitDisplay.toFixed(2)}</td>
            <td style="text-align:right;"><strong>${calc.symbol}${it.lineTotal.toFixed(2)}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="totals-wrap">
      <div class="totals-box">
        <div class="totals-row"><span>Subtotal:</span><span>${calc.symbol}${calc.subtotal.toFixed(2)}</span></div>
        <div class="totals-row"><span>IGV (18%):</span><span>${calc.symbol}${calc.igv.toFixed(2)}</span></div>
        <div class="totals-final"><span>TOTAL A PAGAR:</span><span>${calc.symbol}${calc.total.toFixed(2)}</span></div>
        <div style="font-size:11px; color:#64748B; margin-top:6px; text-align:right;">
          ${calc.currency === 'PEN'
            ? `Referencia en Dólares (T.C. ${calc.tc.toFixed(2)}): $ ${Math.ceil(calc.total / calc.tc)}.00 USD`
            : `Valores redondeados sin decimales (T.C. ref. S/ ${calc.tc.toFixed(2)})`
          }
        </div>
      </div>
    </div>
  </div>

  <div class="section">
    <div class="section-tag">${condTag}</div>
    <div class="clauses-box">${escapeHtml(clauses)}</div>
  </div>

  <div class="sign-grid">
    <div class="sign-box">
      <strong>${escapeHtml(kit.firmaNombre)}</strong>
      <span>${escapeHtml(kit.firmaCargo)} · ${escapeHtml(kit.nombreMarca)}</span>
    </div>
    <div class="sign-box">
      <strong>Conformidad y Aceptación</strong>
      <span>${escapeHtml(clientName)} · Firma / Nombre / Fecha</span>
    </div>
  </div>

  <div class="footer">
    <span>${escapeHtml(kit.pieContacto)}</span>
    <span>Generado con Kinetio Core</span>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (win) {
      win.document.open();
      win.document.write(htmlDoc);
      win.document.close();
    } else {
      showToast('Permite las ventanas emergentes (pop-ups) en tu navegador para ver el PDF', 'error');
    }
  };

  // =========================================================================
  // HITO 6: CENTRO DE AYUDA, ONBOARDING (<15 MIN) Y SOPORTE IA AUTOMATIZADO
  // =========================================================================
  async function renderOperativoAyuda() {
    setTopbar(
      'Centro de Ayuda, Onboarding (15 Min) & Soporte IA',
      'Guía rápida interactiva y especialista técnico disponible 24/7 sin esperar respuestas'
    );

    const storageKey = `kinetio_onboard_${state.user?.id || 'default'}`;
    let completedSteps = [];
    try {
      completedSteps = JSON.parse(localStorage.getItem(storageKey) || '[]');
    } catch {
      completedSteps = [];
    }

    const onboardingChecklist = [
      { id: 'step1', title: '1. Configura tu Rubro y Módulos ERP (Min 0–2)', desc: 'Ve a "Rubro & Módulos ERP" y selecciona la plantilla de tu giro de negocio.' },
      { id: 'step2', title: '2. Carga o Captura tus primeros prospectos (Min 2–5)', desc: 'Usa "Importar Excel/CSV" (Plantilla Oficial o IA) o pega un chat/foto en "Agentes ARM".' },
      { id: 'step3', title: '3. Mueve tu Pipeline Kanban y revisa tu Forecast (Min 5–8)', desc: 'Arrastra tarjetas entre etapas o usa "⏸️ Recontacto" para pausar clientes con fecha futura.' },
      { id: 'step4', title: '4. Etiqueta a tu equipo con @Menciones en Ficha 360° (Min 8–10)', desc: 'Abre un cliente, escribe @nombre en una nota y verifica la alerta en la campana superior 🔔.' },
      { id: 'step5', title: '5. Agenda una reunión en el Calendario Anti-Cruces (Min 10–13)', desc: 'Programa una cita Online o Presencial y comprueba la validación automática de horarios.' },
      { id: 'step6', title: '6. Genera tu primer Dosier Ejecutivo o Cotización PDF (Min 13–15)', desc: 'Entra a "Propuestas & Cotizador", elige Soles o Dólares, selecciona IGV 18% y descarga tu PDF.' }
    ];

    const doneCount = completedSteps.length;
    const pct = Math.round((doneCount / onboardingChecklist.length) * 100);

    const container = document.getElementById('viewContainer');
    container.innerHTML = `
      <div class="ficha-grid" style="grid-template-columns: 1fr 1fr;">
        <!-- COLUMNA IZQUIERDA: ASISTENTE DE SOPORTE IA EN VIVO -->
        <div>
          <div class="ai-hero-card">
            <span class="ai-badge-live">🤖 SOPORTE TÉCNICO AUTÓNOMO 24/7</span>
            <h2 style="font-size:17px; margin-top:8px;">¿Tienes alguna duda sobre cómo usar Kinetio Core?</h2>
            <p style="font-size:13px; color:var(--text-secondary); margin-bottom:12px;">
              Pregúntame cualquier cosa (ej. <em>"¿Cómo importo mi Excel?"</em>, <em>"¿Cómo calculo el IGV en una propuesta?"</em>, <em>"¿Qué puede hacer un Vendedor vs Coordinador?"</em>).
            </p>
            <div class="field-group">
              <textarea id="helpAiQuestion" rows="3" placeholder="Escribe aquí tu consulta operativa..."></textarea>
            </div>
            <div style="margin-top:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <div class="toolbar">
                <button type="button" class="btn-secondary btn-sm" onclick="askPresetHelpQuestion('¿Cómo importo mi archivo Excel o CSV sin usar la plantilla oficial?')">Importar Excel</button>
                <button type="button" class="btn-secondary btn-sm" onclick="askPresetHelpQuestion('¿Cómo funciona la etapa Recontacto y el Forecast Ponderado?')">Recontacto y Forecast</button>
              </div>
              <button type="button" id="btnAskHelpAi" class="btn-primary btn-sm" onclick="submitHelpAiQuestion()">✨ Consultar al Asistente</button>
            </div>
            <div id="helpAiAnswerBox" class="ai-output-box hidden"></div>
          </div>

          <div class="panel-card">
            <div class="panel-header">
              <h2>Escalamiento Técnico Directo (SLA Garantizado)</h2>
            </div>
            <div class="panel-body" style="font-size:13.5px; color:var(--text-secondary); display:flex; flex-direction:column; gap:10px;">
              <p>Si necesitas asistencia especializada sobre tu cuenta o ampliación de módulos ERP, nuestro canal oficial de soporte atiende exclusivamente vía correo corporativo protegido:</p>
              <div style="background:var(--bg-subtle); padding:12px 14px; border-radius:8px; border:1px solid var(--border-color); color:var(--text-primary);">
                <strong>Versión Activa:</strong> Kinetio Core v1.3.5 Enterprise<br><strong>Correo Oficial de Soporte:</strong> soporte@kinetiostudio.com · <strong>WhatsApp:</strong> +51 942 135 455<br>
                <span style="font-size:12px; color:var(--text-secondary);">Plan Actual: <strong>${escapeHtml((state.tenant?.plan || 'pro').toUpperCase())}</strong> · Incluye diagnóstico remoto seguro</span>
              </div>
              <div class="toolbar">
                <a href="mailto:soporte@kinetiostudio.com?subject=${encodeURIComponent('Solicitud de Soporte — ' + (state.tenant?.nombre_empresa || 'Kinetio Core'))}" class="btn-secondary btn-sm" style="text-decoration:none;">
                  ✉️ Abrir Ticket por Correo
                </a>
                ${getRolePerms().canExport ? `<button type="button" class="btn-secondary btn-sm" onclick="downloadFullTenantBackupJSON()">⬇️ Descargar Respaldo Completo (JSON)</button>` : ''}
              </div>
              <div style="font-size:11.5px; color:var(--text-muted); border-top:1px solid var(--border-color); padding-top:8px;">
                🛡️ <strong>Seguridad Multi-Tenant:</strong> Aislamiento de datos por empresa (RLS), cifrado HTTPS/TLS, control granular de 7 roles, bloqueo de exportación para vendedores y correo de respaldo para administradores.
              </div>
            </div>
          </div>
        </div>

        <!-- COLUMNA DERECHA: CHECKLIST DE ONBOARDING EN 15 MINUTOS -->
        <div>
          <div class="panel-card">
            <div class="panel-header">
              <h2>Checklist de Puesta en Marcha (< 15 Minutos)</h2>
              <span class="badge ${pct === 100 ? 'badge-success' : 'badge-purple'}">${doneCount}/${onboardingChecklist.length} (${pct}%)</span>
            </div>
            <div class="panel-body">
              <div class="progress-track" style="margin-bottom:16px;"><div class="progress-fill" style="width:${pct}%;"></div></div>
              <div style="display:flex; flex-direction:column; gap:10px;">
                ${onboardingChecklist.map(st => {
                  const checked = completedSteps.includes(st.id);
                  return `
                    <label style="display:flex; align-items:flex-start; gap:10px; padding:12px; border:1px solid var(--border-color); border-radius:8px; background:${checked ? '#F0FDF4' : 'var(--bg-page)'}; cursor:pointer;">
                      <input type="checkbox" ${checked ? 'checked' : ''} style="width:auto; margin-top:3px;" onchange="toggleOnboardingStep('${st.id}')" />
                      <div>
                        <strong style="font-size:13.5px; display:block; ${checked ? 'text-decoration:line-through; color:var(--success);' : ''}">${st.title}</strong>
                        <span style="font-size:12px; color:var(--text-secondary);">${st.desc}</span>
                      </div>
                    </label>
                  `;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.toggleOnboardingStep = async function (stepId) {
    const storageKey = `kinetio_onboard_${state.user?.id || 'default'}`;
    let list = [];
    try {
      list = JSON.parse(localStorage.getItem(storageKey) || '[]');
    } catch {
      list = [];
    }
    if (list.includes(stepId)) {
      list = list.filter(x => x !== stepId);
    } else {
      list.push(stepId);
    }
    localStorage.setItem(storageKey, JSON.stringify(list));
    await renderOperativoAyuda();
  };

  window.askPresetHelpQuestion = function (q) {
    const inp = document.getElementById('helpAiQuestion');
    if (inp) {
      inp.value = q;
      submitHelpAiQuestion();
    }
  };

  window.submitHelpAiQuestion = async function () {
    const q = (document.getElementById('helpAiQuestion')?.value || '').trim();
    if (!q) {
      showToast('Escribe primero tu pregunta para el asistente', 'error');
      return;
    }
    const btn = document.getElementById('btnAskHelpAi');
    const out = document.getElementById('helpAiAnswerBox');
    btn.disabled = true;
    btn.textContent = 'Consultando...';

    try {
      const answer = await callArmAgent('soporte_ayuda', {
        question: q,
        userRole: getEffectiveRole(),
        tenantName: state.tenant?.nombre_empresa || 'Mi Empresa'
      });
      out.innerHTML = formatAiMarkdown(answer);
      out.classList.remove('hidden');
    } catch (err) {
      showToast('Error al consultar soporte IA: ' + err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = '✨ Consultar al Asistente';
    }
  };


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


  window.toggleUserAccountDropdown = function () {
    const dd = document.getElementById('userAccountDropdown');
    if (!dd) return;
    dd.classList.toggle('hidden');
  };

  window.openMyAccountSettingsModal = function (isRecoveryMode = false) {
    document.getElementById('userAccountDropdown')?.classList.add('hidden');
    const currentName = state.profile?.nombre_completo || state.user?.email || '';
    const currentEmail = state.user?.email || state.profile?.email || '';
    const currentRole = state.isAuditor ? 'Auditor Externo (Solo Lectura)' : (state.profile?.rol || 'usuario').replace('_', ' ').toUpperCase();

    const body = `
      <form id="formMyAccountSettings" class="form-grid">
        ${isRecoveryMode ? `
          <div class="alert-info" style="margin-bottom:4px;">
            🔑 <strong>Recuperación de Acceso:</strong> Ingresa y confirma tu nueva contraseña abajo para guardar el cambio.
          </div>
        ` : ''}

        <div class="form-row-2">
          <div class="field-group">
            <label>Correo de Acceso</label>
            <input type="email" value="${escapeHtml(currentEmail)}" disabled style="background:var(--bg-subtle);" />
          </div>
          <div class="field-group">
            <label>Rol Asignado</label>
            <input type="text" value="${escapeHtml(currentRole)}" disabled style="background:var(--bg-subtle);" />
          </div>
        </div>

        <div class="field-group">
          <label>Nombre Visible en el Sistema *</label>
          <input type="text" id="accFullName" value="${escapeHtml(currentName)}" required />
        </div>

        ${(state.isSuperAdmin || getEffectiveRole() === 'admin') ? (() => {
          const meInTeam = state.users.find(x => x.id === state.user?.id);
          const currentBackup = state.user?.user_metadata?.correo_respaldo || meInTeam?.correo_respaldo || '';
          return `
            <div class="field-group">
              <label>🛡️ Correo Electrónico de Respaldo (Acceso Secundario · Opcional)</label>
              <input type="email" id="accBackupEmail" value="${escapeHtml(currentBackup)}" placeholder="Ej. correo.personal@gmail.com" />
              <span style="font-size:11.5px; color:var(--text-secondary);">
                Te permite iniciar sesión con este correo secundario y tu misma contraseña en caso olvides o pierdas acceso a tu correo principal.
              </span>
            </div>
          `;
        })() : ''}

        <div style="border-top:1px solid var(--border-color); padding-top:12px; margin-top:4px;">
          <strong style="font-size:13.5px; display:block; margin-bottom:8px;">🔐 Cambiar Contraseña (Opcional — deja en blanco si no deseas cambiarla)</strong>
          <div class="form-row-2">
            <div class="field-group">
              <label>Nueva Contraseña (mín. 6 caracteres)</label>
              <div class="password-input-wrap">
                <input type="password" id="accNewPassword" value="" minlength="6" placeholder="Escribe nueva clave (mín. 6)" autocomplete="new-password" />
                <button type="button" class="password-eye-btn" onclick="toggleAccountPassField('accNewPassword', this)" title="Mostrar/Ocultar">👁️</button>
              </div>
            </div>
            <div class="field-group">
              <label>Confirmar Nueva Contraseña</label>
              <div class="password-input-wrap">
                <input type="password" id="accConfirmPassword" value="" minlength="6" placeholder="Repite la nueva clave" autocomplete="new-password" />
                <button type="button" class="password-eye-btn" onclick="toggleAccountPassField('accConfirmPassword', this)" title="Mostrar/Ocultar">👁️</button>
              </div>
            </div>
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn-secondary" onclick="closeModal()">Cancelar</button>
          <button type="submit" id="btnSaveMyAccount" class="btn-primary">💾 Guardar Cambios de Cuenta</button>
        </div>
      </form>
    `;

    openModal('🔐 Mi Cuenta y Seguridad', body);

    document.getElementById('formMyAccountSettings').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('btnSaveMyAccount');
      const newName = document.getElementById('accFullName').value.trim();
      const newPass = document.getElementById('accNewPassword').value;
      const confirmPass = document.getElementById('accConfirmPassword').value;

      if (newPass || confirmPass) {
        if (newPass.length < 6) {
          showToast('La nueva contraseña debe tener al menos 6 caracteres', 'error');
          return;
        }
        if (newPass !== confirmPass) {
          showToast('Las contraseñas no coinciden', 'error');
          return;
        }
      }

      btn.disabled = true;
      btn.textContent = 'Guardando...';

      try {
        // 1. Actualizar nombre visible y/o correo de respaldo
        const backupInp = document.getElementById('accBackupEmail');
        const newBackupEmail = backupInp ? backupInp.value.trim().toLowerCase() : undefined;
        const userUpdates = {};
        if (newName && newName !== state.profile?.nombre_completo) {
          userUpdates.nombre_completo = newName;
        }
        if (newBackupEmail !== undefined) {
          userUpdates.correo_respaldo = newBackupEmail;
        }

        if (state.user?.id && Object.keys(userUpdates).length > 0) {
          await fetch('/api/manage-users', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'update',
              user_id: state.user.id,
              updates: userUpdates
            })
          });
          if (userUpdates.nombre_completo) {
            if (state.profile) state.profile.nombre_completo = newName;
            document.getElementById('userName').textContent = newName;
            document.getElementById('userAvatar').textContent = newName.charAt(0).toUpperCase();
          }
          if (newBackupEmail !== undefined) {
            if (!state.user.user_metadata) state.user.user_metadata = {};
            state.user.user_metadata.correo_respaldo = newBackupEmail;
            const meIdx = state.users.findIndex(x => x.id === state.user.id);
            if (meIdx !== -1) {
              state.users[meIdx].correo_respaldo = newBackupEmail;
              saveStoredTeamUser(state.activeTenantId, state.users[meIdx]);
            }
          }
        }

        // 2. Actualizar contraseña en Supabase Auth si ingresó una nueva
        if (newPass) {
          const { error: passErr } = await supabase.auth.updateUser({ password: newPass });
          if (passErr) throw passErr;
        }

        closeModal();
        showToast(newPass ? '¡Nombre y contraseña actualizados correctamente!' : 'Datos de cuenta actualizados', 'success');
      } catch (err) {
        showToast('Error al actualizar cuenta: ' + err.message, 'error');
        btn.disabled = false;
        btn.textContent = '💾 Guardar Cambios de Cuenta';
      }
    });
  };

  window.toggleAccountPassField = function (inputId, btn) {
    const inp = document.getElementById(inputId);
    if (!inp) return;
    const nextType = inp.type === 'password' ? 'text' : 'password';
    inp.type = nextType;
    if (btn) btn.textContent = nextType === 'text' ? '🙈' : '👁️';
  };

  window.logout = async function () {
    await supabase.auth.signOut();
    showAuth();
  };

  function formatAiMarkdown(text) {
    let safe = escapeHtml(text || '');
    // Headings ### / ## -> bold line
    safe = safe.replace(/^#{1,3}\s+(.+)$/gm, '<strong>$1</strong>');
    // Bold **texto**
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic *texto* (avoiding bullet asterisks at line start)
    safe = safe.replace(/(^|[^\w*])\*([^*\n]+)\*(?=[^\w*]|$)/g, '$1<em>$2</em>');
    // Bullet lines starting with * or -
    safe = safe.replace(/^\s*[\*\-]\s+/gm, '• ');
    return safe;
  }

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

  function formatTimeOnly(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch {
      return '';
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
