'use strict';
// Qualité vocale : appareils, préréglages Voix et Musique, Opus et état de la liaison.
// Ces choix concernent le matériel de cet appareil : ils restent ici, pas sur le serveur.
const KumoVoiceQuality = (() => {
  const KEY = 'kumo.voix';
  const presets = { voix: { rate: 64000, channels: 1 }, musique: { rate: 128000, channels: 2 } };
  const steps = [128000, 96000, 64000, 40000, 24000];
  let choice = { preset: 'voix', mic: '', speaker: '' };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    for (const k of Object.keys(choice)) if (typeof saved[k] === 'string') choice[k] = saved[k].slice(0, 200);
  } catch {}
  if (!Object.hasOwn(presets, choice.preset)) choice.preset = 'voix';
  const preset = () => presets[choice.preset];
  const music = () => choice.preset === 'musique';
  const canPick = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;

  // En musique, les traitements de la voix abîmeraient le son : ils sont coupés.
  function constraints(cfg) {
    return {
      echoCancellation: !music() && cfg.echo,
      noiseSuppression: !music() && cfg.noise,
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
      await sender.setParameters(params);
    } catch {
      /* Le navigateur garde son propre débit. */
    }
  }
  function speaker(audio) {
    if (canPick && audio.sinkId !== choice.speaker)
      audio.setSinkId(choice.speaker).catch(() => audio.setSinkId('').catch(() => {}));
  }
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
    // Baisser vite quand l'autre côté perd des paquets, remonter lentement.
    if (sentLoss > 0.06) {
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
    return (
      '<section class="st-section" id="kc-voice"><h3>' +
      t('Mon micro') +
      '</h3><div class="st-set"><div class="kc-presets" role="radiogroup" aria-label="' +
      t('Qualité du son') +
      '">' +
      radio('voix', 'Voix', 'Claire et stable, économe en réseau.') +
      radio('musique', 'Musique', 'Stéréo jusqu’à 128 kb/s, sans filtre de voix. Utilise un casque.') +
      '</div>' +
      select('kc-mic', 'Micro') +
      (canPick ? select('kc-speaker', 'Sortie audio') : '') +
      '<div class="st-row kc-test"><button type="button" class="secondary compact" id="kc-test">' +
      icon('Mic', 16) +
      '<span>' +
      t('Tester le micro') +
      '</span></button><div class="kc-meter" role="meter" aria-label="' +
      t('Niveau du micro') +
      '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div><p class="kc-note" role="status"></p></div></section>'
    );
  }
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
      for (const d of (list || []).filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default'))
        select.add(new Option(d.label || KumoI18n.t('Appareil sans nom'), d.deviceId));
      select.value = [...select.options].some((o) => o.value === choice[key]) ? choice[key] : '';
    }
  }
  let testing = null;
  // Quatre secondes : le niveau s'affiche, puis l'enregistrement est relu. Rien n'est envoyé.
  async function test(root) {
    if (testing) return testing.stop();
    const note = root.querySelector('.kc-note'),
      meter = root.querySelector('.kc-meter'),
      label = root.querySelector('#kc-test span');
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
      label.textContent = KumoI18n.t('Tester le micro');
      meter.firstElementChild.style.transform = '';
      meter.setAttribute('aria-valuenow', '0');
    };
    testing = { stop: finish };
    const mine = testing;
    label.textContent = KumoI18n.t('Arrêter le test');
    try {
      stream = await open(Voice.config);
      if (testing !== mine) return stream.getTracks().forEach((track) => track.stop());
      fill(root);
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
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
      say('Parle quelques secondes…');
      const chunks = [],
        recorder = new MediaRecorder(stream);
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
  function bind(pane) {
    const root = pane.querySelector('#kc-voice');
    if (!root) return;
    fill(root);
    root.addEventListener('change', (e) => {
      // Les écouteurs généraux des réglages enregistrent sur le serveur : ceci reste local.
      e.stopPropagation();
      const { id, name, value } = e.target;
      if (name === 'kc-preset') save({ preset: value });
      if (id === 'kc-mic') save({ mic: value });
      if (id === 'kc-speaker') save({ speaker: value });
      testing?.stop();
      if (id === 'kc-speaker') Voice.peers.forEach((p) => speaker(p.audio));
      else Voice.recapture();
    });
    root.querySelector('#kc-test').onclick = () => test(root);
  }
  return { constraints, open, tune, target, limit, speaker, grade, badge, view, bind, save, get choice() { return choice; } };
})();
