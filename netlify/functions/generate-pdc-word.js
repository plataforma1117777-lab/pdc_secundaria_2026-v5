require('dotenv').config();
/* =================================================================
   FUNCIÓN NETLIFY: generate-pdc-word.js
   Genera el documento Word (.docx) del PDC completo
   Orientación HORIZONTAL, tamaño CARTA
   ================================================================= */

const {
    Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
    HeadingLevel, AlignmentType, WidthType, BorderStyle, ShadingType,
    VerticalAlign, PageOrientation, TableBorders, TableLayoutType
} = require('docx');

// ── COLORES ──
const C = {
    azul: '0C2945', // Azul puro para encaberzados en la tabla
    azulOscuro: '10455E', // Azul oscuro sin fondo para títulos
    celesteClaro: 'E3F7FF', // Color de fondo celeste muy claro para celdas
    verde: '10B981',
    verdeClaro: 'ECFDF5',
    gris: 'F8FAFC',
    grisMedio: 'E2E8F0',
    blanco: 'FFFFFF',
    negro: '000000', // Negro puro para el texto y bordes
    grisTexto: '475569',
};

const FONT = 'Arial';
const FS = { titulo: 24, h1: 24, h2: 22, normal: 18, small: 18 }; // half-points

// ── HELPERS ──
function borderNone() { return { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }; }
function borderSolid(color = C.negro, size = 4) { return { style: BorderStyle.SINGLE, size, color }; } // Bordes en negro, tamaño delgado

function getBorders() {
    return {
        top: borderSolid(C.negro, 4),
        bottom: borderSolid(C.negro, 4),
        left: borderSolid(C.negro, 4),
        right: borderSolid(C.negro, 4),
        insideHorizontal: borderSolid(C.negro, 4),
        insideVertical: borderSolid(C.negro, 4),
    };
}

function parrafoTitulo(texto, customSpacing) {
    return new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: customSpacing || { after: 160 },
        children: [new TextRun({ text: texto, bold: true, size: FS.titulo, font: FONT, color: C.negro })]
    });
}

function parrafoH1(texto) {
    return new Paragraph({
        spacing: { before: 200, after: 100 },
        // quitado el shading para dejar el fondo transparente
        children: [new TextRun({ text: texto.toUpperCase(), bold: true, size: FS.h1, font: FONT, color: C.negro })]
    });
}

function parrafoH2(texto) {
    return new Paragraph({
        spacing: { before: 140, after: 60 },
        children: [new TextRun({ text: texto, bold: true, size: FS.h2, font: FONT, color: C.negro })]
    });
}

function parrafoTexto(texto, bold = false) {
    return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 40, line: 276 },
        children: [new TextRun({ text: texto || '', size: FS.normal, font: FONT, color: C.negro, bold })]
    });
}

function parrafoBullet(texto) {
    return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 40, line: 276 },
        children: parseInline('- ' + texto)
    });
}

function lineaBlanco() { return new Paragraph({ children: [new TextRun({ text: '' })] }); }

// ── PARSEAR INLINE MARKDOWN ──
function parseInline(texto) {
    const runs = [];
    const regex = /(\*\*(.+?)\*\*|\*(.+?)\*|([^*]+))/g;
    let m;
    while ((m = regex.exec(texto)) !== null) {
        if (m[2]) runs.push(new TextRun({ text: m[2], bold: true, size: FS.normal, font: FONT, color: C.negro }));
        else if (m[3]) runs.push(new TextRun({ text: m[3], italics: true, size: FS.normal, font: FONT, color: C.negro }));
        else if (m[4]) runs.push(new TextRun({ text: m[4], size: FS.normal, font: FONT, color: C.negro }));
    }
    return runs.length ? runs : [new TextRun({ text: texto, size: FS.normal, font: FONT, color: C.negro })];
}

