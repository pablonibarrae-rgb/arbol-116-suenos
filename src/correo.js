'use strict';
// Envío de correos opcional. Se activa solo si existen las variables SMTP_*.
const { fechaLarga } = require('./util');

let transporter = null;
function configurado() { return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS); }
function tx() {
  if (!configurado()) return null;
  if (!transporter) {
    const nodemailer = require('nodemailer');
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return transporter;
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function remitente(aj) {
  const nombre = (aj.org_nombre || 'El Árbol de los 116 Sueños').replace(/"/g, '');
  return `"${nombre}" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`;
}

function fila(k, v) { return `<tr><td style="padding:6px 12px 6px 0;color:#5b6b60">${esc(k)}</td><td style="padding:6px 0;font-weight:600">${esc(v)}</td></tr>`; }

async function enviarComprobante(aj, ins, pdf) {
  const t = tx(); if (!t) throw new Error('Correo no configurado');
  const html = `<div style="font-family:Georgia,serif;max-width:560px;margin:auto;background:#fbf6ea;border:1px solid #e3d7b8;border-radius:14px;padding:28px;color:#1e2b24">
    <h1 style="font-size:24px;margin:0 0 6px;color:#14532d">¡Acabas de iluminar un sueño!</h1>
    <p>Hola ${esc(ins.nombre)}, gracias por convertirte en parte de esta historia. Tu generosidad hará que esta Navidad sea especial para un niño.</p>
    <table style="font-size:15px;margin:14px 0">${fila('Niño N°', ins.nino)}${fila('Regalo comprometido', ins.regalo)}${fila('Código de inscripción', ins.codigo)}${fila('Fecha límite de entrega', fechaLarga(aj.fecha_limite))}${fila('Lugar de entrega', aj.lugar_entrega || 'Por definir')}</table>
    <p style="font-size:14px;color:#5b6b60">Contacto: ${esc([aj.contacto_nombre, aj.contacto_telefono, aj.contacto_email].filter(Boolean).join(' · ') || 'la organización')}</p>
    <p style="font-size:13px;color:#8a7d5c;font-style:italic">Porque la verdadera magia de la Navidad comienza cuando compartimos con los demás.</p></div>`;
  await t.sendMail({
    from: remitente(aj), to: ins.email, subject: `Comprobante ${ins.codigo} · El Árbol de los 116 Sueños`, html,
    attachments: pdf ? [{ filename: `comprobante-${ins.codigo}.pdf`, content: pdf }] : []
  });
}

async function avisarAdmin(aj, ins, urlPanel) {
  const t = tx(); const para = aj.correo_notificaciones || process.env.ADMIN_EMAIL;
  if (!t || !para) return false;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1e2b24">
    <h2 style="color:#b45309">Nueva inscripción pendiente de confirmar</h2>
    <table>${fila('Niño N°', ins.nino)}${fila('Padrino/madrina', ins.nombre)}${fila('Teléfono', ins.telefono)}${fila('Correo', ins.email)}${fila('Regalo', ins.regalo)}${fila('Observaciones', ins.observaciones || '—')}${fila('Código', ins.codigo)}</table>
    ${urlPanel ? `<p><a href="${esc(urlPanel)}">Abrir el panel de administración</a></p>` : ''}</div>`;
  await t.sendMail({ from: remitente(aj), to: para, replyTo: ins.email, subject: `🎄 Nueva inscripción · Niño N° ${ins.nino} · ${ins.nombre}`, html });
  return true;
}

async function prueba(aj, para) {
  const t = tx(); if (!t) throw new Error('Correo no configurado');
  await t.sendMail({ from: remitente(aj), to: para, subject: 'Prueba de correo · El Árbol de los 116 Sueños', text: 'El correo de la campaña está funcionando correctamente.' });
}

module.exports = { configurado, enviarComprobante, avisarAdmin, prueba };
