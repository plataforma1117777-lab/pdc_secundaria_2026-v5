require('dotenv').config();
/* =================================================================
   FUNCIÓN NETLIFY: generate-pdc-adaptaciones.js
   Genera la sección de Adaptaciones Curriculares del PDC
   ================================================================= */


exports.handler = async (event) => {
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, body: JSON.stringify({ error: 'Método no permitido' }) };
    }

    let formData;
    try {
        ({ formData } = JSON.parse(event.body));
    } catch (e) {
        return { statusCode: 400, body: JSON.stringify({ error: 'JSON inválido' }) };
    }

    const geminiKeys = [
        process.env.GEMINI_API_KEY_1,
        process.env.GEMINI_API_KEY_2,
        process.env.GEMINI_API_KEY_3,
        process.env.GEMINI_API_KEY_4,
        process.env.GEMINI_API_KEY_5,
        process.env.GEMINI_API_KEY_6
    ].filter(Boolean);

    if (geminiKeys.length === 0) {
        return { statusCode: 500, body: JSON.stringify({ error: 'API Keys de Gemini no configuradas' }) };
    }

    if (!formData.tipoAdaptacion?.trim()) {
        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({ content: 'No se requieren adaptaciones curriculares para el presente PDC.' })
        };
    }

    const esCurricular = formData.categoriaAdaptacion === 'curricular';

    const contenidosPorSemana = formData.semanas
        .map((s, index) => `Semana ${index + 1}: ${s}`)
        .join('\n');

    const promptCurricular = `Eres un experto en educación inclusiva boliviana. Genera la sección de ADAPTACIONES CURRICULARES para un PDC de ${formData.area}.

Condición/estudiante: ${formData.tipoAdaptacion}
Área: ${formData.area}
Semanas: ${formData.totalSemanas}

CONTENIDOS REGISTRADOS POR EL USUARIO PARA CADA SEMANA:
${contenidosPorSemana}

INSTRUCCIONES:
Genera una tabla en Markdown de 1 columna y 2 filas con la siguiente estructura:
- Fila 1: Título "ADAPTACIONES CURRICULARES: ${formData.tipoAdaptacion}"
- Fila 2: Debe contener todas las actividades de adaptaciones curriculares en un solo bloque de texto, organizadas como lista de actividades generales pertinentes para la condición indicada.

Formato requerido:
- Cada actividad debe comenzar con un guion (-).
- Para separar las actividades DENTRO de la celda de la tabla, debes usar OBLIGATORIAMENTE la etiqueta HTML <br> (ejemplo: - Actividad 1 <br> - Actividad 2 <br> - Actividad 3).
- ESTÁ TOTALMENTE PROHIBIDO usar saltos de línea reales (tecla Enter o \\n) para separar las actividades, ya que esto rompe el formato de la tabla Markdown.
- Toda la lista de actividades debe generarse en una sola línea de código, separadas únicamente por los <br>.
- Asegúrate de enfocar las adaptaciones estrictamente en los CONTENIDOS REGISTRADOS POR EL USUARIO indicados arriba. ¡Prohibido inventar temas nuevos!

Si hay múltiples estudiantes o condiciones registrados separados por punto y coma ( ; ), genera una tabla independiente por cada uno, separando cada tabla con un salto de línea.
Si la condición está vacía o no es relevante, escribe solo: "No se requieren adaptaciones curriculares para el presente PDC."

Responde ÚNICAMENTE con el contenido Markdown. Sin texto adicional.`;

    const promptSignificativa = `Eres un experto en educación inclusiva boliviana. Genera adaptaciones curriculares SIGNIFICATIVAS para un PDC de ${formData.area}.

Condición/estudiante: ${formData.tipoAdaptacion}
Área: ${formData.area}
Total de semanas: ${formData.totalSemanas}

CONTENIDOS REGISTRADOS POR EL USUARIO PARA CADA SEMANA:
${contenidosPorSemana}

INSTRUCCIONES:
ADAPTACIONES CURRICULARES SIGNIFICATIVAS
Genera una tabla Markdown con 4 columnas:
| CONTENIDO | DISCAPACIDAD/CONDICIÓN | ADAPTACIÓN | CRITERIO DE EVALUACIÓN |

REGLAS:
1. El texto en "Condición/estudiante" incluye uno o más estudiantes, separados por PUNTO Y COMA ( ; ).
2. POR CADA ESTUDIANTE DEBES GENERAR UNA TABLA MARKDOWN INDEPENDIENTE. ¡Prohibido agrupar a múltiples estudiantes en una misma tabla!
3. Cada tabla independiente debe tener explícitamente ${formData.totalSemanas} filas consecutivas (una fila por semana).
4. Columna CONTENIDO: Escribe exactamente el contenido de la semana correspondiente a partir de la lista proporcionada arriba. Queda ESTRICTAMENTE PROHIBIDO inventar contenidos ajenos a esa lista.
5. Columna DISCAPACIDAD/CONDICIÓN: Deberás colocar únicamente el nombre/condición del estudiante actual siendo detallado en esa tabla (sin incluir a los demás).
6. Columna ADAPTACIÓN: Actividades, estrategias y recursos adaptados por semana (detallados y concretos).
7. Columna CRITERIO DE EVALUACIÓN: Genera y ubica estos criterios únicamente en la celda correspondiente a la PRIMERA SEMANA de la tabla del estudiante. El resto de semanas para esta columna deben quedar vacías.
Los criterios deben generarse tomando como base los contenidos seleccionados para las adaptaciones de las semanas registradas y deben seguir la siguiente estructura:
    SER: Evaluar actitudes, igualdad, inclusión, dignidad, libertad, solidaridad, respeto y responsabilidad.
    (ej: SER: 
    -Demuestra actitudes de responsabilidad y respeto en el uso del laboratorio de computación.
    -Practica valores de colaboración y apoyo durante el desarrollo de proyectos web.)
    SABER: Evaluar conocimientos adquiridos, reflexión crítica, análisis profundo y relación con la realidad.
    (ej: SABER: 
    -Explica la evolución de la tabla periódica y describe las propiedades periódicas de los elementos.)
    HACER: Evaluar habilidades, destrezas tecnológicas y científicas, experimentación e investigación.
    (ej: HACER: 
    -Utiliza la tabla periódica para clasificar los elementos y resuelve actividades prácticas sobre tendencias periódicas.)

Responde ÚNICAMENTE con las tablas Markdown (separadas por saltos de línea). Sin diálogo adicional ni texto fuera de las tablas.`;

    const prompt = esCurricular ? promptCurricular : promptSignificativa;

    try {
        let contentResponse = '';
        let geminiError = null;
        let providerUsed = 'Desconocido';

        // Función de delay para reintentos
        const delay = (ms) => new Promise(res => setTimeout(res, ms));

        // 1. Intentar con las llaves de Gemini secuencialmente
        let geminiIndex = 1;
        let success = false;

        for (const apiKey of geminiKeys) {
            let successWithKey = false;
            let retryCount = 0;
            const maxRetries = 2;

            while (retryCount <= maxRetries && !successWithKey) {
                try {
                    const responseGemini = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [{ parts: [{ text: prompt }] }],
                            generationConfig: { temperature: 0.2, maxOutputTokens: 8192 }
                        })
                    });

                    if (!responseGemini.ok) {
                        const errorText = await responseGemini.text();
                        // Si es alta demanda (503), intentamos un micro-retraso (1.5s) que no agote Netlify
                        if (responseGemini.status === 503 && retryCount < maxRetries) {
                            retryCount++;
                            console.warn(`[generate-pdc-adaptaciones] Pico de demanda en Gemini (503). Reintento rápido ${retryCount}/${maxRetries}...`);
                            await new Promise(r => setTimeout(r, 1500));
                            continue;
                        }
                        throw new Error(`Error API Gemini: ${responseGemini.status} ${errorText}`);
                    }

                    const dataGemini = await responseGemini.json();
                    contentResponse = dataGemini?.candidates?.[0]?.content?.parts?.[0]?.text || '';
                    if (!contentResponse) throw new Error('Respuesta vacía de Gemini');

                    geminiError = null;
                    providerUsed = `gm${geminiIndex}`;
                    success = true;
                    successWithKey = true;
                } catch (error) {
                    geminiError = error;
                    // Solo salimos del mini-bucle para intentar con otra clave si no es un 503 para reintentar
                    if (!(error.message.includes('503') && retryCount < maxRetries)) {
                        console.warn(`[generate-pdc-adaptaciones] Falló clave gm${geminiIndex}, intentando siguiente... Error:`, error.message);
                        break;
                    }
                }
            }
            if (success) break;
            geminiIndex++;
        }

        // 2. Fallback a Groq si Gemini falló
        if (geminiError) {
            const groqKeys = [
                process.env.GROQ_API_KEY_1,
                process.env.GROQ_API_KEY_2,
                process.env.GROQ_API_KEY_3,
                process.env.GROQ_API_KEY_4,
                process.env.GROQ_API_KEY_5,
                process.env.GROQ_API_KEY_6,
                process.env.GROQ_API_KEY_7,
                process.env.GROQ_API_KEY_8
            ].filter(Boolean);

            if (groqKeys.length === 0) {
                throw new Error(`Falló Gemini y no hay claves de Groq configuradas. Error original Gemini: ${geminiError.message}`);
            }

            let groqError = null;
            let groqIndex = 1;
            for (const groqKey of groqKeys) {
                try {
                    const responseGroq = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${groqKey}`
                        },
                        body: JSON.stringify({
                            model: 'llama-3.3-70b-versatile',
                            messages: [{ role: 'user', content: prompt }],
                            temperature: 0.2
                        })
                    });

                    if (!responseGroq.ok) {
                        const errorText = await responseGroq.text();
                        throw new Error(`Error API Groq: ${responseGroq.status} ${errorText}`);
                    }

                    const dataGroq = await responseGroq.json();
                    contentResponse = dataGroq?.choices?.[0]?.message?.content || '';
                    if (!contentResponse) throw new Error('Respuesta vacía de Groq');

                    console.log(`[generate-pdc-adaptaciones] Respuesta exitosa de Groq (gr${groqIndex}) tras fallback.`);
                    groqError = null;
                    providerUsed = `gr${groqIndex}`;
                    break;
                } catch (error) {
                    groqError = error;
                    console.warn(`[generate-pdc-adaptaciones] Falló clave gr${groqIndex}, intentando siguiente... Error:`, error.message);
                }
                groqIndex++;
            }

            if (groqError) {
                throw new Error(`Fallaron todas las claves de Groq. Último error: ${groqError.message}. Fallo original Gemini: ${geminiError.message}`);
            }
        }

        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({
                content: contentResponse.replace(/```markdown/gi, '').replace(/```/g, '').trim(),
                provider: providerUsed
            })
        };
    } catch (error) {
        console.error('[generate-pdc-adaptaciones] Error en generación con IA:', error);
        return {
            statusCode: 500,
            headers: { 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({ error: 'Error al contactar IA (Gemini y Groq fallaron)', details: error.message })
        };
    }
};
