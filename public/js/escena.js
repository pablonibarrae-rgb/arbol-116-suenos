/* Ilustraciones originales: paisaje acuarela, árbol con 116 esferas, nieve y destellos. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Pseudoaleatorio con semilla (el dibujo es igual en cada visita)
  let semilla = 116;
  const rnd = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);

  /* ------------------------- PAISAJE ------------------------- */
  function pintarPaisaje(svg) {
    semilla = 2026;
    let estrellas = '';
    for (let i = 0; i < 150; i++) {
      const x = rnd() * 1600, y = rnd() * 520, r = rnd() < 0.12 ? 1.9 : 0.6 + rnd() * 1.1;
      estrellas += `<circle class="titila" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(2)}" style="animation-delay:${(rnd() * 6).toFixed(2)}s;animation-duration:${(3 + rnd() * 4).toFixed(1)}s"/>`;
    }
    const casa = (x, y, w, h, techo, pared, esc = 1) => {
      const t = `translate(${x} ${y}) scale(${esc})`;
      const vent = [];
      const nv = w > 70 ? 2 : 1;
      for (let i = 0; i < nv; i++) {
        const vx = nv === 1 ? w / 2 - 9 : w * (0.22 + i * 0.4);
        vent.push(`<rect x="${vx}" y="${h * 0.38}" width="18" height="20" rx="3" fill="url(#ventana)"/><rect x="${vx - 14}" y="${h * 0.38 - 14}" width="46" height="48" fill="url(#luzVentana)" class="resplandor"/>`);
      }
      return `<g transform="${t}">
        <rect x="${w * 0.68}" y="${-h * 0.32}" width="12" height="30" fill="#5b4a46"/>
        <path class="humo" d="M${w * 0.68 + 6} ${-h * 0.36} q -10 -20 4 -36 q 14 -16 0 -34" fill="none" stroke="#c9d3e2" stroke-width="5" stroke-linecap="round" opacity=".35"/>
        <rect x="0" y="0" width="${w}" height="${h}" fill="${pared}"/>
        <rect x="0" y="0" width="${w * 0.25}" height="${h}" fill="#000" opacity=".12"/>
        <path d="M-10 4 L${w / 2} ${-h * 0.62} L${w + 10} 4 Z" fill="${techo}"/>
        <path d="M-12 6 Q ${w * 0.25} -6 ${w / 2} ${-h * 0.62} Q ${w * 0.75} -6 ${w + 12} 6 Q ${w / 2} 0 -12 6Z" fill="#f4f1ea"/>
        ${vent.join('')}
        <rect x="${w * 0.42}" y="${h * 0.6}" width="${Math.max(14, w * 0.16)}" height="${h * 0.4}" rx="6" fill="#3e2c25"/>
      </g>`;
    };
    const pino = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M0 -120 L34 -40 L18 -40 L46 10 L-46 10 L-18 -40 L-34 -40Z"/><path d="M0 -120 L20 -72 L-4 -66Z" fill="#f2f4f7" opacity=".7"/><rect x="-5" y="10" width="10" height="14" fill="#2d2421"/></g>`;
    let pinosLejos = '', pinosCerca = '';
    for (let i = 0; i < 34; i++) { const x = rnd() * 1600; pinosLejos += pino(x, 700 + rnd() * 30, 0.35 + rnd() * 0.25, '#203f4c'); }
    [[60, 905, 1.1], [330, 930, .9], [1250, 925, 1], [1540, 910, 1.2], [690, 950, .7], [930, 955, .6]].forEach(([x, y, s]) => { pinosCerca += pino(x, y, s, '#183a35'); });

    svg.innerHTML = `
    <defs>
      <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#091629"/><stop offset=".45" stop-color="#14294a"/><stop offset=".78" stop-color="#2c4b6e"/><stop offset="1" stop-color="#5d7c96"/>
      </linearGradient>
      <radialGradient id="luna" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6d8" stop-opacity=".55"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>
      <linearGradient id="montes" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a5a7e"/><stop offset="1" stop-color="#26405f"/></linearGradient>
      <linearGradient id="nieveMedia" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe7f0"/><stop offset="1" stop-color="#a9bccf"/></linearGradient>
      <linearGradient id="nieveCerca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f3ea"/><stop offset="1" stop-color="#cfd9e4"/></linearGradient>
      <linearGradient id="ventana" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset="1" stop-color="#f6a940"/></linearGradient>
      <radialGradient id="luzVentana"><stop offset="0" stop-color="#ffc76a" stop-opacity=".55"/><stop offset="1" stop-color="#ffc76a" stop-opacity="0"/></radialGradient>
      <filter id="acuarela" x="-5%" y="-10%" width="110%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="3" seed="7" result="r"/>
        <feDisplacementMap in="SourceGraphic" in2="r" scale="16" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="grano"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .95  0 0 0 0 .9  0 0 0 0 .8  0 0 0 .9 0"/></filter>
      <filter id="suave"><feGaussianBlur stdDeviation="18"/></filter>
    </defs>
    <rect width="1600" height="1000" fill="url(#cielo)"/>
    <g filter="url(#suave)" opacity=".35">
      <ellipse cx="420" cy="230" rx="360" ry="60" fill="#6a8bb4"/>
      <ellipse cx="1120" cy="300" rx="420" ry="50" fill="#7f9cc0"/>
    </g>
    <g fill="#fff9e6">${estrellas}</g>
    <circle cx="1330" cy="160" r="150" fill="url(#luna)"/>
    <circle cx="1330" cy="160" r="44" fill="#fbf0cd"/>
    <circle cx="1316" cy="150" r="9" fill="#efe0b2" opacity=".6"/><circle cx="1344" cy="176" r="6" fill="#efe0b2" opacity=".5"/>
    <g filter="url(#acuarela)">
      <path d="M0 640 L120 520 L210 590 L330 470 L470 600 L600 520 L720 610 L860 500 L1010 600 L1140 490 L1270 590 L1400 510 L1520 580 L1600 540 L1600 1000 L0 1000Z" fill="url(#montes)" opacity=".9"/>
      <path d="M300 488 L330 470 L362 498 L345 492 L330 500Z M840 514 L860 500 L884 520 L862 514Z M1120 506 L1140 490 L1166 512 L1142 506Z" fill="#dfe8f2" opacity=".85"/>
      <path d="M0 720 Q 220 640 470 700 T 960 690 T 1600 680 L1600 1000 L0 1000Z" fill="url(#nieveMedia)"/>
    </g>
    ${pinosLejos}
    <g filter="url(#acuarela)"><path d="M0 820 Q 300 760 620 810 T 1200 800 T 1600 790 L1600 1000 L0 1000Z" fill="url(#nieveCerca)"/></g>
    ${casa(150, 790, 92, 66, '#8c3a34', '#d9b98e')}
    ${casa(270, 805, 64, 52, '#2f5a4c', '#e3cfa6')}
    ${casa(1330, 795, 96, 68, '#2f4f7a', '#dcbf92')}
    ${casa(1455, 812, 66, 52, '#8c3a34', '#e6d3ad')}
    ${casa(590, 835, 62, 48, '#7a3b4a', '#e3cfa6')}
    ${casa(950, 838, 70, 50, '#2f5a4c', '#d9b98e')}
    ${pinosCerca}
    <path d="M0 930 Q 400 880 800 925 T 1600 915 L1600 1000 L0 1000Z" fill="#f8f5ee"/>
    <rect width="1600" height="1000" filter="url(#grano)" opacity=".06"/>`;
  }

  /* ------------------------- ÁRBOL ------------------------- */
  // Dos distribuciones de las 116 esferas: ancha (computador/tablet) y angosta (celular).
  const DISENOS = {
    ancho: { filas: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 14], SEP: 64, R: 26, DY: 60, niveles: 5 },
    angosto: { filas: [2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 10], SEP: 66, R: 30, DY: 66, niveles: 6 }
  };

  function geometria(modo) {
    const D = DISENOS[modo];
    const { filas, SEP, R, DY } = D;
    const need = filas.map((c) => ((c - 1) / 2) * SEP + R + 22);
    const n = filas.length, alto = (n - 1) * DY;
    const b = (need[n - 1] - need[0]) / alto;
    let a = need[0];
    filas.forEach((_, k) => { a = Math.max(a, need[k] - b * k * DY); });
    const APEX = 46;
    const Y0 = Math.round(APEX + Math.min(a / b, 170));
    const lastY = Y0 + alto;
    const hw = (y) => Math.max(0, a + b * (y - Y0));
    const bottomY = lastY + 54;
    const VBW = Math.ceil(2 * (hw(bottomY) + 30) + 40);
    const cx = VBW / 2;
    const VBH = bottomY + 140;
    const pos = []; let num = 1;
    filas.forEach((c, k) => {
      const y = Y0 + k * DY;
      for (let i = 0; i < c; i++) pos.push({ n: num++, x: cx + (i - (c - 1) / 2) * SEP, y });
    });
    return { ...D, hw, Y0, lastY, bottomY, VBW, VBH, cx, APEX, pos };
  }

  function nivel(G, top, bot) {
    const { cx, hw } = G;
    const w = hw(bot) + 30;
    const n = Math.max(4, Math.round(w / 42));
    let festones = '';
    for (let i = 0; i < n; i++) {
      const x1 = cx - w + (2 * w * i) / n, x2 = cx - w + (2 * w * (i + 1)) / n;
      festones += ` Q ${((x1 + x2) / 2).toFixed(1)} ${bot + 26} ${x2.toFixed(1)} ${bot}`;
    }
    const cuerpo = `M${cx} ${top} Q ${cx - w * 0.42} ${top + (bot - top) * 0.6} ${cx - w} ${bot}${festones} Q ${cx + w * 0.42} ${top + (bot - top) * 0.6} ${cx} ${top}Z`;
    const nieve = `M${cx - w} ${bot}${festones}`;
    return { cuerpo, nieve };
  }

  function crearArbol(svg, modo = 'ancho') {
    const G = geometria(modo);
    const { pos, R, cx, hw, APEX, bottomY, VBW, VBH } = G;
    svg.setAttribute('viewBox', `0 0 ${VBW} ${VBH}`);
    const span = bottomY - APEX, N = G.niveles;
    const niveles = Array.from({ length: N }, (_, i) => {
      const bot = APEX + (span * (i + 1)) / N;
      const top = i === 0 ? APEX - 10 : APEX + (span * i) / N - (span / N) * 0.62;
      return [top, bot];
    });
    let cuerpo = '';
    niveles.slice().reverse().forEach(([t, b], i) => {
      const { cuerpo: c, nieve } = nivel(G, t, b);
      cuerpo += `<path d="${c}" fill="url(#follaje${i % 2})"/><path d="${c}" fill="url(#luzLateral)"/>
        <path d="${nieve}" fill="none" stroke="#f6f1e4" stroke-width="10" stroke-linecap="round" opacity=".9"/>
        <path d="${nieve}" fill="none" stroke="#b9c9da" stroke-width="3" stroke-linecap="round" transform="translate(0 6)" opacity=".5"/>`;
    });
    // Guirnaldas de luces cálidas
    const guirnaldas = [0.3, 0.47, 0.64, 0.81].map((f) => {
      const y = APEX + span * f;
      return `<path class="cordel" d="M${cx - hw(y - 40) * 0.92} ${y - 40} Q ${cx} ${y + 40} ${cx + hw(y + 30) * 0.92} ${y + 30}" />`;
    }).join('');

    let regalos = '';
    const k = modo === 'angosto' ? 0.62 : 1;
    [[318, 92, 70, '#b3282d', '#f0c85c', 24], [420, 70, 56, '#f2ead8', '#c0333a', 46], [560, 86, 66, '#2f6b4d', '#f0c85c', 36],
     [662, 78, 84, '#e1a93c', '#a32a2f', 18], [240, 64, 46, '#3c5d8a', '#f4efe2', 52], [748, 64, 48, '#a32a2f', '#f4efe2', 48]].forEach(([x, w, h, c, cinta, dy]) => {
      const gx = cx + (x - 500) * k, gy = bottomY + dy;
      regalos += `<g transform="translate(${gx} ${gy})"><ellipse cx="${w / 2}" cy="${h}" rx="${w * 0.62}" ry="8" fill="#8fa3b8" opacity=".35"/>
        <rect width="${w}" height="${h}" rx="4" fill="${c}"/><rect width="${w * 0.22}" height="${h}" fill="#000" opacity=".1"/>
        <rect x="${w / 2 - 6}" width="12" height="${h}" fill="${cinta}"/><rect y="${h * 0.35}" width="${w}" height="10" fill="${cinta}" opacity=".9"/>
        <path d="M${w / 2} 0 q -26 -22 -30 -4 q 6 10 30 4 q 26 -22 30 -4 q -6 10 -30 4" fill="${cinta}"/></g>`;
    });
    const esferas = pos.map((p) => `
      <g class="esfera e-disponible" data-n="${p.n}" tabindex="0" role="button" aria-label="Esfera ${p.n}" transform="translate(${p.x} ${p.y})">
        <circle class="halo" r="${R + 12}"/>
        <path class="gancho" d="M0 ${-R - 9} q 5 -7 0 -12" />
        <rect class="tapa" x="-6" y="${-R - 8}" width="12" height="8" rx="2"/>
        <circle class="bola" r="${R}"/>
        <ellipse class="brillo" cx="-8" cy="-10" rx="7" ry="5"/>
        <text y="7">${p.n}</text>
        <path class="chispa" d="M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2Z" transform="translate(17 -17)"/>
      </g>`).join('');

    svg.innerHTML = `
    <defs>
      <linearGradient id="follaje0" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f7a52"/><stop offset="1" stop-color="#174630"/></linearGradient>
      <linearGradient id="follaje1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a6f4b"/><stop offset="1" stop-color="#143d2b"/></linearGradient>
      <linearGradient id="luzLateral" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#05140e" stop-opacity=".35"/><stop offset=".55" stop-color="#05140e" stop-opacity="0"/><stop offset="1" stop-color="#d8f0c8" stop-opacity=".16"/></linearGradient>
      <radialGradient id="aura" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#ffd98a" stop-opacity=".38"/><stop offset=".6" stop-color="#ffb84d" stop-opacity=".08"/><stop offset="1" stop-color="#ffb84d" stop-opacity="0"/></radialGradient>
      <radialGradient id="g-disponible" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#f06a64"/><stop offset=".55" stop-color="#c0303a"/><stop offset="1" stop-color="#7d1520"/></radialGradient>
      <radialGradient id="g-pendiente" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fffbd1"/><stop offset=".5" stop-color="#f6e05a"/><stop offset="1" stop-color="#c7a81a"/></radialGradient>
      <radialGradient id="g-apadrinado" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#b4f5c4"/><stop offset=".5" stop-color="#36b56c"/><stop offset="1" stop-color="#11633a"/></radialGradient>
      <radialGradient id="g-recibido" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6d0"/><stop offset=".3" stop-color="#ffc93c"/><stop offset=".7" stop-color="#e08f0b"/><stop offset="1" stop-color="#8a4f02"/></radialGradient>
      <radialGradient id="g-halo"><stop offset=".55" stop-color="#ffe9a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a8" stop-opacity="0"/></radialGradient>
      <filter id="acuarelaArbol" x="-4%" y="-4%" width="108%" height="108%">
        <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="11" result="r"/>
        <feDisplacementMap in="SourceGraphic" in2="r" scale="9" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>
    <ellipse class="aura" cx="${cx}" cy="${(APEX + bottomY) / 2}" rx="${VBW * 0.52}" ry="${(bottomY - APEX) * 0.62}" fill="url(#aura)"/>
    <ellipse cx="${cx}" cy="${bottomY + 82}" rx="${VBW * 0.47}" ry="44" fill="#f3efe6" opacity=".92"/>
    <rect x="${cx - 34}" y="${bottomY - 20}" width="68" height="70" rx="6" fill="#5a3b2a"/><rect x="${cx - 34}" y="${bottomY - 20}" width="22" height="70" fill="#000" opacity=".18"/>
    <g filter="url(#acuarelaArbol)">${cuerpo}</g>
    <g class="guirnaldas">${guirnaldas}</g>
    <g class="lucecitas"></g>
    <g class="estrella" transform="translate(${cx} ${APEX - 8})">
      <circle class="estrella-halo" r="70" fill="url(#aura)"/>
      <g class="rayos">${Array.from({ length: 8 }, (_, i) => `<rect x="-2" y="-64" width="4" height="30" rx="2" transform="rotate(${i * 45})"/>`).join('')}</g>
      <path d="M0 -36 L10 -11 L37 -11 L15 5 L23 32 L0 16 L-23 32 L-15 5 L-37 -11 L-10 -11Z" fill="#ffd45c" stroke="#fff2b8" stroke-width="3" stroke-linejoin="round"/>
    </g>
    <g class="regalos">${regalos}</g>
    <g class="esferas">${esferas}</g>`;

    // Lucecitas a lo largo de las guirnaldas
    const grupo = svg.querySelector('.lucecitas');
    let html = '';
    svg.querySelectorAll('.cordel').forEach((c, j) => {
      const L = c.getTotalLength(), n = 9 + j * 3;
      for (let i = 0; i <= n; i++) {
        const p = c.getPointAtLength((L * i) / n);
        const col = ['#ffd36b', '#ffefb0', '#ffb44d'][(i + j) % 3];
        html += `<circle class="luz" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="${col}" style="animation-delay:${((i * 0.37 + j) % 3).toFixed(2)}s"/>`;
      }
    });
    grupo.innerHTML = html;

    const mapa = new Map();
    svg.querySelectorAll('.esfera').forEach((g) => mapa.set(Number(g.dataset.n), g));
    return { mapa, pos, G };
  }

  /* ------------------------- NIEVE ------------------------- */
  function iniciarNieve(canvas) {
    const ctx = canvas.getContext('2d');
    let W, H, copos = [], dpr = Math.min(window.devicePixelRatio || 1, 2);
    function ajustar() {
      W = canvas.width = innerWidth * dpr; H = canvas.height = innerHeight * dpr;
      canvas.style.width = innerWidth + 'px'; canvas.style.height = innerHeight + 'px';
      const cant = reducido ? 0 : Math.round(Math.min(110, (innerWidth * innerHeight) / 11000));
      copos = Array.from({ length: cant }, () => nuevo(true));
    }
    function nuevo(inicio) {
      const z = Math.random();
      return { x: Math.random() * W, y: inicio ? Math.random() * H : -10, r: (0.8 + z * 2.6) * dpr, v: (0.25 + z * 0.9) * dpr, f: Math.random() * 6.28, a: 0.35 + z * 0.55 };
    }
    function cuadro() {
      ctx.clearRect(0, 0, W, H);
      for (const c of copos) {
        c.f += 0.012; c.y += c.v; c.x += Math.sin(c.f) * 0.35 * dpr;
        if (c.y > H + 10) Object.assign(c, nuevo(false));
        ctx.globalAlpha = c.a; ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill();
      }
      if (copos.length && !document.hidden) requestAnimationFrame(cuadro);
    }
    ajustar();
    addEventListener('resize', () => { const n = copos.length; ajustar(); if (!n) cuadro(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) cuadro(); });
    cuadro();
  }

  /* ------------------------- DESTELLOS ------------------------- */
  function crearDestellos(canvas) {
    const ctx = canvas.getContext('2d');
    let parts = [], activo = false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    function ajustar() { const r = canvas.getBoundingClientRect(); canvas.width = r.width * dpr; canvas.height = r.height * dpr; }
    function cuadro() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      parts = parts.filter((p) => p.vida > 0);
      for (const p of parts) {
        p.vida -= 1; p.x += p.vx; p.y += p.vy; p.vy += 0.02 * dpr; p.vx *= 0.985;
        const a = Math.min(1, p.vida / 40);
        ctx.globalAlpha = a; ctx.fillStyle = p.c;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot += 0.05);
        ctx.beginPath();
        for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.moveTo(0, 0); ctx.quadraticCurveTo(p.s * 0.18, p.s * 0.18, 0, p.s); }
        ctx.fill(); ctx.restore();
      }
      if (parts.length) requestAnimationFrame(cuadro); else { activo = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
    }
    return function lanzar(puntos, cantidad = 70) {
      if (reducido) return;
      ajustar();
      const cols = ['#ffe28a', '#fff6d0', '#ffc44d', '#f6a6a0', '#bff0c8'];
      for (const [cx, cy] of puntos) {
        for (let i = 0; i < cantidad; i++) {
          const ang = Math.random() * 6.283, vel = (1 + Math.random() * 4.5) * dpr;
          parts.push({ x: cx * dpr, y: cy * dpr, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - 1.2 * dpr, vida: 60 + Math.random() * 70, s: (5 + Math.random() * 9) * dpr, c: cols[i % cols.length], rot: Math.random() * 6 });
        }
      }
      if (!activo) { activo = true; requestAnimationFrame(cuadro); }
    };
  }

  window.Escena = { pintarPaisaje, crearArbol, iniciarNieve, crearDestellos, reducido };
})();