// ── CONVERTIR MARKDOWN A PÁRRAFOS Y TABLAS ──
function mdAParagraphs(markdown, tableTopRowText) {
    if (!markdown) return [parrafoTexto('')];

    markdown = markdown.replace(/\b(SEMANAS?|SER|SABER|HACER)\b/g, function (match, p1, offset, string) {
        if (string.slice(offset - 2, offset) === '**' && string.slice(offset + match.length, offset + match.length + 2) === '**') return match;
        return `**${match}**`;
    });
    markdown = markdown.replace(/(\(PRÁCTICA\)|\(TEORÍA\)|\(PRODUCCIÓN\)|\(VALORACIÓN\))/g, function (match, p1, offset, string) {
        if (string.slice(offset - 2, offset) === '**' && string.slice(offset + match.length, offset + match.length + 2) === '**') return match;
        return `**${match}**`;
    });

    const lineas = markdown.split('\n');
    const result = [];

    let inTable = false;
    let tableRows = [];

    function flushTable() {
        if (tableRows.length > 0) {
            const rowsWithoutSeparator = tableRows.filter(row => !row.every(cell => /^[-: ]+$/.test(cell.trim())));

            const docxRows = rowsWithoutSeparator.map((row, rowIndex) => {
                const isHeader = rowIndex === 0;
                let rowCells = [];

                for (let cellIndex = 0; cellIndex < row.length; cellIndex++) {
                    const cellText = row[cellIndex].trim();
                    let options = {};

                    // Determinar anchos de columna basados en la cantidad de columnas
                    if (row.length === 6) {
                        // Tabla principal PDC
                        const widths = [14, 14, 34, 15, 7, 16]; // Sum: 100%
                        options.width = widths[cellIndex];
                        options.widthType = WidthType.PERCENTAGE;

                        // Combinar Objetivo de Aprendizaje (columna 0) y Criterios de Evaluación (columna 5) verticalmente
                        if ((cellIndex === 0 || cellIndex === 5) && !isHeader) {
                            if (rowIndex === 1) {
                                options.rowSpan = rowsWithoutSeparator.length - 1;

                                // Recolectar todo el texto de la columna para la celda unificada
                                let combinedText = "";
                                for (let r = 1; r < rowsWithoutSeparator.length; r++) {
                                    const textInRow = rowsWithoutSeparator[r][cellIndex].trim();
                                    if (textInRow && textInRow !== '-' && textInRow !== '—' && textInRow !== '–') {
                                        combinedText += (combinedText ? "<br><br>" : "") + textInRow;
                                    }
                                }
                                rowCells.push(celdaD(combinedText, options));
                            }
                            continue; // omitir celda en filas siguientes
                        }
                    } else if (row.length === 4) {
                        // Tabla Adaptaciones Significativas
                        const widths = [20, 20, 40, 20]; // Sum: 100%
                        options.width = widths[cellIndex];
                        options.widthType = WidthType.PERCENTAGE;

                        // Combinar Criterios de Evaluación (columna 3) verticalmente
                        if (cellIndex === 3 && !isHeader) {
                            if (rowIndex === 1) {
                                options.rowSpan = rowsWithoutSeparator.length - 1;

                                // Recolectar todo el texto de la columna para la celda unificada
                                let combinedText = "";
                                for (let r = 1; r < rowsWithoutSeparator.length; r++) {
                                    const textInRow = rowsWithoutSeparator[r][cellIndex].trim();
                                    if (textInRow && textInRow !== '-' && textInRow !== '—' && textInRow !== '–') {
                                        combinedText += (combinedText ? "<br><br>" : "") + textInRow;
                                    }
                                }
                                rowCells.push(celdaD(combinedText, options));
                            }
                            continue; // omitir celda en filas siguientes
                        }
                    }

                    rowCells.push(isHeader ? celdaH(cellText, options) : celdaD(cellText, options));
                }

                return new TableRow({
                    tableHeader: false,
                    children: rowCells
                });
            });

            if (tableTopRowText && docxRows.length > 0) {
                const numCols = rowsWithoutSeparator[0].length;
                docxRows.unshift(new TableRow({
                    children: [
                        new TableCell({
                            columnSpan: numCols,
                            shading: { type: ShadingType.CLEAR, fill: C.celesteClaro },
                            verticalAlign: VerticalAlign.CENTER,
                            margins: { top: 80, bottom: 80, left: 100, right: 100 },
                            children: [new Paragraph({
                                alignment: AlignmentType.CENTER,
                                children: [new TextRun({ text: tableTopRowText, bold: true, color: C.negro, size: FS.small, font: FONT })]
                            })]
                        })
                    ]
                }));
                // Retirado tableTopRowText = null para que aplique a todas las tablas 
            }

            if (docxRows.length > 0) {
                result.push(new Table({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    layout: TableLayoutType.AUTOFIT,
                    borders: getBorders(),
                    rows: docxRows
                }));
                result.push(lineaBlanco());
            }
            tableRows = [];
        }
        inTable = false;
    }

    for (const linea of lineas) {
        const l = linea.trim();
        if (!l) {
            if (inTable) flushTable();
            continue;
        }

        if (l.startsWith('|') && l.endsWith('|')) {
            inTable = true;
            const cells = l.split('|').slice(1, -1);
            tableRows.push(cells);
        } else {
            if (inTable) flushTable();
            if (l.startsWith('### ')) { result.push(parrafoH2(l.slice(4).replace(/\*\*/g, ''))); continue; }
            if (l.startsWith('## ')) { result.push(parrafoH2(l.slice(3).replace(/\*\*/g, ''))); continue; }
            if (l.startsWith('# ')) { result.push(parrafoH1(l.slice(2).replace(/\*\*/g, ''))); continue; }
            if (/^[-*]\s+/.test(l)) { result.push(parrafoBullet(l.replace(/^[-*]\s+/, '').replace(/\*\*/g, ''))); continue; }
            if (/^---+$/.test(l)) continue;
            result.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 40, line: 276 }, children: parseInline(l) }));
        }
    }
    if (inTable) flushTable();

    return result.length ? result : [parrafoTexto('')];
}

