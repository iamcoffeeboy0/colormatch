// Modo práctica: un jugador, sin red. Cargar justo antes de </body>, después del script principal.
(() => {
  let practice = false, round = 0, target = null, timer = null;

  const css2 = document.createElement('style');
  css2.textContent = '#btn-practice{width:100%;margin-top:10px}#btn-exit-practice{display:block;margin:12px auto 0}';
  document.head.append(css2);
  $('btn-play').insertAdjacentHTML('afterend', '<button type="button" id="btn-practice">Practicar solo</button>');
  $('countdown').insertAdjacentHTML('beforebegin', '<button id="btn-exit-practice" hidden>Salir de la práctica</button>');
  const exitResult = document.querySelector('#screen-result > button:last-of-type');

  function ui(on) {
    $('btn-exit-practice').hidden = !on;
    exitResult.textContent = on ? 'Salir de la práctica' : 'Salir de la sala';
  }

  function newRound() {
    clearTimeout(timer); clearInterval(tick);
    round++; target = randomTarget(round);
    const now = Date.now(), start = now + COUNTDOWN_SECONDS * 1000;
    onCountdown({ startsAt: start, endsAt: start + ROUND_SECONDS * 1000, serverNow: now });
    $('opp-status').textContent = 'Práctica, ronda ' + round;
    timer = setTimeout(() => onGo({ target: target.rgb }), COUNTDOWN_SECONDS * 1000);
  }

  function finish(m) { // misma puntuación que en la partida
    const { amounts: am, mixq } = entry(m);
    const color = mix(am);
    const base = Math.round(score(color, target.rgb) * (0.5 + 0.5 * Math.min(1, mixq / 0.9)) * 10) / 10;
    const rem = Math.max(0, Math.min(1, (endsAt - Date.now()) / (ROUND_SECONDS * 1000)));
    const bonus = Math.round(base * 0.05 * rem * 10) / 10;
    const total = Math.min(100, Math.round((base + bonus) * 10) / 10);
    endLocalTimer(); show('result');

    let best = 0; try { best = Number(localStorage.getItem('cm-practice-best')) || 0; } catch {}
    const record = total > best;
    if (record) { best = total; try { localStorage.setItem('cm-practice-best', best); } catch {} }

    $('result-title').textContent = total >= 90 ? '¡Clavado!' : total >= 75 ? '¡Muy cerca!' : total >= 50 ? 'Vas bien' : 'Sigue probando';
    const box = $('result-swatches'); box.replaceChildren();
    for (const [label, rgb, txt] of [['Objetivo: ' + colorName(target.rgb), target.rgb, ''], ['Tu mezcla', color, fmtScore({ score: total, bonus })]]) {
      const d = document.createElement('div'); d.className = 'rc target';
      const h = document.createElement('div'); h.className = 'rh'; h.textContent = label;
      const sw = document.createElement('div'); sw.className = 'rs'; sw.style.background = css(rgb);
      d.append(h, sw);
      if (txt) { const s = document.createElement('strong'); s.textContent = txt; d.append(s); }
      box.append(d);
    }
    $('stage').replaceChildren();
    $('tally').textContent = `Ronda ${round}. Mejor marca: ${best.toFixed(1)} %` + (record ? ' (¡nueva!)' : '');
    $('recipe').textContent = `Receta del objetivo: ${describe(target.recipe)}. Tu mezcla: ${describe(am)}.`;
    $('rematch-status').textContent = '';
    $('btn-rematch').textContent = 'Siguiente ronda'; $('btn-rematch').disabled = false;
  }

  // En práctica, las jugadas se resuelven aquí en vez de enviarse por la red
  const act0 = act;
  act = (m) => { if (!practice) return act0(m); if (m.type === 'submit') finish(m); };

  const back0 = backHome;
  backHome = () => { practice = false; clearTimeout(timer); ui(false); back0(); };

  $('btn-practice').onclick = () => {
    backHome(); // corta cualquier intento de conexión que hubiera
    practice = true; round = 0; ui(true); keepAwake(); newRound();
  };
  $('btn-exit-practice').onclick = () => backHome();

  const play0 = $('btn-play').onclick; // evita que la reconexión automática interrumpa la práctica
  $('btn-play').onclick = (e) => { if (!practice) play0(e); };
  const rematch0 = $('btn-rematch').onclick;
  $('btn-rematch').onclick = (e) => (practice ? newRound() : rematch0(e));
  const leave0 = $('btn-leave').onclick; // salir de la práctica no borra la partida guardada
  $('btn-leave').onclick = (e) => (practice ? backHome() : leave0(e));

  document.addEventListener('visibilitychange', () => { if (practice && document.visibilityState === 'visible') keepAwake(); });

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch((e) => dbg('warn', 'Sin modo offline:', e));
})();