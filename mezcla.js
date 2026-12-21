// Paleta, mezcla y lienzo al estilo de mix.html. Cargar después del script principal y antes de practica.js.
// Para volver al lienzo anterior basta con quitar su <script> de index.html.
(() => {
  const W = 200, HH = 200, N = W * HH, UP = 2, R = 14, CH = 6;

  /* ---- Paleta: mismos 9 colores y mismo orden ---- */
  const HEX = { ochre: '#e3a62a', teal: '#16bfa3', pink: '#d91f7a', violet: '#5a2fc8', white: '#f6f3ee',
                yellow: '#ffda00', blue: '#1d4ec6', black: '#2a2a30', red: '#dc2a1e' };
  const order = Object.keys(HEX);
  PAINTS.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  for (const p of PAINTS) p.rgb = [1, 3, 5].map((i) => parseInt(HEX[p.id].slice(i, i + 2), 16));

  /* ---- Mezcla: 82 % media geométrica (sustractiva) + 18 % media lineal ----
     Cada color se guarda como 6 valores (3 logaritmos + 3 lineales), que se pueden promediar. */
  const feats = (rgb) => [...rgb.map((v) => Math.log(Math.max(v / 255, 0.02))), ...rgb.map((v) => v / 255)];
  const unit = (f, c) => 0.82 * Math.exp(f[c]) + 0.18 * f[c + 3];
  const blend = (f) => [0, 1, 2].map((c) => Math.round(255 * unit(f, c)));
  function recipeFeats(am) {
    const f = [0, 0, 0, 0, 0, 0]; let total = 0;
    for (const p of PAINTS) {
      const n = am?.[p.id] || 0;
      if (n > 0) { total += n; feats(p.rgb).forEach((v, c) => (f[c] += v * n)); }
    }
    return total ? f.map((v) => v / total) : null;
  }
  mix = (am) => { const f = recipeFeats(am); return f && blend(f); };

  /* ---- Lienzo ---- */
  let lit, tmp;
  initBoard = () => {
    if (AL) return;
    AL = new Float32Array(N); P = new Float32Array(N * CH); H = new Float32Array(N); T = new Float32Array(N);
    RG = new Float32Array(N); VIS = new Int32Array(N); Q = new Int32Array(N);
    lit = new Float32Array(N * 3); tmp = new Float32Array(CH);
    cv = $('board'); cv.width = W * UP; cv.height = HH * UP; ctx = cv.getContext('2d'); img = ctx.createImageData(W * UP, HH * UP);
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * HH }; };
    cv.addEventListener('pointerdown', (e) => { if (!playing || submitted) return; cv.setPointerCapture(e.pointerId); lastPt = pos(e); needSnap = true; moveSpat(lastPt); });
    cv.addEventListener('pointermove', (e) => {
      const q = pos(e); moveSpat(q);
      if (!lastPt || !playing || submitted) return;
      const n = Math.max(1, Math.ceil(Math.hypot(q.x - lastPt.x, q.y - lastPt.y) / 5));
      if (needSnap) { pushHist(null); needSnap = false; }
      const dx = (q.x - lastPt.x) / n, dy = (q.y - lastPt.y) / n;
      for (let k = 0; k < n; k++) stir(lastPt.x + dx * k, lastPt.y + dy * k, lastPt.x + dx * (k + 1), lastPt.y + dy * (k + 1));
      lastPt = q; dirty = true;
      if (Date.now() - lastDraft > 800) { lastDraft = Date.now(); act({ type: 'draft', amounts, mixq: getMixq() }); }
    });
    const up = () => { if (lastPt) { lastPt = null; scheduleDraft(); } };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    (function loop() {
      if (dirty) { shade(); ctx.putImageData(img, 0, 0); dirty = false; updateMixBar(); }
      requestAnimationFrame(loop);
    })();
  };
  moveSpat = (q) => {
    const el = $('spat'); el.style.left = q.x / W * 100 + '%'; el.style.top = q.y / HH * 100 + '%';
    if (lastMix) el.style.setProperty('--tip', css(lastMix));
  };

  function relief() { // espesor + vetas, suavizado
    for (let i = 0; i < N; i++) H[i] = AL[i] + RG[i] * Math.min(1, AL[i] * 2) * 0.5;
    for (let n = 0; n < 3; n++) {
      for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { let t = 0; for (let k = -2; k <= 2; k++) t += H[y * W + Math.min(W - 1, Math.max(0, x + k))]; T[y * W + x] = t / 5; }
      for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) { let t = 0; for (let k = -2; k <= 2; k++) t += T[Math.min(HH - 1, Math.max(0, y + k)) * W + x]; H[y * W + x] = t / 5; }
    }
  }
  shade = () => { // papel blanco, pintura con relieve, brillo y sombra suave; se dibuja al doble de resolución
    relief();
    for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = AL[i];
      if (a < 0.003) continue;
      const gx = ((x > 0 ? H[i - 1] : 0) - (x < W - 1 ? H[i + 1] : 0)) * 10, gy = ((y > 0 ? H[i - W] : 0) - (y < HH - 1 ? H[i + W] : 0)) * 10;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = gx * inv, ny = gy * inv;
      const light = Math.min(1.2, Math.max(0.6, 1 + (nx * -0.45 + ny * -0.55 + inv * 0.7 - 0.7)));
      const gloss = Math.pow(Math.max(0, nx * -0.244 + ny * -0.299 + inv * 0.923), 40) * 150;
      for (let c = 0; c < 3; c++) lit[i * 3 + c] = Math.min(255, 255 * (0.82 * Math.exp(P[i * CH + c] / a) + 0.18 * P[i * CH + c + 3] / a) * light + gloss);
    }
    const d = img.data;
    for (let Y = 0; Y < HH * UP; Y++) {
      const v = Math.max(0, (Y + 0.5) / UP - 0.5), y0 = Math.min(HH - 2, v | 0), fy = Math.min(1, v - y0);
      for (let X = 0; X < W * UP; X++) {
        const u = Math.max(0, (X + 0.5) / UP - 0.5), x0 = Math.min(W - 2, u | 0), fx = Math.min(1, u - x0);
        const i = y0 * W + x0, o = (Y * W * UP + X) * 4;
        const q0 = AL[i] * (1 - fx) * (1 - fy), q1 = AL[i + 1] * fx * (1 - fy), q2 = AL[i + W] * (1 - fx) * fy, q3 = AL[i + W + 1] * fx * fy;
        const a = q0 + q1 + q2 + q3;
        const bg = 255 - H[Math.max(0, y0 - 5) * W + Math.max(0, x0 - 4)] * 40;
        const va = Math.min(1, Math.max(0, (a - 0.08) / 0.14));
        for (let c = 0; c < 3; c++) {
          const col = va ? (q0 * lit[i * 3 + c] + q1 * lit[i * 3 + 3 + c] + q2 * lit[(i + W) * 3 + c] + q3 * lit[(i + W) * 3 + 3 + c]) / a : 0;
          d[o + c] = bg * (1 - va) + col * va;
        }
        d[o + 3] = 255;
      }
    }
  };

  pickSpot = () => { // las gotas caen dentro de un óvalo central, buscando hueco junto a la pintura
    const cx0 = W * 0.46, cy0 = HH * 0.46, rx = W * 0.34, ry = HH * 0.4;
    const at = (x, y) => Math.min(1, AL[(y | 0) * W + (x | 0)] || 0);
    let best = [cx0, cy0], bs = 1e9;
    for (let k = 0; k < 80; k++) {
      const ang = Math.random() * 2 * Math.PI, r = Math.sqrt(Math.random()) * 0.85;
      const x = cx0 + Math.cos(ang) * rx * r, y = cy0 + Math.sin(ang) * ry * r;
      let inner = 0, ring = 0;
      for (let j = -12; j <= 12; j += 4) for (let i = -12; i <= 12; i += 4) if (i * i + j * j <= 144) inner += at(x + i, y + j);
      for (let n = 0; n < 8; n++) ring += at(x + Math.cos(n * Math.PI / 4) * 20, y + Math.sin(n * Math.PI / 4) * 20);
      const sc = (inner > 0.4 ? 6 + inner : 0) - Math.min(ring, 3) * 0.7 + r + Math.random() * 0.4;
      if (sc < bs) { bs = sc; best = [x, y]; }
    }
    return best;
  };

  dropPaint = (p) => { // pegote redondeado, de borde algo irregular y con un hoyuelo
    const f = feats(p.rgb), [cx, cy] = pickSpot(), ph = Math.random() * 6.28, E = R + 2;
    for (let y = Math.max(0, Math.floor(cy - E)); y <= Math.min(HH - 1, Math.ceil(cy + E)); y++)
      for (let x = Math.max(0, Math.floor(cx - E)); x <= Math.min(W - 1, Math.ceil(cx + E)); x++) {
        const d = Math.hypot(x - cx, y - cy), rr = R * (1 + 0.05 * Math.sin(Math.atan2(y - cy, x - cx) * 3 + ph));
        if (d > rr) continue;
        const i = y * W + x, k = (AL[i] < 0.05 ? 1 : 0.7) * Math.min(1, (rr - d) / 2.5);
        AL[i] += (1 - AL[i]) * k;
        for (let c = 0; c < CH; c++) P[i * CH + c] += (f[c] - P[i * CH + c]) * k;
        RG[i] = -0.45 * Math.exp(-(((d / rr - 0.1) / 0.3) ** 2));
      }
  };

  stir = (x0, y0, x1, y1) => { // la espátula arrastra la pintura y la mezcla
    const dx = x1 - x0, dy = y1 - y0;
    if (!dx && !dy) return;
    const xa = Math.max(0, Math.floor(x1 - R)), xb = Math.min(W - 1, Math.ceil(x1 + R)), ya = Math.max(0, Math.floor(y1 - R)), yb = Math.min(HH - 1, Math.ceil(y1 + R));
    let sa = 0, seed = -1, bd = 1e9; const sum = [0, 0, 0, 0, 0, 0];
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const d = Math.hypot(x - x1, y - y1), i = y * W + x;
      if (d > R || AL[i] <= 0.05) continue;
      sa += AL[i]; for (let c = 0; c < CH; c++) sum[c] += P[i * CH + c];
      if (d < bd) { bd = d; seed = i; }
    }
    if (!sa) return;
    const ml = sum.map((v) => v / sa), len = Math.hypot(dx, dy);
    lastMix = blend(ml);
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const d = Math.hypot(x - x1, y - y1); if (d > R) continue;
      const f = 1 - d / R * 0.5, i = y * W + x;
      if (AL[i] > 0.05) RG[i] = Math.max(-0.3, Math.min(0.3, RG[i] * 0.9 + 0.1 * Math.sin((x * -dy + y * dx) / len * 0.9) * f));
      const sx = Math.min(W - 1, Math.max(0, Math.round(x - dx * 1.2))), sy = Math.min(HH - 1, Math.max(0, Math.round(y - dy * 1.2))), j = sy * W + sx;
      if (AL[j] > 0.05) {
        const k = 0.6 * f, ta = Math.min(1, AL[j]) * 0.97, aj = AL[j], grow = ta > AL[i];
        for (let c = 0; c < CH; c++) tmp[c] = P[j * CH + c] / aj;
        if (grow) AL[i] += (ta - AL[i]) * k;
        for (let c = 0; c < CH; c++) P[i * CH + c] += (tmp[c] * (grow ? ta : AL[i]) - P[i * CH + c]) * k * (grow ? 1 : 0.5);
      }
      if (AL[i] > 0.05) for (let c = 0; c < CH; c++) P[i * CH + c] += (ml[c] * AL[i] - P[i * CH + c]) * 0.4 * f;
    }
    if (seed < 0) return;
    // todo el charco conectado con la espátula se va uniformando
    VIS_STAMP++; let head = 0, tail = 0, mass = 0; const tp = [0, 0, 0, 0, 0, 0];
    const push = (i) => { if (VIS[i] !== VIS_STAMP && AL[i] > 0.05) { VIS[i] = VIS_STAMP; Q[tail++] = i; } };
    Q[tail++] = seed; VIS[seed] = VIS_STAMP;
    while (head < tail) {
      const i = Q[head++], x = i % W; mass += AL[i];
      for (let c = 0; c < CH; c++) tp[c] += P[i * CH + c];
      if (x > 0) push(i - 1);
      if (x < W - 1) push(i + 1);
      if (i >= W) push(i - W);
      if (i < N - W) push(i + W);
    }
    let tot = 0; for (let i = 0; i < N; i++) if (AL[i] > 0.05) tot++;
    const rm = recipeFeats(amounts), ratio = Math.min(1, tail / Math.max(1, tot));
    const g = tp.map((v, c) => { const own = v / mass; return rm ? own + (rm[c] - own) * ratio : own; });
    for (let k = 0; k < tail; k++) { const i = Q[k]; for (let c = 0; c < CH; c++) P[i * CH + c] += (g[c] * AL[i] - P[i * CH + c]) * 0.06; }
  };

  getMixq = () => { // fracción de pintura que ya tiene el color de la receta
    const f = recipeFeats(amounts);
    if (!f || !AL) return (mixqV = 0);
    const t = [0, 1, 2].map((c) => unit(f, c)); let all = 0, ok = 0;
    for (let i = 0; i < N; i++) {
      const a = AL[i]; if (a < 0.05) continue;
      all += a;
      if (t.every((v, c) => Math.abs(0.82 * Math.exp(P[i * CH + c] / a) + 0.18 * P[i * CH + c + 3] / a - v) < 0.08)) ok += a;
    }
    return (mixqV = all ? ok / all : 0);
  };

  /* ---- Aspecto: lienzo blanco redondeado y espátula con mango de madera ---- */
  const st = document.createElement('style');
  st.textContent = `
    .board { aspect-ratio: 1; overflow: visible; width: min(100%, 52vh); box-shadow: 0 12px 30px rgba(0,0,0,.35), 0 2px 6px rgba(0,0,0,.2); }
    #board { border-radius: 22px; }
    #spat { left: 72%; top: 36%; width: 12%; transform: translate(-50%, -1.3%) rotate(-32deg); transform-origin: 50% 1.3%; z-index: 3; }
    @media (min-width: 1000px) { #screen-play > .board { width: min(100%, 78vh); } }`;
  document.head.append(st);
  const k = $('spat');
  k.setAttribute('viewBox', '0 0 40 156');
  k.innerHTML = `<defs>
      <linearGradient id="gm" x1="0" x2="1"><stop offset="0" stop-color="#8b9298"/><stop offset=".45" stop-color="#f7f9fa"/><stop offset="1" stop-color="#767e84"/></linearGradient>
      <linearGradient id="gw" x1="0" x2="1"><stop offset="0" stop-color="#6b3f1d"/><stop offset=".4" stop-color="#c58a50"/><stop offset="1" stop-color="#55301a"/></linearGradient></defs>
    <path d="M20 2C27 3 30 12 29 24L23 58H17L11 24C10 12 13 3 20 2Z" fill="url(#gm)"/>
    <path d="M20 3C26 4 29 11 28.500 20C24 26 22 19 18 24C14 28 11 22 11.500 17C12 9 15 4 20 3Z" style="fill:var(--tip,transparent)"/>
    <rect x="18" y="56" width="4" height="18" fill="url(#gm)"/>
    <rect x="14" y="72" width="12" height="11" rx="2" fill="url(#gm)"/>
    <path d="M15 83H25C24 96 30 118 29 136C28 158 12 158 11 136C10 118 16 96 15 83Z" fill="url(#gw)"/>`;

  /* ---- Botes: pegotes de pintura en relieve, con borde grueso y hoyuelo ---- */
  function dollop(rgb) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data, ph = rgb[0] * 0.07 + rgb[2] * 0.03;
    const edge = (x, y) => S * 0.45 * (1 + 0.018 * Math.sin(3 * Math.atan2(y, x) + ph));
    const height = (x, y) => {
      const t = Math.min(1, Math.hypot(x, y) / edge(x, y));
      return 0.6 * Math.pow(1 - t ** 3, 0.45) - 0.2 * Math.exp(-((t / 0.42) ** 2)) + 0.07 * Math.exp(-((t / 0.12) ** 2));
    };
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      const x = px - S / 2, y = py - S / 2, al = Math.min(1, Math.max(0, edge(x, y) - Math.hypot(x, y)));
      if (!al) continue;
      const gx = (height(x - 1, y) - height(x + 1, y)) * S * 0.27, gy = (height(x, y - 1) - height(x, y + 1)) * S * 0.27;
      const inv = 1 / Math.sqrt(gx * gx + gy * gy + 1), nx = gx * inv, ny = gy * inv;
      const light = Math.min(1.15, Math.max(0.62, 1 + (nx * -0.42 + ny * -0.58 + inv * 0.7 - 0.7) * 0.8));
      const gloss = Math.pow(Math.max(0, nx * -0.23 + ny * -0.31 + inv * 0.92), 30) * 110;
      const o = (py * S + px) * 4;
      for (let k = 0; k < 3; k++) d[o + k] = Math.min(255, rgb[k] * light + gloss);
      d[o + 3] = al * 255;
    }
    g.putImageData(im, 0, 0);
    return c.toDataURL();
  }
  const images = Object.fromEntries(PAINTS.map((p) => [p.id, dollop(p.rgb)]));
  const build0 = buildPaints;
  buildPaints = () => {
    build0();
    document.querySelectorAll('#paints .pbtn').forEach((b, i) => {
      const p = PAINTS[i];
      b.style.background = `url(${images[p.id]}) center / contain no-repeat`;
      b.title = p.name; b.setAttribute('aria-label', p.name);
    });
  };
  const jars = document.createElement('style');
  jars.textContent = `
    #paints { justify-content: center; gap: 12px 14px; max-width: 390px; margin-left: auto; margin-right: auto; }
    #paints .pbtn, #paints .pbtn:hover:not(:disabled) { width: 60px; height: 60px; border: 0; border-radius: 50%; box-shadow: none; filter: drop-shadow(0 4px 3px rgba(0,0,0,.4)); }
    #paints .pbtn.sel { box-shadow: 0 0 0 3px #fff, 0 0 0 6px #1f1b18; transform: translateY(-3px); }
    #paints .pbtn b { right: -6px; bottom: auto; top: -4px; min-width: 20px; line-height: 20px; border-radius: 10px; background: #2b2724; color: #fff; font-weight: 800; }`;
  document.head.append(jars);
})();
