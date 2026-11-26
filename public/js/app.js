/* El Árbol de los 116 Sueños — lógica de la página pública */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const ETQ = { disponible: 'Disponible para apadrinar', pendiente: 'Inscripción pendiente de confirmación', apadrinado: 'Apadrinado', recibido: 'Regalo recibido por la organización' };
  const estado = { ninos: [], config: {}, porNum: new Map(), seleccionado: null, completoMostrado: false };

  // ---------- Escena ----------
  Escena.pintarPaisaje($('#paisaje'));
  Escena.iniciarNieve($('#nieve'));
  const { mapa: esferas, pos } = Escena.crearArbol($('#svg-arbol'));
  const destellos = Escena.crearDestellos($('#destellos'));
  const svgArbol = $('#svg-arbol');

  // ---------- Zoom y desplazamiento ----------
  const lienzo = $('#lienzo'), escena = $('#escena');
  const vista = { s: 1, x: 0, y: 0 };
  const MAX = 4.5;
  function limitar() {
    const W = lienzo.clientWidth, H = lienzo.clientHeight;
    const w = escena.offsetWidth * vista.s, h = escena.offsetHeight * vista.s;
    const m = vista.s > 1.02 ? 40 : 0;
    const bx = Math.max(0, (w - W) / 2 + m), by = Math.max(0, (h - H) / 2 + m);
    vista.x = Math.max(-bx, Math.min(bx, vista.x));
    vista.y = Math.max(-by, Math.min(by, vista.y));
  }
  function aplicar(anim) {
    limitar();
    escena.style.transition = anim && !Escena.reducido ? 'transform .45s cubic-bezier(.2,.7,.2,1)' : 'none';
    escena.style.transform = `translate(${vista.x}px, ${vista.y}px) scale(${vista.s})`;
    lienzo.classList.toggle('acercado', vista.s > 1.05);
  }
  // zoom manteniendo fijo el punto (px, py) relativo al centro del lienzo
  function zoomEn(nuevo, px = 0, py = 0, anim) {
    nuevo = Math.max(1, Math.min(MAX, nuevo));
    const k = nuevo / vista.s;
    vista.x = px - (px - vista.x) * k; vista.y = py - (py - vista.y) * k; vista.s = nuevo;
    aplicar(anim);
  }
  const centroRel = (cx, cy) => { const r = lienzo.getBoundingClientRect(); return [cx - r.left - r.width / 2, cy - r.top - r.height / 2]; };
  $('#z-mas').onclick = () => zoomEn(vista.s * 1.5, 0, 0, true);
  $('#z-menos').onclick = () => zoomEn(vista.s / 1.5, 0, 0, true);
  $('#z-reset').onclick = () => { vista.s = 1; vista.x = vista.y = 0; aplicar(true); };
  lienzo.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && vista.s === 1) return; // deja hacer scroll a la página
    e.preventDefault();
    const [px, py] = centroRel(e.clientX, e.clientY);
    zoomEn(vista.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), px, py);
  }, { passive: false });

  const punteros = new Map();
  let arrastre = null, movido = false;
  lienzo.addEventListener('pointerdown', (e) => {
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movido = false;
    if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      arrastre = { tipo: 'pinza', d: Math.hypot(a.x - b.x, a.y - b.y), s: vista.s, c: centroRel((a.x + b.x) / 2, (a.y + b.y) / 2) };
    } else arrastre = { tipo: 'mover', x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y, tactil: e.pointerType !== 'mouse', sy: e.clientY };
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!punteros.has(e.pointerId) || !arrastre) return;
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (arrastre.tipo === 'pinza' && punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      movido = true;
      zoomEn(arrastre.s * (d / arrastre.d), arrastre.c[0], arrastre.c[1]);
    } else if (arrastre.tipo === 'mover') {
      const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      if (!movido && Math.hypot(dx, dy) > 7) { movido = true; try { lienzo.setPointerCapture(e.pointerId); } catch (_) {} }
      if (!movido) return;
      if (vista.s <= 1.02 && arrastre.tactil) { window.scrollBy(0, arrastre.sy - e.clientY); arrastre.sy = e.clientY; return; }
      vista.x = arrastre.vx + dx; vista.y = arrastre.vy + dy; aplicar();
    }
  });
  const soltar = (e) => { punteros.delete(e.pointerId); if (punteros.size < 2 && arrastre?.tipo === 'pinza') arrastre = null; if (!punteros.size) arrastre = null; };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
  addEventListener('resize', () => aplicar());

  function enfocarEsfera(n, escala) {
    const p = pos[n - 1]; if (!p) return;
    const k = escalaBase(); // px por unidad del viewBox a escala 1
    const ox = (p.x - 500) * k, oy = (p.y - 565) * k;
    vista.s = Math.max(vista.s, escala || 2.6);
    vista.x = -ox * vista.s; vista.y = -oy * vista.s;
    aplicar(true);
  }

  // ---------- Selección de esferas ----------
  function escalaBase() { return Math.min(lienzo.clientWidth / 1000, lienzo.clientHeight / 1130); }
  function radioEnPantalla() { return 26 * escalaBase() * vista.s; }
  svgArbol.addEventListener('click', (e) => {
    const g = e.target.closest('.esfera'); if (!g) return;
    if (movido) return;
    const n = Number(g.dataset.n);
    // En pantallas pequeñas, primero acerca la zona tocada
    if (radioEnPantalla() < 15 && e.detail !== 0) { enfocarEsfera(n, 2.8); return; }
    seleccionar(n);
  });
  svgArbol.addEventListener('keydown', (e) => {
    const g = e.target.closest('.esfera'); if (!g) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seleccionar(Number(g.dataset.n)); }
  });

  function seleccionar(n) {
    const g = esferas.get(n);
    document.querySelectorAll('.esfera.encendida').forEach((x) => x.classList.remove('encendida'));
    g.classList.add('encendida');
    const r = g.getBoundingClientRect(), l = $('#destellos').getBoundingClientRect();
    destellos([[r.left + r.width / 2 - l.left, r.top + r.height / 2 - l.top]], 26);
    setTimeout(() => abrirFicha(n), Escena.reducido ? 0 : 320);
  }

  // ---------- Datos ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  async function cargar() {
    const r = await fetch('api/publico', { cache: 'no-store' });
    if (!r.ok) throw new Error('No se pudo cargar');
    const d = await r.json();
    estado.ninos = d.ninos; estado.config = d.config;
    estado.porNum = new Map(d.ninos.map((n) => [n.numero, n]));
    pintar();
  }
  function pintar() {
    const c = { disponible: 0, pendiente: 0, apadrinado: 0, recibido: 0 };
    for (const n of estado.ninos) {
      c[n.estado]++;
      const g = esferas.get(n.numero);
      g.setAttribute('class', `esfera e-${n.estado}${g.classList.contains('encendida') ? ' encendida' : ''}${n.completa || n.estado !== 'disponible' ? '' : ' en-preparacion'}`);
      g.setAttribute('aria-label', `Esfera ${n.numero}${n.nombre ? ', ' + n.nombre : ''}: ${ETQ[n.estado]}`);
    }
    const listos = c.apadrinado + c.recibido;
    const pct = Math.round((listos / 116) * 1000) / 10;
    const set = (k, v) => { const el = document.querySelector(`[data-k="${k}"]`); if (el.textContent !== String(v)) { el.textContent = v; el.parentElement.classList.remove('pulso'); void el.offsetWidth; el.parentElement.classList.add('pulso'); } };
    set('disponible', c.disponible); set('pendiente', c.pendiente); set('apadrinado', c.apadrinado); set('recibido', c.recibido);
    set('avance', String(pct).replace('.', ',') + '%');
    // Guirnalda de progreso: 29 ampolletas (4 niños cada una)
    const amp = $('#ampolletas');
    if (!amp.children.length) amp.innerHTML = Array.from({ length: 29 }, (_, i) => `<i style="--i:${i}"></i>`).join('');
    const enc = Math.round((listos / 116) * 29), pend = Math.round(((listos + c.pendiente) / 116) * 29);
    [...amp.children].forEach((b, i) => { b.className = i < enc ? 'on c' + (i % 3) : i < pend ? 'tenue' : ''; });
    $('#barra').setAttribute('aria-valuenow', listos);
    $('#barra').setAttribute('aria-valuetext', `${listos} de 116 niños apadrinados (${pct}%)`);
    // Árbol completo
    const completo = listos === 116;
    svgArbol.classList.toggle('completo', completo);
    $('#completo').hidden = !completo;
    if (completo && !estado.completoMostrado) {
      estado.completoMostrado = true;
      const l = $('#destellos').getBoundingClientRect();
      destellos([[l.width / 2, l.height * 0.12], [l.width * 0.3, l.height * 0.5], [l.width * 0.7, l.height * 0.5]], 90);
    }
    pintarConfig();
    filtrar();
    if (estado.seleccionado && $('#modal').open && !$('#paso-ficha').hidden) abrirFicha(estado.seleccionado, true);
  }

  function pintarConfig() {
    const cf = estado.config;
    const org = $('#org');
    if (cf.org_nombre || cf.logo) {
      org.hidden = false; $('#org-nombre').textContent = cf.org_nombre || '';
      const img = $('#org-logo');
      if (cf.logo && /^data:image\//.test(cf.logo)) { img.src = cf.logo; img.hidden = false; img.alt = 'Logo ' + (cf.org_nombre || ''); } else img.hidden = true;
    }
    $('#i-fecha').textContent = fechaTexto(cf.fecha_limite);
    $('#i-lugar').textContent = cf.lugar_entrega || 'Por definir';
    const ex = $('#i-extra'); ex.hidden = !cf.info_entrega; ex.textContent = cf.info_entrega || '';
    const cont = $('#i-contacto');
    const partes = [];
    if (cf.contacto_nombre) partes.push(`<p><b>${esc(cf.contacto_nombre)}</b></p>`);
    if (cf.contacto_telefono) partes.push(`<p>Teléfono: <a href="tel:${esc(cf.contacto_telefono.replace(/[^\d+]/g, ''))}">${esc(cf.contacto_telefono)}</a></p>`);
    const wa = (cf.contacto_whatsapp || '').replace(/\D/g, '');
    if (wa) partes.push(`<p>WhatsApp: <a href="https://wa.me/${wa}" target="_blank" rel="noopener">${esc(cf.contacto_whatsapp)}</a></p>`);
    if (cf.contacto_email) partes.push(`<p>Correo: <a href="mailto:${esc(cf.contacto_email)}">${esc(cf.contacto_email)}</a></p>`);
    cont.innerHTML = partes.length ? partes.join('') : 'La organización publicará sus datos de contacto pronto.';
    const url = urlPublica();
    $('#comp-wa').href = 'https://wa.me/?text=' + encodeURIComponent(`🎄 El Árbol de los 116 Sueños: cada esfera guarda el sueño navideño de un niño. Elige una y apadrina su regalo 👉 ${url}`);
    $('#ok-wa').href = $('#comp-wa').href;
  }
  const urlPublica = () => estado.config.url_publica || location.origin + location.pathname.replace(/index\.html$/, '');
  function fechaTexto(iso) {
    if (!iso) return 'Por definir';
    const d = new Date(iso.length <= 10 ? iso + 'T12:00:00' : iso);
    return isNaN(d) ? iso : d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  // ---------- Filtro y búsqueda ----------
  function filtrar() { svgArbol.classList.toggle('solo-disp', $('#solo-disp').checked); }
  $('#solo-disp').addEventListener('change', filtrar);
  $('#buscador').addEventListener('submit', (e) => {
    e.preventDefault();
    const n = parseInt($('#buscar-num').value, 10);
    if (!(n >= 1 && n <= 116)) { toast('Ingresa un número entre 1 y 116.'); return; }
    enfocarEsfera(n, Math.max(vista.s, lienzo.clientWidth < 600 ? 2.8 : 1.8));
    const g = esferas.get(n);
    g.classList.remove('buscada'); void g.getBBox(); g.classList.add('buscada');
    setTimeout(() => seleccionar(n), Escena.reducido ? 0 : 500);
  });

  // ---------- Modal ----------
  const modal = $('#modal');
  function paso(id) { ['paso-ficha', 'paso-form', 'paso-ok'].forEach((p) => { $('#' + p).hidden = p !== id; }); }
  function adorno(estadoNino) {
    const svg = $('.adorno');
    svg.innerHTML = `<defs>${svgArbol.querySelector('#g-' + estadoNino).outerHTML.replace('id="g-', 'id="m-g-')}</defs>
      <path d="M60 4 q 6 6 0 12" fill="none" stroke="#b08a3c" stroke-width="3"/><rect x="50" y="14" width="20" height="12" rx="3" fill="#caa24a"/>
      <circle cx="60" cy="70" r="46" fill="url(#m-g-${estadoNino})"/><ellipse cx="44" cy="52" rx="13" ry="8" fill="#fff" opacity=".45"/>
      <path d="M22 70 q 38 18 76 0" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>`;
  }
  function abrirFicha(n, refresco) {
    const nino = estado.porNum.get(n); if (!nino) return;
    estado.seleccionado = n;
    $('#m-num').textContent = n;
    $('#m-estado').textContent = ETQ[nino.estado];
    $('#m-estado').className = 'etiqueta et-' + nino.estado;
    adorno(nino.estado);
    const filas = [
      ['Nombre', nino.nombre], ['Edad', nino.edad ? (/^\d+$/.test(nino.edad) ? nino.edad + ' años' : nino.edad) : ''], ['Regalo deseado', nino.regalo],
      ['Gustos e intereses', nino.gustos], ['Talla ropa / calzado', nino.talla], ['Información adicional', nino.info]
    ].filter(([, v]) => v);
    $('#m-ficha').innerHTML = filas.length ? filas.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('') : '';
    const aviso = $('#m-aviso'), btn = $('#btn-apadrinar');
    const abierta = estado.config.campana_abierta === '1';
    const permitir = nino.completa || estado.config.permitir_incompletas === '1';
    let msg = '';
    if (nino.estado === 'pendiente') msg = 'Alguien ya está apadrinando este sueño y su inscripción espera confirmación. ¡Elige otra esfera roja!';
    else if (nino.estado === 'apadrinado') msg = 'Este sueño ya tiene padrino o madrina. ¡Gracias a quien lo iluminó! Elige otra esfera roja.';
    else if (nino.estado === 'recibido') msg = 'El regalo de este niño ya llegó a la organización. ¡Su Navidad está asegurada!';
    else if (!abierta) msg = 'Las inscripciones de la campaña están cerradas por ahora.';
    else if (!permitir) msg = 'La organización está completando la ficha de este niño. Vuelve pronto o elige otra esfera.';
    aviso.hidden = !msg; aviso.textContent = msg;
    btn.hidden = !!msg;
    if (!refresco) { paso('paso-ficha'); if (!modal.open) modal.showModal(); modal.classList.remove('abriendo'); void modal.offsetWidth; modal.classList.add('abriendo'); }
  }
  function cerrar() { modal.close(); }
  $('#m-cerrar').onclick = cerrar;
  modal.addEventListener('click', (e) => { if (e.target === modal) cerrar(); });
  modal.addEventListener('close', () => {
    document.querySelectorAll('.esfera.encendida').forEach((x) => x.classList.remove('encendida'));
    if (!$('#paso-ok').hidden) celebrar(); // tras inscribirse, el árbol se llena de destellos
    estado.seleccionado = null;
  });
  function celebrar() {
    const l = $('#destellos').getBoundingClientRect();
    destellos([[l.width / 2, l.height * 0.08], [l.width * 0.22, l.height * 0.55], [l.width * 0.78, l.height * 0.55], [l.width / 2, l.height * 0.85]], 55);
    svgArbol.classList.remove('celebra'); void svgArbol.getBBox(); svgArbol.classList.add('celebra');
  }

  $('#btn-apadrinar').onclick = () => {
    const n = estado.seleccionado, nino = estado.porNum.get(n);
    const f = $('#paso-form');
    f.querySelectorAll('.err').forEach((e) => (e.textContent = ''));
    f.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
    $('#f-error').hidden = true;
    f.querySelectorAll('.f-num').forEach((e) => (e.textContent = n));
    $('#f-nino').value = 'Niño N° ' + n;
    if (!$('#f-regalo').value || $('#f-regalo').dataset.auto === '1') { $('#f-regalo').value = nino.regalo || ''; $('#f-regalo').dataset.auto = '1'; }
    // Recordar datos del padrino en este dispositivo
    try { const d = JSON.parse(localStorage.getItem('arbol116:padrino') || '{}'); ['nombre', 'telefono', 'email'].forEach((k) => { if (d[k] && !f[k].value) f[k].value = d[k]; }); } catch (_) {}
    paso('paso-form');
    $('#f-nombre').focus();
  };
  $('#f-regalo').addEventListener('input', (e) => { e.target.dataset.auto = '0'; });
  $('#btn-volver').onclick = () => paso('paso-ficha');

  $('#paso-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, btn = $('#btn-confirmar');
    f.querySelectorAll('.err').forEach((x) => (x.textContent = ''));
    f.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
    $('#f-error').hidden = true;
    const datos = {
      nino: estado.seleccionado, nombre: f.nombre.value, telefono: f.telefono.value, email: f.email.value, regalo: f.regalo.value,
      observaciones: f.observaciones.value, compromiso: f.compromiso.checked, consentimiento: f.consentimiento.checked, sitio_web: f.sitio_web.value
    };
    btn.disabled = true; btn.textContent = 'Iluminando…';
    try {
      const r = await fetch('api/inscripciones', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (d.errores) {
          for (const [k, m] of Object.entries(d.errores)) {
            const el = f.querySelector(`[data-e="${k}"]`); if (el) el.textContent = m;
            const inp = f[k]; if (inp && inp.setAttribute) inp.setAttribute('aria-invalid', 'true');
          }
          const primero = f.querySelector('[aria-invalid="true"]'); primero?.focus();
        }
        $('#f-error').textContent = d.error || 'No se pudo completar la inscripción.'; $('#f-error').hidden = false;
        if (d.ocupado) cargar();
        return;
      }
      try {
        localStorage.setItem('arbol116:padrino', JSON.stringify({ nombre: datos.nombre, telefono: datos.telefono, email: datos.email }));
        const mis = JSON.parse(localStorage.getItem('arbol116:mis') || '[]');
        mis.push({ codigo: d.codigo, nino: d.nino, regalo: d.regalo, fecha: d.creado });
        localStorage.setItem('arbol116:mis', JSON.stringify(mis));
      } catch (_) {}
      f.reset(); $('#f-regalo').dataset.auto = '1';
      mostrarExito(d);
      cargar();
    } catch (_) {
      $('#f-error').textContent = 'Sin conexión. Revisa tu internet e intenta nuevamente.'; $('#f-error').hidden = false;
    } finally { btn.disabled = false; btn.textContent = 'Confirmar mi apadrinamiento'; }
  });

  function mostrarExito(d) {
    const c = d.contacto || {};
    const contacto = [c.nombre, c.telefono, c.email].filter(Boolean).join(' · ') || 'La organización te contactará';
    $('#ok-datos').innerHTML = [
      ['Niño apadrinado', 'N° ' + d.nino], ['Regalo comprometido', d.regalo], ['Código de inscripción', d.codigo],
      ['Fecha límite de entrega', d.fecha_texto], ['Lugar de entrega', d.lugar_entrega || 'Por definir'], ['Contacto de la organización', contacto]
    ].map(([k, v]) => `<dt>${esc(k)}</dt><dd${k.startsWith('Código') ? ' class="codigo"' : ''}>${esc(v)}</dd>`).join('');
    $('#ok-pdf').href = `api/comprobante/${encodeURIComponent(d.codigo)}.pdf`;
    const mb = $('#ok-mail'), mm = $('#ok-mail-msg');
    mm.hidden = true;
    mb.hidden = !estado.config.correo_activo;
    if (d.correoEnviado) { mm.hidden = false; mm.textContent = `Te enviamos el comprobante a ${d.email}.`; mb.textContent = 'Reenviar comprobante a mi correo'; }
    else mb.textContent = 'Enviar comprobante a mi correo';
    mb.onclick = async () => {
      mb.disabled = true;
      const r = await fetch(`api/comprobante/${encodeURIComponent(d.codigo)}/enviar`, { method: 'POST' }).catch(() => null);
      const j = r ? await r.json().catch(() => ({})) : {};
      mm.hidden = false; mm.textContent = r && r.ok ? `Comprobante enviado a ${j.email}.` : (j.error || 'No se pudo enviar el correo.');
      mb.disabled = false;
    };
    $('#m-estado').textContent = ETQ.pendiente; $('#m-estado').className = 'etiqueta et-pendiente'; adorno('pendiente');
    paso('paso-ok');
    celebrar();
    pintarMis();
  }

  function pintarMis() {
    let mis = [];
    try { mis = JSON.parse(localStorage.getItem('arbol116:mis') || '[]'); } catch (_) {}
    mis = mis.filter((m) => { const n = estado.porNum.get(m.nino); return !n || n.estado !== 'disponible'; });
    $('#mis').hidden = !mis.length;
    $('#mis-lista').innerHTML = mis.map((m) => `<li><span>Niño <b>N° ${esc(m.nino)}</b> · ${esc(m.regalo)} · <code>${esc(m.codigo)}</code></span><a class="enlace" href="api/comprobante/${encodeURIComponent(m.codigo)}.pdf" download>Comprobante</a></li>`).join('');
  }

  // ---------- Compartir ----------
  $('#comp-copiar').onclick = async () => {
    try { await navigator.clipboard.writeText(urlPublica()); toast('Enlace copiado. Pégalo en tu historia o biografía de Instagram.'); }
    catch (_) { toast('Copia este enlace: ' + urlPublica()); }
  };

  // ---------- Avisos ----------
  let tt;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('ver'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('ver'), 3800); }

  // ---------- Tiempo real ----------
  let espera;
  const recargar = () => { clearTimeout(espera); espera = setTimeout(() => cargar().then(pintarMis).catch(() => {}), 250); };
  function conectar() {
    if (!window.EventSource) return setInterval(recargar, 20000);
    const es = new EventSource('api/stream');
    es.addEventListener('cambio', recargar);
    es.onopen = () => $('#vivo').classList.remove('off');
    es.onerror = () => $('#vivo').classList.add('off');
  }
  setInterval(recargar, 60000); // respaldo
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recargar(); });

  cargar().then(() => { pintarMis(); conectar(); }).catch(() => toast('No se pudo conectar con el servidor. Reintentando…') || setTimeout(() => location.reload(), 5000));
  aplicar();
})();
