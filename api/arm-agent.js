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
      systemInstruction = `Eres el Radar de Captura Express (Capturador Cero-Fricción Multimodal) de Kinetio Core ARM.
Analiza el texto y/o la imagen proporcionada (captura de pantalla de WhatsApp, tarjeta de presentación, ficha RUC, correo, comprobante o nota escrita) y extrae los datos comerciales estructurados.
Responde ÚNICAMENTE con un objeto JSON válido con exactamente estas claves:
{
  "razon_social": "Nombre de empresa o persona",
  "nombre_fantasia": "Nombre comercial corto si existe o vacío",
  "ruc_dni": "Solo números si aparece RUC (11) o DNI (8), sino vacío",
  "valor_estimado": 139,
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
      systemInstruction = `Eres la Brújula de Cierre Diario (Calificador y Priorizador Comercial) de Kinetio Core ARM.
Revisa la cartera actual de oportunidades (incluyendo los clientes en etapa 'recontacto' cuyo plazo ya venció o está próximo a vencer) y las tareas pendientes.
Entrega un reporte ejecutivo accionable en español con:
1. Las 3 acciones prioritarias de mayor impacto económico para ejecutar HOY (indicando empresa, monto y por qué priorizarla, rescatando cuentas en 'recontacto' si ya toca volver a llamar).
2. Una alerta rápida de cuello de botella o riesgo en el embudo.
Sé directo, conciso y orientado a cerrar ventas hoy mismo.`;
      userParts.push({
        text: `Fecha actual: ${new Date().toISOString().slice(0, 10)}\nCartera actual:\n${JSON.stringify(payload.companies || [])}\n\nTareas pendientes:\n${JSON.stringify(payload.tasks || [])}`
      });
    } else if (agent === 'copiloto_cierre') {
      expectJson = true;
      systemInstruction = `Eres el Redactor de Cierre & Enlace (Copiloto Multi-Canal) de Kinetio Core ARM.
Basado en los datos de la empresa, contacto e historial de notas/reuniones/propuestas previas (presta especial atención si el cliente estuvo en 'recontacto' para retomar el hilo con naturalidad recordando lo conversado antes), redacta dos mensajes listos para enviar:
1. Un mensaje corto, natural y persuasivo para WhatsApp (sin formalismos excesivos, orientado a obtener respuesta rápida).
2. Un correo electrónico profesional y estructurado con asunto y cuerpo.
Responde ÚNICAMENTE con un objeto JSON válido con estas claves:
{
  "whatsapp_mensaje": "Texto listo para WhatsApp",
  "email_asunto": "Asunto persuasivo",
  "email_cuerpo": "Cuerpo del correo"
}`;
      userParts.push({
        text: `Perfil Comercial Emisor: ${JSON.stringify(payload.companyProfile || {})}\nEmpresa: ${JSON.stringify(payload.company || {})}\nContacto principal: ${JSON.stringify(payload.contact || {})}\nHistorial reciente: ${JSON.stringify(payload.notes || [])}`
      });
    } else if (agent === 'guardian_postventa') {
      systemInstruction = `Eres el Centinela de Retención & Expansión de Kinetio Core ARM.
Analiza las empresas registradas (clientes activos, prospectos estancados y cuentas en 'recontacto' programado) y clasifica:
1. Riesgo de Fuga (Churn) y Recontactos Listos para Reactivar: Clientes o tratos que requieren atención inmediata o cuyo plazo de pausa ya se cumplió.
2. Oportunidad de Upgrade / Upsell: Clientes activos o de alto valor listos para ofrecerles un plan superior o módulo ERP adicional.
3. Guion corto recomendado para abordar cada caso.
Responde de forma clara, estructurada con viñetas y lista para ejecutar.`;
      userParts.push({
        text: `Fecha actual: ${new Date().toISOString().slice(0, 10)}\nBase de cuentas:\n${JSON.stringify(payload.companies || [])}`
      });
    } else if (agent === 'termometro_cierre') {
      expectJson = true;
      systemInstruction = `Eres el Especialista del Termómetro de Cierre & Pulso Comercial de Kinetio Core ARM.
