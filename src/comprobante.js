'use strict';
const PDFDocument = require('pdfkit');
const { fechaLarga } = require('./util');

const C = { noche: '#14233b', verde: '#1f5a3d', oro: '#c9962b', rojo: '#b3282d', crema: '#fbf6ea', tinta: '#1e2b24', suave: '#5b6b60' };

function generar(aj, ins) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A5', margin: 36, info: { Title: `Comprobante ${ins.codigo}`, Author: aj.org_nombre || 'El Árbol de los 116 Sueños' } });
    const partes = []; doc.on('data', (b) => partes.push(b)); doc.on('end', () => resolve(Buffer.concat(partes))); doc.on('error', reject);
    const W = doc.page.width, H = doc.page.height;

    // Fondo y marco
    doc.rect(0, 0, W, H).fill(C.crema);
    doc.rect(0, 0, W, 118).fill(C.noche);
    doc.lineWidth(1.2).strokeColor(C.oro).roundedRect(14, 14, W - 28, H - 28, 10).stroke();
    // Estrellas
    doc.fillColor('#f6e7b0');
    [[40, 34, 1.6], [92, 70, 1.1], [160, 28, 1.3], [W - 60, 40, 1.7], [W - 120, 78, 1.1], [W - 170, 30, 1.2]].forEach(([x, y, r]) => doc.circle(x, y, r).fill());
    // Árbol pequeño
    const cx = W - 70, base = 108;
    doc.fillColor(C.verde);
    doc.polygon([cx, base - 78], [cx - 22, base - 44], [cx + 22, base - 44]).fill();
    doc.polygon([cx, base - 62], [cx - 30, base - 20], [cx + 30, base - 20]).fill();
    doc.polygon([cx, base - 40], [cx - 38, base], [cx + 38, base]).fill();
    doc.fillColor(C.oro).circle(cx, base - 80, 4).fill();
    [[cx - 8, base - 52, C.rojo], [cx + 10, base - 34, '#e0b343'], [cx - 16, base - 12, C.rojo], [cx + 18, base - 8, '#e0b343']].forEach(([x, y, c]) => doc.fillColor(c).circle(x, y, 3.2).fill());

    // Logo
    let xTitulo = 36;
    if (aj.logo && /^data:image\/(png|jpe?g);base64,/.test(aj.logo)) {
      try { doc.image(Buffer.from(aj.logo.split(',')[1], 'base64'), 36, 30, { fit: [54, 54] }); xTitulo = 100; } catch (_) {}
    }
    doc.fillColor('#f6e7b0').font('Helvetica').fontSize(9).text((aj.org_nombre || '').toUpperCase(), xTitulo, 34, { width: W - xTitulo - 110 });
    doc.fillColor('#ffffff').font('Times-Bold').fontSize(19).text('El Árbol de los 116 Sueños', xTitulo, 50, { width: W - xTitulo - 110 });
    doc.fillColor('#d9e4dc').font('Times-Italic').fontSize(11).text('Comprobante de apadrinamiento', xTitulo, 76);

    let y = 140;
    doc.fillColor(C.verde).font('Times-Bold').fontSize(17).text('¡Acabas de iluminar un sueño!', 36, y); y += 26;
    doc.fillColor(C.tinta).font('Helvetica').fontSize(9.5).text('Gracias por convertirte en parte de esta historia. Tu generosidad hará que esta Navidad sea especial para un niño.', 36, y, { width: W - 72 }); y += 34;

    const filas = [
      ['Código de inscripción', ins.codigo],
      ['Niño N°', String(ins.nino)],
      ['Padrino / madrina', ins.nombre],
      ['Regalo comprometido', ins.regalo],
      ['Fecha límite de entrega', fechaLarga(aj.fecha_limite)],
      ['Lugar de entrega', aj.lugar_entrega || 'Por definir'],
      ['Contacto organización', [aj.contacto_nombre, aj.contacto_telefono, aj.contacto_email].filter(Boolean).join(' · ') || 'Por definir'],
      ['Fecha de inscripción', new Date(ins.creado).toLocaleString('es-CL', { timeZone: 'America/Santiago' })]
    ];
    for (const [k, v] of filas) {
      doc.fillColor(C.suave).font('Helvetica').fontSize(8.5).text(k.toUpperCase(), 36, y);
      y += 11;
      doc.fillColor(C.tinta).font(k.startsWith('Código') ? 'Helvetica-Bold' : 'Helvetica').fontSize(k.startsWith('Código') ? 14 : 11).text(v, 36, y, { width: W - 72 });
      y = doc.y + 8;
      doc.moveTo(36, y - 4).lineTo(W - 36, y - 4).lineWidth(0.4).strokeColor('#e3d7b8').stroke();
    }
    y += 4;
    doc.fillColor(C.tinta).font('Helvetica-Oblique').fontSize(8.5).text('Compromiso: Me comprometo a entregar el regalo navideño correspondiente al niño seleccionado, respetando las fechas y condiciones establecidas por la organización.', 36, y, { width: W - 72 });
    if (aj.info_entrega) { y = doc.y + 6; doc.font('Helvetica').fontSize(8.5).fillColor(C.suave).text(aj.info_entrega, 36, y, { width: W - 72 }); }
    doc.fillColor(C.oro).font('Times-Italic').fontSize(9.5).text('Porque la verdadera magia de la Navidad comienza cuando compartimos con los demás.', 36, H - 58, { width: W - 72, align: 'center' });
    doc.end();
  });
}

module.exports = { generar };
