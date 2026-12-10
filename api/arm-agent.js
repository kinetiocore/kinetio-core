module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'Falta configurar GEMINI_API_KEY en Vercel > Settings > Environment Variables'
    });
  }

  try {
    const bodyData = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const { agent, payload } = bodyData;
    if (!agent || !payload) {
      return res.status(400).json({ error: 'Faltan parámetros agent o payload' });
    }

    let systemInstruction = '';
    let userParts = [];
    let expectJson = false;

    if (agent === 'captura_magica') {
      expectJson = true;
      systemInstruction = `Eres el Agente 1 (Capturador Cero-Fricción Multimodal) de Kinetio Core ARM.
Analiza el texto y/o la imagen proporcionada (captura de pantalla de WhatsApp, tarjeta de presentación, ficha RUC, correo, comprobante o nota escrita) y extrae los datos comerciales estructurados.
Responde ÚNICAMENTE con un objeto JSON válido con exactamente estas claves:
{
  "razon_social": "Nombre de empresa o persona",
  "nombre_fantasia": "Nombre comercial corto si existe o vacío",
  "ruc_dni": "Solo números si aparece RUC (11) o DNI (8), sino vacío",
  "valor_estimado": 149,
  "etapa_pipeline": "prospecto",
  "origen": "WhatsApp / Imagen",
  "contacto_nombre": "Nombre de la persona que escribe o figura en la tarjeta",
  "contacto_cargo": "Cargo si se menciona o vacío",
  "contacto_telefono": "Teléfono limpio si aparece o vacío",
  "contacto_email": "Correo si aparece o vacío",
  "resumen_necesidad": "Resumen claro en 2 líneas de lo que busca el cliente o los datos extraídos de la imagen",
  "proxima_tarea": "Acción concreta recomendada para hoy o mañana"
}`;

      if (payload.rawText) {
        userParts.push({ text: `Texto adicional:\n${payload.rawText}` });
      } else {
        userParts.push({ text: 'Extrae todos los datos comerciales de esta imagen para crear la ficha en el CRM.' });
      }

      if (payload.imageBase64 && payload.imageMimeType) {
        const cleanBase64 = payload.imageBase64.replace(/^data:[^;]+;base64,/, '');
        userParts.push({
          inlineData: {
            mimeType: payload.imageMimeType,
            data: cleanBase64
          }
        });
      }
    } else if (agent === 'priorizador_diario') {
      systemInstruction = `Eres el Agente 2 (Calificador y Priorizador Comercial) de Kinetio Core ARM.
Revisa la cartera actual de oportunidades y tareas pendientes de la empresa y entrega un reporte ejecutivo accionable en español con:
1. Las 3 acciones prioritarias de mayor impacto económico para ejecutar HOY (indicando empresa, monto y por qué priorizarla).
2. Una alerta rápida de cuello de botella en el embudo.
Sé directo, conciso y orientado a cerrar ventas hoy mismo.`;
      userPrompt = `Cartera actual:\n${JSON.stringify(payload.companies || [])}\n\nTareas pendientes:\n${JSON.stringify(payload.tasks || [])}`;
      userParts.push({ text: userPrompt });
    } else if (agent === 'copiloto_cierre') {
      expectJson = true;
      systemInstruction = `Eres el Agente 3 (Copiloto de Cierre Multi-Canal) de Kinetio Core ARM.
Basado en los datos de la empresa, contacto e historial de notas/interacciones, redacta dos mensajes listos para enviar:
1. Un mensaje corto, natural y persuasivo para WhatsApp (sin formalismos excesivos, orientado a obtener respuesta rápida).
2. Un correo electrónico profesional y estructurado con asunto y cuerpo.
Responde ÚNICAMENTE con un objeto JSON válido con estas claves:
{
  "whatsapp_mensaje": "Texto listo para WhatsApp",
  "email_asunto": "Asunto persuasivo",
  "email_cuerpo": "Cuerpo del correo"
}`;
      userParts.push({ text: `Empresa: ${JSON.stringify(payload.company || {})}\nContacto principal: ${JSON.stringify(payload.contact || {})}\nHistorial reciente: ${JSON.stringify(payload.notes || [])}` });
    } else if (agent === 'guardian_postventa') {
      systemInstruction = `Eres el Agente 4 (Guardián Postventa, Retención y Upgrade) de Kinetio Core ARM.
Analiza las empresas registradas (tanto clientes activos como prospectos estancados) y clasifica:
1. Riesgo de Fuga (Churn): Clientes o tratos sin movimiento reciente que requieren rescate inmediato.
2. Oportunidad de Upgrade / Upsell: Clientes activos o de alto valor listos para ofrecerles un plan superior o módulo ERP adicional.
3. Guion corto recomendado para abordar cada caso.
Responde de forma clara, estructurada con viñetas y lista para ejecutar.`;
      userParts.push({ text: `Base de cuentas:\n${JSON.stringify(payload.companies || [])}` });
    } else {
      return res.status(400).json({ error: 'Agente no reconocido' });
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`;

    const body = {
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: [
        {
          role: 'user',
          parts: userParts
        }
      ],
      generationConfig: {
        temperature: 0.3,
        ...(expectJson ? { responseMimeType: 'application/json' } : {})
      }
    };

    const response = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'Error al consultar Gemini API'
      });
    }

    const textOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (expectJson) {
      try {
        const cleaned = textOutput.replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleaned);
        return res.status(200).json({ result: parsed });
      } catch {
        return res.status(200).json({ result: textOutput });
      }
    }

    return res.status(200).json({ result: textOutput });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno en el servidor ARM' });
  }
};