// ── CELDAS DE TABLA ──
function celdaH(texto, opciones = {}) {
    let t = texto.replace(/<br\s*\/?>/gi, ' ').trim();
    if (t === '-' || t === '—' || t === '–') t = '';
    return new TableCell({
        shading: { type: ShadingType.CLEAR, fill: opciones.fill || C.celesteClaro }, // Cabeceras en color celeste claro
        verticalAlign: opciones.verticalAlign || VerticalAlign.CENTER,
        margins: opciones.margins || { top: 80, bottom: 80, left: 100, right: 100 },
        width: opciones.width ? { size: opciones.width, type: opciones.widthType || WidthType.DXA } : undefined,
        children: [new Paragraph({
            alignment: opciones.align || AlignmentType.CENTER,
            spacing: opciones.spacing || undefined,
            children: [new TextRun({ text: t, bold: true, color: opciones.color || C.negro, size: FS.small, font: FONT })]
        })]
    });
}

function celdaD(texto, opciones = {}) {
    const chunks = (texto || '').split(/<br\s*\/?>/i);
    const cellChildren = [];
    for (const chunk of chunks) {
        let c = chunk.trim();
        if (!c || c === '-' || c === '—' || c === '–') continue;
        let cClean = c.replace(/\*/g, '');
        const soloLetras = cClean.replace(/[\W\d_]/g, '');
        if (soloLetras.length >= 2 && soloLetras === soloLetras.toUpperCase()) {
            c = `**${cClean}**`;
        }

        if (/^[-*]\s+/.test(c)) {
            cellChildren.push(parrafoBullet(c.replace(/^[-*]\s+/, '')));
        } else {
            cellChildren.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: opciones.spacing || { after: 40, line: 276 }, children: parseInline(c) }));
        }
    }
    if (cellChildren.length === 0) {
        cellChildren.push(new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: opciones.spacing || { after: 40, line: 276 }, children: [new TextRun({ text: '' })] }));
    }

    return new TableCell({
        shading: opciones.shading || { type: ShadingType.CLEAR, fill: C.blanco }, // Por defecto color de fondo blanco
        verticalAlign: opciones.verticalAlign || VerticalAlign.TOP,
        margins: opciones.margins || { top: 60, bottom: 60, left: 80, right: 80 },
        width: opciones.width ? { size: opciones.width, type: opciones.widthType || WidthType.DXA } : undefined,
        rowSpan: opciones.rowSpan,
        children: cellChildren
    });
}

// ── TABLA DE DATOS REFERENCIALES ──
function construirTablaReferencial(f) {
    const optsH = {
        fill: C.celesteClaro,
        color: C.negro,
        align: AlignmentType.LEFT,
        margins: { top: 30, bottom: 30, left: 60, right: 60 },
        spacing: { before: 0, after: 0 }
    };
    const optsD = {
        margins: { top: 30, bottom: 30, left: 60, right: 60 },
        spacing: { before: 0, after: 0 },
        verticalAlign: VerticalAlign.CENTER
    };

    const fila = (e1, v1, e2, v2) => new TableRow({
        children: [
            celdaH(e1.toUpperCase(), optsH),
            celdaD(v1 ? v1.toUpperCase() : '', optsD),
            celdaH(e2 ? e2.toUpperCase() : '', optsH),
            celdaD(v2 ? v2.toUpperCase() : '', optsD),
        ]
    });
    return new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        layout: TableLayoutType.AUTOFIT,
        borders: getBorders(),
        rows: [

            fila('Distrito Educativo', f.distrito, 'Unidad Educativa', f.ue),
            fila('Nivel', f.nivel, 'Año/Paralelo', f.escolaridad),
            fila('Maestra/o', f.maestro, '', ''),
            fila('Área de Saberes', f.area, '', ''),
            fila('Trimestre', f.trimestre, '', ''),
            fila('Tiempo', f.duracion, '', ''),
        ]
    });
}

