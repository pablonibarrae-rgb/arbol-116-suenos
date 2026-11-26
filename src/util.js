'use strict';
const crypto = require('crypto');

const ESTADOS_NINO = ['disponible', 'pendiente', 'apadrinado', 'recibido'];
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function codigoInscripcion(nino) {
  let s = '';
  for (let i = 0; i < 6; i++) s += ALFABETO[crypto.randomInt(ALFABETO.length)];
  return 'S' + String(nino).padStart(3, '0') + '-' + s;
}

function id() { return crypto.randomBytes(12).toString('hex'); }

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return 'scrypt$' + salt.toString('hex') + '$' + h.toString('hex');
}
function verifyPassword(pw, stored) {
  try {
    const [, saltHex, hashHex] = String(stored).split('$');
    const h = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64, { N: 16384, r: 8, p: 1 });
    const ref = Buffer.from(hashHex, 'hex');
    return ref.length === h.length && crypto.timingSafeEqual(ref, h);
  } catch { return false; }
}
function sha256(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

const txt = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);

function fechaLarga(iso) {
  if (!iso) return 'Por definir';
  const d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Santiago' });
}

// Limitador simple en memoria (por IP y acción)
function limitador(max, ventanaMs) {
  const mapa = new Map();
  return (clave) => {
    const ahora = Date.now();
    const lista = (mapa.get(clave) || []).filter((t) => ahora - t < ventanaMs);
    if (lista.length >= max) { mapa.set(clave, lista); return false; }
    lista.push(ahora); mapa.set(clave, lista);
    if (mapa.size > 5000) for (const [k, v] of mapa) if (!v.some((t) => ahora - t < ventanaMs)) mapa.delete(k);
    return true;
  };
}

module.exports = { ESTADOS_NINO, codigoInscripcion, id, hashPassword, verifyPassword, sha256, txt, fechaLarga, limitador };