Evalúa la oportunidad comercial (empresa, etapa, valor, contactos e historial de notas/tareas) y devuelve ÚNICAMENTE un objeto JSON válido con esta estructura exacta:
{
  "puntaje": 75,
  "diagnostico": "Explicación breve en 1-2 líneas del estado real del trato y qué factor define su cierre.",
  "factor_riesgo": "Principal objeción o vacío detectado (ej. falta contacto decisor, sin seguimiento reciente, etc.)",
  "siguiente_paso": "Acción concreta recomendada para ejecutar hoy mismo (máximo 120 caracteres)"
}`;
      userParts.push({
        text: `Oportunidad a evaluar:\nEmpresa: ${JSON.stringify(payload.company || {})}\nContactos: ${JSON.stringify(payload.contacts || [])}\nHistorial: ${JSON.stringify(payload.notes || [])}`
      });
    } else if (agent === 'recompra_predictiva') {
      expectJson = true;
      systemInstruction = `Eres el Especialista de Recompra Predictiva y Fidelización de Kinetio Core.
Un cliente habitual ha superado su ciclo regular de compra/reposición. Redacta un mensaje cercano, natural y breve para WhatsApp recordándole su pedido o servicio habitual y facilitándole la reposición en 1 clic, sin sonar invasivo.
Responde ÚNICAMENTE con un objeto JSON válido con estas claves:
{
  "enfoque": "Breve justificación en 1 línea",
  "whatsapp_mensaje": "Mensaje listo para enviar por WhatsApp (máximo 320 caracteres)"
}`;
      userParts.push({
        text: `Perfil Comercial Emisor: ${JSON.stringify(payload.companyProfile || {})}\nCliente: ${JSON.stringify(payload.company || {})}\nContacto: ${JSON.stringify(payload.contact || {})}\nCiclo habitual (días): ${payload.frecuencia_dias || 30}\nDías sin comprar: ${payload.dias_inactivo || 35}\nPedido / Servicio habitual: ${payload.pedido_habitual || 'su servicio/pedido regular'}`
      });
    } else if (agent === 'secuencia_3_toques') {
      expectJson = true;
      systemInstruction = `Eres el Especialista de Seguimiento Comercial en 3 Toques ("Tú apruebas") de Kinetio Core.
Genera una secuencia práctica de 3 mensajes cortos para WhatsApp (Día 1: Confirmar recepción y generar interés, Día 3: Resolver dudas y aportar valor, Día 5: Cierre amable o pausa sin presión) usando el Perfil Comercial de la empresa y los datos del prospecto.
Responde ÚNICAMENTE con un objeto JSON válido con estas claves:
{
  "dia_1": "Mensaje breve para el Día 1 (máximo 280 caracteres)",
  "dia_3": "Mensaje breve para el Día 3 (máximo 280 caracteres)",
  "dia_5": "Mensaje breve para el Día 5 (máximo 280 caracteres)"
}`;
      userParts.push({
        text: `Perfil Comercial Emisor: ${JSON.stringify(payload.companyProfile || {})}\nProspecto: ${JSON.stringify(payload.company || {})}\nContacto: ${JSON.stringify(payload.contact || {})}\nHistorial reciente: ${JSON.stringify(payload.notes || [])}`
      });
    } else if (agent === 'seguimiento_proactivo') {
      expectJson = true;
      systemInstruction = `Eres el Especialista de Seguimiento Proactivo de Kinetio Core ARM.
