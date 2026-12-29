'use strict';
// Petites réponses au clic : chaque icône a son geste, les boutons principaux lancent des éclats de pixels,
// les listes et interrupteurs rebondissent. Rien ne bloque le clic, et tout se tait sans animations.
const KumoClics = (() => {
  const on = () => typeof KumoThemes !== 'undefined' && KumoThemes.motion();
  const spring = 'cubic-bezier(.2,1.7,.4,1)';
  const turn = (...a) => a.map((r) => ({ transform: `rotate(${r}deg)` }));
  const size = (...a) => a.map((s) => ({ transform: `scale(${s})` }));
  const slide = (...a) => a.map(([x, y, r = 0, o = 1]) => ({ transform: `translate(${x}px,${y}px) rotate(${r}deg)`, opacity: o }));
  const beat = [size(1, 1.35, 0.92, 1.15, 1), 460];
  // Geste, durée, rythme
  const moves = {
    Settings: [turn(0, 120), 520, spring],
    Settings2: [slide([0, 0], [2, 0], [-2, 0], [0, 0]), 320],
    Bell: [turn(0, 22, -18, 12, -7, 0), 620],
    Plus: [turn(0, 180), 420, spring],
    X: [turn(0, 90), 240],
    RotateCw: [turn(0, 360), 620, 'cubic-bezier(.4,0,.2,1)'],
    RefreshCw: [turn(0, 360), 620, 'cubic-bezier(.4,0,.2,1)'],
    Undo2: [turn(0, -40, 0), 360],
    Trash2: [turn(0, -14, 12, -8, 5, 0), 440],
    Send: [slide([0, 0], [9, -9, 6, 0], [-9, 9, 0, 0], [0, 0]), 520],
    SendHorizontal: [slide([0, 0], [14, 0, 0, 0], [-12, 0, 0, 0], [0, 0]), 460],
    Heart: beat,
    Star: [turn(0, 72, 144), 520, spring],
    Sparkles: [size(1, 0.6, 1.3, 1), 480],
    Palette: [turn(0, -24, 16, 0), 480],
    Search: [slide([0, 0], [-3, -2], [3, -1], [0, 0]), 420],
    Phone: [turn(0, -18, 16, -12, 8, 0), 520],
    PhoneOff: [turn(0, 130, 120), 380, spring],
    Mic: beat,
    MicOff: [slide([0, 0], [-3, 0], [3, 0], [-2, 0], [0, 0]), 320],
    Headphones: [slide([0, 0], [0, -5], [0, 1], [0, 0]), 380],
    HeadphoneOff: [slide([0, 0], [-3, 0], [3, 0], [-2, 0], [0, 0]), 320],
    Monitor: [size(1, 1.22, 0.94, 1), 420],
    TvMinimalPlay: [size(1, 1.22, 0.94, 1), 420],
    Music: [turn(0, 14, -12, 8, 0), 560],
    Copy: [slide([0, 0], [3, -3], [0, 0]), 300],
    Pencil: [slide([0, 0], [-2, 2, -10], [3, -1, 8], [0, 0]), 420],
    Smile: [turn(0, -16, 16, -8, 0), 520],
    Paperclip: [turn(0, 26, -10, 0), 420],
    Pin: [slide([0, 0], [0, -6], [0, 2], [0, 0]), 380],
    LockKeyhole: [slide([0, 0], [-2, 0], [2, 0], [0, 0]), 260],
    ArrowLeft: [slide([0, 0], [-6, 0], [0, 0]), 300],
    Volume2: [size(1, 1.2, 1), 320],
    Crown: [slide([0, 0], [0, -6, -10], [0, 0, 6], [0, 0]), 520],
    MessageCircle: [size(1, 1.25, 0.9, 1), 380],
    UserPlus: [size(1, 1.2, 1), 320],
  };
  const other = [size(1, 0.82, 1.1, 1), 300];
  function gesture(host) {
    const mark = host.querySelector('svg[data-i]');
    if (!mark) return;
    const [frames, duration, easing = 'ease-out'] = moves[mark.dataset.i] || other;
    mark.animate(frames, { duration, easing });
  }
  let live = 0;
  // Éclats carrés, posés au-dessus de tout, fenêtres comprises.
  function sparks(x, y, colors, n = 8, far = 34) {
    if (live > 40) return;
    const top = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
    const box = top === document.body ? { left: 0, top: 0 } : top.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const el = document.createElement('i'),
        a = (Math.PI * 2 * i) / n + Math.random() * 0.6,
        d = far * (0.6 + Math.random() * 0.6),
        s = 4 + (i % 3) * 2;
      el.className = 'kc-eclat';
      el.style.cssText = `left:${x - box.left + (top === document.body ? 0 : top.scrollLeft)}px;top:${y - box.top + (top === document.body ? 0 : top.scrollTop)}px;width:${s}px;height:${s}px;background:${colors[i % colors.length]};position:${top === document.body ? 'fixed' : 'absolute'}`;
      top.append(el);
      live++;
      const done = () => {
        el.remove();
        live--;
      };
      const run = el.animate(
        [
          { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
          { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 8}px) scale(1)`, opacity: 1, offset: 0.6 },
          { transform: `translate(${Math.cos(a) * d * 1.1}px,${Math.sin(a) * d + 10}px) scale(.3)`, opacity: 0 },
        ],
        { duration: 420 + Math.random() * 160, easing: 'cubic-bezier(.15,.8,.4,1)' },
      );
      run.onfinish = run.oncancel = done;
    }
  }
  const tone = (el, name, fallback) => getComputedStyle(el).getPropertyValue(name).trim() || fallback;
  document.addEventListener(
    'click',
    (e) => {
      if (!on() || e.defaultPrevented) return;
      const b = e.target.closest?.('button, [role=button], a, summary, label');
      if (!b || b.disabled || b.closest('#jx, .ks-acteur, .mc-player')) return;
      const box = b.getBoundingClientRect();
      if (!box.width) return;
      // Au clavier, l'effet part du milieu du bouton.
      const x = e.clientX || box.left + box.width / 2,
        y = e.clientY || box.top + box.height / 2;
      gesture(b);
      if (b.matches('.primary')) {
        sparks(x, y, [tone(b, '--accent', '#8fb4ff'), '#ffffff', '#ffe08a']);
        b.animate(size(1, 0.95, 1.03, 1), { duration: 300, easing: 'ease-out' });
      } else if (b.matches('.danger')) b.animate(slide([0, 0], [-3, 0], [3, 0], [-2, 0], [0, 0]), { duration: 260 });
      else if (box.width < 320 && box.height < 90 && b.tagName === 'BUTTON') b.animate(size(1, 0.965, 1), { duration: 200, easing: 'ease-out' });
      const face = b.querySelector('.avatar, .face');
      if (face && face.getBoundingClientRect().width > 20) face.animate([{ transform: 'scale(1,1)' }, { transform: 'scale(1.14,.86)' }, { transform: 'scale(.94,1.08)' }, { transform: 'scale(1,1)' }], { duration: 380, easing: 'ease-out' });
    },
    true,
  );
  // Interrupteurs : une petite gerbe à l'allumage seulement. Cartes à choisir : elles sautillent.
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!on() || !el.matches?.('input[type=checkbox], input[type=radio]')) return;
    const card = el.closest('label'),
      box = (el.offsetWidth > 8 ? el : card || el).getBoundingClientRect();
    if (el.type === 'checkbox' && el.checked) sparks(box.right - 10, box.top + box.height / 2, [tone(el, '--mint', '#7fe0a0'), tone(el, '--accent', '#8fb4ff')], 6, 22);
    if (el.type === 'radio' && card) card.animate([{ transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'translateY(1px)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  });
  return { sparks };
})();
