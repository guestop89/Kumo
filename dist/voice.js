'use strict';
// WebRTC entre les onglets ouverts. Les signaux traversent le même bus que la saisie.
const Voice = (() => {
  const engine = typeof KumoVoiceAudio === 'undefined' ? null : KumoVoiceAudio;
  let joinedAt = 0;
  let room,
    user,
    stream,
    heartbeat,
    screenTrack = null,
    cameraTrack = null,
    cameraPending = false,
    wantCams = false,
    capturePending = false,
    generation = 0,
    watched = new Set(),
    onChange = () => {},
    warn = () => {},
    joining = false;
  // Fournis par un serveur public pour traverser les box Internet. Vide en réseau local.
  let ice = [];
  const peers = new Map();
  const levels = new Map();
  const soundLevels = new Map();
  let soundTrack = null,
    shareSound = true;
  let shareMode = 'net',
    localMute = false,
    localDeaf = false,
    limits = {},
    activeSpace;
  // Volume choisi pour chaque personne : gardé sur cet appareil, jusqu'à 200 %.
  const levelKey = (id) => 'kumo.volumes.' + id;
  function recall(id) {
    levels.clear();
    try {
      for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(levelKey(id))) || {}))
        if (Number.isInteger(v) && v >= 0 && v <= 200) levels.set(Number(k), v);
    } catch {
      /* Rien de gardé : 100 % pour tout le monde. */
    }
  }
  const level = (id) => levels.get(id) ?? 100;
  const effect = (kind, member) => {
    KumoSounds.call(kind, member === user);
    if (typeof KumoVoiceControls !== 'undefined') KumoVoiceControls.effect(kind, member);
  };
  const api = {
    config: { volume: 80, echo: true, noise: true, gain: true, muteJoin: false },
    get muted() {
      return localMute || !!limits.mute || !!limits.deaf;
    },
    set muted(v) {
      localMute = !!v;
    },
    get deaf() {
      return localDeaf || !!limits.deaf;
    },
    set deaf(v) {
      localDeaf = !!v;
    },
    locked(control) {
      if (!limits.deaf && !(control === 'mic' && limits.mute)) return false;
      warn(limits.deaf ? 'Sourdine imposée par le serveur.' : 'Micro bloqué par le serveur.');
      return true;
    },
    level,
    isSpeaking(id) {
      return engine?.isSpeaking(id) || false;
    },
    openSettings() {
      engine?.openSettings();
    },
    watch,
    look,
    streams,
    cameras,
    camera,
    showCameras,
    share,
    soundLevel,
    setSoundLevel,
    get shareSound() {
      return shareSound;
    },
    set shareSound(v) {
      shareSound = v === true;
    },
    get joinedAt() {
      return joinedAt;
    },
    setLevel(id, value) {
      levels.set(id, Math.max(0, Math.min(200, Math.round(value))));
      try {
        localStorage.setItem(levelKey(user), JSON.stringify(Object.fromEntries([...levels].filter(([, v]) => v !== 100).slice(-200))));
      } catch {
        /* Réglage valable pour cette session. */
      }
      mix();
    },
    setVolume(value) {
      api.config = { ...api.config, volume: value };
      mix();
    },
    peers,
    get shareMode() {
      return shareMode;
    },
    set shareMode(v) {
      if (quality[v]) shareMode = v;
    },
    get filming() {
      return !!cameraTrack && cameraTrack.readyState === 'live';
    },
    get streaming() {
      return !!screenTrack && screenTrack.readyState === 'live';
    },
    get room() {
      return room;
    },
    get joining() {
      return joining;
    },
  };
  const emit = (kind, fields = {}) =>
    KumoStore.signal({
      type: 'voice',
      kind,
      room,
      user,
      streaming: api.streaming,
      watching: watching(),
      muted: api.muted || api.deaf,
      deaf: api.deaf,
      ...fields,
    });
  const changed = () => window.dispatchEvent(new Event('kumo-voice'));
  function tools() {
    const share = api.streaming ? 'Arrêter le partage' : 'Partager mon écran';
    const action = (id, name, glyph, cls = '') =>
      `<button type="button" class="icon ${cls}" data-ka-screen="${id}" title="${name}" aria-label="${name}">${icon(glyph, 19)}</button>`;
    return (
      KumoVoiceQuality.badge() +
      (activeSpace
        ? '<button type="button" class="icon" data-kv-board title="Soundboard" aria-label="Soundboard">' +
          icon('Music', 19) +
          '</button>'
        : '') +
      (anyStream() ? action('watch', 'Voir les streams', 'TvMinimalPlay') : '') +
      (navigator.mediaDevices?.getDisplayMedia
        ? action('share', share, 'Monitor', api.streaming ? 'ka-broadcast' : '')
        : '')
    );
  }
  function anyStream() {
    return Array.from(peers.values()).some((p) => p.streaming && p.track?.readyState === 'live');
  }
  const live = (p) => p.streaming && p.track?.readyState === 'live';
  // Plusieurs écrans à la fois : la page du vocal dit lesquels elle affiche, chaque émetteur n'envoie
  // que ceux-là. Un seul : son identifiant entier, comme avant. Plusieurs : des débuts d'identifiants.
  const most = 6;
  const watching = () => {
    // Après « ~ » : v, sait recevoir une caméra ; c, la sienne est allumée ; o, il regarde celles des autres.
    // s, sait recevoir le son d'un partage.
    const flags = '~vs' + (api.filming ? 'c' : '') + (wantCams ? 'o' : '');
    return '+' + [...[...watched].map((p) => p.id.slice(0, 18)), flags].join(',');
  };
  const flagsOf = (value) => (typeof value === 'string' && /~([a-z]*)/.exec(value)?.[1]) || '';
  const wanted = (value) =>
    typeof value === 'string' && (value === KumoStore.id || (value[0] === '+' && value.slice(1).split(',').includes(KumoStore.id.slice(0, 18))));
  // Plusieurs endroits peuvent regarder en même temps : la page du vocal et l'affichage par-dessus les jeux.
  const lookers = new Map();
  function look(users, where = 'page') {
    lookers.set(where, users);
    const all = [...lookers.values()].flat();
    const next = new Set([...peers.values()].filter((p) => live(p) && all.includes(p.user)).slice(0, most));
    if (next.size === watched.size && [...next].every((p) => watched.has(p))) return;
    watched = next;
    mixSound();
    if (room) emit('ping');
  }
  function streams() {
    const list = [...peers.values()].filter(live).map((p) => ({ user: p.user, track: p.track, sound: !!p.soundTrack && !p.soundTrack.muted }));
    if (api.streaming) list.unshift({ user, track: screenTrack, own: true, viewers: viewers(), sound: !!soundTrack });
    return list;
  }
  function cameras() {
    const list = [...peers.values()].filter((p) => p.camera && p.camTrack?.readyState === 'live').map((p) => ({ user: p.user, track: p.camTrack, camera: true }));
    if (api.filming) list.unshift({ user, track: cameraTrack, own: true, camera: true });
    return list;
  }
  const showing = new Set();
  function showCameras(on, where = 'page') {
    on ? showing.add(where) : showing.delete(where);
    if (wantCams === showing.size > 0) return;
    wantCams = showing.size > 0;
    if (room) emit('ping');
  }
  function sendCamera(peer) {
    const source = peer.wantsCam ? cameraTrack : null;
    if (!peer.cam || peer.cam.sender.track === source) return;
    return peer.cam.sender
      .replaceTrack(source)
      .then(async () => {
        const params = peer.cam.sender.getParameters();
        if (!source || !params.encodings?.length) return;
        params.encodings[0].maxBitrate = peers.size > 4 ? 250000 : 600000;
        await peer.cam.sender.setParameters(params);
      })
      .catch(() => {});
  }
  function stopCamera() {
    const t = cameraTrack;
    cameraTrack = null;
    if (!t) return;
    t.stop();
    peers.forEach(sendCamera);
    changed();
    if (room) update();
  }
  // La caméra ne s'allume que d'un clic, et s'éteint en quittant le vocal.
  async function camera() {
    if (cameraTrack) return void stopCamera();
    if (!room || cameraPending) return;
    cameraPending = true;
    const started = generation;
    try {
      const feed = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 24, max: 30 }, facingMode: 'user' } });
      const [t] = feed.getVideoTracks();
      if (!room || started !== generation) return void feed.getTracks().forEach((x) => x.stop());
      cameraTrack = t;
      if ('contentHint' in t) t.contentHint = 'motion';
      t.onended = () => t === cameraTrack && stopCamera();
      peers.forEach(sendCamera);
      changed();
      update();
      return true;
    } catch (error) {
      warn(error.name === 'NotFoundError' ? 'Aucune caméra trouvée.' : 'Caméra indisponible. Vérifie qu’elle est branchée et autorisée.');
    } finally {
      cameraPending = false;
    }
  }
  // Ouvre la page du vocal sur les partages.
  function watch(member) {
    if (!anyStream() && !api.streaming) {
      if (room) emit('ping');
      return warn('Ce partage n’est pas encore disponible.');
    }
    KumoRoom.watch(member);
  }
  function sendDisplay(peer) {
    // Une piste vidéo réservée dès l’offre permet de changer de source sans renégocier l’audio.
    if (!peer.video) return;
    const source = peer.subscribed ? screenTrack : null;
    sendSound(peer);
    return peer.video.sender
      .replaceTrack(source)
      .then(() => source && peers.forEach(tuneDisplay))
      .catch(() => {
      if (screenTrack) warn('Partage indisponible pour un membre du salon.');
    });
  }
  // Débit d'un partage : assez pour un jeu net, réparti entre les personnes qui regardent.
  async function tuneDisplay(peer) {
    if (!peer.subscribed || !screenTrack || !peer.video) return;
    try {
      const { sender } = peer.video,
        params = sender.getParameters(),
        want = quality[shareMode],
        rate = Math.round(Math.min(want.rate, 18e6 / Math.max(1, viewers())));
      if (!params.encodings?.length || (params.encodings[0].maxBitrate === rate && params.degradationPreference === want.keep)) return;
      params.encodings[0].maxBitrate = rate;
      params.encodings[0].maxFramerate = want.frameRate;
      // Réseau chargé : un jeu garde sa fluidité, un texte garde sa netteté.
      params.degradationPreference = want.keep;
      await sender.setParameters(params);
    } catch {
      /* Le navigateur garde son propre débit. */
    }
  }
  const viewers = () => (screenTrack ? [...peers.values()].filter((p) => p.subscribed).length : 0);
  // ---- Son du partage : une piste à part, avec son propre volume chez ceux qui regardent.
  function sendSound(peer) {
    const source = peer.subscribed ? soundTrack : null;
    if (!peer.sound || peer.sound.sender.track === source) return;
    return peer.sound.sender
      .replaceTrack(source)
      .then(async () => {
        const params = peer.sound.sender.getParameters();
        if (!source || !params.encodings?.length) return;
        params.encodings[0].maxBitrate = 128000;
        await peer.sound.sender.setParameters(params);
      })
      .catch(() => {});
  }
  function stopSound() {
    const t = soundTrack;
    soundTrack = null;
    if (!t) return;
    t.stop();
    peers.forEach(sendSound);
    KumoStore.desktop?.shell?.('son', { on: false }).catch(() => {});
  }
  // Le son pris avec l'image. Celui de tout l'ordinateur contient aussi les voix de l'appel : sans filtre
  // qui les retire, il n'est pas envoyé, sinon chacun s'entendrait en écho.
  async function takeSound(feed) {
    const [t] = feed.getAudioTracks();
    if (t) {
      const whole = feed.getVideoTracks()[0]?.getSettings().displaySurface !== 'browser' && 'displaySurface' in (feed.getVideoTracks()[0]?.getSettings() || {});
      if (!whole || t.getSettings().restrictOwnAudio === true) return t;
      t.stop();
      return null;
    }
    const answer = await KumoStore.desktop?.shell?.('son', { on: true }).catch(() => null);
    if (!answer?.label) return null;
    for (let i = 0; i < 8; i++) {
      const found = (await navigator.mediaDevices.enumerateDevices()).find((d) => d.kind === 'audioinput' && d.label.includes(answer.label));
      if (found) {
        const own = await navigator.mediaDevices
          .getUserMedia({ audio: { deviceId: { exact: found.deviceId }, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } } })
          .catch(() => null);
        if (own) return own.getAudioTracks()[0];
      }
      await new Promise((ok) => setTimeout(ok, 250));
    }
    KumoStore.desktop.shell('son', { on: false }).catch(() => {});
    return null;
  }
  function soundLevel(id) {
    return soundLevels.get(id) ?? 100;
  }
  function setSoundLevel(id, value) {
    soundLevels.set(id, Math.max(0, Math.min(100, Math.round(value))));
    mixSound();
  }
  // Le son d'un partage ne joue que pour ceux qui le regardent.
  function mixSound() {
    for (const p of peers.values()) {
      if (!p.soundTrack) continue;
      const on = live(p) && watched.has(p) && !api.deaf && soundLevel(p.user) > 0;
      if (!on && !p.soundAudio) continue;
      if (!p.soundAudio) {
        p.soundAudio = new Audio();
        p.soundAudio.srcObject = new MediaStream([p.soundTrack]);
        KumoVoiceQuality.speaker(p.soundAudio);
      }
      p.soundAudio.muted = !on;
      p.soundAudio.volume = Math.min(1, (api.config.volume / 100) * (soundLevel(p.user) / 100));
      if (on && p.soundAudio.paused) p.soundAudio.play().catch(() => {});
    }
  }
  function stopDisplay() {
    const t = screenTrack;
    screenTrack = null;
    stopSound();
    if (!t) return;
    t.stop();
    peers.forEach(sendDisplay);
    changed();
    if (room) update();
  }
  // Partage lancé d'un clic, sans question : les participants du vocal sont les seuls à le voir.
  async function share(swap = false) {
    if (screenTrack && !swap) return void stopDisplay();
    return capture(swap === true);
  }
  const quality = {
    fluide: { width: 1280, height: 720, frameRate: 60, hint: 'motion', rate: 5e6, keep: 'maintain-framerate' },
    net: { width: 1920, height: 1080, frameRate: 30, hint: 'detail', rate: 5e6, keep: 'maintain-resolution' },
    max: { width: 1920, height: 1080, frameRate: 60, hint: 'motion', rate: 9e6, keep: 'maintain-framerate' },
  };
  async function capture(swap) {
    if (!room || capturePending || (screenTrack && !swap)) return false;
    if (!navigator.mediaDevices?.getDisplayMedia)
      return void warn('Le partage d’écran est indisponible sur cet appareil.');
    capturePending = true;
    const started = generation,
      want = quality[shareMode];
    try {
      const feed = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { max: want.width }, height: { max: want.height }, frameRate: { ideal: want.frameRate, max: want.frameRate } },
        // Sous Linux, l'application prend le son à part (son.cjs) : le demander ici ferait échouer le partage.
        audio: shareSound && !(KumoStore.desktop && /Linux/.test(navigator.platform)) ? { restrictOwnAudio: true, suppressLocalAudioPlayback: false, echoCancellation: false, noiseSuppression: false, autoGainControl: false } : false,
        ...(shareSound ? { systemAudio: 'include' } : {}),
      });
      if (!room || started !== generation) {
        feed.getTracks().forEach((t) => t.stop());
        return false;
      }
      const t = feed.getVideoTracks()[0];
      if (!t) throw Error();
      const old = screenTrack;
      screenTrack = t;
      if ('contentHint' in t) t.contentHint = want.hint;
      t.onended = () => {
        if (t === screenTrack) stopDisplay();
      };
      stopSound();
      peers.forEach(sendDisplay);
      old?.stop();
      changed();
      update();
      // L'image part tout de suite, le son la rejoint dès qu'il est prêt.
      if (shareSound)
        takeSound(feed).then((found) => {
          if (!found) return;
          if (t !== screenTrack || !room) {
            found.stop();
            return void KumoStore.desktop?.shell?.('son', { on: false }).catch(() => {});
          }
          soundTrack = found;
          if ('contentHint' in found) found.contentHint = 'music';
          found.onended = () => found === soundTrack && stopSound();
          peers.forEach(sendSound);
          changed();
        });
      else feed.getAudioTracks().forEach((x) => x.stop());
      return true;
    } catch (error) {
      if (error.name !== 'NotAllowedError' && error.name !== 'AbortError')
        warn('Impossible de partager cet écran.');
    } finally {
      capturePending = false;
    }
  }
  document.addEventListener('click', (e) => {
    const action = e.target.closest('[data-ka-screen]')?.dataset.kaScreen;
    if (!action || !room) return;
    if (action === 'watch') return watch();
    if (screenTrack) return stopDisplay();
    if (typeof KumoBureau !== 'undefined') KumoBureau.toggleShare();
    else share();
  });
  function remove(id, redraw = true) {
    const entry = peers.get(id);
    if (!entry) return;
    peers.delete(id);
    watched.delete(entry);
    healthy(entry);
    engine?.forget(id);
    entry.pc.close();
    entry.audio.srcObject = null;
    if (entry.soundAudio) entry.soundAudio.srcObject = null;
    if (room && ![...peers.values()].some((p) => p.user === entry.user)) effect('leave', entry.user);
    if (redraw) onChange();
  }
  function stop() {
    generation++;
    joinedAt = 0;
    watched.clear();
    lookers.clear();
    if (room) {
      emit('leave');
      effect('leave', user);
    }
    if (typeof KumoSoundboard !== 'undefined') KumoSoundboard.stop();
    limits = {};
    activeSpace = undefined;
    room = null;
    stopDisplay();
    stopCamera();
    changed();
    clearInterval(heartbeat);
    engine?.stop();
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    for (const id of peers.keys()) remove(id);
    onChange();
  }
  function mix() {
    for (const peer of peers.values()) {
      const restriction = activeSpace?.voiceLimits?.[peer.user] || {};
      peer.audio.muted = api.deaf || !!restriction.mute || !!restriction.deaf || level(peer.user) === 0;
      engine?.mute(peer.id, !!restriction.mute || !!restriction.deaf || !!peer.muted || !!peer.deaf);
      const volume = (api.config.volume * level(peer.user)) / 10000;
      if (engine) engine.play(peer.id, peer.audio, volume * engine.balance(peer.id));
      else peer.audio.volume = Math.min(1, volume);
      if (!peer.audio.muted && peer.audio.srcObject) peer.audio.play().catch(() => {});
      // La coupure de réception est aussi appliquée à la source chez les autres
      // participants. Le partage d’écran utilise une piste indépendante sans son.
      if (peer.sender && peer.suspended !== !!restriction.deaf) {
        peer.suspended = !!restriction.deaf;
        peer.sender.replaceTrack(peer.suspended ? null : stream.getAudioTracks()[0]).catch(() => {
          if (peers.get(peer.id) === peer) remove(peer.id);
        });
      }
    }
    mixSound();
    if (typeof KumoSoundboard !== 'undefined') KumoSoundboard.mix();
  }
  function applyAudio() {
    const on = !api.muted && !api.deaf && KumoVoiceQuality.talking();
    engine?.enable(on);
    stream?.getAudioTracks().forEach((t) => (t.enabled = on));
    mix();
  }
  function sync(space) {
    if (!room) return;
    const before = limits;
    activeSpace = space;
    limits = space?.voiceLimits?.[user] || {};
    const changed = before.mute !== limits.mute || before.deaf !== limits.deaf;
    if (changed) {
      // Ne jamais rallumer le micro à distance.
      if (limits.mute || limits.deaf) localMute = true;
      warn(
        limits.deaf
          ? 'Sourdine imposée par le serveur.'
          : limits.mute
            ? 'Micro bloqué par le serveur.'
            : 'Restriction levée. Tu peux réactiver ton micro.',
      );
    }
    applyAudio();
    if (changed) emit('ping');
  }
  function update() {
    applyAudio();
    if (room) emit('ping');
    onChange();
  }
  function privateMember(id) {
    return (
      id !== user &&
      KumoModel.dm(user, id) === room &&
      !data.settings?.blocked?.includes(id) &&
      data.relationships.some(
        (r) => r.accepted && ((r.from === id && r.to === user) || (r.from === user && r.to === id)),
      )
    );
  }
  async function join(roomId, who) {
    if (joining || room === roomId) return;
    stop();
    const joiningGeneration = generation;
    joining = true;
    onChange();
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw Error();
      if (typeof KumoSoundboard !== 'undefined') KumoSoundboard.unlock();
      const cfg = api.config;
      if (cfg.muteJoin) api.muted = true;
      KumoVoiceQuality.adopt(who);
      stream = engine
        ? await engine.begin(who, cfg)
        : await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: cfg.echo, noiseSuppression: cfg.noise, autoGainControl: cfg.gain },
          });
      ice = KumoStore.online
        ? await KumoStore.account('signal', { type: 'ice' }).catch(() => [])
        : [];
      if (joiningGeneration !== generation) {
        stop();
        return;
      }
      if (user !== who) recall(who);
      user = who;
      room = roomId;
      joinedAt = Date.now();
      if (typeof data !== 'undefined') {
        const space = data?.servers.find((s) => s.channels.some((c) => c.id === room && c.group === 2));
        if (!space && !data.people?.some((p) => privateMember(p.id))) return stop();
        sync(space);
      }
      effect('join', user);
      changed();
      if (engine) engine.onEnd(lost);
      else stream.getAudioTracks()[0].onended = lost;
      update();
      heartbeat = setInterval(() => {
        for (const [id, p] of peers) if (Date.now() - p.seen > 25000) remove(id);
        emit('ping', { muted: api.muted || api.deaf });
      }, 6000);
    } catch (e) {
      if (generation !== joiningGeneration) return;
      stop();
      warn(
        e.message === 'gate'
          ? 'Filtre audio indisponible. Désactive-le dans les réglages du micro.'
          : e.name === 'OverconstrainedError'
            ? 'Micro introuvable. Choisis le micro par défaut.'
            : 'Micro indisponible. Autorise son accès pour rejoindre le vocal.',
      );
    } finally {
      joining = false;
      onChange();
    }
  }
  // Changer de micro ou de préréglage pendant l'appel, sans renégocier ni quitter le salon.
  let capturing = Promise.resolve();
  function recapture() {
    return (capturing = capturing.then(async () => {
      const started = generation;
      if (!room || !stream) return;
      try {
        const before = stream.getAudioTracks()[0],
          fresh = engine ? await engine.swap(api.config) : await KumoVoiceQuality.open(api.config);
        if (started !== generation || !stream) return engine ? undefined : fresh.getTracks().forEach((t) => t.stop());
        const [track] = fresh.getAudioTracks();
        stream = fresh;
        if (engine) engine.onEnd(lost);
        else track.onended = lost;
        applyAudio();
        for (const peer of peers.values()) {
          if (track !== before && !peer.suspended) await peer.sender.replaceTrack(track).catch(() => {});
          KumoVoiceQuality.limit(peer, peers.size);
        }
      } catch (error) {
        if (error.message !== 'cancelled') warn('Ce micro est indisponible. Le précédent reste utilisé.');
      }
    }));
  }
  // Micro débranché en plein appel : passer au micro par défaut au lieu de raccrocher.
  let losing = false;
  async function lost() {
    if (!room || losing) return;
    losing = true;
    KumoVoiceQuality.save({ mic: '' });
    const started = generation;
    warn('Micro débranché. Kumo passe au micro par défaut.');
    await recapture();
    losing = false;
    if (started === generation && stream && !stream.getAudioTracks().some((t) => t.readyState === 'live')) stop();
  }
  function output() {
    engine?.sink();
    for (const p of peers.values()) {
      KumoVoiceQuality.speaker(p.audio);
      if (p.soundAudio) KumoVoiceQuality.speaker(p.soundAudio);
    }
    mix();
  }
  // Une coupure de réseau se répare sans quitter l'appel. Un seul côté relance, l'autre patiente.
  async function repair(peer) {
    if (peers.get(peer.id) !== peer || peer.repairing) return;
    peer.repairing = true;
    peer.giveUp = setTimeout(() => {
      if (peers.get(peer.id) !== peer) return;
      remove(peer.id);
      warn('Liaison vocale interrompue. Nouvelle tentative en cours…');
    }, 12000);
    if (peer.id > KumoStore.id) return;
    try {
      const { pc } = peer;
      if (pc.signalingState !== 'stable') return;
      await pc.setLocalDescription(KumoVoiceQuality.tune(await pc.createOffer({ iceRestart: true })));
      if (peers.get(peer.id) === peer) emit('sdp', { to: peer.id, sdp: pc.localDescription.toJSON() });
    } catch {
      /* Le délai ci-dessus recrée la liaison. */
    }
  }
  function healthy(peer) {
    clearTimeout(peer.giveUp);
    clearTimeout(peer.wait);
    peer.repairing = false;
  }
  function makePeer(msg) {
    // Relais du serveur Kumo s'il est configuré, sinon un serveur STUN public.
    const iceServers = ice.length ? ice : KumoStore.online ? [{ urls: 'stun:stun.cloudflare.com:3478' }] : [];
    const pc = new RTCPeerConnection({ iceServers });
    const audio = new Audio();
    audio.muted = api.deaf;
    audio.volume = api.config.volume / 100;
    KumoVoiceQuality.speaker(audio);
    const peer = {
      pc,
      audio,
      user: msg.user,
      seen: Date.now(),
      joinedAt: Date.now(),
      subscribed: wanted(msg.watching),
      queue: [],
      muted: msg.muted,
      deaf: msg.deaf,
      id: msg.from,
      suspended: false,
      steady: 0,
      streaming: !!msg.streaming,
      camera: flagsOf(msg.watching).includes('c'),
      wantsCam: flagsOf(msg.watching).includes('o'),
    };
    if (msg.kind === 'ping' && !msg.to && ![...peers.values()].some((p) => p.user === msg.user))
      effect('join', msg.user);
    peers.set(msg.from, peer);
    peer.sender = pc.addTrack(stream.getAudioTracks()[0], stream);
    mix();
    pc.ontrack = (e) => {
      if (peers.get(msg.from) !== peer) return;
      if (e.track.kind === 'video') {
        // La première ligne vidéo porte l'écran partagé, la deuxième la caméra.
        if (pc.getTransceivers().filter((t) => t.receiver.track.kind === 'video').indexOf(e.transceiver) > 0) {
          peer.camTrack = e.track;
          return onChange();
        }
        peer.track = e.track;
        e.track.onended = () => {
          watched.delete(peer);
          onChange();
        };
        onChange();
        return;
      }
      // La première ligne audio porte la voix, la deuxième le son du partage.
      if (pc.getTransceivers().filter((t) => t.receiver.track.kind === 'audio').indexOf(e.transceiver) > 0) {
        peer.soundTrack = e.track;
        return mixSound();
      }
      audio.srcObject = new MediaStream([e.track]);
      engine?.observe(peer.id, peer.user, e.track);
      mix();
      audio.play().catch(() => warn('Active le son avec le bouton casque.'));
    };
    pc.onicecandidate = (e) => {
      if (e.candidate && peers.get(msg.from) === peer)
        emit('ice', { to: msg.from, candidate: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (peers.get(msg.from) !== peer) return;
      if (pc.connectionState === 'connected') {
        healthy(peer);
        KumoVoiceQuality.limit(peer, peers.size);
      }
      // Une micro-coupure se referme souvent seule : attendre un peu avant de relancer.
      if (pc.connectionState === 'disconnected') {
        clearTimeout(peer.wait);
        peer.wait = setTimeout(() => pc.connectionState === 'disconnected' && repair(peer), 2500);
      }
      if (pc.connectionState === 'failed') repair(peer);
      onChange();
    };
    onChange();
    return peer;
  }
  KumoStore.on(async (msg) => {
    if (msg.type !== 'voice' || !room || msg.room !== room || (msg.to && msg.to !== KumoStore.id)) return;
    const id = msg.from;
    if (id === KumoStore.id || (!activeSpace && typeof data !== 'undefined' && !privateMember(msg.user)))
      return;
    if (msg.kind === 'leave') return remove(id);
    if (
      activeSpace &&
      !KumoSpacesModel.can(
        activeSpace,
        msg.user,
        'read',
        activeSpace.channels.find((c) => c.id === room),
      )
    )
      return;
    if (msg.kind === 'sound') {
      if (peers.get(id)?.user === msg.user) KumoSoundboard.receive(msg);
      return;
    }
    if (!['ice', 'ping', 'sdp'].includes(msg.kind)) return;
    let peer = peers.get(id);
    try {
      const known = !!peer;
      peer ||= makePeer(msg);
      const { pc, queue } = peer;
      peer.seen = Date.now();
      if (msg.kind === 'ping') {
        if (peer.subscribed !== wanted(msg.watching)) {
          peer.subscribed = wanted(msg.watching);
          sendDisplay(peer);
          changed();
        }
        const flags = flagsOf(msg.watching);
        if (peer.wantsCam !== flags.includes('o')) {
          peer.wantsCam = flags.includes('o');
          sendCamera(peer);
        }
        if (peer.camera !== flags.includes('c')) {
          peer.camera = flags.includes('c');
          onChange();
        }
        if (peer.muted !== msg.muted || peer.deaf !== msg.deaf || peer.streaming !== !!msg.streaming) {
          peer.streaming = !!msg.streaming;
          if (!peer.streaming) watched.delete(peer);
          peer.muted = msg.muted;
          peer.deaf = msg.deaf;
          mix();
          onChange();
        }
        if (!known) emit('ping', { to: id, muted: api.muted || api.deaf });
        // Un seul côté envoie l’offre, même en cas d’arrivée simultanée.
        if (id < KumoStore.id && !pc.localDescription && !peer.offering) {
          peer.offering = true;
          peer.video = pc.addTransceiver('video', { direction: 'sendrecv' });
          await sendDisplay(peer);
          if (flags.includes('v')) {
            peer.cam = pc.addTransceiver('video', { direction: 'sendrecv' });
            await sendCamera(peer);
          }
          if (flags.includes('s')) {
            peer.sound = pc.addTransceiver('audio', { direction: 'sendrecv' });
            await sendSound(peer);
          }
          await pc.setLocalDescription(KumoVoiceQuality.tune(await pc.createOffer()));
          if (peers.get(id) !== peer) return;
          emit('sdp', { to: id, sdp: pc.localDescription.toJSON() });
        }
      } else if (msg.kind === 'ice') {
        if (pc.remoteDescription) await pc.addIceCandidate(msg.candidate);
        else queue.push(msg.candidate);
      } else if (msg.kind === 'sdp') {
        await pc.setRemoteDescription(KumoVoiceQuality.tune(msg.sdp));
        if (msg.sdp.type === 'offer') {
          peer.video = pc.getTransceivers().find((t) => t.receiver.track.kind === 'video');
          if (peer.video) {
            peer.video.direction = 'sendrecv';
            await sendDisplay(peer);
          }
          peer.cam = pc.getTransceivers().filter((t) => t.receiver.track.kind === 'video')[1];
          if (peer.cam) {
            peer.cam.direction = 'sendrecv';
            await sendCamera(peer);
          }
          peer.sound = pc.getTransceivers().filter((t) => t.receiver.track.kind === 'audio')[1];
          if (peer.sound) {
            peer.sound.direction = 'sendrecv';
            await sendSound(peer);
          }
          await pc.setLocalDescription(KumoVoiceQuality.tune(await pc.createAnswer()));
          if (peers.get(id) !== peer) return;
          emit('sdp', { to: id, sdp: pc.localDescription.toJSON() });
        }
        while (queue.length) await pc.addIceCandidate(queue.shift());
      }
    } catch {
      if (peers.get(id) === peer) remove(id);
    }
  });
  window.addEventListener('kumo-balance', mix);
  window.addEventListener('pagehide', stop);
  // Changement de réseau (Wi-Fi vers 4G) : relancer sans attendre l'échec.
  window.addEventListener('online', () => peers.forEach((p) => p.pc.connectionState !== 'connected' && repair(p)));
  window.addEventListener('pointerdown', () => {
    if (!room) return;
    engine?.resume();
    for (const p of peers.values()) {
      if (p.audio.paused && !p.audio.muted && p.audio.srcObject) p.audio.play().catch(() => {});
    }
  });
  return Object.assign(api, {
    join,
    recapture,
    output,
    applyAudio,
    sync,
    tools,
    remove,
    stop,
    update,
    setup(change, warning) {
      onChange = change;
      warn = warning;
    },
  });
})();