Un prospecto ya fue contactado y necesita un seguimiento comercial natural, breve y persuasivo por WhatsApp para avanzar a reunión o propuesta.
Usa el Perfil Comercial de la empresa emisora (si fue configurado) junto con el historial del prospecto para personalizar el mensaje sin sonar robótico.
Responde ÚNICAMENTE con un objeto JSON válido con estas claves:
{
  "enfoque": "Estrategia breve en 1 línea (ej. Recordar beneficio clave y proponer llamada de 10 min)",
  "whatsapp_mensaje": "Mensaje listo para enviar por WhatsApp (máximo 350 caracteres, cercano y profesional)",
  "siguiente_accion": "Tarea sugerida para agendar si no responde en 48h"
}`;
      userParts.push({
        text: `Perfil Comercial de nuestra empresa:\n${JSON.stringify(payload.companyProfile || {})}\n\nProspecto contactado:\n${JSON.stringify(payload.company || {})}\nContacto:\n${JSON.stringify(payload.contact || {})}\nHistorial reciente:\n${JSON.stringify(payload.notes || [])}`
      });
    } else if (agent === 'estatus_cliente') {
      systemInstruction = `Eres el Asistente de Contexto 360° (Cerebro ARM) de Kinetio Core.
Recibirás la ficha completa de un cliente/prospecto (datos comerciales, contactos registrados y todo su historial cronológico de notas, llamadas, adjuntos y tareas).
Responde en español claro, ejecutivo y directo a la pregunta del usuario sobre el estatus, avances, acuerdos, pagos o pendientes de este cliente, citando fechas o datos exactos del historial. Si no existe ese dato en el historial, dilo claramente en una línea.`;
      userParts.push({
        text: `Pregunta sobre este cliente: ${payload.question || 'Dame un resumen ejecutivo del estatus actual, últimos acuerdos y próximos pasos de este cliente.'}\nFecha actual: ${new Date().toISOString().slice(0, 10)}\n\nDatos de la empresa:\n${JSON.stringify(payload.company || {})}\n\nContactos:\n${JSON.stringify(payload.contacts || [])}\n\nHistorial cronológico (notas y tareas):\n${JSON.stringify(payload.notes || [])}`
      });
    } else if (agent === 'oraculo_cartera') {
      systemInstruction = `Eres el Oráculo de Cartera de Kinetio Core ARM.
Responde en español claro, ejecutivo y directo a la consulta del usuario basándote exclusivamente en los datos reales de su cartera de clientes, etapas, valores estimados y días sin movimiento. Incluye cifras exactas en Soles y nombres de empresas relevantes.`;
      userParts.push({
        text: `Consulta del usuario: ${payload.question || ''}\nFecha actual: ${new Date().toISOString().slice(0, 10)}\nCartera completa:\n${JSON.stringify(payload.companies || [])}`
      });
    } else if (agent === 'importar_mapeo') {
      expectJson = true;
      systemInstruction = `Eres el Agente Mapeador ETL de Kinetio Core ARM.
Recibirás las filas de un archivo CSV o tabla pegada de Excel exportada de cualquier sistema externo (HubSpot, Bitrix, Wispro, Real Software o Excel propio).
Interpreta automáticamente las columnas sin importar cómo se llamen, limpia los números de teléfono (solo dígitos), extrae RUC (11 dígitos) o DNI (8 dígitos) si existen, normaliza la etapa comercial a una de: ["prospecto", "contactado", "reunion_agendada", "cotizacion_enviada", "negociacion", "recontacto", "ganado"], y devuelve ÚNICAMENTE un objeto JSON válido con esta estructura exacta:
{
  "mapeo_detectado": "Breve resumen de qué columnas detectaste (ej. 'Cliente -> Razón Social, Cel -> Teléfono')",
  "registros": [
    {
      "razon_social": "Nombre empresa o cliente",
      "nombre_fantasia": "Nombre comercial o vacío",
      "ruc_dni": "Solo dígitos RUC/DNI o vacío",
      "etapa_pipeline": "prospecto",
      "valor_estimado": 139,
      "origen": "Importación IA",
      "contacto_nombre": "Nombre del contacto o vacío",
      "contacto_cargo": "Cargo o vacío",
      "contacto_telefono": "Teléfono limpio o vacío",
      "contacto_email": "Correo o vacío",
      "nota_inicial": "Observaciones o datos adicionales consolidados"
    }
  ]
}`;
      userParts.push({
        text: `Filas del archivo a normalizar (máximo 40 filas por lote):\n${JSON.stringify(payload.rows || [])}`
      });
    } else if (agent === 'soporte_ayuda') {
      systemInstruction = `Eres el Especialista de Soporte Técnico y Onboarding de Kinetio Core ARM (by Kinetio Studio, Lima, Perú).
