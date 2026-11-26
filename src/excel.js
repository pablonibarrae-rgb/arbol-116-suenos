'use strict';
const ExcelJS = require('exceljs');

const ETQ_ESTADO = { disponible: 'Disponible', pendiente: 'Pendiente de confirmación', apadrinado: 'Apadrinado', recibido: 'Regalo recibido' };
const ETQ_INS = { pendiente: 'Pendiente', confirmada: 'Confirmada', recibida: 'Regalo recibido', cancelada: 'Cancelada' };

const COLS_NINO = [
  ['numero', 'Número'], ['nombre', 'Nombre de pila o seudónimo'], ['edad', 'Edad'], ['regalo', 'Regalo deseado'],
  ['gustos', 'Gustos e intereses'], ['talla', 'Talla ropa/calzado'], ['info', 'Información complementaria']
];

function estilizar(ws) {
  const h = ws.getRow(1);
  h.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  h.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F5A3D' } };
  h.alignment = { vertical: 'middle', wrapText: true };
  h.height = 30;
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columnCount } };
}

async function exportar(ninos, inscripciones, aj) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'El Árbol de los 116 Sueños';
  const activa = new Map(inscripciones.filter((i) => i.estado !== 'cancelada').map((i) => [i.nino, i]));

  const r = wb.addWorksheet('Resumen');
  const cuenta = (e) => ninos.filter((n) => n.estado === e).length;
  r.columns = [{ width: 34 }, { width: 18 }];
  r.addRows([
    ['El Árbol de los 116 Sueños', aj.org_nombre || ''],
    ['Exportado', new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago' })],
    [], ['Total de niños', ninos.length], ['Disponibles', cuenta('disponible')], ['Inscripciones pendientes', cuenta('pendiente')],
    ['Apadrinados (confirmados)', cuenta('apadrinado')], ['Regalos recibidos', cuenta('recibido')],
    ['Avance (apadrinados + recibidos)', ((cuenta('apadrinado') + cuenta('recibido')) / ninos.length)],
    [], ['Fecha límite de entrega', aj.fecha_limite || ''], ['Lugar de entrega', aj.lugar_entrega || '']
  ]);
  r.getCell('B9').numFmt = '0.0%';
  r.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF1F5A3D' } };

  const wn = wb.addWorksheet('Niños');
  wn.columns = [...COLS_NINO.map(([k, t]) => ({ header: t, key: k, width: k === 'numero' ? 9 : k === 'edad' ? 8 : 28 })),
    { header: 'Estado', key: 'estado', width: 22 }, { header: 'Padrino/madrina', key: 'p_nombre', width: 26 },
    { header: 'Teléfono', key: 'p_tel', width: 16 }, { header: 'Correo', key: 'p_email', width: 28 },
    { header: 'Regalo comprometido', key: 'p_regalo', width: 28 }, { header: 'Código', key: 'p_codigo', width: 14 }];
  for (const n of ninos) {
    const i = activa.get(n.numero) || {};
    wn.addRow({ ...n, estado: ETQ_ESTADO[n.estado] || n.estado, p_nombre: i.nombre || '', p_tel: i.telefono || '', p_email: i.email || '', p_regalo: i.regalo || '', p_codigo: i.codigo || '' });
  }
  estilizar(wn);

  const wi = wb.addWorksheet('Inscripciones');
  wi.columns = [
    { header: 'Código', key: 'codigo', width: 14 }, { header: 'Niño N°', key: 'nino', width: 9 }, { header: 'Estado', key: 'estado', width: 18 },
    { header: 'Nombre completo', key: 'nombre', width: 28 }, { header: 'Teléfono / WhatsApp', key: 'telefono', width: 18 }, { header: 'Correo', key: 'email', width: 30 },
    { header: 'Regalo comprometido', key: 'regalo', width: 30 }, { header: 'Observaciones', key: 'observaciones', width: 30 },
    { header: 'Inscrito', key: 'creado', width: 20 }, { header: 'Confirmado', key: 'confirmado', width: 20 }, { header: 'Regalo recibido', key: 'recibido', width: 20 },
    { header: 'Cancelado', key: 'cancelado', width: 20 }, { header: 'Nota admin', key: 'nota_admin', width: 30 }];
  const f = (s) => (s ? new Date(s).toLocaleString('es-CL', { timeZone: 'America/Santiago' }) : '');
  for (const i of inscripciones) wi.addRow({ ...i, estado: ETQ_INS[i.estado] || i.estado, creado: f(i.creado), confirmado: f(i.confirmado), recibido: f(i.recibido), cancelado: f(i.cancelado) });
  estilizar(wi);

  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function plantilla(ninos) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Niños');
  ws.columns = COLS_NINO.map(([k, t]) => ({ header: t, key: k, width: k === 'numero' ? 9 : k === 'edad' ? 8 : 30 }));
  for (const n of ninos) ws.addRow(n);
  estilizar(ws);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ---------- Importación ----------
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function campoDeEncabezado(h) {
  const s = norm(h);
  if (!s) return null;
  if (/^(n|no|nro|num|numero|n esfera|numero esfera|numero nino|esfera|n nino|id)$/.test(s) || s.startsWith('numero')) return 'numero';
  if (s.startsWith('nombre') || s.includes('seudonimo') || s === 'apodo') return 'nombre';
  if (s.startsWith('edad')) return 'edad';
  if (s.startsWith('regalo') || s.includes('deseado')) return 'regalo';
  if (s.startsWith('gusto') || s.includes('interes')) return 'gustos';
  if (s.startsWith('talla') || s.includes('calzado')) return 'talla';
  if (s.startsWith('info') || s.includes('complementaria') || s.startsWith('observ') || s.startsWith('nota')) return 'info';
  return null;
}

function parseCSV(texto) {
  texto = texto.replace(/^﻿/, '');
  const primera = texto.split(/\r?\n/)[0] || '';
  const sep = (primera.match(/;/g) || []).length > (primera.match(/,/g) || []).length ? ';' : (primera.includes('\t') ? '\t' : ',');
  const filas = []; let fila = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; }
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else campo += c;
  }
  if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => f.some((x) => String(x).trim() !== ''));
}

