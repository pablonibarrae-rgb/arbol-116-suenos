'use strict';
// El Árbol de los 116 Sueños — servidor
const express = require('express');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { abrir } = require('./src/db');
const U = require('./src/util');
const correo = require('./src/correo');
const comprobante = require('./src/comprobante');
const excel = require('./src/excel');

const PORT = Number(process.env.PORT || 3000);
const SESION_HORAS = 12;
const AJUSTES_DEF = {
  org_nombre: 'Campaña Solidaria de Navidad', logo: '', fecha_limite: '', lugar_entrega: '', info_entrega: '',
  contacto_nombre: '', contacto_telefono: '', contacto_email: '', contacto_whatsapp: '',
  url_publica: '', correo_notificaciones: '', permitir_incompletas: '0', campana_abierta: '1'
};
const AJUSTES_PUBLICOS = ['org_nombre', 'logo', 'fecha_limite', 'lugar_entrega', 'info_entrega', 'contacto_nombre', 'contacto_telefono', 'contacto_email', 'contacto_whatsapp', 'url_publica', 'permitir_incompletas', 'campana_abierta'];
const LIMITES_AJ = { logo: 400000, info_entrega: 1000 };

let db;
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
  });
  next();
});
app.use(express.json({ limit: '12mb' }));

// ---------------- Utilidades de datos ----------------
async function ajustes() {
  const filas = await db.all('SELECT clave, valor FROM ajustes');
  const a = { ...AJUSTES_DEF };
  for (const f of filas) a[f.clave] = f.valor;
  return a;
}
const fichaCompleta = (n) => !!(String(n.nombre).trim() || String(n.regalo).trim());
const publicoNino = (n) => ({ numero: n.numero, nombre: n.nombre, edad: n.edad, regalo: n.regalo, gustos: n.gustos, talla: n.talla, info: n.info, estado: n.estado, completa: fichaCompleta(n) });

