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

    // 1. Crear usuario en Supabase Auth Admin API sin cerrar la sesión del administrador
    const authResp = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`
      },
      body: JSON.stringify({
        email: String(email).trim().toLowerCase(),
        password: String(password),
        email_confirm: true,
        user_metadata: {
          nombre_completo: String(nombre_completo).trim(),
          rol: rol || 'vendedor',
          id_tenant
        }
      })
    });

    const authData = await authResp.json();
    if (!authResp.ok) {
      return res.status(authResp.status).json({
        error: authData?.msg || authData?.message || authData?.error_description || 'No se pudo crear el usuario en Auth'
      });
    }

    const newUserId = authData.id || authData.user?.id;
    if (!newUserId) {
      return res.status(500).json({ error: 'Auth no devolvió el ID del nuevo colaborador' });
    }

    // 2. Insertar o actualizar su perfil en la tabla `profiles`
    const profileResp = await fetch(`${supabaseUrl}/rest/v1/profiles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': serviceRoleKey,
        'Authorization': `Bearer ${serviceRoleKey}`,
        'Prefer': 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        id: newUserId,
        id_tenant,
        nombre_completo: String(nombre_completo).trim(),
        email: String(email).trim().toLowerCase(),
        rol: rol || 'vendedor',
        estado: 'activo'
      })
    });

    const profileData = await profileResp.json();
    if (!profileResp.ok) {
      return res.status(profileResp.status).json({
        error: profileData?.message || 'Usuario creado en Auth, pero falló el registro en profiles'
      });
    }

    return res.status(200).json({ user: Array.isArray(profileData) ? profileData[0] : profileData });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno al registrar colaborador' });
  }
};
