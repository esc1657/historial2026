/**
 * ==========================================================
 * HISTORIAL ESCOLAR 2026 · Code.gs (Google Apps Script)
 * Intermediario entre Google Sheets / Drive y el sitio web.
 * ==========================================================
 *
 * CÓMO CONFIGURARLO (una sola vez)
 * 1. Abrí la planilla de respuestas del Forms → Extensiones → Apps Script.
 *    (O creá un proyecto en script.google.com con la misma cuenta dueña del Forms.)
 * 2. Pegá este archivo en Code.gs y guardá.
 * 3. Verificá SPREADSHEET_ID y SHEET_NAME abajo.
 * 4. Ejecutá la función `autorizar` una vez y aceptá los permisos
 *    (leer Sheets, administrar Drive para compartir las fotos, y cache).
 * 5. Implementar → Nueva implementación → tipo "Aplicación web":
 *      - Ejecutar como: Yo
 *      - Quién tiene acceso: Cualquier usuario
 *    Copiá la URL que termina en /exec.
 * 6. Pegá esa URL en CONFIG.API_URL de script.js.
 * 7. Si modificás este código: Implementar → Administrar implementaciones →
 *    editar → Nueva versión (la URL se mantiene).
 *
 * SEGURIDAD
 * - No hay claves ni contraseñas en el navegador: el sitio solo llama a la URL /exec.
 * - Este script únicamente devuelve campos públicos (título, grados, reseña, fecha,
 *   categoría y fotos). No devuelve correos ni la marca temporal.
 * - Las fotos se comparten como "cualquiera con el enlace puede ver" para poder
 *   mostrarse en el sitio. No cargues fotos que no deban ser públicas.
 *
 * COLUMNAS DEL FORMS (se reconocen por palabras clave en el encabezado;
 * el orden no importa y se pueden agregar columnas sin romper nada):
 *   categoría · título · grado · reseña/descripción · fecha · fotografías
 */

const SPREADSHEET_ID = '10P4NZCH7Pq8VVmBXifenyPff4HSSfva_r2xZxjdP-6Q';
const SHEET_NAME = '';          // vacío = primera hoja (normalmente "Respuestas de formulario 1")
const CACHE_SECONDS = 300;      // 5 min: los eventos nuevos aparecen como máximo con este retraso
const PHOTO_WIDTH = 1600;       // ancho de las fotos servidas al sitio

/** Palabras clave para ubicar cada columna por su encabezado. */
const FIELD_KEYS = {
  categoria: ['categoria', 'seccion', 'tipo'],
  titulo:    ['titulo', 'nombre del', 'acontecimiento', 'evento'],
  grados:    ['grado', 'curso', 'sala'],
  resena:    ['resena', 'descripcion', 'relato', 'comentario'],
  fecha:     ['fecha'],
  fotos:     ['foto', 'imagen', 'imagenes']
};

/** Punto de entrada: GET a la URL /exec devuelve JSON. */
function doGet() {
  const cache = CacheService.getScriptCache();
  let body = cache.get('historial');
  if (!body) {
    try {
      body = JSON.stringify({ ok: true, updated: new Date().toISOString(), events: readEvents_() });
      if (body.length < 90000) cache.put('historial', body, CACHE_SECONDS); // límite de la caché: 100 KB
    } catch (err) {
      body = JSON.stringify({ ok: false, error: String(err), events: [] });
    }
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

/** Lee la hoja y arma la lista de eventos. Tolera filas incompletas. */
function readEvents_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  // Detecta la columna de cada campo según el encabezado.
  const headers = values[0].map(norm_);
  const col = {};
  Object.keys(FIELD_KEYS).forEach(function (f) {
    col[f] = headers.findIndex(function (h) { return FIELD_KEYS[f].some(function (k) { return h.indexOf(k) > -1; }); });
  });
  const get = function (row, f) { return col[f] > -1 ? row[col[f]] : ''; };

  const events = [];
  values.slice(1).forEach(function (row, i) {
    const titulo = String(get(row, 'titulo')).trim();
    const categoria = String(get(row, 'categoria')).trim();
    if (!titulo && !categoria) return; // fila vacía
    events.push({
      id: i + 2, // número de fila en la hoja
      categoria: categoria,
      titulo: titulo,
      grados: String(get(row, 'grados')).trim(),
      resena: String(get(row, 'resena')).trim(),
      fecha: toIso_(get(row, 'fecha')),
      fotos: photoUrls_(String(get(row, 'fotos')))
    });
  });
  return events;
}

/**
 * Convierte los enlaces de Drive que genera el Forms (varios, separados por coma)
 * en URLs que un <img> puede mostrar, y habilita el acceso público al archivo.
 * Formatos reconocidos: ?id=XXXX · /d/XXXX/ · /file/d/XXXX
 */
function photoUrls_(text) {
  const urls = [];
  (text.match(/[-\w]{25,}/g) || []).forEach(function (id) {
    if (urls.some(function (u) { return u.indexOf(id) > -1; })) return; // sin duplicados
    try {
      DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) { /* sin permiso o archivo inexistente: se intenta mostrar igual */ }
    urls.push('https://drive.google.com/thumbnail?id=' + id + '&sz=w' + PHOTO_WIDTH);
  });
  return urls;
}

/** Fecha → "yyyy-MM-dd" (acepta objetos Date o texto dd/mm/aaaa). Vacío si no hay fecha válida. */
function toIso_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const m = String(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}

function norm_(t) {
  return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Ejecutar una vez desde el editor para otorgar los permisos. */
function autorizar() {
  const n = readEvents_().length;
  Logger.log('Permisos OK. Registros leídos: ' + n);
}