// ---------------- Tiempo real (SSE) ----------------
const clientes = new Set();      // público
const clientesAdmin = new Set(); // administradores
function sse(req, res, set) {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 4000\n\n');
  set.add(res);
  const hb = setInterval(() => res.write(': ping\n\n'), 25000);
  req.on('close', () => { clearInterval(hb); set.delete(res); });
}
function emitir(evento, datos = {}) {
  const msg = `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;
  for (const r of clientes) r.write(msg);
  for (const r of clientesAdmin) r.write(msg);
}
function emitirAdmin(evento, datos) {
  const msg = `event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`;
  for (const r of clientesAdmin) r.write(msg);
}

// ---------------- Autenticación ----------------
function leerCookie(req, nombre) {
  const c = req.headers.cookie || '';
  const m = c.split(/;\s*/).find((x) => x.startsWith(nombre + '='));
  return m ? decodeURIComponent(m.slice(nombre.length + 1)) : null;
}
function cookieSesion(req, res, valor, maxAge) {
  const seguro = req.secure ? '; Secure' : '';
  res.setHeader('Set-Cookie', `s116=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${seguro}`);
}
async function sesion(req) {
  const t = leerCookie(req, 's116');
  if (!t) return null;
  const s = await db.get('SELECT usuario, expira FROM sesiones WHERE token_hash = ?', [U.sha256(t)]);
  if (!s || Number(s.expira) < Date.now()) return null;
  return s.usuario;
}
async function requiereAdmin(req, res, next) {
  try {
    // Protección CSRF: las escrituras exigen JSON y cabecera propia
    if (req.method !== 'GET' && req.get('X-Arbol') !== '1') return res.status(403).json({ error: 'Solicitud no permitida.' });
    const u = await sesion(req);
    if (!u) return res.status(401).json({ error: 'Sesión expirada. Vuelve a ingresar.' });
    req.admin = u; next();
  } catch (e) { next(e); }
}
const limLogin = U.limitador(8, 15 * 60 * 1000);
const limInscripcion = U.limitador(40, 10 * 60 * 1000);
const limCorreo = U.limitador(5, 60 * 60 * 1000);

// ---------------- API pública ----------------
app.get('/api/publico', async (req, res, next) => {
  try {
    const [ninos, aj] = await Promise.all([db.all('SELECT * FROM ninos ORDER BY numero'), ajustes()]);
    const config = Object.fromEntries(AJUSTES_PUBLICOS.map((k) => [k, aj[k]]));
    config.correo_activo = correo.configurado();
    res.set('Cache-Control', 'no-store');
    res.json({ config, ninos: ninos.map(publicoNino) });
  } catch (e) { next(e); }
});

app.get('/api/stream', (req, res) => sse(req, res, clientes));

app.post('/api/inscripciones', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (b.sitio_web) return res.status(400).json({ error: 'Solicitud no válida.' }); // trampa anti-bots
    const aj = await ajustes();
    if (aj.campana_abierta !== '1') return res.status(409).json({ error: 'Las inscripciones de la campaña están cerradas.' });

    const nino = parseInt(b.nino, 10);
    const d = {
      nombre: U.txt(b.nombre, 120), telefono: U.txt(b.telefono, 30), email: U.txt(b.email, 160).toLowerCase(),
      regalo: U.txt(b.regalo, 200), observaciones: U.txt(b.observaciones, 600)
    };
    const errores = {};
    if (!(nino >= 1 && nino <= 116)) errores.nino = 'Número de niño no válido.';
    if (d.nombre.length < 5 || !/\s/.test(d.nombre)) errores.nombre = 'Escribe tu nombre y apellido.';
    const digitos = d.telefono.replace(/\D/g, '');
    if (digitos.length < 8 || digitos.length > 15) errores.telefono = 'Ingresa un teléfono válido (ej: +56 9 1234 5678).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) errores.email = 'Ingresa un correo válido.';
    if (d.regalo.length < 2) errores.regalo = 'Indica el regalo que entregarás.';
    if (b.compromiso !== true) errores.compromiso = 'Debes aceptar el compromiso de entrega.';
    if (b.consentimiento !== true) errores.consentimiento = 'Debes autorizar el tratamiento de tus datos.';
    if (Object.keys(errores).length) return res.status(422).json({ error: 'Revisa los campos marcados.', errores });
    // Límite generoso: muchas personas pueden compartir la misma red (oficina, base, colegio)
    if (!limInscripcion(req.ip)) return res.status(429).json({ error: 'Demasiadas inscripciones seguidas desde esta conexión. Espera unos minutos e intenta de nuevo.' });

    const ficha = await db.get('SELECT * FROM ninos WHERE numero = ?', [nino]);
    if (!ficha) return res.status(404).json({ error: 'Niño no encontrado.' });
    if (!fichaCompleta(ficha) && aj.permitir_incompletas !== '1') return res.status(409).json({ error: 'La ficha de este niño aún está en preparación. Elige otra esfera.' });

    const ahora = new Date().toISOString();
    const ins = { id: U.id(), codigo: U.codigoInscripcion(nino), nino, ...d, estado: 'pendiente', creado: ahora };
    try {
      await db.tx(async (t) => {
        // Bloqueo atómico: solo una persona puede tomar la esfera disponible.
        const r = await t.run("UPDATE ninos SET estado = 'pendiente', actualizado = ? WHERE numero = ? AND estado = 'disponible'", [ahora, nino]);
        if (r.changes !== 1) { const e = new Error('ocupado'); e.ocupado = true; throw e; }
        await t.run('INSERT INTO inscripciones (id, codigo, nino, nombre, telefono, email, regalo, observaciones, estado, creado, actualizado) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          [ins.id, ins.codigo, nino, d.nombre, d.telefono, d.email, d.regalo, d.observaciones, 'pendiente', ahora, ahora]);
      });
    } catch (e) {
      if (e.ocupado || /unique|duplicate/i.test(e.message)) return res.status(409).json({ error: 'Otra persona acaba de elegir esta esfera. ¡Elige otro sueño para iluminar!', ocupado: true });
      throw e;
    }
    emitir('cambio', { nino, estado: 'pendiente' });
    emitirAdmin('inscripcion', { nino, nombre: d.nombre, codigo: ins.codigo });

    // Avisos por correo (no bloquean la respuesta)
    const base = aj.url_publica || `${req.protocol}://${req.get('host')}`;
    correo.avisarAdmin(aj, ins, base.replace(/\/$/, '') + '/admin').catch((e) => console.error('Aviso admin falló:', e.message));
    let correoEnviado = false;
    if (correo.configurado()) {
      try { await correo.enviarComprobante(aj, ins, await comprobante.generar(aj, ins)); correoEnviado = true; }
      catch (e) { console.error('Comprobante por correo falló:', e.message); }
    }
    res.status(201).json({
      codigo: ins.codigo, nino, regalo: d.regalo, nombre: d.nombre, email: d.email, creado: ahora, correoEnviado,
      fecha_limite: aj.fecha_limite, fecha_texto: U.fechaLarga(aj.fecha_limite), lugar_entrega: aj.lugar_entrega,
      contacto: { nombre: aj.contacto_nombre, telefono: aj.contacto_telefono, email: aj.contacto_email, whatsapp: aj.contacto_whatsapp }
    });
  } catch (e) { next(e); }
});