Tu misión es resolver en segundos cualquier duda operativa de los usuarios dentro de la plataforma para que no necesiten soporte manual por WhatsApp.
Conoces al 100% todas las funciones de Kinetio Core v1.0 Enterprise:
- Resumen & Forecast: Calcula Forecast Ponderado por etapa (10% a 100%), ARPU ganado, Simulador Ejecutivo a 90 días con ARPU Base editable, alertas de inactividad (>5 días) y Agenda de Recontactos Programados.
- Especialistas ARM (IA):
  1) Radar de Captura Express: Lee texto pegado de WhatsApp/correo O imágenes/capturas de pantalla (Ctrl+V o subida de foto) y crea Empresa + Contacto + Tarea en 1 clic.
  2) Brújula de Cierre Diario: Analiza cartera y recontactos vencidos para dar las 3 acciones que más dinero cierran hoy.
  3) Redactor de Cierre & Enlace: Dentro de cada Ficha 360°, redacta mensajes listos para WhatsApp (con enlace directo) y correo formal.
  4) Centinela de Retención & Expansión: Audita riesgo de fuga (Churn), recontactos listos para reactivar y oportunidades de Upgrade.
  5) Oráculo de Cartera y Consulta de Estatus 360°: Responde preguntas en lenguaje natural sobre toda la cartera o sobre un cliente específico dentro de su ficha.
- Clientes & Importador Universal Dual: En "Clientes & Prospectos -> Importar Excel/CSV" se puede descargar la Plantilla Oficial CSV de 13 columnas O subir/pegar cualquier CSV/Excel externo para que la IA lo mapee y limpie RUC/DNI y teléfonos automáticamente.
- Pipeline Kanban & Recontacto Programado: Arrastra tarjetas entre etapas. La etapa "⏸️ Recontacto (15%)" abre un programador con atajos (+15d, +1m, +3m, Ene 2027) que pausa las alertas rojas de estancamiento y agenda un recordatorio futuro.
- Ficha 360°, Adjuntos y @Menciones: Permite pegar o adjuntar imágenes/vouchers en las notas (con vista previa y descarga directa) y escribir @nombre para etiquetar a compañeros.
- Propuestas & Cotizador PDF: Genera Dosier Ejecutivo (Presentación + Planes + Propuesta) o Cotización Directa en Soles sin decimales o Dólares redondeados a favor (T.C. editable 3.50-3.60) con selector de IGV 18% (Más IGV, Incluido, Exonerado) y Catálogo Rápido.
- Calendario Colaborativo Anti-Cruces: Soporta reuniones Online (Meet/Zoom) o Presenciales (Dirección y Referencia), asigna colores distintos a cada usuario y detecta cruces de horario entre participantes del equipo.
- Equipo & Matriz Roles: Permite agregar colaboradores con su rol (Admin, Coordinador, Vendedor, Postventa, Invitado), activar/desactivar acceso y eliminar registros.

Responde siempre en español claro, amable, con pasos numerados breves y directos.`;
      userParts.push({
        text: `Pregunta del usuario (${payload.userRole || 'usuario'} en ${payload.tenantName || 'su empresa'}):\n${payload.question || ''}`
      });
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
        temperature: 0.2,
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