// ── TABLA PDC PRINCIPAL (desde Markdown generado) ──
// Como el contenido es Markdown con tabla, lo convertimos a texto estructurado
function construirContenidoPDC(tablaMarkdown) {
    // Devolvemos directamente los párrafos del Markdown
    return mdAParagraphs(tablaMarkdown);
}

// ── HANDLER PRINCIPAL ──
exports.handler = async (event) => {
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, body: JSON.stringify({ error: 'Método no permitido' }) };
    }

    let pdcData;
    try {
        pdcData = JSON.parse(event.body);
    } catch (e) {
        return { statusCode: 400, body: JSON.stringify({ error: 'JSON inválido' }) };
    }

    const f = pdcData.formData || {};
    const gc = pdcData.generatedContent || {};

    try {
        const children = [];

        // ── PORTADA ──

        children.push(parrafoTitulo('PLAN DE DESARROLLO CURICULAR PARA EDUCACIÓN SECUNDARIA COMUNITARIA PRODUCTIVA', { after: 20 }));
        children.push(parrafoTitulo(`PLAN DE DESARROLLO CURRICULAR - Nº ${f.numeroPDC || '01'}`, { after: 160 }));


        // ── DATOS REFERENCIALES ──
        children.push(parrafoH1('I. Datos Referenciales'));

        children.push(construirTablaReferencial(f));


        // ── OBJETIVO HOLÍSTICO ──
        children.push(parrafoH1('II. Desarrollo — Objetivo Holístico de Nivel'));

        const objFijo = 'Formamos integralmente a las y los estudiantes con identidad cultural, valores sociocomunitarios, espiritualidad y consciencia crítica, articulando la educación científica, humanística, técnica, tecnológica y artística a través de procesos productivos de acuerdo a las vocaciones y potencialidades de las regiones en el marco de la descolonización, interculturalidad y plurilingüismo, para que contribuyan a la conservación y protección de la Madre Tierra y la salud comunitaria, así como a la construcción de una sociedad democrática, inclusiva y libre de violencia.';
        children.push(new Paragraph({
            spacing: { after: 120 },
            children: [new TextRun({ text: objFijo, size: FS.normal, font: FONT, color: C.negro, italics: true })]
        }));


        // ── TABLA PRINCIPAL PDC ──

        if (gc.tabla) {
            children.push(...construirContenidoPDC(gc.tabla));
        }

        // ── ADAPTACIONES ──
        children.push(lineaBlanco());
        if (gc.adaptaciones && f.tipoAdaptacion) {

            if (f.categoriaAdaptacion === 'significativa') {
                children.push(...mdAParagraphs(gc.adaptaciones, "ADAPTACIONES CURRICULARES SIGNIFICATIVAS"));
            } else {
                children.push(...mdAParagraphs(gc.adaptaciones));
            }

            children.push(lineaBlanco());
            children.push(lineaBlanco());
        }

        // ── CIERRE ──

        // ── FIRMA ──
        children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 600 },
            children: [new TextRun({ text: '_______________________________', size: FS.normal, font: FONT, color: C.negro })]
        }));
        children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: f.maestro || 'Firma del Docente', bold: true, size: FS.normal, font: FONT, color: C.negro })]
        }));
        children.push(new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'Maestra/o Responsable', size: FS.small, font: FONT, color: C.negro })]
        }));

        // ── CONSTRUIR DOCUMENTO (orientación HORIZONTAL, tamaño CARTA) ──
        const doc = new Document({
            styles: {
                default: {
                    document: {
                        run: { font: FONT, size: FS.normal, color: C.negro },
                        paragraph: { alignment: AlignmentType.JUSTIFIED, spacing: { line: 276, after: 40 } }
                    }
                }
            },
            sections: [{
                properties: {
                    page: {
                        // Carta horizontal: se pasan medidas portrait (8.5x11) y 'docx' las invierte automáticamente
                        size: { width: 12240, height: 15840, orientation: PageOrientation.LANDSCAPE },
                        margin: { top: 720, bottom: 720, left: 900, right: 900 }
                    }
                },
                children
            }]
        });

        const buffer = await Packer.toBuffer(doc);

        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                'Content-Disposition': `attachment; filename="PDC-${(f.area || 'Plan').replace(/\s+/g, '_')}-${(f.trimestre || 'T1').replace(/\s+/g, '_')}.docx"`,
                'Access-Control-Allow-Origin': '*',
            },
            body: buffer.toString('base64'),
            isBase64Encoded: true,
        };

    } catch (error) {
        console.error('[generate-pdc-word] Error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({ error: 'No se pudo generar el documento Word.', details: error.message })
        };
    }
};