const CODIGO_RE = /^S\d{3}-[A-Z2-9]{6}$/;
app.get('/api/comprobante/:codigo.pdf', async (req, res, next) => {
  try {
    const codigo = String(req.params.codigo).toUpperCase();
    if (!CODIGO_RE.test(codigo)) return res.status(404).send('Comprobante no encontrado');
    const ins = await db.get("SELECT * FROM inscripciones WHERE codigo = ? AND estado <> 'cancelada'", [codigo]);
    if (!ins) return res.status(404).send('Comprobante no encontrado');
    const pdf = await comprobante.generar(await ajustes(), ins);
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="comprobante-${codigo}.pdf"`, 'Cache-Control': 'no-store' });
    res.send(pdf);
  } catch (e) { next(e); }
});

app.post('/api/comprobante/:codigo/enviar', async (req, res, next) => {
  try {
    if (!correo.configurado()) return res.status(503).json({ error: 'El envío de correos no está configurado.' });
    if (!limCorreo(req.ip)) return res.status(429).json({ error: 'Demasiados envíos. Intenta más tarde.' });
    const codigo = String(req.params.codigo).toUpperCase();
    const ins = CODIGO_RE.test(codigo) && await db.get("SELECT * FROM inscripciones WHERE codigo = ? AND estado <> 'cancelada'", [codigo]);
    if (!ins) return res.status(404).json({ error: 'Comprobante no encontrado.' });
    const aj = await ajustes();
    await correo.enviarComprobante(aj, ins, await comprobante.generar(aj, ins)); // solo al correo registrado
    res.json({ ok: true, email: ins.email.replace(/^(.).*(@.*)$/, '$1•••$2') });
  } catch (e) { next(e); }
});

app.get('/api/qr.svg', async (req, res, next) => {
  try {
    const aj = await ajustes();
    const url = aj.url_publica || `${req.protocol}://${req.get('host')}/`;
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#14233b', light: '#fffdf6' }, errorCorrectionLevel: 'M' });
    res.set({ 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' });
    if (req.query.descargar) res.set('Content-Disposition', 'attachment; filename="qr-arbol-116-suenos.svg"');
    res.send(svg);
  } catch (e) { next(e); }
});
app.get('/api/qr.png', async (req, res, next) => {
  try {
    const aj = await ajustes();
    const url = aj.url_publica || `${req.protocol}://${req.get('host')}/`;
    const png = await QRCode.toBuffer(url, { width: 1024, margin: 2, color: { dark: '#14233b', light: '#fffdf6' } });
    res.set({ 'Content-Type': 'image/png', 'Content-Disposition': 'attachment; filename="qr-arbol-116-suenos.png"' });
    res.send(png);
  } catch (e) { next(e); }
});

// ---------------- API de administración ----------------
app.post('/api/admin/login', async (req, res, next) => {
  try {
    if (req.get('X-Arbol') !== '1') return res.status(403).json({ error: 'Solicitud no permitida.' });
    if (!limLogin(req.ip)) return res.status(429).json({ error: 'Demasiados intentos. Espera 15 minutos.' });
    const usuario = U.txt(req.body?.usuario, 60).toLowerCase();
    const clave = String(req.body?.clave || '');
    const a = await db.get('SELECT * FROM admins WHERE usuario = ?', [usuario]);
    if (!a || !U.verifyPassword(clave, a.hash)) return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    const token = crypto.randomBytes(32).toString('base64url');
    await db.run('DELETE FROM sesiones WHERE expira < ?', [Date.now()]);
    await db.run('INSERT INTO sesiones (token_hash, usuario, expira) VALUES (?,?,?)', [U.sha256(token), usuario, Date.now() + SESION_HORAS * 3600e3]);
    cookieSesion(req, res, token, SESION_HORAS * 3600);
    res.json({ usuario });
  } catch (e) { next(e); }
});
app.post('/api/admin/logout', async (req, res, next) => {
  try {
    const t = leerCookie(req, 's116');
    if (t) await db.run('DELETE FROM sesiones WHERE token_hash = ?', [U.sha256(t)]);
    cookieSesion(req, res, '', 0);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

const admin = express.Router();
admin.use(requiereAdmin);

admin.get('/yo', (req, res) => res.json({ usuario: req.admin, correo_activo: correo.configurado(), base: db.tipo }));
admin.get('/stream', (req, res) => sse(req, res, clientesAdmin));

admin.get('/datos', async (req, res, next) => {
  try {
    const [ninos, inscripciones, aj, usuarios] = await Promise.all([
      db.all('SELECT * FROM ninos ORDER BY numero'), db.all('SELECT * FROM inscripciones ORDER BY creado DESC'), ajustes(),
      db.all('SELECT usuario, creado FROM admins ORDER BY creado')]);
    res.set('Cache-Control', 'no-store');
    res.json({ ninos, inscripciones, ajustes: aj, usuarios, correo_activo: correo.configurado() });
  } catch (e) { next(e); }
});

const CAMPOS_NINO = { nombre: 80, edad: 20, regalo: 200, gustos: 500, talla: 60, info: 600 };
admin.put('/ninos/:n', async (req, res, next) => {
  try {
    const n = parseInt(req.params.n, 10);
    if (!(n >= 1 && n <= 116)) return res.status(400).json({ error: 'Número no válido.' });
    const sets = [], vals = [];
    for (const [k, max] of Object.entries(CAMPOS_NINO)) if (k in req.body) { sets.push(`${k} = ?`); vals.push(U.txt(req.body[k], max)); }
    if (!sets.length) return res.status(400).json({ error: 'Sin cambios.' });
    await db.run(`UPDATE ninos SET ${sets.join(', ')}, actualizado = ? WHERE numero = ?`, [...vals, new Date().toISOString(), n]);
    emitir('cambio', { nino: n });
    res.json(await db.get('SELECT * FROM ninos WHERE numero = ?', [n]));
  } catch (e) { next(e); }
});

// Transiciones de estado de una inscripción
const TRANSICIONES = {
  confirmar: { desde: ['pendiente'], ins: 'confirmada', nino: 'apadrinado', campo: 'confirmado' },
  recibir: { desde: ['pendiente', 'confirmada'], ins: 'recibida', nino: 'recibido', campo: 'recibido' },
  'deshacer-recepcion': { desde: ['recibida'], ins: 'confirmada', nino: 'apadrinado', campo: 'recibido', limpiar: true },
  'volver-pendiente': { desde: ['confirmada'], ins: 'pendiente', nino: 'pendiente', campo: 'confirmado', limpiar: true },
  cancelar: { desde: ['pendiente', 'confirmada', 'recibida'], ins: 'cancelada', nino: 'disponible', campo: 'cancelado' }
};
admin.post('/inscripciones/:id/:accion', async (req, res, next) => {
  try {
    const tr = TRANSICIONES[req.params.accion];
    if (!tr) return res.status(404).json({ error: 'Acción no válida.' });
    const ahora = new Date().toISOString();
    const nota = U.txt(req.body?.nota, 300);
    const out = await db.tx(async (t) => {
      const ins = await t.get('SELECT * FROM inscripciones WHERE id = ?', [req.params.id]);
      if (!ins) return { status: 404, error: 'Inscripción no encontrada.' };
      if (!tr.desde.includes(ins.estado)) return { status: 409, error: `No se puede aplicar esta acción a una inscripción ${ins.estado}.` };
      const valCampo = tr.limpiar ? null : ahora;
      const notaFinal = nota ? (ins.nota_admin ? ins.nota_admin + ' | ' : '') + nota : ins.nota_admin;
      await t.run(`UPDATE inscripciones SET estado = ?, ${tr.campo} = ?, actualizado = ?, nota_admin = ? WHERE id = ?`, [tr.ins, valCampo, ahora, notaFinal, ins.id]);
      await t.run('UPDATE ninos SET estado = ?, actualizado = ? WHERE numero = ?', [tr.nino, ahora, ins.nino]);
      return { ok: true, nino: ins.nino };
    });
    if (out.error) return res.status(out.status).json({ error: out.error });
    emitir('cambio', { nino: out.nino });
    res.json(out);
  } catch (e) { next(e); }
});

admin.put('/inscripciones/:id', async (req, res, next) => {
  try {
    const campos = { nombre: 120, telefono: 30, email: 160, regalo: 200, observaciones: 600, nota_admin: 1000 };
    const sets = [], vals = [];
    for (const [k, max] of Object.entries(campos)) if (k in req.body) { sets.push(`${k} = ?`); vals.push(U.txt(req.body[k], max)); }
    if (!sets.length) return res.status(400).json({ error: 'Sin cambios.' });
    const r = await db.run(`UPDATE inscripciones SET ${sets.join(', ')}, actualizado = ? WHERE id = ?`, [...vals, new Date().toISOString(), req.params.id]);
    if (!r.changes) return res.status(404).json({ error: 'Inscripción no encontrada.' });
    emitirAdmin('actualizado', {});
    res.json({ ok: true });
  } catch (e) { next(e); }
});

admin.put('/ajustes', async (req, res, next) => {
  try {
    const b = req.body || {};
    await db.tx(async (t) => {
      for (const k of Object.keys(AJUSTES_DEF)) {
        if (!(k in b)) continue;
        let v = String(b[k] ?? '');
        if (k === 'logo') { if (v && !/^data:image\/(png|jpe?g|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(v)) throw Object.assign(new Error('Logo no válido (usa PNG, JPG o WEBP).'), { http: 400 }); v = v.slice(0, LIMITES_AJ.logo); }
        else v = U.txt(v, LIMITES_AJ[k] || 300);
        if (k === 'url_publica' && v && !/^https?:\/\//.test(v)) v = 'https://' + v;
        await t.run('INSERT INTO ajustes (clave, valor) VALUES (?, ?) ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor', [k, v]);
      }
    });
    emitir('cambio', { ajustes: true });
    res.json(await ajustes());
  } catch (e) { if (e.http) return res.status(e.http).json({ error: e.message }); next(e); }
});

admin.post('/importar', async (req, res, next) => {
  try {
    const { archivo, contenido } = req.body || {};
    if (!archivo || !contenido) return res.status(400).json({ error: 'Adjunta un archivo .xlsx o .csv.' });
    if (!/\.(xlsx|csv|txt|tsv)$/i.test(archivo)) return res.status(400).json({ error: 'Formato no soportado. Usa .xlsx o .csv.' });
    let resultado;
    try { resultado = await excel.importar(archivo, Buffer.from(String(contenido), 'base64')); }
    catch (e) { return res.status(400).json({ error: e.message || 'No se pudo leer el archivo.' }); }
    const { registros, errores } = resultado;
    const simular = req.body.simular === true;
    let actualizados = 0;
    if (!simular) {
      const ahora = new Date().toISOString();
      await db.tx(async (t) => {
        for (const r of registros) {
          const sets = [], vals = [];
          for (const [k, max] of Object.entries(CAMPOS_NINO)) if (r[k] != null && r[k] !== '') { sets.push(`${k} = ?`); vals.push(U.txt(r[k], max)); }
          if (!sets.length) continue;
          await t.run(`UPDATE ninos SET ${sets.join(', ')}, actualizado = ? WHERE numero = ?`, [...vals, ahora, r.numero]);
          actualizados++;
        }
      });
      emitir('cambio', { importacion: true });
    }
    res.json({ filas: registros.length, actualizados, errores, columnas: resultado.columnas, vista: registros.slice(0, 8) });
  } catch (e) { next(e); }
});

admin.get('/exportar.xlsx', async (req, res, next) => {
  try {
    const [ninos, inscripciones, aj] = await Promise.all([db.all('SELECT * FROM ninos ORDER BY numero'), db.all('SELECT * FROM inscripciones ORDER BY nino, creado'), ajustes()]);
    const buf = await excel.exportar(ninos, inscripciones, aj);
    const fecha = new Date().toISOString().slice(0, 10);
    res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="arbol-116-suenos-${fecha}.xlsx"` });
    res.send(buf);
  } catch (e) { next(e); }
});
admin.get('/plantilla.xlsx', async (req, res, next) => {
  try {
    const buf = await excel.plantilla(await db.all('SELECT numero, nombre, edad, regalo, gustos, talla, info FROM ninos ORDER BY numero'));
    res.set({ 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': 'attachment; filename="plantilla-fichas-116.xlsx"' });
    res.send(buf);
  } catch (e) { next(e); }
});

admin.post('/clave', async (req, res, next) => {
  try {
    const { actual, nueva } = req.body || {};
    const a = await db.get('SELECT * FROM admins WHERE usuario = ?', [req.admin]);
    if (!a || !U.verifyPassword(String(actual || ''), a.hash)) return res.status(401).json({ error: 'La contraseña actual no es correcta.' });
    if (String(nueva || '').length < 10) return res.status(422).json({ error: 'La nueva contraseña debe tener al menos 10 caracteres.' });
    await db.run('UPDATE admins SET hash = ? WHERE usuario = ?', [U.hashPassword(String(nueva)), req.admin]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
admin.post('/usuarios', async (req, res, next) => {
  try {
    const usuario = U.txt(req.body?.usuario, 40).toLowerCase();
    const clave = String(req.body?.clave || '');
    if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) return res.status(422).json({ error: 'Usuario: 3 a 40 caracteres (letras, números, punto o guion).' });
    if (clave.length < 10) return res.status(422).json({ error: 'La contraseña debe tener al menos 10 caracteres.' });
    const r = await db.run('INSERT INTO admins (usuario, hash, creado) VALUES (?,?,?) ON CONFLICT (usuario) DO NOTHING', [usuario, U.hashPassword(clave), new Date().toISOString()]);
    if (!r.changes) return res.status(409).json({ error: 'Ese usuario ya existe.' });
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});
admin.delete('/usuarios/:u', async (req, res, next) => {
  try {
    const u = String(req.params.u).toLowerCase();
    if (u === req.admin) return res.status(409).json({ error: 'No puedes eliminar tu propio usuario.' });
    await db.run('DELETE FROM admins WHERE usuario = ?', [u]);
    await db.run('DELETE FROM sesiones WHERE usuario = ?', [u]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
admin.post('/correo-prueba', async (req, res, next) => {
  try {
    const aj = await ajustes();
    const para = U.txt(req.body?.para, 160) || aj.correo_notificaciones;
    if (!para) return res.status(422).json({ error: 'Indica un correo de destino.' });
    await correo.prueba(aj, para);
    res.json({ ok: true });
  } catch (e) { res.status(502).json({ error: 'No se pudo enviar: ' + e.message }); }
});

app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

// ---------------- Archivos estáticos ----------------
const pub = path.join(__dirname, 'public');
app.get('/admin', (req, res) => res.sendFile(path.join(pub, 'admin.html')));
app.get('/salud', (req, res) => res.json({ ok: true }));
app.use(express.static(pub, { maxAge: '1h', setHeaders: (res, p) => { if (p.endsWith('.html')) res.set('Cache-Control', 'no-cache'); } }));

app.use((err, req, res, _next) => {
  console.error(err);
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'El archivo es demasiado grande.' });
  res.status(500).json({ error: 'Ocurrió un error inesperado. Intenta nuevamente.' });
});

// ---------------- Arranque ----------------
(async () => {
  db = await abrir();
  const hay = await db.get('SELECT COUNT(*) AS c FROM admins');
  if (Number(hay.c) === 0) {
    const usuario = (process.env.ADMIN_USER || 'admin').toLowerCase();
    let clave = process.env.ADMIN_PASSWORD;
    if (!clave) {
      clave = crypto.randomBytes(9).toString('base64url');
      console.log('\n================================================');
      console.log(' Administrador creado automáticamente');
      console.log(` Usuario: ${usuario}   Contraseña: ${clave}`);
      console.log(' Cámbiala en el panel → Configuración.');
      console.log('================================================\n');
    }
    await db.run('INSERT INTO admins (usuario, hash, creado) VALUES (?,?,?)', [usuario, U.hashPassword(clave), new Date().toISOString()]);
  }
  app.listen(PORT, () => console.log(`🎄 El Árbol de los 116 Sueños en http://localhost:${PORT}  (base de datos: ${db.tipo})`));
})().catch((e) => { console.error('No se pudo iniciar:', e); process.exit(1); });
