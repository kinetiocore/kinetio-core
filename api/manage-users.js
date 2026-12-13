module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const supabaseUrl = process.env.SUPABASE_URL || 'https://fipcubgwvqabwpplpkvx.supabase.co';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceRoleKey) {
    return res.status(500).json({
      error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en Vercel > Settings > Environment Variables'
    });
  }

  const headers = {
    'Content-Type': 'application/json',
    'apikey': serviceRoleKey,
    'Authorization': `Bearer ${serviceRoleKey}`
  };

  try {
    const bodyData = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { action, id_tenant } = bodyData;

    if (!action) {
      return res.status(400).json({ error: 'Falta el parámetro action (list, create, update, delete)' });
    }

    // ==================== 1. LISTAR Y SINCRONIZAR COLABORADORES DEL TENANT ====================
    if (action === 'list') {
      if (!id_tenant) return res.status(400).json({ error: 'Falta id_tenant' });

      // Obtener filas actuales de profiles y usuarios reales en Auth
      const [profResp, authListResp] = await Promise.all([
        fetch(`${supabaseUrl}/rest/v1/profiles?select=*`, { method: 'GET', headers }),
        fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=200`, { method: 'GET', headers })
      ]);

      let allProfiles = [];
      try {
        const pData = await profResp.json();
        if (Array.isArray(pData)) allProfiles = pData;
      } catch {}

      let authUsers = [];
      try {
        const aData = await authListResp.json();
        if (Array.isArray(aData?.users)) authUsers = aData.users;
      } catch {}

      const profileById = new Map();
      allProfiles.forEach(p => { if (p.id) profileById.set(p.id, p); });

      const tenantUsersMap = new Map();

      // 1) Incluir todos los perfiles que pertenecen a este id_tenant
      allProfiles.forEach(p => {
        if (p.id_tenant === id_tenant) {
          tenantUsersMap.set(p.id, p);
        }
      });

      // 2) Revisar usuarios de Auth cuyo metadata tenga este id_tenant (o que aún no tengan perfil vinculado)
      for (const au of authUsers) {
        const metaTenant = au.user_metadata?.id_tenant;
        const existingProf = profileById.get(au.id);

        if (metaTenant === id_tenant || (existingProf && existingProf.id_tenant === id_tenant)) {
          const merged = {
            id: au.id,
            id_tenant,
            nombre_completo: existingProf?.nombre_completo || au.user_metadata?.nombre_completo || au.email.split('@')[0],
            email: (existingProf?.email || au.email || '').toLowerCase(),
            rol: existingProf?.rol || au.user_metadata?.rol || 'vendedor',
            estado: existingProf?.estado || 'activo',
            correo_respaldo: au.user_metadata?.correo_respaldo || ''
          };
          tenantUsersMap.set(au.id, merged);

          // Si faltaba en profiles o tenía id_tenant vacío, sincronizarlo ahora en Supabase
          if (!existingProf || existingProf.id_tenant !== id_tenant) {
            await fetch(`${supabaseUrl}/rest/v1/profiles?on_conflict=id`, {
              method: 'POST',
              headers: { ...headers, 'Prefer': 'resolution=merge-duplicates' },
              body: JSON.stringify(merged)
            });
          }
        }
      }

      const finalList = Array.from(tenantUsersMap.values()).sort((a, b) =>
        String(a.nombre_completo || '').localeCompare(String(b.nombre_completo || ''))
      );

      return res.status(200).json({ users: finalList });
    }

    // ==================== 2. CREAR O VINCULAR COLABORADOR ====================
    if (action === 'create') {
      const { email, password, nombre_completo, rol, correo_respaldo } = bodyData;
      const cleanBackupEmail = correo_respaldo ? String(correo_respaldo).trim().toLowerCase() : '';
      if (!email || !password || !nombre_completo || !id_tenant) {
        return res.status(400).json({ error: 'Faltan datos obligatorios (nombre, correo, contraseña o empresa)' });
      }
      if (String(password).length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const cleanName = String(nombre_completo).trim();
      const cleanRole = rol || 'vendedor';

      const authResp = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: cleanEmail,
          password: String(password),
          email_confirm: true,
          user_metadata: { nombre_completo: cleanName, rol: cleanRole, id_tenant, ...(cleanBackupEmail ? { correo_respaldo: cleanBackupEmail } : {}) }
        })
      });

      const authText = await authResp.text();
      let authData = {};
      try { authData = JSON.parse(authText); } catch { authData = { message: authText }; }

      let targetUserId = authData.id || authData.user?.id;

      if (!authResp.ok) {
        const msgLower = String(authData?.msg || authData?.message || '').toLowerCase();
        if (msgLower.includes('already') || msgLower.includes('registered') || authResp.status === 422) {
          const listResp = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=200`, {
            method: 'GET',
            headers
          });
          const listText = await listResp.text();
          let listData = {};
          try { listData = JSON.parse(listText); } catch { listData = {}; }
          const usersArr = Array.isArray(listData?.users) ? listData.users : [];
          const found = usersArr.find(u => String(u.email || '').toLowerCase() === cleanEmail);
          if (found && found.id) {
            targetUserId = found.id;
            await fetch(`${supabaseUrl}/auth/v1/admin/users/${found.id}`, {
              method: 'PUT',
              headers,
              body: JSON.stringify({
                password: String(password),
                email_confirm: true,
                user_metadata: { nombre_completo: cleanName, rol: cleanRole, id_tenant, ...(cleanBackupEmail ? { correo_respaldo: cleanBackupEmail } : {}) }
              })
            });
          } else {
            return res.status(400).json({ error: authData?.msg || authData?.message || 'El correo ya está registrado' });
          }
        } else {
          return res.status(authResp.status).json({
            error: authData?.msg || authData?.message || 'No se pudo crear el usuario en Auth'
          });
        }
      }

      if (!targetUserId) {
        return res.status(500).json({ error: 'No se pudo obtener el ID del colaborador' });
      }

      const profilePayload = {
        id: targetUserId,
        id_tenant,
        nombre_completo: cleanName,
        email: cleanEmail,
        rol: cleanRole,
        estado: 'activo'
      };

      const profResp = await fetch(`${supabaseUrl}/rest/v1/profiles?on_conflict=id`, {
        method: 'POST',
        headers: { ...headers, 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(profilePayload)
      });
      const profText = await profResp.text();
      let profData = {};
      try { profData = JSON.parse(profText); } catch { profData = {}; }

      if (!profResp.ok) {
        await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(targetUserId)}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            id_tenant,
            nombre_completo: cleanName,
            email: cleanEmail,
            rol: cleanRole,
            estado: 'activo'
          })
        });
      }

      const savedUser = { ...(Array.isArray(profData) ? profData[0] : (profData?.id ? profData : profilePayload)), correo_respaldo: cleanBackupEmail };
      return res.status(200).json({ user: savedUser });
    }

    // ==================== 3. ACTUALIZAR ROL, ESTADO O CORREO DE RESPALDO ====================
    if (action === 'update') {
      const { user_id, updates } = bodyData;
      if (!user_id || !updates) return res.status(400).json({ error: 'Falta user_id o updates' });

      const { correo_respaldo, ...profileUpdates } = updates;
      let updatedProfile = null;

      if (Object.keys(profileUpdates).length > 0) {
        const resp = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user_id)}`, {
          method: 'PATCH',
          headers: { ...headers, 'Prefer': 'return=representation' },
          body: JSON.stringify(profileUpdates)
        });
        const text = await resp.text();
        let data = {};
        try { data = JSON.parse(text); } catch { data = {}; }
        if (!resp.ok) {
          return res.status(resp.status).json({ error: data?.message || 'Error al actualizar colaborador' });
        }
        updatedProfile = Array.isArray(data) ? data[0] : data;
      }

      // Sincronizar rol y/o correo_respaldo en Auth user_metadata
      if (profileUpdates.rol || profileUpdates.nombre_completo || correo_respaldo !== undefined) {
        const metaUpdates = {};
        if (profileUpdates.rol) metaUpdates.rol = profileUpdates.rol;
        if (profileUpdates.nombre_completo) metaUpdates.nombre_completo = profileUpdates.nombre_completo;
        if (correo_respaldo !== undefined) {
          metaUpdates.correo_respaldo = String(correo_respaldo || '').trim().toLowerCase();
        }
        await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user_id)}`, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ user_metadata: metaUpdates })
        });
      }

      return res.status(200).json({
        user: {
          ...(updatedProfile || { id: user_id }),
          ...(correo_respaldo !== undefined ? { correo_respaldo: String(correo_respaldo || '').trim().toLowerCase() } : {})
        }
      });
    }

    // ==================== 3B. RESOLVER CORREO PRINCIPAL DESDE CORREO DE RESPALDO ====================
    if (action === 'resolve_login_email') {
      const { login_email } = bodyData;
      const needle = String(login_email || '').trim().toLowerCase();
      if (!needle) return res.status(400).json({ error: 'Falta login_email' });

      const authListResp = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=200`, {
        method: 'GET',
        headers
      });
      let authUsers = [];
      try {
        const aData = await authListResp.json();
        if (Array.isArray(aData?.users)) authUsers = aData.users;
      } catch {}

      // Si coincide directo como correo principal, devolverlo
      const directMatch = authUsers.find(u => String(u.email || '').toLowerCase() === needle);
      if (directMatch) {
        return res.status(200).json({ resolved_email: directMatch.email, matched_via: 'primary' });
      }

      // Si coincide como correo_respaldo en user_metadata, devolver el correo principal vinculado
      const backupMatch = authUsers.find(u => String(u.user_metadata?.correo_respaldo || '').toLowerCase() === needle);
      if (backupMatch) {
        return res.status(200).json({ resolved_email: backupMatch.email, matched_via: 'backup' });
      }

      return res.status(200).json({ resolved_email: needle, matched_via: 'none' });
    }

    // ==================== 4. ELIMINAR COLABORADOR (PROFILES + AUTH) ====================
    if (action === 'delete') {
      const { user_id } = bodyData;
      if (!user_id) return res.status(400).json({ error: 'Falta user_id' });

      await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user_id)}`, {
        method: 'DELETE',
        headers
      });

      await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user_id)}`, {
        method: 'DELETE',
        headers
      });

      return res.status(200).json({ deleted: true, user_id });
    }

    // ==================== 5. ELIMINAR EMPRESA CLIENTE (TENANT COMPLETO) ====================
    if (action === 'delete_tenant') {
      if (!id_tenant) return res.status(400).json({ error: 'Falta id_tenant' });

      // Obtener usuarios del tenant para limpiar Auth si corresponde
      const profResp = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id_tenant=eq.${encodeURIComponent(id_tenant)}&select=id,rol`,
        { method: 'GET', headers }
      );
      let tenantUsers = [];
      try {
        const pArr = await profResp.json();
        if (Array.isArray(pArr)) tenantUsers = pArr;
      } catch {}

      // Eliminar registros dependientes del tenant en orden seguro
      const tablesByTenant = ['notes', 'contacts', 'events', 'companies', 'tenant_modules', 'profiles'];
      for (const tbl of tablesByTenant) {
        await fetch(`${supabaseUrl}/rest/v1/${tbl}?id_tenant=eq.${encodeURIComponent(id_tenant)}`, {
          method: 'DELETE',
          headers
        });
      }

      // Eliminar cuentas Auth no super_admin de ese tenant
      for (const u of tenantUsers) {
        if (u.id && u.rol !== 'super_admin') {
          await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(u.id)}`, {
            method: 'DELETE',
            headers
          });
        }
      }

      // Finalmente eliminar la empresa en tenants
      const delTenantResp = await fetch(
        `${supabaseUrl}/rest/v1/tenants?id=eq.${encodeURIComponent(id_tenant)}`,
        { method: 'DELETE', headers }
      );
      if (!delTenantResp.ok) {
        const errTxt = await delTenantResp.text();
        return res.status(delTenantResp.status).json({ error: errTxt || 'No se pudo eliminar el tenant' });
      }

      return res.status(200).json({ deleted_tenant: true, id_tenant });
    }

    return res.status(400).json({ error: 'Acción no reconocida' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno en manage-users' });
  }
};
