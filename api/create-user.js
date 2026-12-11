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

  try {
    const bodyData = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { email, password, nombre_completo, rol, id_tenant } = bodyData;

    if (!email || !password || !nombre_completo || !id_tenant) {
      return res.status(400).json({ error: 'Faltan datos obligatorios (nombre, correo, contraseña o empresa)' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(nombre_completo).trim();
    const cleanRole = rol || 'vendedor';

    const headers = {
      'Content-Type': 'application/json',
      'apikey': serviceRoleKey,
      'Authorization': `Bearer ${serviceRoleKey}`
    };

    // 1. Intentar crear usuario en Auth Admin API
    const authResp = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email: cleanEmail,
        password: String(password),
        email_confirm: true,
        user_metadata: {
          nombre_completo: cleanName,
          rol: cleanRole,
          id_tenant
        }
      })
    });

    const authText = await authResp.text();
    let authData = {};
    try {
      authData = JSON.parse(authText);
    } catch {
      authData = { message: authText };
    }

    let targetUserId = authData.id || authData.user?.id;

    // Si ya existía en Auth (por pruebas anteriores), buscar su ID para vincular/actualizar su perfil
    if (!authResp.ok) {
      const msgLower = String(authData?.msg || authData?.message || '').toLowerCase();
      if (msgLower.includes('already') || msgLower.includes('registered') || authResp.status === 422) {
        const listResp = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=1&per_page=200`, {
          method: 'GET',
          headers
        });
        const listText = await listResp.text();
        let listData = {};
        try {
          listData = JSON.parse(listText);
        } catch {
          listData = {};
        }
        const usersArr = Array.isArray(listData?.users) ? listData.users : [];
        const found = usersArr.find(u => String(u.email || '').toLowerCase() === cleanEmail);
        if (found && found.id) {
          targetUserId = found.id;
          // Actualizar contraseña y metadata del usuario existente para que pueda entrar con la clave indicada
          await fetch(`${supabaseUrl}/auth/v1/admin/users/${found.id}`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              password: String(password),
              email_confirm: true,
              user_metadata: {
                nombre_completo: cleanName,
                rol: cleanRole,
                id_tenant
              }
            })
          });
        } else {
          return res.status(400).json({
            error: authData?.msg || authData?.message || 'El correo ya está registrado en Auth'
          });
        }
      } else {
        return res.status(authResp.status).json({
          error: authData?.msg || authData?.message || authData?.error_description || 'No se pudo crear el usuario en Auth'
        });
      }
    }

    if (!targetUserId) {
      return res.status(500).json({ error: 'No se pudo obtener el ID del colaborador' });
    }

    // 2. Guardar o actualizar perfil en `profiles` vía REST con service_role
    const profilePayload = {
      id: targetUserId,
      id_tenant,
      nombre_completo: cleanName,
      email: cleanEmail,
      rol: cleanRole,
      estado: 'activo'
    };

    const profileResp = await fetch(`${supabaseUrl}/rest/v1/profiles?on_conflict=id`, {
      method: 'POST',
      headers: {
        ...headers,
        'Prefer': 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify(profilePayload)
    });

    const profileText = await profileResp.text();
    let profileData = {};
    try {
      profileData = JSON.parse(profileText);
    } catch {
      profileData = { message: profileText };
    }

    if (!profileResp.ok) {
      return res.status(200).json({
        user: profilePayload,
        warning: 'Acceso habilitado; revisa profiles en Supabase: ' + (profileData?.message || '')
      });
    }

    const savedUser = Array.isArray(profileData) ? profileData[0] : (profileData?.id ? profileData : profilePayload);
    return res.status(200).json({ user: savedUser });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno al registrar colaborador' });
  }
};
