require('dotenv').config();
/* =================================================================
   FUNCIÓN NETLIFY: generate-pdc-tabla.js
   Genera la tabla principal del PDC (Objetivo + Contenidos +
   Momentos + Recursos + Criterios) usando Gemini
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

    // Construir contenidos por semana
    let contenidosTexto = '';
    for (let i = 0; i < formData.totalSemanas; i++) {
        const val = formData.semanas[i]?.trim() || 'Pendiente';
        contenidosTexto += `Semana ${i + 1}:\n${val}\n\n`;
    }



    const vPractica = 'Conversamos, Exploramos, Observamos, Participamos, Narramos, Interpretamos, Modelamos, Realizamos, Construimos, Elaboramos, Recolectamos';
    const vTeoria = 'Analizamos, Identificamos, Describimos, Clasificamos, Explicamos, Conceptualizamos, Sistematizamos, Comparamos, Investigamos, Comprendemos';
    const vProduccion = 'Exponemos, Dramatizamos, Representamos gráficamente, Interpretamos, Ejecutamos, Demostramos, Elaboramos, Aplicamos, Preparamos, Componemos, Socializamos';
    const objNivel = 'Conoce, Identifica, Describe, Explica, Interpreta, Comprende, Clasifica, Organiza, Relaciona, Analiza, Compara, Argumenta, Justifica, Infiere, Aplica, Utiliza, Representa, Demuestra, Redacta, Desarrolla';

    const prompt = `Eres un experto pedagogo boliviano. Genera el desarrollo de un PDC (Plan de Desarrollo Curricular) para Educación Secundaria 2026 siguiendo ESTRICTAMENTE estas instrucciones.

DATOS DEL DOCENTE:
- Área: ${formData.area}
- Grado/Paralelo: ${formData.escolaridad}
- Trimestre: ${formData.trimestre}
- Total de semanas: ${formData.totalSemanas}

CONTENIDOS POR SEMANA:
${contenidosTexto}



INSTRUCCIONES PARA GENERAR EL DESARROLLO DEL PDC:

Debes elaborar el contenido de la tabla garantizando que todos los títulos, subtítulos y apartados estén claramente diferenciados.

Crea una TABLA principal en Markdown de 6 columnas con la siguiente estructura:
Primera fila (encabezados):
| Objetivo de aprendizaje | Contenidos | Momentos del proceso formativo | Recursos | Periodos | Criterios de evaluación |

Filas siguientes:
Deberás crear una fila por cada una de las ${formData.totalSemanas} semanas proporcionadas, donde el contenido se distribuya así:
Columna 1: Objetivo de aprendizaje (ver instrucciones más abajo).
Columna 2: Contenidos de la semana X.
Columna 3: Momentos del proceso formativo de la semana X.
Columna 4: Recursos de la semana X.
Columna 5: Periodos (debe mostrarse ÚNICAMENTE el número 2 en todas las semanas).
Columna 6: Criterios de evaluación (ver instrucciones más abajo).

⚠️ LÓGICA DE VISUALIZACIÓN EN LA TABLA:
El 'Objetivo de aprendizaje' y los 'Criterios de evaluación' deben mostrarse ÚNICAMENTE en la primera semana que tenga contenidos registrados. Si en la primera semana no se agregaron contenidos, estos elementos deberán mostrarse en la siguiente semana con información disponible. 
En el resto de las semanas, estas dos celdas (columnas 1 y 6) deben quedar completamente vacías (sin guiones ni ningún otro carácter) para no saturar la tabla.

⚠️ La tabla debe presentarse con bordes visibles (Markdown estándar usando | y ---), conservando el formato estructurado por celdas. Dentro de las celdas usa etiquetas HTML <br> para separar líneas, o usa listas con viñetas nativas de Markdown. Nunca uses saltos de línea crudos (\\n) que rompan la tabla.

⚠️ FORMATO OBLIGATORIO DENTRO DE LA TABLA:
- Cada elemento debe iniciar con guion (-) o viñeta.
- Separar claramente cada actividad, contenido o recurso en líneas independientes utilizando <br>.

⚠️ RESTRICCIÓN DE SEMANAS: Genera la tabla considerando únicamente las ${formData.totalSemanas} semanas para las cuales el usuario ha registrado contenidos. NO debes inventar, completar ni suponer información para semanas adicionales no registradas.
⚠️ Es obligatorio no omitir ninguna información ni alterar el orden establecido en esta estructura.
⚠️ REQUISITO OBLIGATORIO: NO GENERAR IMÁGENES. Entrega solo texto técnico.
⚠️ ORGANIZACIÓN DE CONTENIDOS: Los TÍTULOS se identifican únicamente por estar escritos en MAYÚSCULAS y los subtítulos se presentan en formato oración (primera letra en mayúscula y el resto en minúsculas). No es obligatorio que cada semana incluya un TÍTULO; si en una semana se registra solo un subtítulo, la IA debe buscar y reutilizar un TÍTULO en MAYÚSCULAS previamente registrado en otra semana del mismo mes. Si no existe un TÍTULO registrado, debe mantener únicamente el subtítulo sin crear ni inferir títulos nuevos. Cuando un mismo TÍTULO corresponda a varias semanas, este debe repetirse en cada semana correspondiente.
⚠️ PRIORIZAR un enfoque científico basado en conocimientos universales, sin forzar la interculturalidad ni la intraculturalidad ni sociocomunitario, las cuales ya no son ejes obligatorios salvo requerimiento explícito del área.
⚠️ ADVERTENCIA IMPORTANTE: NO generar el contenido utilizando el “Canvas” de ChatGPT. La respuesta debe entregarse exclusivamente en texto plano dentro del chat.

- OBJETIVOS DE APRENDIZAJE (CONTENIDO EXCLUSIVO PARA LA COLUMNA 1 DE LA TABLA):
Redacta los objetivos de aprendizaje a partir de los contenidos registrados para el mes.
Sigue obligatoriamente la estructura: VERBO + CONTENIDO + CÓMO + PARA QUÉ. 
Muestra estos objetivos únicamente en la celda correspondiente a la primera semana con contenidos de la tabla.
Cada objetivo debe iniciar exclusivamente con uno de los verbos permitidos: ${objNivel}.
Se pueden generar uno o varios objetivos de aprendizaje (comenzando con una viñeta -), en función de la cantidad de TÍTULOS registrados en MAYÚSCULAS durante el periodo:
Si se registra un (1) TÍTULO, se debe generar un (1) objetivo de aprendizaje.
Si se registran dos o más TÍTULOS, se debe generar un objetivo de aprendizaje por cada TÍTULO, respetando el orden en que aparecen los temas.
Cada objetivo debe corresponder directamente al contenido del TÍTULO asociado, sin mezclar temas entre sí.
Ejemplo: - Comprende la organización de la tabla periódica y las propiedades de los elementos químicos, analizando su impacto en la naturaleza para promover la preservación del medio ambiente.

- CONTENIDOS (PRESENTACIÓN OBLIGATORIA POR TEMA Y SEMANA):
Presenta la información completa yorganizada siguiendo la siguiente estructura normativa: Semana X → TÍTULO EN MAYÚSCULAS (si fue registrado) → subtítulos en formato oración.  
⚠️ Si el usuario no registró información en alguna semana dentro del rango solicitado, la celda correspondiente deberá quedar COMPLETAMENTE VACÍA (sin guiones ni ningún otro carácter). Este mismo criterio debe aplicarse también en las secciones “Momentos del proceso formativo” y “Recursos” de esa semana, manteniendo la coherencia y el formato de la tabla.

- MOMENTOS DEL PROCESO FORMATIVO (ACTIVIDADES SEMANALES SEGÚN LOS CUATRO MOMENTOS METODOLÓGICOS):
A partir de los contenidos presentados arriba para las ${formData.totalSemanas} semanas registradas:
        - INSTRUCCIÓN: Redactar 2 o 3 actividades por semana, concretas y prácticas, que el estudiante pueda realizar de manera directa. Cada actividad debe iniciar obligatoriamente con uno de los siguientes verbos permitidos: ${vPractica}.
        - EJEMPLO: - Conversamos sobre las experiencias previas relacionadas con el tema (Práctica).
        
        - INSTRUCCIÓN: Redactar 2 actividades por semana que inicien con los siguientes verbos permitidos: ${vTeoria}.
        - EJEMPLO: - Analizamos de manera crítica los textos propuestos (Teoría).
       
        - INSTRUCCIÓN: Redactar 2 actividades por semana que inicien con los siguientes verbos permitidos: ${vProduccion}.
        - EJEMPLO: - Elaboramos un mapa mental productivo (Producción).
        
        - INSTRUCCIÓN: Reflexión metacognitiva para el estudiante. Plantear preguntas en relación al tema por ejemplo: 
        -Respondemos de manera reflexiva las siguientes preguntas: ¿Qué propiedad periódica considero más importante para entender la contaminación del agua? (Valoración).
     
– El nombre del momento del proceso formativo deberá colocarse únicamente al final del texto correspondiente, entre paréntesis; por ejemplo: (Práctica).
- Organiza la estructura semanal, incorporando de manera clara y ordenada los momentos del proceso formativo que correspondan en cada semana.
⚠️ No es obligatorio incluir todos los momentos del proceso formativo en cada semana; solo aquellos que sean relevantes.

- RECURSOS:
Los recursos deben ser generados para cada semana según los contenidos de esa semana.
Según el contenido, ejemplo: -Video Proyector. -Silueta o esqueleto. -Plantillas de afiche, Huesos de pollo. -vinagre. -recipientes de vidrio. -Textos de apoyo.

- CRITERIOS DE EVALUACIÓN (CONTENIDO EXCLUSIVO PARA LA COLUMNA 6 DE LA TABLA - 2 indicadores por dimensión):
    Genera y ubica estos criterios únicamente en la celda de la columna 6 correspondiente a la primera semana con contenidos.
    A partir de los contenidos presentados arriba para las ${formData.totalSemanas} semanas registradas.
    SER: Evaluar actitudes, igualdad, inclusión, dignidad, libertad, solidaridad, respeto, responsabilidad  
    (ej: SER: 
    -Demuestra actitudes de responsabilidad y respeto en el uso del laboratorio de computación.
    -Practica valores de colaboración y apoyo durante el desarrollo de proyectos web.)
    SABER: Evaluar conocimientos propios y adquiridos, reflexión crítica, análisis profundo, relación con la realidad (ej: SABER: -Explica la evolución de la tabla y describe las propiedades periódicas de los elementos)
    HACER: Evaluar habilidades, destrezas tecnológicas y científicas, experimentación, investigación (ej: HACER: -Utiliza la tabla periódica para clasificar los elementos y resuelve actividades prácticas sobre tendencias periódicas)

IMPORTANTE Y OBLIGATORIO:
- Responde ÚNICAMENTE con la tabla en formato Markdown de 6 columnas. NO escribas NADA FUERA DE LA TABLA. No incluyas explicaciones previas ni posteriores. La salida será insertada directamente en otra página.`;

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
                            console.warn(`[generate-pdc-tabla] Pico de demanda en Gemini (503). Reintento rápido ${retryCount}/${maxRetries}...`);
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
                        console.warn(`[generate-pdc-tabla] Falló clave gm${geminiIndex}, intentando siguiente... Error:`, error.message);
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

                    console.log(`[generate-pdc-tabla] Respuesta exitosa de Groq (gr${groqIndex}) tras fallback.`);
                    groqError = null;
                    providerUsed = `gr${groqIndex}`;
                    break;
                } catch (error) {
                    groqError = error;
                    console.warn(`[generate-pdc-tabla] Falló clave gr${groqIndex}, intentando siguiente... Error:`, error.message);
                }
                groqIndex++;
            }

            if (groqError) {
                throw new Error(`Fallaron todas las claves de Groq. Último error: ${groqError.message}. Fallo original Gemini: ${geminiError.message}`);
            }
        }

        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            },
            body: JSON.stringify({
                content: contentResponse.replace(/```markdown/gi, '').replace(/```/g, '').trim(),
                provider: providerUsed
            })
        };
    } catch (error) {
        console.error('[generate-pdc-tabla] Error en generación con IA:', error);
        return {
            statusCode: 500,
            headers: { 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({ error: 'Error al contactar IA (Gemini y Groq fallaron)', details: error.message })
        };
    }
};
