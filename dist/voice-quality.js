'use strict';
// Qualité vocale : appareils, préréglages Voix et Musique, Opus et état de la liaison.
// Ces choix concernent le matériel de cet appareil : ils restent ici, pas sur le serveur.
const KumoVoiceQuality = (() => {
  const KEY = 'kumo.voix';
  const presets = { voix: { rate: 64000, channels: 1 }, studio: { rate: 96000, channels: 1 }, musique: { rate: 128000, channels: 2 } };
  const steps = [128000, 96000, 64000, 40000, 24000];
  const gates = ['auto', 'manuel', 'non'];
  // `clear` : clarté et niveau régulier. `equal` : voix des autres au même niveau. `ptt` : touche pour parler.
  let choice = { preset: 'voix', mic: '', speaker: '', gate: 'auto', threshold: '-48', clear: 'oui', equal: 'oui', ptt: '', bruit: 'net' };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const k of Object.keys(choice)) if (typeof saved[k] === 'string') choice[k] = saved[k].slice(0, 200);
  } catch {}
  if (!Object.hasOwn(presets, choice.preset)) choice.preset = 'voix';
  if (!gates.includes(choice.gate)) choice.gate = 'auto';
  // « net » : réseau de neurones. « leger » : ancien filtre, pour les appareils modestes.
  const noises = ['non', 'leger', 'net'];
  if (!noises.includes(choice.bruit)) choice.bruit = 'net';
  // L'ancienne fenêtre « Réglages du micro » gardait ses propres choix : ils sont repris une fois.
  function adopt(id) {
    const key = 'kumo.voice.device.v1.' + id;
    try {
      const old = JSON.parse(localStorage.getItem(key));
      if (!old) return;
      localStorage.removeItem(key);
      save({
        ...(!choice.mic && typeof old.mic === 'string' ? { mic: old.mic.slice(0, 200) } : {}),
        ...(old.gate === true && Number.isInteger(old.threshold)
          ? { gate: 'manuel', threshold: String(Math.max(-70, Math.min(-20, old.threshold))) }
          : {}),
      });
    } catch {}
  }
  const chain = () => ({ gate: choice.gate, threshold: Math.max(-70, Math.min(-20, Number(choice.threshold) || -48)), clear: choice.clear !== 'non', noise: { non: 0, leger: 2, net: 3 }[choice.bruit] });
  const net = () => choice.bruit === 'net' && !music();
  const preset = () => presets[choice.preset];
  const music = () => choice.preset === 'musique';
  const canPick = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;

  // En musique, les traitements de la voix abîmeraient le son : ils sont coupés.
  function constraints(cfg) {
    return {
      echoCancellation: !music() && cfg.echo,
      // Un seul débruiteur à la fois : celui de Kumo remplace celui du navigateur.
      noiseSuppression: !music() && cfg.noise && (choice.bruit === 'non' || typeof AudioWorkletNode === 'undefined'),
      autoGainControl: !music() && cfg.gain,
      channelCount: { ideal: preset().channels },
      sampleRate: { ideal: 48000 },
      ...(choice.mic ? { deviceId: { exact: choice.mic } } : {}),
    };
  }
  // Un micro débranché ne doit pas empêcher de rejoindre : reprendre celui par défaut.
  async function open(cfg) {
    const get = (audio) => navigator.mediaDevices.getUserMedia({ audio });
    try {
      return await get(constraints(cfg));
    } catch (error) {
      if (!choice.mic || !['OverconstrainedError', 'NotFoundError'].includes(error.name)) throw error;
      const { deviceId: _, ...rest } = constraints(cfg);
      return get(rest);
    }
  }
  // Chaque côté annonce ce qu'il sait recevoir : stéréo, 128 kb/s et correction d'erreurs (FEC).
  // Le débit réel dépend ensuite du préréglage de celui qui parle.
  const wanted = { stereo: 1, 'sprop-stereo': 1, maxaveragebitrate: 128000, useinbandfec: 1 };
  function tune(description) {
    if (!description?.sdp) return description;
    const eol = description.sdp.includes('\r\n') ? '\r\n' : '\n';
    const lines = description.sdp.split(eol);
    for (const pt of lines.map((l) => /^a=rtpmap:(\d+) opus\/48000\/2$/i.exec(l)?.[1]).filter(Boolean)) {
      const at = lines.findIndex((l) => l.startsWith('a=fmtp:' + pt + ' '));
      const values = new Map();
      if (at >= 0)
        for (const part of lines[at].slice(('a=fmtp:' + pt + ' ').length).split(';')) {
          const [k, v] = part.trim().split('=');
          if (k) values.set(k, v);
        }
      for (const [k, v] of Object.entries(wanted)) values.set(k, v);
      const line = 'a=fmtp:' + pt + ' ' + [...values].map(([k, v]) => k + '=' + v).join(';');
      if (at >= 0) lines[at] = line;
      else lines.splice(lines.findIndex((l) => l.startsWith('a=rtpmap:' + pt + ' ')) + 1, 0, line);
    }
    return { type: description.type, sdp: lines.join(eol) };
  }
  // Débit visé pour un membre : préréglage, nombre de participants (chacun reçoit son flux), pertes.
  function target(peers, drop = 0) {
    const share = peers > 6 ? 48000 : peers > 3 ? 96000 : 128000;
    const base = Math.min(preset().rate, share);
    const allowed = steps.filter((r) => r <= base);
    return [base, ...allowed.filter((r) => r < base)][Math.min(drop, allowed.filter((r) => r < base).length)];
  }
  async function limit(peer, count) {
    const { sender } = peer;
    if (!sender?.getParameters) return;
    const rate = target(count, peer.drop || 0);
    try {
      const params = sender.getParameters();
      if (!params.encodings?.length || params.encodings[0].maxBitrate === rate) return;
      params.encodings[0].maxBitrate = rate;
      // La voix passe avant le partage d'écran et les fichiers.
      params.encodings[0].priority = params.encodings[0].networkPriority = 'high';
      await sender.setParameters(params);
    } catch {
      /* Le navigateur garde son propre débit. */
    }
  }
  function speaker(audio) {
    if (canPick && audio.sinkId !== choice.speaker)
      audio.setSinkId(choice.speaker).catch(() => audio.setSinkId('').catch(() => {}));
  }
  const sink = (ctx) => {
    if (ctx?.setSinkId && ctx.sinkId !== choice.speaker) ctx.setSinkId(choice.speaker).catch(() => {});
  };
  const canSink = (ctx) => !choice.speaker || !!ctx.setSinkId;
  // Trois niveaux lisibles. Pertes et délai suivent des seuils usuels pour la voix.
  function grade({ loss = 0, rtt = 0, jitter = 0 }) {
    if (loss > 0.08 || rtt > 0.4 || jitter > 0.06) return 1;
    if (loss > 0.025 || rtt > 0.2 || jitter > 0.03) return 2;
    return 3;
  }
  async function measure(peer) {
    let received = 0,
      lost = 0,
      jitter = 0,
      rtt = 0,
      sentLoss = 0;
    (await peer.pc.getStats()).forEach((r) => {
      if (r.type === 'inbound-rtp' && r.kind === 'audio') {
        received = r.packetsReceived || 0;
        lost = r.packetsLost || 0;
        jitter = r.jitter || 0;
      }
      if (r.type === 'remote-inbound-rtp' && r.kind === 'audio') sentLoss = r.fractionLost || 0;
      if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') rtt = r.currentRoundTripTime || 0;
    });
    const before = peer.counts || { received, lost };
    peer.counts = { received, lost };
    const got = received - before.received,
      gone = Math.max(0, lost - before.lost);
    const loss = got + gone > 20 ? gone / (got + gone) : 0;
    // Réserve de lecture : un peu de délai en plus évite les voix hachées sur un Wi-Fi instable.
    const cushion = loss > 0.05 || jitter > 0.045 ? 160 : loss > 0.015 || jitter > 0.02 ? 80 : null;
    if (cushion || ++peer.steady > 4) {
      const receiver = peer.pc.getReceivers?.().find((r) => r.track?.kind === 'audio');
      if (cushion) peer.steady = 0;
      if (receiver && 'jitterBufferTarget' in receiver && receiver.jitterBufferTarget !== cushion) receiver.jitterBufferTarget = cushion;
    }
    // Baisser vite quand l'autre côté perd des paquets, remonter lentement.
    if (sentLoss > 0.1) {
      peer.drop = Math.min(steps.length - 1, (peer.drop || 0) + 1);
      peer.calm = 0;
    } else if (sentLoss < 0.02 && peer.drop && ++peer.calm >= 4) {
      peer.drop--;
      peer.calm = 0;
    }
    return { loss, rtt, jitter };
  }
  let level = 0,
    detail = '';
  const names = ['Mesure en cours', 'Liaison faible', 'Liaison moyenne', 'Bonne liaison'];
  const label = () => KumoI18n.t(names[level]) + (detail ? ' · ' + detail : '');
  function badge() {
    if (!Voice.peers.size) return '';
    return (
      '<button type="button" class="kc-quality" data-level="' +
      level +
      '" title="' +
      esc(label()) +
      '" aria-label="' +
      esc(label()) +
      '"><i></i><i></i><i></i></button>'
    );
  }
  async function watch() {
    const peers = [...Voice.peers.values()].filter((p) => p.pc.connectionState === 'connected');
    if (!Voice.room || !peers.length) {
      level = 0;
      detail = '';
      return;
    }
    const all = await Promise.all(peers.map((p) => measure(p).catch(() => null)));
    const good = all.filter(Boolean);
    if (!good.length || !Voice.room) return;
    for (const p of peers) limit(p, peers.length);
    level = Math.min(...good.map(grade));
    const worst = good.reduce((a, b) => (grade(b) < grade(a) ? b : a));
    detail = Math.round(worst.rtt * 1000) + ' ms · ' + (worst.loss * 100).toFixed(0) + ' %';
    const node = document.querySelector('.kc-quality');
    if (!node) return;
    node.dataset.level = level;
    node.title = label();
    node.setAttribute('aria-label', label());
  }
  setInterval(() => watch().catch(() => {}), 4000);
  // Le détail reste accessible au toucher et au clavier, pas seulement au survol.
  document.addEventListener('click', (e) => {
    if (e.target.closest?.('.kc-quality')) notify(label());
  });

  function save(fields) {
    choice = { ...choice, ...fields };
    try {
      localStorage.setItem(KEY, JSON.stringify(choice));
    } catch {}
  }
  // --- Réglages ---
  const t = (text) => esc(KumoI18n.t(text));
  function view() {
    const radio = (id, title, text) =>
      '<label class="kc-preset"><input type="radio" name="kc-preset" value="' +
      id +
      '" ' +
      (choice.preset === id ? 'checked' : '') +
      '><span><strong>' +
      t(title) +
      '</strong><small>' +
      t(text) +
      '</small></span></label>';
    const select = (id, title) =>
      '<label class="st-row kc-device"><span class="st-desc"><strong>' +
      t(title) +
      '</strong></span><select id="' +
      id +
      '"><option value="">' +
      t('Par défaut') +
      '</option></select></label>';
    const flip = (id, title, text, on) =>
      '<label class="st-row">' + desc(title, text) + '<input type="checkbox" role="switch" id="' + id + '" ' + (on ? 'checked' : '') + '></label>';
    const desc = (title, text) => '<span class="st-desc"><strong>' + t(title) + '</strong>' + (text ? '<small>' + t(text) + '</small>' : '') + '</span>';
    return (
      '<section class="st-section" id="kc-voice"><h3>' +
      t('Mon micro') +
      '</h3><div class="st-set"><div class="kc-presets" role="radiogroup" aria-label="' +
      t('Qualité du son') +
      '">' +
      radio('voix', 'Voix', 'Claire et stable, économe en réseau.') +
      radio('studio', 'Studio', 'Voix plus détaillée, pour une bonne connexion.') +
      radio('musique', 'Musique', 'Stéréo jusqu’à 128 kb/s, sans filtre de voix. Utilise un casque.') +
      '</div>' +
      select('kc-mic', 'Micro') +
      (canPick ? select('kc-speaker', 'Sortie audio') : '') +
      '<div class="st-row kc-test"><button type="button" class="secondary compact" id="kc-test">' +
      icon('Mic', 16) +
      '<span>' +
      t('Tester le micro') +
      '</span></button><button type="button" class="secondary compact" id="kc-direct">' +
      icon('Headphones', 16) +
      '<span>' +
      t('M’écouter en direct') +
      '</span></button><div class="kc-meter" role="meter" aria-label="' +
      t('Niveau du micro') +
      '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i><b></b></div></div><p class="kc-note" role="status"></p></div></section>' +
      '<section class="st-section" id="kc-tune"><h3>' +
      t('Traitement de la voix') +
      '</h3><div class="st-set"><label class="st-row kc-device">' +
      desc('Suppression de bruit', 'Un réseau de neurones garde la voix et efface clavier, souris, ventilateur et rue, même pendant que tu parles. Rien ne quitte cet appareil.') +
      '<select id="kc-bruit">' +
      [
        ['non', 'Désactivée'],
        ['leger', 'Légère'],
        ['net', 'Voix nette'],
      ]
        .map(([v, name]) => '<option value="' + v + '" ' + (choice.bruit === v ? 'selected' : '') + '>' + t(name) + '</option>')
        .join('') +
      '</select></label><label class="st-row kc-device">' +
      desc('Couper les bruits de fond', 'Clavier, ventilateur et souffle quand tu ne parles pas.') +
      '<select id="kc-gate">' +
      [
        ['auto', 'Automatique'],
        ['manuel', 'Seuil manuel'],
        ['non', 'Désactivé'],
      ]
        .map(([v, name]) => '<option value="' + v + '" ' + (choice.gate === v ? 'selected' : '') + '>' + t(name) + '</option>')
        .join('') +
      '</select></label><label class="st-row" id="kc-threshold" ' +
      (choice.gate === 'manuel' ? '' : 'hidden') +
      '>' +
      desc('Seuil de détection', 'Plus il est haut, plus il faut parler fort.') +
      '<input type="range" min="-70" max="-20" value="' +
      esc(choice.threshold) +
      '"><output>' +
      esc(choice.threshold) +
      ' dB</output></label>' +
      flip('kc-clear', 'Voix plus claire', 'Relève les détails et garde un niveau régulier.', choice.clear !== 'non') +
      flip('kc-equal', 'Équilibrer les voix', 'Rapproche les personnes trop fortes et trop faibles.', choice.equal !== 'non') +
      (matchMedia('(hover: hover)').matches
        ? '<div class="st-row">' +
          desc('Appuyer pour parler', 'Le micro ne s’ouvre que pendant l’appui, quand Kumo est au premier plan.') +
          '<button type="button" class="secondary compact" id="kc-ptt">' +
          esc(pttName()) +
          '</button></div>'
        : '') +
      '</div></section>'
    );
  }
  const pttName = () => (choice.ptt ? choice.ptt.replace(/^(Key|Digit)/, '').replace('Space', KumoI18n.t('Espace')) : KumoI18n.t('Désactivé'));
  async function fill(root) {
    const list = await navigator.mediaDevices?.enumerateDevices?.().catch(() => []);
    for (const [id, kind, key] of [
      ['kc-mic', 'audioinput', 'mic'],
      ['kc-speaker', 'audiooutput', 'speaker'],
    ]) {
      const select = root.querySelector('#' + id);
      if (!select) continue;
      while (select.options.length > 1) select.remove(1);
      // Avant la première autorisation, le navigateur masque les noms et les identifiants.
      for (const d of (list || []).filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default' && !/Son-du-partage-Kumo/.test(d.label)))
        select.add(new Option(d.label || KumoI18n.t('Appareil sans nom'), d.deviceId));
      select.value = [...select.options].some((o) => o.value === choice[key]) ? choice[key] : '';
    }
  }
  let testing = null,
    live = null; // chaîne de l'écoute en direct, pour essayer les réglages en parlant
  // Quatre secondes : le niveau s'affiche, puis l'enregistrement est relu. Rien n'est envoyé.
  // `direct` : on s'entend tout de suite, jusqu'au prochain clic, sans rien enregistrer.
  async function test(root, direct = false) {
    if (testing) {
      const same = testing.direct === direct;
      testing.stop();
      if (same) return;
    }
    const note = root.querySelector('.kc-note'),
      meter = root.querySelector('.kc-meter'),
      label = root.querySelector(direct ? '#kc-direct span' : '#kc-test span');
    const say = (text) => (note.textContent = text && KumoI18n.t(text));
    let stream, context, frame, timer, url;
    const audio = new Audio();
    const finish = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      context?.close().catch(() => {});
      audio.pause();
      if (url) URL.revokeObjectURL(url);
      testing = null;
      live = null;
      label.textContent = KumoI18n.t(direct ? 'M’écouter en direct' : 'Tester le micro');
      if (direct) say('');
      meter.firstElementChild.style.transform = '';
      meter.setAttribute('aria-valuenow', '0');
    };
    testing = { stop: finish, direct };
    const mine = testing;
    label.textContent = KumoI18n.t(direct ? 'Arrêter l’écoute' : 'Arrêter le test');
    try {
      // L'annulation d'écho effacerait justement la voix qu'on veut entendre.
      stream = await open(direct ? { ...Voice.config, echo: false } : Voice.config);
      if (testing !== mine) return stream.getTracks().forEach((track) => track.stop());
      fill(root);
      context = KumoVoiceAudio.newContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      // Le test passe par la même chaîne que l'appel : on s'entend comme les autres nous entendent.
      let heard = stream;
      const parts = processed() ? await KumoVoiceAudio.chain(context, stream).catch(() => null) : null;
      if (testing !== mine) return;
      if (parts) {
        const out = context.createMediaStreamDestination();
        parts.gate.connect(analyser);
        parts.gate.connect(out);
        heard = out.stream;
      } else context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      let peak = 0,
        shown = 0;
      const draw = () => {
        if (!root.isConnected) return finish();
        analyser.getFloatTimeDomainData(samples);
        const rms = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
        peak = Math.max(peak, rms);
        const value = Math.max(0, Math.min(1, (20 * Math.log10(rms || 1e-6) + 60) / 54));
        shown = Math.max(value, shown * 0.9);
        meter.firstElementChild.style.transform = 'scaleX(' + shown.toFixed(3) + ')';
        meter.setAttribute('aria-valuenow', String(Math.round(shown * 100)));
        frame = requestAnimationFrame(draw);
      };
      draw();
      if (direct) {
        sink(context);
        (parts ? parts.gate : context.createMediaStreamSource(stream)).connect(context.destination);
        live = parts?.gate;
        return say('Tu t’entends comme tes amis t’entendent. Mets un casque pour éviter le sifflement.');
      }
      say('Parle quelques secondes…');
      const chunks = [],
        recorder = new MediaRecorder(heard, { audioBitsPerSecond: preset().rate });
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        if (testing !== mine) return;
        cancelAnimationFrame(frame);
        if (peak < 0.002) {
          say('Aucun son reçu. Vérifie le micro choisi.');
          return finish();
        }
        say('Voici ce que tes amis entendent.');
        url = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
        audio.src = url;
        speaker(audio);
        audio.onended = () => {
          say('');
          finish();
        };
        audio.play().catch(finish);
      };
      recorder.start();
      timer = setTimeout(() => recorder.stop(), 4000);
    } catch {
      if (testing !== mine) return;
      say('Micro indisponible. Autorise son accès puis réessaie.');
      finish();
    }
  }
  // Bouton du vocal : active ou arrête la voix nette pendant l'appel.
  function toggleNet() {
    save({ bruit: choice.bruit === 'net' ? 'non' : 'net' });
    KumoVoiceAudio.tune();
    Voice.recapture();
    notify(KumoI18n.t(choice.bruit === 'net' ? 'Voix nette activée.' : 'Voix nette arrêtée.'));
  }
  function bind(pane) {
    const root = pane.querySelector('#kc-voice'),
      tune = pane.querySelector('#kc-tune');
    if (!root) return;
    adopt(typeof who === 'undefined' ? '' : who);
    fill(root);
    root.addEventListener('change', (e) => {
      // Les écouteurs généraux des réglages enregistrent sur le serveur : ceci reste local.
      e.stopPropagation();
      const { id, name, value } = e.target;
      if (name === 'kc-preset') save({ preset: value });
      if (id === 'kc-mic') save({ mic: value });
      if (id === 'kc-speaker') save({ speaker: value });
      testing?.stop();
      if (id === 'kc-speaker') Voice.output();
      else Voice.recapture();
    });
    root.querySelector('#kc-test').onclick = () => test(root);
    root.querySelector('#kc-direct').onclick = () => test(root, true);
    const bar = tune.querySelector('#kc-threshold');
    tune.addEventListener('input', (e) => {
      e.stopPropagation();
      if (e.target.type !== 'range') return;
      bar.querySelector('output').textContent = e.target.value + ' dB';
      save({ threshold: e.target.value });
      KumoVoiceAudio.tune();
      live?.port.postMessage(chain());
      live?.learn();
    });
    tune.addEventListener('change', (e) => {
      e.stopPropagation();
      const { id, value, checked } = e.target;
      if (id === 'kc-gate') save({ gate: value });
      if (id === 'kc-bruit') {
        save({ bruit: value });
        // Le débruiteur du navigateur se règle à l'ouverture du micro.
        Voice.recapture();
      }
      if (id === 'kc-clear') save({ clear: checked ? 'oui' : 'non' });
      if (id === 'kc-equal') save({ equal: checked ? 'oui' : 'non' });
      bar.hidden = choice.gate !== 'manuel';
      KumoVoiceAudio.tune();
      live?.port.postMessage(chain());
      live?.learn();
      Voice.setVolume(Voice.config.volume);
    });
    const ptt = tune.querySelector('#kc-ptt');
    if (ptt)
      ptt.onclick = () => {
        // Déjà réglé : un clic désactive. Sinon, la prochaine touche est retenue.
        if (choice.ptt) save({ ptt: '' });
        else {
          ptt.textContent = KumoI18n.t('Appuie sur une touche…');
          const take = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation();
            removeEventListener('keydown', take, true);
            ptt.removeEventListener('blur', leave);
            if (!['Escape', 'Enter', 'Tab'].includes(e.code)) save({ ptt: e.code.slice(0, 30) });
            ptt.textContent = pttName();
            Voice.update();
          };
          const leave = () => {
            removeEventListener('keydown', take, true);
            ptt.textContent = pttName();
          };
          addEventListener('keydown', take, true);
          ptt.addEventListener('blur', leave, { once: true });
          return;
        }
        ptt.textContent = pttName();
        Voice.update();
      };
  }
  // Appuyer pour parler. Dans un champ de texte, une touche qui écrit garde son rôle.
  let pressed = false,
    letting;
  const writes = (e) => e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]') && /^(Key|Digit|Space|Numpad|Bracket|Comma|Period|Slash|Semicolon|Quote|Minus|Equal|Backquote|Backslash|IntlBackslash)/.test(e.code);
  function press(value) {
    clearTimeout(letting);
    const apply = () => {
      if (pressed === value) return;
      pressed = value;
      Voice.applyAudio();
    };
    // Un court délai garde la fin du dernier mot.
    if (value) apply();
    else letting = setTimeout(apply, 180);
  }
  document.addEventListener('keydown', (e) => {
    if (!choice.ptt || e.code !== choice.ptt || !Voice.room || writes(e)) return;
    e.preventDefault();
    if (!e.repeat) press(true);
  });
  document.addEventListener('keyup', (e) => {
    if (choice.ptt && e.code === choice.ptt && pressed) press(false);
  });
  if (typeof addEventListener === 'function') addEventListener('blur', () => pressed && press(false));
  const talking = () => !choice.ptt || pressed;
  const processed = () => !music();
  const equal = () => choice.equal !== 'non';
  return { constraints, open, tune, chain, net, toggleNet, adopt, sink, canSink, talking, processed, equal, target, limit, speaker, grade, badge, view, bind, save, get choice() { return choice; } };
})();
