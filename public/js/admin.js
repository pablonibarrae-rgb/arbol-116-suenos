/* Panel de administración — El Árbol de los Milagros */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const EST_N = { disponible: 'Disponible', pendiente: 'Pendiente', apadrinado: 'Apadrinado', recibido: 'Regalo recibido' };
  const EST_I = { pendiente: 'Pendiente', confirmada: 'Confirmada · regalo por recibir', recibida: 'Regalo recibido', cancelada: 'Cancelada' };
  const D = { ninos: [], inscripciones: [], ajustes: {}, usuarios: [], correo_activo: false };
  let filtroIns = 'activas', es = null;

  async function api(ruta, opt = {}) {
    const r = await fetch('api/admin/' + ruta, {
      method: opt.method || 'GET', credentials: 'same-origin',
      headers: { 'X-Arbol': '1', ...(opt.body ? { 'Content-Type': 'application/json' } : {}) },
      body: opt.body ? JSON.stringify(opt.body) : undefined
    });
    const d = await r.json().catch(() => ({}));
    if (r.status === 401 && ruta !== 'login') { mostrarLogin(); throw new Error(d.error || 'Sesión expirada'); }
    if (!r.ok) throw Object.assign(new Error(d.error || 'Error'), { datos: d });
    return d;
  }
  let tt;
  function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('ver'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('ver'), 4200); }
  const fecha = (s) => (s ? new Date(s).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

  // ---------- Sesión ----------
  function mostrarLogin() { $('#v-panel').hidden = true; $('#v-login').hidden = false; es?.close(); es = null; setTimeout(() => $('#l-user').focus(), 50); }
  $('#f-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target; $('#l-error').hidden = true;
    try {
      await api('login', { method: 'POST', body: { usuario: f.usuario.value, clave: f.clave.value } });
      f.clave.value = '';
      iniciar();
    } catch (err) { $('#l-error').textContent = err.message; $('#l-error').hidden = false; }
  });
  $('#b-salir').onclick = async () => { await api('logout', { method: 'POST' }).catch(() => {}); mostrarLogin(); };

  async function iniciar() {
    try {
      const yo = await api('yo');
      $('#p-user').textContent = yo.usuario;
      $('#v-login').hidden = true; $('#v-panel').hidden = false;
      await cargar();
      conectar();
      if ('Notification' in window && Notification.permission === 'default') $('#b-notif').hidden = false;
    } catch (_) { mostrarLogin(); }
  }

  async function cargar() {
    Object.assign(D, await api('datos'));
    pintarTodo();
  }
  function pintarTodo() { pintarResumen(); pintarIns(); pintarNinos(); pintarConfig(); }

  // ---------- Tiempo real y avisos ----------
  function conectar() {
    if (es || !window.EventSource) return;
    es = new EventSource('api/admin/stream');
    let t;
    const rec = () => { clearTimeout(t); t = setTimeout(() => cargar().catch(() => {}), 300); };
    es.addEventListener('cambio', rec);
    es.addEventListener('actualizado', rec);
    es.addEventListener('inscripcion', (e) => {
      const d = JSON.parse(e.data);
      toast(`Nueva inscripción: niño N° ${d.nino} · ${d.nombre}`);
      try { if (Notification.permission === 'granted') new Notification('Nueva inscripción 🎄', { body: `Niño N° ${d.nino} · ${d.nombre}`, icon: 'img/favicon.svg' }); } catch (_) {}
      rec();
    });
    es.onerror = () => { /* el navegador reintenta solo */ };
  }
  $('#b-notif').onclick = async () => { const p = await Notification.requestPermission(); $('#b-notif').hidden = true; if (p === 'granted') toast('Recibirás avisos de nuevas inscripciones mientras el panel esté abierto.'); };

  // ---------- Pestañas ----------
  function tab(nombre) {
    $$('.tabs [role=tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === nombre)));
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== nombre; });
    if (location.hash !== '#' + nombre) history.replaceState(null, '', '#' + nombre);
  }
  $$('.tabs [role=tab]').forEach((b) => { b.onclick = () => tab(b.dataset.tab); });
  if (location.hash.length > 1 && $(`[data-panel="${location.hash.slice(1)}"]`)) tab(location.hash.slice(1));

  // ---------- Resumen ----------
  const activaDe = () => new Map(D.inscripciones.filter((i) => i.estado !== 'cancelada').map((i) => [i.nino, i]));
  const completa = (n) => !!(n.nombre.trim() || n.regalo.trim());
  function pintarResumen() {
    const c = { disponible: 0, pendiente: 0, apadrinado: 0, recibido: 0 };
    D.ninos.forEach((n) => c[n.estado]++);
    const listos = c.apadrinado + c.recibido, pct = ((listos / 116) * 100).toFixed(1).replace('.', ',');
    $('#kpis').innerHTML = [['116', 'Total de niños', ''], [c.disponible, 'Disponibles', 'k-rojo'], [c.pendiente, 'Pendientes', 'k-amarillo'],
      [c.apadrinado, 'Apadrinados', 'k-verde'], [c.recibido, 'Regalos recibidos', 'k-oro'], [pct + '%', 'Avance', 'k-avance']]
      .map(([v, l, k]) => `<div class="kpi ${k}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('');
    $('#avance-fill').style.width = (listos / 116) * 100 + '%';
    const pend = D.inscripciones.filter((i) => i.estado === 'pendiente');
    const badge = $('#badge-pend'); badge.hidden = !pend.length; badge.textContent = pend.length;
    document.title = (pend.length ? `(${pend.length}) ` : '') + 'Panel · Árbol de los Milagros';
    $('#r-pend').innerHTML = pend.length ? pend.map((i) => `<li><div><b>N° ${i.nino}</b> · ${esc(i.nombre)}<small>${esc(i.regalo)} · ${fecha(i.creado)}</small></div>
      <div class="mini-acc"><button class="btn prim mini" data-acc="confirmar" data-id="${i.id}">Confirmar</button><button class="btn ghost-d mini" data-acc="cancelar" data-id="${i.id}">Cancelar</button></div></li>`).join('')
      : '<li class="vacio">No hay inscripciones esperando confirmación.</li>';
    const porRecibir = D.inscripciones.filter((i) => i.estado === 'confirmada');
    $('#r-regalos').innerHTML = porRecibir.length ? porRecibir.map((i) => `<li><div><b>N° ${i.nino}</b> · ${esc(i.regalo)}<small>${esc(i.nombre)} · ${esc(i.telefono)}</small></div>
      <div class="mini-acc"><button class="btn oro mini" data-acc="recibir" data-id="${i.id}">Regalo recibido</button></div></li>`).join('')
      : '<li class="vacio">No hay regalos pendientes de recepción.</li>';
    const inc = D.ninos.filter((n) => !completa(n));
    $('#r-incompletas').textContent = inc.length
      ? `${inc.length} fichas sin nombre ni regalo deseado (no se pueden apadrinar hasta completarlas): ${inc.slice(0, 40).map((n) => n.numero).join(', ')}${inc.length > 40 ? '…' : ''}`
      : 'Todas las fichas tienen datos. ¡Listas para apadrinar!';
  }

  // ---------- Inscripciones ----------
  $$('#ins-chips button').forEach((b) => { b.onclick = () => { filtroIns = b.dataset.f; $$('#ins-chips button').forEach((x) => x.classList.toggle('on', x === b)); pintarIns(); }; });
  $('#ins-buscar').addEventListener('input', () => pintarIns());
  function accionesDe(i) {
    const b = (acc, txt, cls) => `<button class="btn ${cls} mini" data-acc="${acc}" data-id="${i.id}">${txt}</button>`;
    if (i.estado === 'pendiente') return b('confirmar', 'Confirmar', 'prim') + b('recibir', 'Regalo recibido', 'oro') + b('cancelar', 'Cancelar', 'ghost-d');
    if (i.estado === 'confirmada') return b('recibir', 'Regalo recibido', 'oro') + b('volver-pendiente', 'Volver a pendiente', 'ghost-d') + b('cancelar', 'Cancelar', 'ghost-d');
    if (i.estado === 'recibida') return b('deshacer-recepcion', 'Deshacer recepción', 'ghost-d') + b('cancelar', 'Cancelar', 'ghost-d');
    return '<span class="nota">—</span>';
  }
  function pintarIns() {
    const q = $('#ins-buscar').value.trim().toLowerCase();
    let lista = D.inscripciones.filter((i) => filtroIns === 'todas' ? true : filtroIns === 'activas' ? i.estado !== 'cancelada' : i.estado === filtroIns);
    if (q) lista = lista.filter((i) => [i.nombre, i.email, i.codigo, i.telefono, 'n° ' + i.nino, String(i.nino)].some((v) => String(v).toLowerCase().includes(q)));
    lista.sort((a, b) => a.nino - b.nino);
    const wa = (t) => { let d = String(t).replace(/\D/g, ''); if (d.length === 9 && d.startsWith('9')) d = '56' + d; return d; };
    $('#t-ins tbody').innerHTML = lista.map((i) => `<tr class="fila-${i.estado}">
      <td><code>${esc(i.codigo)}</code></td><td><b>N° ${i.nino}</b></td>
      <td>${esc(i.nombre)}${i.observaciones ? `<small class="obs">“${esc(i.observaciones)}”</small>` : ''}${i.nota_admin ? `<small class="obs">Nota: ${esc(i.nota_admin)}</small>` : ''}</td>
      <td><a href="https://wa.me/${wa(i.telefono)}" target="_blank" rel="noopener">${esc(i.telefono)}</a><br><a href="mailto:${esc(i.email)}">${esc(i.email)}</a></td>
      <td>${esc(i.regalo)}</td><td><span class="pill p-${i.estado}">${EST_I[i.estado]}</span></td>
      <td>${fecha(i.creado)}</td><td class="acc-celda">${accionesDe(i)}</td></tr>`).join('');
    $('#ins-vacio').hidden = !!lista.length;
  }

  // Acciones con confirmación
  const TXT = {
    confirmar: ['Confirmar inscripción', 'La esfera pasará a verde (apadrinado).'],
    recibir: ['Registrar regalo recibido', 'La esfera pasará a dorado brillante.'],
    'deshacer-recepcion': ['Deshacer recepción', 'La esfera volverá a verde (apadrinado).'],
    'volver-pendiente': ['Volver a pendiente', 'La esfera volverá a amarillo.'],
    cancelar: ['Cancelar inscripción y liberar esfera', 'La esfera volverá a rojo y otra persona podrá apadrinar a este niño. Los datos de la inscripción quedan en el historial.']
  };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-acc]'); if (!b) return;
    const ins = D.inscripciones.find((i) => i.id === b.dataset.id); if (!ins) return;
    const [t, x] = TXT[b.dataset.acc];
    const ok = await confirmar(`${t} · N° ${ins.nino}`, `${ins.nombre} — ${ins.regalo}. ${x}`, true);
    if (!ok) return;
    try { await api(`inscripciones/${ins.id}/${b.dataset.acc}`, { method: 'POST', body: { nota: ok.nota } }); toast('Listo ✓'); await cargar(); }
    catch (err) { toast(err.message); }
  });
  function confirmar(titulo, texto, conNota) {
    const d = $('#d-conf');
    $('#dc-titulo').textContent = titulo; $('#dc-texto').textContent = texto;
    $('#dc-nota-l').hidden = !conNota; $('#dc-nota').value = '';
    d.showModal();
    return new Promise((res) => { d.onclose = () => res(d.returnValue === 'si' ? { nota: $('#dc-nota').value } : null); });
  }

  // ---------- Niños ----------
  ['#n-num', '#n-edad-min', '#n-edad-max', '#n-estado'].forEach((s) => $(s).addEventListener('input', pintarNinos));
  function pintarNinos() {
    const num = parseInt($('#n-num').value, 10), emin = parseInt($('#n-edad-min').value, 10), emax = parseInt($('#n-edad-max').value, 10), est = $('#n-estado').value;
    const act = activaDe();
    const lista = D.ninos.filter((n) => {
      if (num && n.numero !== num) return false;
      const e = parseInt(n.edad, 10);
      if (!isNaN(emin) && !(e >= emin)) return false;
      if (!isNaN(emax) && !(e <= emax)) return false;
      if (est === 'incompleta') return !completa(n);
      if (est && n.estado !== est) return false;
      return true;
    });
    $('#n-cuenta').textContent = `${lista.length} de 116`;
    $('#t-ninos tbody').innerHTML = lista.map((n) => {
      const i = act.get(n.numero);
      return `<tr><td><span class="num e-${n.estado}">${n.numero}</span></td><td>${n.nombre ? esc(n.nombre) : '<span class="nota">Sin completar</span>'}</td>
        <td>${esc(n.edad)}</td><td>${esc(n.regalo)}</td><td>${esc(n.talla)}</td><td><span class="pill p-n-${n.estado}">${EST_N[n.estado]}</span></td>
        <td>${i ? esc(i.nombre) : ''}</td><td><button class="btn sec mini" data-editar="${n.numero}">Editar</button></td></tr>`;
    }).join('');
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-editar]'); if (!b) return;
    const n = D.ninos.find((x) => x.numero === Number(b.dataset.editar));
    const f = $('#f-nino');
    $('#dn-num').textContent = n.numero; f.dataset.n = n.numero;
    ['nombre', 'edad', 'regalo', 'gustos', 'talla', 'info'].forEach((k) => { f[k].value = n[k] || ''; });
    $('#dn-error').hidden = true;
    $('#d-nino').showModal();
  });
  $('#dn-cancelar').onclick = () => $('#d-nino').close();
  $('#f-nino').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, body = {};
    ['nombre', 'edad', 'regalo', 'gustos', 'talla', 'info'].forEach((k) => { body[k] = f[k].value; });
    try { await api('ninos/' + f.dataset.n, { method: 'PUT', body }); $('#d-nino').close(); toast(`Ficha N° ${f.dataset.n} guardada ✓`); await cargar(); }
    catch (err) { $('#dn-error').textContent = err.message; $('#dn-error').hidden = false; }
  });

  // ---------- Importar ----------
  let archivoPendiente = null;
  $('#imp-archivo').addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast('El archivo supera 8 MB.'); return; }
    const b64 = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(file); });
    archivoPendiente = { archivo: file.name, contenido: b64 };
    const box = $('#imp-res'); box.hidden = false; box.innerHTML = '<p class="nota">Leyendo archivo…</p>';
    try {
      const r = await api('importar', { method: 'POST', body: { ...archivoPendiente, simular: true } });
      const cols = ['numero', 'nombre', 'edad', 'regalo', 'gustos', 'talla', 'info'];
      box.innerHTML = `<h3>Vista previa · ${esc(file.name)}</h3>
        <p>${r.filas} filas válidas. Columnas reconocidas: <b>${esc(r.columnas.join(', '))}</b>.</p>
        ${r.errores.length ? `<p class="msg-error">${r.errores.map(esc).join('<br>')}</p>` : ''}
        <div class="tabla-wrap"><table class="mini-tabla"><thead><tr>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead>
        <tbody>${r.vista.map((v) => `<tr>${cols.map((c) => `<td>${esc(v[c] ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <div class="acc"><button class="btn prim" id="imp-aplicar" type="button">Aplicar importación (${r.filas} fichas)</button></div>`;
      $('#imp-aplicar').onclick = async () => {
        try { const x = await api('importar', { method: 'POST', body: archivoPendiente }); box.innerHTML = `<p class="ok">✓ ${x.actualizados} fichas actualizadas.</p>`; archivoPendiente = null; $('#imp-archivo').value = ''; await cargar(); }
        catch (err) { toast(err.message); }
      };
    } catch (err) { box.innerHTML = `<p class="msg-error">${esc(err.message)}</p>`; }
  });

  // ---------- Configuración ----------
  let logoNuevo = null;
  function pintarConfig() {
    const f = $('#f-config'), a = D.ajustes;
    if (!f.dataset.editando) {
      ['org_nombre', 'fecha_limite', 'lugar_entrega', 'info_entrega', 'contacto_nombre', 'contacto_telefono', 'contacto_whatsapp', 'contacto_email', 'url_publica', 'correo_notificaciones'].forEach((k) => { f[k].value = a[k] || ''; });
      f.campana_abierta.checked = a.campana_abierta === '1'; f.permitir_incompletas.checked = a.permitir_incompletas === '1';
      logoNuevo = null; prevLogo(a.logo);
    }
    $('#p-org').textContent = a.org_nombre || '';
    $('#cfg-correo').innerHTML = D.correo_activo
      ? 'Correo electrónico: <b>configurado</b>. Se envían comprobantes a padrinos y avisos de nuevas inscripciones. <button type="button" class="btn sec mini" id="b-prueba">Enviar correo de prueba</button>'
      : 'Correo electrónico: <b>no configurado</b>. Las inscripciones llegan igual a este panel (con aviso en vivo). Para avisos por correo, define las variables SMTP_* del servidor (ver guía).';
    const bp = $('#b-prueba');
    if (bp) bp.onclick = async () => { try { await api('correo-prueba', { method: 'POST', body: { para: $('#f-config').correo_notificaciones.value } }); toast('Correo de prueba enviado ✓'); } catch (err) { toast(err.message); } };
    $('#usuarios').innerHTML = D.usuarios.map((u) => `<li><div><b>${esc(u.usuario)}</b><small>desde ${fecha(u.creado)}</small></div>${u.usuario === $('#p-user').textContent ? '<span class="nota">tú</span>' : `<button class="btn ghost-d mini" data-borrar-usr="${esc(u.usuario)}">Quitar</button>`}</li>`).join('');
    $('#cfg-qr').src = 'api/qr.svg?t=' + Date.now();
  }
  function prevLogo(src) { const i = $('#cfg-logo-prev'); if (src) { i.src = src; i.hidden = false; } else { i.hidden = true; i.removeAttribute('src'); } }
  $('#f-config').addEventListener('input', (e) => { e.currentTarget.dataset.editando = '1'; });
  $('#cfg-logo').addEventListener('change', async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 320 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      logoNuevo = c.toDataURL('image/png'); prevLogo(logoNuevo); URL.revokeObjectURL(url);
      $('#f-config').dataset.editando = '1';
    };
    img.src = url;
  });
  $('#cfg-logo-quitar').onclick = () => { logoNuevo = ''; prevLogo(''); $('#f-config').dataset.editando = '1'; };
  $('#f-config').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target, body = {};
    ['org_nombre', 'fecha_limite', 'lugar_entrega', 'info_entrega', 'contacto_nombre', 'contacto_telefono', 'contacto_whatsapp', 'contacto_email', 'url_publica', 'correo_notificaciones'].forEach((k) => { body[k] = f[k].value; });
    body.campana_abierta = f.campana_abierta.checked ? '1' : '0'; body.permitir_incompletas = f.permitir_incompletas.checked ? '1' : '0';
    if (logoNuevo !== null) body.logo = logoNuevo;
    try { D.ajustes = await api('ajustes', { method: 'PUT', body }); delete f.dataset.editando; pintarConfig(); $('#cfg-ok').hidden = false; setTimeout(() => { $('#cfg-ok').hidden = true; }, 2500); }
    catch (err) { toast(err.message); }
  });
  $('#f-clave').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target, m = $('#clave-msg');
    try { await api('clave', { method: 'POST', body: { actual: f.actual.value, nueva: f.nueva.value } }); f.reset(); m.textContent = 'Contraseña actualizada ✓'; m.className = 'ok'; }
    catch (err) { m.textContent = err.message; m.className = 'msg-error'; }
    m.hidden = false;
  });
  $('#f-usuario').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target; $('#usr-error').hidden = true;
    try { await api('usuarios', { method: 'POST', body: { usuario: f.usuario.value, clave: f.clave.value } }); f.reset(); toast('Administrador agregado ✓'); await cargar(); }
    catch (err) { $('#usr-error').textContent = err.message; $('#usr-error').hidden = false; }
  });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-borrar-usr]'); if (!b) return;
    if (!(await confirmar('Quitar administrador', `El usuario "${b.dataset.borrarUsr}" ya no podrá ingresar al panel.`, false))) return;
    try { await api('usuarios/' + encodeURIComponent(b.dataset.borrarUsr), { method: 'DELETE' }); await cargar(); } catch (err) { toast(err.message); }
  });

  // Etiquetas para tablas apiladas en móvil
  new MutationObserver(() => {
    for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
      let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
      c.dataset.l = c.closest('table').rows[0].cells[i]?.textContent || '';
    }
  }).observe(document.body, { childList: true, subtree: true });

  iniciar();
})();
