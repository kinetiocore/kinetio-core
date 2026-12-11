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

    // ==================== 1. LISTAR COLABORADORES DEL TENANT (SIN BLOQUEO RLS) ====================
    if (action === 'list') {
      if (!id_tenant) return res.status(400).json({ error: 'Falta id_tenant' });
      const resp = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id_tenant=eq.${encodeURIComponent(id_tenant)}&order=nombre_completo.asc`,
        { method: 'GET', headers }
      );
      const text = await resp.text();
      let data = [];
      try { data = JSON.parse(text); } catch { data = []; }
      if (!resp.ok) {
        return res.status(resp.status).json({ error: data?.message || 'Error al listar colaboradores' });
      }
      return res.status(200).json({ users: Array.isArray(data) ? data : [] });
    }

    // ==================== 2. CREAR O VINCULAR COLABORADOR ====================
    if (action === 'create') {
      const { email, password, nombre_completo, rol } = bodyData;
      if (!email || !password || !nombre_completo || !id_tenant) {
        return res.status(400).json({ error: 'Faltan datos obligatorios (nombre, correo, contraseña o empresa)' });
      }
      if (String(password).length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      const cleanName = String(nombre_completo).trim();
      const cleanRole = rol || 'vendedor';

      // Intentar crear en Auth Admin API
      const authResp = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: cleanEmail,
          password: String(password),
          email_confirm: true,
          user_metadata: { nombre_completo: cleanName, rol: cleanRole, id_tenant }
        })
      });

      const authText = await authResp.text();
      let authData = {};
      try { authData = JSON.parse(authText); } catch { authData = { message: authText }; }

      let targetUserId = authData.id || authData.user?.id;

      // Si ya existía en Auth, ubicar su ID y actualizar contraseña/metadata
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
                user_metadata: { nombre_completo: cleanName, rol: cleanRole, id_tenant }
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

      // Upsert en profiles usando service_role
      const profResp = await fetch(`${supabaseUrl}/rest/v1/profiles?on_conflict=id`, {
        method: 'POST',
        headers: { ...headers, 'Prefer': 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(profilePayload)
      });
      const profText = await profResp.text();
      let profData = {};
      try { profData = JSON.parse(profText); } catch { profData = {}; }

      if (!profResp.ok) {
        // Fallback PATCH por si ya existía fila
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

      const savedUser = Array.isArray(profData) ? profData[0] : (profData?.id ? profData : profilePayload);
      return res.status(200).json({ user: savedUser });
    }

    // ==================== 3. ACTUALIZAR ROL O ESTADO ====================
    if (action === 'update') {
      const { user_id, updates } = bodyData;
      if (!user_id || !updates) return res.status(400).json({ error: 'Falta user_id o updates' });

      const resp = await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user_id)}`, {
        method: 'PATCH',
        headers: { ...headers, 'Prefer': 'return=representation' },
        body: JSON.stringify(updates)
      });
      const text = await resp.text();
      let data = {};
      try { data = JSON.parse(text); } catch { data = {}; }
      if (!resp.ok) {
        return res.status(resp.status).json({ error: data?.message || 'Error al actualizar colaborador' });
      }
      return res.status(200).json({ user: Array.isArray(data) ? data[0] : data });
    }

    // ==================== 4. ELIMINAR COLABORADOR (PROFILES + AUTH) ====================
    if (action === 'delete') {
      const { user_id } = bodyData;
      if (!user_id) return res.status(400).json({ error: 'Falta user_id' });

      // 1) Eliminar de tabla profiles
      await fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user_id)}`, {
        method: 'DELETE',
        headers
      });

      // 2) Eliminar de Auth Admin API (si existe)
      await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user_id)}`, {
        method: 'DELETE',
        headers
      });

      return res.status(200).json({ deleted: true, user_id });
    }

    return res.status(400).json({ error: 'Acción no reconocida' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno en manage-users' });
  }
};