function valorCelda(v) {
  if (v == null) return '';
  if (typeof v === 'object') {
    if (v.richText) return v.richText.map((t) => t.text).join('');
    if (v.text != null) return String(v.text);
    if (v.result != null) return String(v.result);
    if (v instanceof Date) return v.toISOString().slice(0, 10);
  }
  return String(v);
}

async function leerFilas(nombreArchivo, buffer) {
  if (/\.(csv|txt|tsv)$/i.test(nombreArchivo)) return parseCSV(buffer.toString('utf8'));
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets.find((w) => /nin|niñ/i.test(w.name)) || wb.worksheets[0];
  const filas = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const arr = [];
    for (let c = 1; c <= ws.columnCount; c++) arr.push(valorCelda(row.getCell(c).value));
    filas.push(arr);
  });
  return filas;
}

async function importar(nombreArchivo, buffer) {
  const filas = await leerFilas(nombreArchivo, buffer);
  if (!filas.length) throw new Error('El archivo está vacío.');
  // Busca la fila de encabezados en las primeras 5
  let idxEnc = -1, mapa = [];
  for (let i = 0; i < Math.min(5, filas.length); i++) {
    const m = filas[i].map(campoDeEncabezado);
    if (m.includes('numero')) { idxEnc = i; mapa = m; break; }
  }
  if (idxEnc < 0) throw new Error('No encontré una columna "Número". Usa la plantilla descargable.');
  const registros = [], errores = [];
  filas.slice(idxEnc + 1).forEach((f, k) => {
    const reg = {};
    mapa.forEach((campo, c) => { if (campo && !(campo in reg)) reg[campo] = String(f[c] ?? '').trim(); });
    const n = parseInt(reg.numero, 10);
    if (!(n >= 1 && n <= 116)) { if (reg.numero) errores.push(`Fila ${idxEnc + k + 2}: número "${reg.numero}" fuera de 1–116`); return; }
    reg.numero = n; registros.push(reg);
  });
  return { registros, errores, columnas: mapa.filter(Boolean) };
}

module.exports = { exportar, plantilla, importar };
