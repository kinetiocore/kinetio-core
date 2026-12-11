const { createClient } = require('@supabase/supabase-js');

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

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(nombre_completo).trim();
    const cleanRole = rol || 'vendedor';

    // 1. Crear usuario en Supabase Auth Admin API sin cerrar la sesión del administrador
    const { data: authData, error: authError } = await adminClient.auth.admin.createUser({
      email: cleanEmail,
      password: String(password),
      email_confirm: true,
      user_metadata: {
        nombre_completo: cleanName,
        rol: cleanRole,
        id_tenant
      }
    });

    if (authError) {
      return res.status(400).json({
        error: authError.message || 'No se pudo crear el usuario en Auth'
      });
    }

    const newUserId = authData?.user?.id;
    if (!newUserId) {
      return res.status(500).json({ error: 'Auth no devolvió el ID del nuevo colaborador' });
    }

    // 2. Guardar/actualizar perfil en `profiles` usando el cliente con service_role
    const profilePayload = {
      id: newUserId,
      id_tenant,
      nombre_completo: cleanName,
      email: cleanEmail,
      rol: cleanRole,
      estado: 'activo'
    };

    const { data: profileData, error: profileError } = await adminClient
      .from('profiles')
      .upsert(profilePayload, { onConflict: 'id' })
      .select()
      .single();

    if (profileError) {
      // Si el usuario ya fue creado en Auth, devolvemos éxito parcial claro con su ID
      return res.status(200).json({
        user: profilePayload,
        warning: 'Cuenta creada en Auth; verifica en Supabase si existe un trigger o política RLS en profiles: ' + profileError.message
      });
    }

    return res.status(200).json({ user: profileData || profilePayload });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno al registrar colaborador' });
  }
};
