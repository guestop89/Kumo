'use strict';
// Affichage en jeu. Fermé, il montre par-dessus le jeu ce qui est épinglé, et les clics le traversent.
// Ouvert par son raccourci, il se manipule : blocs à déplacer, agrandir, épingler, volume de chacun,
// partages à regarder, discussion, et les commandes du vocal. Le jeu reprend la main en le fermant.
const KumoOverlay = (() => {
  const t = (s) => KumoI18n.t(s);
  const shell = KumoStore.desktop?.shell;
  const store = 'kumo.overlay';
  const between = (v, low, high) => Math.max(low, Math.min(high, v));
  // x et y : part de la place libre, de 0 à 1. Un bloc collé à un bord y reste sur tous les écrans.
  const start = () => ({
    voix: { x: 0, y: 0.24, w: 230, pin: true, op: 1 },
    ecrans: { x: 0, y: 1, w: 330, pin: true, op: 1 },
    cameras: { x: 1, y: 1, w: 210, pin: true, op: 1 },
    discussion: { x: 1, y: 0.45, w: 330, pin: false, op: 0.9 },
  });
  const titles = { voix: ['Vocal', 'AudioLines'], ecrans: ['Partages', 'TvMinimalPlay'], cameras: ['Caméras', 'Video'], discussion: ['Discussion', 'MessageCircle'] };
  const choices = { mode: ['jeux', 'toujours', 'non'], taille: ['grand', 'petit'], noms: ['toujours', 'parle', 'non'], gens: ['tous', 'parle'] };
  let prefs = { mode: KumoDehors.oldMode || 'jeux', taille: 'grand', noms: 'toujours', gens: 'tous', blocs: start() };
  try {
    const saved = JSON.parse(localStorage.getItem(store)) || {};
    for (const k of Object.keys(choices)) if (choices[k].includes(saved[k])) prefs[k] = saved[k];
    for (const [id, b] of Object.entries(prefs.blocs))
      for (const k of Object.keys(b)) if (typeof saved.blocs?.[id]?.[k] === typeof b[k] && !Number.isNaN(b[k])) b[k] = saved.blocs[id][k];
  } catch {
    /* Réglages de départ. */
  }
  function keep(change = {}) {
    prefs = { ...prefs, ...change };
    try {
      localStorage.setItem(store, JSON.stringify(prefs));
    } catch {
      /* Valable pour cette fenêtre. */
    }
    KumoDehors.layer(prefs.mode !== 'non');
  }

  // ---- État
  let game = null, // jeu lancé, d'après le détecteur
    asked = 0,
    front = null, // fenêtre de devant, d'après le bureau
    met = false, // le jeu a déjà été reconnu devant : on peut se fier à son absence
    passive = false,
    active = false,
    opening = false,
    picked = '', // discussion choisie
    card = '', // personne dont le volume est ouvert
    menu = '',
    armed = '';
  const hidden = new Set(); // partages masqués par la personne
  const away = () => (front?.known ? !front.own : document.hidden || !document.hasFocus());
  async function detect() {
    if (Date.now() - asked < 6000) return;
    asked = Date.now();
    const found = (await KumoStore.desktop.game?.(KumoActivity.customGames(), false).catch(() => null)) || null;
    if (found?.title !== game?.title) met = false;
    game = found;
  }
  // Le jeu est-il devant ? Sans réponse sûre du bureau, le jeu lancé suffit.
  function inGame() {
    if (front?.known) {
      if (front.game) met = true;
      return front.game || (!front.own && !met && !!game);
    }
    return !!game && !met;
  }
  const wanted = () => !!shell && !!data && !active && prefs.mode !== 'non' && !!Voice.room && away() && (prefs.mode === 'toujours' || inGame());

  // ---- Fenêtres
  const css = `.fond{position:fixed;inset:0;background:#050817b0}
    .bloc{position:absolute;display:flex;flex-direction:column;min-width:0;max-width:96vw}
    .bloc>.corps{opacity:var(--op,1)}
    svg{display:block;flex:none}button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}button:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid #8fb4ff;outline-offset:2px}
    .tete{display:none}
    .gens{display:grid;gap:6px;justify-items:start}
    .un{display:flex;align-items:center;gap:9px;max-width:100%;padding:4px 13px 4px 4px;border-radius:26px;background:#0b1024c4;text-align:left}
    .un.seul{padding:4px}.un .face{transition:box-shadow .12s}.un.parle .face{box-shadow:0 0 0 2.5px #2fdc92}.un:not(.parle){color:#d5dcf5}
    .un b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:650}.un .muet{color:#ff8d9b}.un .live{font-size:10px;font-weight:800;padding:1px 6px;border-radius:6px;background:#d92f5b;color:#fff;letter-spacing:.3px}
    .droite .gens{justify-items:end}.droite .un{flex-direction:row-reverse;padding:4px 4px 4px 13px}.droite .un.seul{padding:4px}
    .videos{display:grid;gap:8px}
    figure{position:relative;aspect-ratio:16/9;border-radius:11px;overflow:hidden;background:#05070f}
    figure video{width:100%;height:100%;object-fit:contain;display:block}.cam video{object-fit:cover}
    figcaption{position:absolute;left:7px;bottom:6px;max-width:calc(100% - 14px);padding:2px 9px;border-radius:9px;background:#000b;font-size:12px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    figure .oeil,figure .son{display:none}.ouvert figure .son:not([hidden]){display:block;position:absolute;right:9px;bottom:9px;width:84px;accent-color:#8fb4ff}
    .fil{display:flex;flex-direction:column;gap:5px;justify-content:flex-end}
    .mot{padding:6px 11px;border-radius:12px;background:#0b1024d0;overflow-wrap:anywhere;line-height:1.35}.mot b{margin-right:6px}
    .ouvert .bloc{border-radius:15px;background:#131b36;border:1px solid #33416f;box-shadow:0 12px 34px #0009;overflow:hidden}
    .ouvert .bloc>.corps{padding:11px;max-height:56vh;overflow:auto;scrollbar-width:thin;scrollbar-color:#46568c transparent}
    .ouvert .tete{display:flex;align-items:center;gap:4px;padding:6px 6px 6px 12px;background:#1a2447;cursor:grab;touch-action:none}.ouvert .tete:active{cursor:grabbing}
    .tete strong{flex:1;min-width:0;display:flex;align-items:center;gap:8px;font-weight:700;overflow:hidden;white-space:nowrap}
    .tete input[type=range]{width:64px;accent-color:#8fb4ff;cursor:pointer}
    .pt{display:grid;place-items:center;width:30px;height:30px;border-radius:9px;color:#aebbe6}.pt:hover{background:#ffffff18;color:#fff}.pt[aria-pressed=true]{background:#3f6df2;color:#fff}
    .coin{display:none}.ouvert .coin{display:block;position:absolute;right:0;bottom:0;width:20px;height:20px;cursor:nwse-resize;touch-action:none;background:linear-gradient(135deg,transparent 55%,#6c7fbd 55% 62%,transparent 62% 74%,#6c7fbd 74% 81%,transparent 81%)}
    .ouvert .gens{justify-items:stretch;grid-template-columns:minmax(0,1fr)}.ouvert .un{background:none;border-radius:11px;padding:5px 8px 5px 5px;width:100%;flex-direction:row;cursor:pointer}.ouvert .un:hover,.ouvert .un[aria-expanded=true]{background:#ffffff12}.ouvert .un b{flex:1}
    .reglage{display:flex;align-items:center;gap:10px;padding:4px 10px 9px 10px;color:#c3cdee;font-size:13px}.reglage input{flex:1;min-width:0;accent-color:#8fb4ff}.reglage output{width:44px;text-align:right;font-variant-numeric:tabular-nums}
    .ouvert figure .oeil{display:grid;position:absolute;top:6px;right:6px;background:#000a;color:#fff}
    .voir{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;border-radius:11px;background:#212d56;text-align:left}.voir:hover{background:#2a3970}.voir span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.voir em{font-style:normal;font-weight:700;color:#9fbcff}
    .vide{color:#aebbe6;padding:4px 2px}
    .ouvert .fil{height:210px;overflow:auto;justify-content:flex-start;scrollbar-width:thin;scrollbar-color:#46568c transparent}.ferme .mot{width:fit-content;max-width:100%}.ferme .droite .mot{align-self:flex-end}.ouvert .mot{background:none;padding:2px 4px}
    .choix{width:100%;margin-bottom:9px;padding:8px 10px;border-radius:10px;border:1px solid #3a4a80;background:#0e1530;color:inherit;font:inherit}
    .ecrire{display:flex;gap:7px;margin-top:9px}.ecrire input{flex:1;min-width:0;padding:9px 12px;border-radius:11px;border:1px solid #3a4a80;background:#0e1530;color:inherit;font:inherit;user-select:text}
    .ecrire button,.plein{display:grid;place-items:center;padding:0 14px;border-radius:11px;background:#3f6df2;color:#fff;font-weight:700}.ecrire button:hover,.plein:hover{background:#5680ff}
    .barre{z-index:5;position:fixed;top:18px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;max-width:94vw;padding:7px 9px 7px 16px;border-radius:18px;background:#131b36;border:1px solid #33416f;box-shadow:0 12px 34px #0009}
    .barre .ou{display:grid;min-width:0;max-width:230px;margin-right:8px;line-height:1.25}.barre .ou strong,.barre .ou small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.barre .ou small{color:#aebbe6}
    .gros{display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:#212d56}.gros:hover{background:#2e3e78}.gros[aria-pressed=true]{background:#3f6df2}.gros.coupe{background:#792447;color:#ffdeea}.gros.rouge{background:#bc264a}.gros.rouge:hover{background:#d8345c}
    .trait{width:1px;height:26px;background:#33416f;margin:0 3px}
    .carte{z-index:5;position:fixed;top:86px;left:50%;transform:translateX(-50%);width:min(380px,92vw);max-height:70vh;overflow:auto;padding:14px;border-radius:16px;background:#131b36;border:1px solid #33416f;box-shadow:0 12px 34px #0009}
    .carte h2{font-size:15px;margin-bottom:10px}.carte label{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 0}.carte select{padding:7px 9px;border-radius:9px;border:1px solid #3a4a80;background:#0e1530;color:inherit;font:inherit;max-width:190px}.carte .plein{width:100%;height:38px;margin-top:9px}
    .salon{display:flex;align-items:center;gap:10px;width:100%;padding:9px 11px;border-radius:11px;text-align:left}.salon:hover{background:#ffffff12}.salon span{flex:1;min-width:0}.salon small{display:block;color:#aebbe6}
    .aide{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);padding:7px 15px;border-radius:13px;background:#131b36;color:#c3cdee;font-size:13px}
    .aide kbd{font:inherit;font-weight:700;color:#fff}
    @keyframes ouvre{from{opacity:0;transform:scale(.97)}}.ouvert .bloc{animation:ouvre .16s ease-out}.fond{animation:clair .14s ease-out}@keyframes clair{from{opacity:0}}
    @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
  function surface(on) {
    const w = KumoDehors.pane(on ? 'kumo-jeu-actif' : 'kumo-jeu', css);
    if (!w) return null;
    if (!w.kumoReady) {
      w.kumoReady = true;
      w.document.body.className = on ? 'ouvert' : 'ferme';
      if (on) listen(w);
    }
    return w;
  }
  // Ne réécrit un morceau que s'il a changé : les vidéos et la saisie ne sont jamais interrompues.
  function put(el, html) {
    if (el.kumoHtml === html) return false;
    el.kumoHtml = html;
    el.innerHTML = html;
    return true;
  }
  function block(doc, id) {
    let el = doc.querySelector(`[data-bloc=${id}]`);
    if (!el) {
      el = doc.createElement('section');
      el.className = 'bloc';
      el.dataset.bloc = id;
      el.innerHTML = '<header class="tete"></header><div class="corps"></div><i class="coin"></i>';
      doc.body.append(el);
    }
    const b = prefs.blocs[id];
    el.style.cssText = `left:${b.x * 100}%;top:${b.y * 100}%;translate:${-b.x * 100}% ${-b.y * 100}%;width:${b.w}px;--op:${b.op};${doc.body.className === 'ouvert' ? '' : 'padding:14px;box-sizing:content-box;'}`;
    el.classList.toggle('droite', b.x > 0.6);
    return el;
  }
  const head = (id) =>
    `<strong>${icon(titles[id][1], 17)}${esc(t(titles[id][0]))}</strong><input type="range" min="30" max="100" value="${Math.round(prefs.blocs[id].op * 100)}" data-op="${id}" aria-label="${esc(t('Transparence'))}" title="${esc(t('Transparence'))}"><button type="button" class="pt" data-pin="${id}" aria-pressed="${prefs.blocs[id].pin}" title="${esc(t(prefs.blocs[id].pin ? 'Ne plus montrer en jeu' : 'Garder en jeu'))}" aria-label="${esc(t('Garder en jeu'))}">${icon('Pin', 16)}</button>`;

  // ---- Contenu des blocs
  function crowd() {
    const room = KumoRoom.details(Voice.room);
    return room ? KumoRoom.participants(room) : [];
  }
  function people(doc, el, open) {
    let list = crowd().slice(0, open ? 30 : 14);
    if (!open && prefs.gens === 'parle') list = list.filter((p) => p.speaking);
    const body = el.querySelector('.corps'),
      size = prefs.taille === 'petit' ? 24 : 34;
    const key = JSON.stringify([open, size, prefs.noms, card, list.map((p) => [p.user, p.muted, p.deaf, !!p.streaming, p.member.name, p.member.color, p.member.photo?.length])]);
    if (body.kumoKey !== key) {
      body.kumoKey = key;
      const box = doc.createElement('div');
      box.className = 'gens';
      for (const p of list) {
        const line = doc.createElement(open ? 'button' : 'div');
        line.className = 'un';
        line.dataset.user = p.user;
        line.append(KumoDehors.portrait(doc, p.member, size));
        const name = doc.createElement('b');
        name.textContent = p.member.name;
        line.append(name);
        if (p.muted || p.deaf) line.insertAdjacentHTML('beforeend', `<span class="muet">${icon(p.deaf ? 'HeadphoneOff' : 'MicOff', 15)}</span>`);
        if (p.streaming) line.insertAdjacentHTML('beforeend', '<span class="live">LIVE</span>');
        box.append(line);
        if (open && p.user !== who) {
          line.type = 'button';
          line.setAttribute('aria-expanded', card === String(p.user));
          if (card === String(p.user))
            box.insertAdjacentHTML('beforeend', `<div class="reglage">${icon('Volume2', 16)}<input type="range" min="0" max="200" step="5" value="${Voice.level(p.user)}" data-vol="${p.user}" aria-label="${esc(t('Volume de ce membre pour moi'))}"><output>${Voice.level(p.user)} %</output></div>`);
        }
      }
      if (open && !list.length) box.innerHTML = `<p class="vide">${esc(t('Tu n’es pas en vocal.'))}</p>`;
      body.replaceChildren(box);
    }
    for (const p of list) {
      const line = body.querySelector(`[data-user="${p.user}"]`);
      line?.classList.toggle('parle', !!p.speaking);
      const name = line?.querySelector('b'),
        off = !open && (prefs.noms === 'non' || (prefs.noms === 'parle' && !p.speaking));
      if (name) name.hidden = off;
      line?.classList.toggle('seul', off && !p.muted && !p.deaf && !p.streaming);
    }
    return list.length;
  }
  function videos(doc, el, open, feeds, camera) {
    const body = el.querySelector('.corps');
    let box = body.querySelector('.videos');
    if (!box) {
      box = doc.createElement('div');
      box.className = 'videos';
      const more = doc.createElement('div');
      more.className = 'videos autres';
      more.style.marginTop = '8px';
      body.replaceChildren(box, more);
    }
    box.style.gridTemplateColumns = `repeat(${camera && feeds.length > 1 ? 2 : 1},minmax(0,1fr))`;
    for (const f of [...box.children])
      if (!feeds.some((s) => String(s.user) === f.dataset.key)) {
        f.querySelector('video').srcObject = null;
        f.remove();
      }
    for (const s of feeds) {
      let f = [...box.children].find((x) => x.dataset.key === String(s.user));
      if (!f) {
        f = doc.createElement('figure');
        f.dataset.key = s.user;
        if (camera) f.className = 'cam';
        f.innerHTML = `<video muted autoplay playsinline></video><figcaption></figcaption>${camera ? '' : `<button type="button" class="pt oeil" data-cache="${s.user}" title="${esc(t('Masquer'))}" aria-label="${esc(t('Masquer'))}">${icon('X', 16)}</button><input type="range" class="son" min="0" max="100" value="${Voice.soundLevel(s.user)}" data-son="${s.user}" title="${esc(t('Son du partage'))}" aria-label="${esc(t('Son du partage'))}">`}`;
        f.querySelector('video').muted = true;
        f.querySelector('figcaption').textContent = person(s.user)?.name || '';
        box.append(f);
      }
      const loud = f.querySelector('.son');
      if (loud) loud.hidden = !s.sound;
      const video = f.querySelector('video');
      if (video.srcObject?.getVideoTracks()[0] !== s.track) {
        video.srcObject = new MediaStream([s.track]);
        video.play().catch(() => {});
      }
    }
    return body.querySelector('.autres');
  }
  const live = () => crowd().filter((p) => p.streaming && p.user !== who);
  const shown = () => live().filter((p) => !hidden.has(p.user));
  const label = (m) => KumoMessages.plain(m.text) || m.image?.name || KumoMedias.label(m) || '…';
  function rooms() {
    const talk = KumoRoom.details(Voice.room);
    const list = [];
    if (talk?.friend) list.push([talk.id, talk.friend.name]);
    for (const c of talk?.s?.channels || []) if (c.group !== 2) list.push([c.id, nameOf(c)]);
    const last = (p) => indexView().byChannel.get(dm(who, p.id))?.at(-1)?.time || 0;
    for (const p of allDms().sort((a, b) => last(b) - last(a)).slice(0, 15)) if (p.id !== talk?.friend?.id) list.push([dm(who, p.id), p.name]);
    return list;
  }
  function talk(doc, el, open) {
    const list = rooms();
    if (!list.some(([id]) => id === picked)) picked = list[0]?.[0] || '';
    const body = el.querySelector('.corps');
    if (!body.firstChild) body.innerHTML = '<div class="haut"></div><div class="fil"></div><div class="bas"></div>';
    const [top, lines, foot] = body.children;
    if (open) {
      put(top, `<select class="choix" data-salon aria-label="${esc(t('Discussion'))}">${list.map(([id, name]) => `<option value="${esc(id)}" ${id === picked ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>`);
      put(foot, `<form class="ecrire"><input type="text" maxlength="2000" autocomplete="off" placeholder="${esc(t('Écrire un message'))}" aria-label="${esc(t('Écrire un message'))}"><button type="submit" aria-label="${esc(t('Envoyer'))}">${icon('Send', 17)}</button></form>`);
    }
    const all = [...(indexView().byChannel.get(picked) || []), ...outbox.filter((m) => m.channel === picked)].filter((m) => !m.locked).slice(open ? -40 : -5);
    // En jeu, seuls les messages des dernières minutes restent affichés.
    const fresh = open ? all : all.filter((m) => Date.now() - m.time < 180000);
    const low = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 40;
    if (put(lines, fresh.map((m) => `<p class="mot"><b style="color:${esc(person(m.author)?.color || '#8fb4ff')}">${esc(person(m.author)?.name || '?')}</b>${esc(label(m).slice(0, 300))}</p>`).join('')) && (low || !open)) lines.scrollTop = lines.scrollHeight;
    return fresh.length;
  }

  // ---- Dessin
  function subscribe() {
    Voice.look(shown().map((p) => p.user).slice(0, 4), 'jeu');
    Voice.showCameras(true, 'jeu');
  }
  function unsubscribe() {
    Voice.look([], 'jeu');
    Voice.showCameras(false, 'jeu');
  }
  function paint(w, open) {
    const doc = w.document;
    const screens = Voice.streams().filter((s) => !s.own && !hidden.has(s.user)),
      cams = Voice.cameras().filter((s) => !s.own || open);
    for (const id of Object.keys(prefs.blocs)) {
      // Sous Linux, l'affichage se voit dans un partage d'écran : la discussion n'y passe pas.
      if (!open && (!prefs.blocs[id].pin || (id === 'discussion' && Voice.streaming))) {
        doc.querySelector(`[data-bloc=${id}]`)?.remove();
        continue;
      }
      const el = block(doc, id);
      if (open) put(el.querySelector('.tete'), head(id));
      let full;
      if (id === 'voix') full = people(doc, el, open);
      if (id === 'discussion') full = talk(doc, el, open);
      if (id === 'ecrans') {
        const more = videos(doc, el, open, screens, false),
          waiting = open ? live().filter((p) => !screens.some((s) => s.user === p.user)) : [];
        put(more, waiting.map((p) => `<button type="button" class="voir" data-voir="${p.user}">${icon('TvMinimalPlay', 17)}<span>${esc(p.member.name)}</span><em>${esc(t(hidden.has(p.user) ? 'Regarder' : 'Connexion…'))}</em></button>`).join('') || (open && !screens.length ? `<p class="vide">${esc(t('Personne ne partage son écran.'))}</p>` : ''));
        full = screens.length;
      }
      if (id === 'cameras') {
        const more = videos(doc, el, open, cams, true);
        put(more, open && !cams.length ? `<p class="vide">${esc(t('Aucune caméra allumée.'))}</p>` : '');
        full = cams.length;
      }
      el.hidden = !open && !full;
      el.style.display = el.hidden ? 'none' : '';
    }
  }
  // Découpe de la fenêtre sous Linux : juste ce qui est visible, coins arrondis compris.
  function shape(w) {
    const list = [];
    for (const el of w.document.querySelectorAll('.un,figure,.mot')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const round = Math.min(parseFloat(w.getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2, r.width / 2),
        steps = Math.ceil(round / 2);
      for (let i = 0; i < steps; i++) {
        const y = (i * round) / steps,
          side = round - Math.sqrt(Math.max(0, round * round - (round - y) ** 2));
        for (const top of [r.top + y, r.bottom - y - round / steps]) list.push([r.left + side, top, r.width - 2 * side, round / steps + 1]);
      }
      list.push([r.left, r.top + round, r.width, r.height - 2 * round]);
    }
    return list.map((r) => r.map(Math.round));
  }
  function show() {
    const w = surface(false);
    if (!w) return;
    subscribe();
    paint(w, false);
    const cut = shape(w),
      key = JSON.stringify([cut, front?.x, front?.y]);
    if (!passive || armed !== key) {
      passive = true;
      armed = key;
      shell('petite', { name: 'jeu', on: true, shape: cut });
    }
  }
  function clear(w) {
    if (!w || w.closed) return;
    for (const v of w.document.querySelectorAll('video')) v.srcObject = null;
    w.document.body.replaceChildren();
  }
  function hide() {
    if (!passive) return;
    passive = false;
    armed = '';
    if (!active) unsubscribe();
    shell('petite', { name: 'jeu', on: false });
    clear(KumoDehors.opened('kumo-jeu'));
  }

  // ---- Ouvert : barre de commandes
  function bar(doc) {
    let el = doc.querySelector('.barre');
    if (!el) {
      const veil = doc.createElement('div');
      veil.className = 'fond';
      doc.body.prepend(veil);
      el = doc.createElement('nav');
      el.className = 'barre';
      const note = doc.createElement('div');
      note.className = 'aide';
      const [before, after] = t('{touche} ou Échap pour revenir au jeu').split('{touche}');
      const key = doc.createElement('kbd');
      key.textContent = KumoShortcuts.show(KumoShortcuts.binding('overlay'));
      note.append(before, key, after);
      doc.body.append(el, note);
    }
    const room = KumoRoom.details(Voice.room),
      off = Voice.muted || Voice.deaf;
    const big = (act, glyph, name, cls = '', on = null) => `<button type="button" class="gros ${cls}" data-do="${act}" title="${esc(t(name))}" aria-label="${esc(t(name))}" ${on === null ? '' : `aria-pressed="${on}"`}>${icon(glyph, 20)}</button>`;
    put(
      el,
      `<div class="ou"><strong>${esc(room?.name || 'Kumo')}</strong><small>${esc(game?.title || room?.label || t('Tu n’es pas en vocal.'))}</small></div>` +
        (room
          ? big('mic', off ? 'MicOff' : 'Mic', off ? 'Activer le micro' : 'Couper le micro', off ? 'coupe' : '') +
            big('sound', Voice.deaf ? 'HeadphoneOff' : 'Headphones', Voice.deaf ? 'Activer le son' : 'Couper le son', Voice.deaf ? 'coupe' : '') +
            big('clean', 'AudioWaveform', KumoVoiceQuality.choice.bruit === 'net' ? 'Arrêter la voix nette' : 'Activer la voix nette', '', KumoVoiceQuality.choice.bruit === 'net') +
            big('camera', Voice.filming ? 'Video' : 'VideoOff', Voice.filming ? 'Éteindre la caméra' : 'Allumer la caméra', '', Voice.filming) +
            big('share', 'Monitor', Voice.streaming ? 'Arrêter le partage' : 'Partager ton jeu', '', Voice.streaming) +
            big('leave', 'PhoneOff', 'Quitter le vocal', 'rouge')
          : big('join', 'AudioLines', 'Rejoindre un vocal', '', menu === 'join')) +
        '<i class="trait"></i>' +
        big('options', 'Settings', 'Réglages de l’affichage', '', menu === 'options') +
        big('kumo', 'ExternalLink', 'Ouvrir Kumo') +
        big('close', 'X', 'Revenir au jeu'),
    );
    let box = doc.querySelector('.carte');
    if (!menu) return box?.remove();
    if (!box) {
      box = doc.createElement('div');
      box.className = 'carte';
      doc.body.append(box);
    }
    if (menu === 'join') {
      const list = data.servers.flatMap((s) => s.channels.filter((c) => c.group === 2 && KumoSpacesModel.can(s, who, 'read', c)).map((c) => [c.id, c.name, s.name, KumoCalls.roster(c.id).length])).sort((a, b) => b[3] - a[3]).slice(0, 25);
      put(box, `<h2>${esc(t('Rejoindre un vocal'))}</h2>` + (list.map(([id, name, place, n]) => `<button type="button" class="salon" data-salle="${esc(id)}">${icon('AudioLines', 18)}<span>${esc(name)}<small>${esc(place)}</small></span>${n ? `<b>${n}</b>` : ''}</button>`).join('') || `<p class="vide">${esc(t('Aucun salon vocal.'))}</p>`));
    } else put(box, `<h2>${esc(t('Réglages de l’affichage'))}</h2>` + options('data-regle') + `<button type="button" class="plein" data-do="reset">${esc(t('Remettre les blocs à leur place'))}</button>`);
  }
  const option = {
    taille: ['Taille des photos', { grand: 'Grande', petit: 'Petite' }],
    noms: ['Afficher les noms', { toujours: 'Toujours', parle: 'Quand la personne parle', non: 'Jamais' }],
    gens: ['Afficher les personnes', { tous: 'Toujours', parle: 'Quand la personne parle' }],
  };
  const select = (id, list, attr) => `<select ${attr}="${id}">${Object.entries(list).map(([v, name]) => `<option value="${v}" ${prefs[id] === v ? 'selected' : ''}>${esc(t(name))}</option>`).join('')}</select>`;
  const options = (attr) => Object.entries(option).map(([id, [name, list]]) => `<label>${esc(t(name))}${select(id, list, attr)}</label>`).join('');
  function draw() {
    const w = KumoDehors.opened('kumo-jeu-actif');
    if (!active || !w) return;
    if (Voice.room) subscribe();
    bar(w.document);
    paint(w, true);
  }

  async function open() {
    if (active || opening || !shell || !data || prefs.mode === 'non') return;
    opening = true;
    const w = surface(true);
    if (!w) return void (opening = false);
    active = true;
    menu = card = '';
    hide();
    draw();
    const answer = await shell('petite', { name: 'actif', on: true }).catch(() => null);
    opening = false;
    if (!answer?.shown) return close();
    detect().catch(() => {});
  }
  function close() {
    if (!active) return;
    active = false;
    menu = card = '';
    shell('petite', { name: 'actif', on: false });
    clear(KumoDehors.opened('kumo-jeu-actif'));
    unsubscribe();
    setTimeout(tick, 120);
  }
  const toggle = () => (active ? close() : open());

  // ---- Gestes dans la fenêtre ouverte
  function listen(w) {
    const doc = w.document;
    w.addEventListener('blur', () => setTimeout(() => active && !opening && !doc.hasFocus() && close(), 250));
    doc.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (menu) menu = '';
        else close();
        draw();
      }
    });
    doc.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.bloc');
      const grip = e.target.closest('.coin'),
        handle = e.target.closest('.tete') && !e.target.closest('button,input');
      if (!el || e.button || (!grip && !handle)) return;
      e.preventDefault();
      const b = prefs.blocs[el.dataset.bloc],
        r = el.getBoundingClientRect(),
        x0 = e.clientX,
        y0 = e.clientY,
        w0 = b.w;
      e.target.setPointerCapture(e.pointerId);
      const move = (ev) => {
        if (grip) b.w = Math.round(between(w0 + ev.clientX - x0, 180, Math.min(900, w.innerWidth * 0.8)));
        else {
          const free = [Math.max(1, w.innerWidth - r.width), Math.max(1, w.innerHeight - r.height)];
          b.x = between((r.left + ev.clientX - x0) / free[0], 0, 1);
          b.y = between((r.top + ev.clientY - y0) / free[1], 0, 1);
          // Les bords attirent : un bloc posé tout près s'y colle.
          for (const k of ['x', 'y']) b[k] = b[k] < 0.015 ? 0 : b[k] > 0.985 ? 1 : b[k];
        }
        block(doc, el.dataset.bloc);
      };
      const end = () => {
        e.target.removeEventListener('pointermove', move);
        keep();
      };
      e.target.addEventListener('pointermove', move);
      e.target.addEventListener('lostpointercapture', end, { once: true });
    });
    doc.addEventListener('input', (e) => {
      const { op, vol, son } = e.target.dataset;
      if (son) Voice.setSoundLevel(Number(son), Number(e.target.value));
      if (op) {
        prefs.blocs[op].op = e.target.value / 100;
        block(doc, op);
      }
      if (vol) {
        Voice.setLevel(Number(vol), Number(e.target.value));
        e.target.nextElementSibling.textContent = e.target.value + ' %';
      }
    });
    doc.addEventListener('change', (e) => {
      const d = e.target.dataset;
      if (d.op) keep();
      if (d.regle) keep({ [d.regle]: e.target.value });
      if ('salon' in d) {
        picked = e.target.value;
        doc.querySelector('.fil').kumoHtml = null;
      }
      draw();
    });
    doc.addEventListener('submit', (e) => {
      e.preventDefault();
      const field = e.target.querySelector('input');
      if (sendTo(picked, field.value)) field.value = '';
      draw();
    });
    doc.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (e.target.classList.contains('fond')) return close();
      if (!b) return;
      const d = b.dataset;
      if (d.pin) {
        prefs.blocs[d.pin].pin = !prefs.blocs[d.pin].pin;
        keep();
      }
      if (d.cache) hidden.add(Number(d.cache));
      if (d.voir) hidden.delete(Number(d.voir));
      if (d.user && Number(d.user) !== who) card = card === d.user ? '' : d.user;
      if (d.salle) {
        menu = '';
        Voice.join(d.salle, who);
      }
      const press = (act) => $(`#account [data-act=${act}]`)?.click();
      const act = {
        mic: () => press('mic'),
        sound: () => press('sound'),
        clean: () => KumoVoiceQuality.toggleNet(),
        camera: () => Voice.camera(),
        share: () => (Voice.streaming ? Voice.share() : shell('partager')),
        leave: () => Voice.stop(),
        join: () => (menu = menu === 'join' ? '' : 'join'),
        options: () => (menu = menu === 'options' ? '' : 'options'),
        reset: () => keep({ blocs: start() }),
        kumo: () => {
          close();
          shell('montrer');
        },
        close,
      }[d.do];
      act?.();
      if (!active) return;
      draw();
      setTimeout(draw, 250);
    });
  }

  // ---- Rythme
  let config = '';
  function tick() {
    if (!shell || !data) return;
    if (prefs.mode !== 'non' && (Voice.room || active || game || Date.now() - asked > 20000)) detect().catch(() => {});
    // Le raccourci n'est pris au système que lorsqu'il sert.
    const use = { on: prefs.mode !== 'non' && (!!Voice.room || !!game || active), key: KumoShortcuts.binding('overlay') },
      key = JSON.stringify(use);
    if (key !== config) {
      config = key;
      shell('overlay', use).then((a) => a?.now && seen(a.now), () => {});
      if (!use.on) front = null;
    }
    if (active) return draw();
    if (wanted()) show();
    else hide();
  }
  function seen(now) {
    front = now;
    tick();
  }
  if (shell) {
    setInterval(tick, 1000);
    const soon = () => (active ? draw() : passive && show());
    window.addEventListener('kumo-speaking', soon);
    window.addEventListener('kumo-voice', soon);
    window.addEventListener('focus', () => (active ? 0 : tick()));
    window.addEventListener('blur', () => setTimeout(tick, 200));
  }

  // ---- Réglages dans Kumo
  const setting = (group) =>
    shell
      ? group(
          t('Affichage en jeu'),
          `<label class="st-row"><span class="st-desc"><strong>${esc(t('Afficher par-dessus'))}</strong><small>${esc(t('Le vocal, les partages, les caméras et la discussion, sans quitter ton jeu.'))}</small></span>${select('mode', { jeux: 'Quand un jeu est lancé', toujours: 'Dès que Kumo n’est pas devant', non: 'Jamais' }, 'data-ov')}</label>
          ${Object.entries(option).map(([id, [name, list]]) => `<label class="st-row"><span class="st-desc"><strong>${esc(t(name))}</strong></span>${select(id, list, 'data-ov')}</label>`).join('')}
          <div class="st-row"><span class="st-desc"><strong>${esc(t('L’ouvrir en jeu'))}</strong><small>${esc(t('Déplace les blocs, règle les volumes, réponds aux messages. La touche se change dans Raccourcis.'))}</small></span><kbd>${esc(KumoShortcuts.show(KumoShortcuts.binding('overlay')))}</kbd></div>
          <div class="st-row"><span class="st-desc"><strong>${esc(t('Essayer maintenant'))}</strong></span><button type="button" class="secondary compact" data-ov-try ${prefs.mode === 'non' ? 'disabled' : ''}>${esc(t('Ouvrir'))}</button></div>
          ${KumoBureau.info?.failed?.includes('overlay') ? `<p class="bu-note bu-bad">${esc(t('Un raccourci est déjà pris par un autre logiciel. Choisis-en un autre plus haut.'))}</p>` : ''}
          <p class="bu-note">${esc(t('Mets le jeu en plein écran fenêtré : en plein écran exclusif, aucun logiciel ne peut s’afficher par-dessus.'))}</p>`,
        )
      : '';
  document.addEventListener('change', (e) => {
    const id = e.target.dataset?.ov;
    if (!id) return;
    keep({ [id]: e.target.value });
    const b = document.querySelector('[data-ov-try]');
    if (b) b.disabled = prefs.mode === 'non';
    tick();
  });
  document.addEventListener('click', (e) => e.target.closest?.('[data-ov-try]') && open());
  return { toggle, setting, front: seen, get state() { return { passive, active, game, front, prefs }; } };
})();
