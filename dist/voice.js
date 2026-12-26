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
    capturePending = false,
    generation = 0,
    viewer,
    watched,
    onChange = () => {},
    warn = () => {},
    joining = false;
  // Fournis par un serveur public pour traverser les box Internet. Vide en réseau local.
  let ice = [];
  const peers = new Map();
  const levels = new Map();
  let localMute = false,
    localDeaf = false,
    limits = {},
    activeSpace;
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
    get joinedAt() {
      return joinedAt;
    },
    setLevel(id, value) {
      levels.set(id, Math.max(0, Math.min(100, value)));
      mix();
    },
    setVolume(value) {
      api.config = { ...api.config, volume: value };
      mix();
    },
    peers,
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
      watching: watched?.id || '',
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
  function hideViewer(signal = true) {
    if (viewer) {
      viewer.querySelector('video').srcObject = null;
      viewer.close();
      viewer.remove();
      viewer = watched = null;
      if (signal && room) emit('ping');
    }
  }
  function watch(member) {
    hideViewer(false);
    const available = Array.from(peers.values()).filter((p) => p.streaming && p.track?.readyState === 'live');
    const index = member == null ? 0 : available.findIndex((p) => p.user === member);
    if (!available[index]) {
      if (room) emit('ping');
      warn('Ce partage n’est pas encore disponible.');
      return;
    }
    const node = (viewer = document.createElement('dialog'));
    node.id = 'ka-viewer';
    node.setAttribute('aria-label', 'Partages d’écran du salon');
    node.innerHTML =
      '<header><select aria-label="Écran à regarder"></select><button class="icon" aria-label="Plein écran">' +
      icon('Expand', 19) +
      '</button><button class="icon" aria-label="Fermer">' +
      icon('X', 19) +
      '</button></header><video playsinline muted autoplay></video>';
    const select = node.querySelector('select'),
      video = node.querySelector('video');
    available.forEach((p, i) => select.add(new Option(person(p.user)?.name || 'Membre', String(i))));
    select.selectedIndex = index;
    select.onchange = () => {
      watched = available[Number(select.value)];
      if (
        !watched?.streaming ||
        watched.track.readyState !== 'live' ||
        !Array.from(peers.values()).includes(watched)
      )
        return hideViewer();
      video.srcObject = new MediaStream([watched.track]);
      emit('ping');
    };
    node.querySelector('button').onclick = () => video.requestFullscreen?.().catch(() => {});
    node.querySelector('button:last-child').onclick = hideViewer;
    node.onclose = () => {
      if (viewer === node) hideViewer();
    };
    document.body.append(node);
    node.showModal();
    select.onchange();
  }
  function sendDisplay(peer) {
    // Une piste vidéo réservée dès l’offre permet de changer de source sans renégocier l’audio.
    if (!peer.video) return;
    const source = peer.subscribed ? screenTrack : null;
    return peer.video.sender.replaceTrack(source).catch(() => {
      if (screenTrack) warn('Partage indisponible pour un membre du salon.');
    });
  }
  function stopDisplay() {
    const t = screenTrack;
    screenTrack = null;
    if (!t) return;
    t.stop();
    peers.forEach(sendDisplay);
    changed();
    if (room) update();
  }
  async function capture() {
    if (!room || capturePending || screenTrack) return;
    if (!navigator.mediaDevices?.getDisplayMedia)
      return warn('Le partage d’écran est indisponible sur cet appareil.');
    capturePending = true;
    const started = generation;
    try {
      const feed = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      if (!room || started !== generation) {
        feed.getTracks().forEach((t) => t.stop());
        return;
      }
      screenTrack = feed.getVideoTracks()[0];
      if (!screenTrack) throw Error();
      const t = screenTrack;
      t.onended = () => {
        if (t === screenTrack) stopDisplay();
      };
      peers.forEach(sendDisplay);
      changed();
      update();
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
    const current = generation;
    const returnToRoom = !!e.target.closest('[data-kr-panel]');
    modal(
      'Partager mon écran',
      `<p class="hint">Les participants actuels du vocal et ceux qui le rejoindront pourront regarder la fenêtre ou l’écran choisi. Le son du système reste privé. Ferme les contenus sensibles avant de continuer.</p>
    <div class="form-actions"><button class="secondary" data-act="close">Annuler</button><button class="primary" id="ka-start-screen">Choisir une source</button></div>`,
    );
    document.getElementById('ka-start-screen').onclick = () => {
      dialog.close();
      if (current === generation) capture().finally(()=>{
        if (returnToRoom && current === generation && room && !dialog.open && typeof KumoRoom !== 'undefined') KumoRoom.open(room);
      });
    };
  });
  function remove(id, redraw = true) {
    const entry = peers.get(id);
    if (!entry) return;
    peers.delete(id);
    if (watched === entry) hideViewer();
    engine?.forget(id);
    entry.pc.close();
    entry.audio.srcObject = null;
    if (room && ![...peers.values()].some((p) => p.user === entry.user)) effect('leave', entry.user);
    if (redraw) onChange();
  }
  function stop() {
    generation++;
    joinedAt = 0;
    hideViewer(false);
    if (room) {
      emit('leave');
      effect('leave', user);
    }
    if (typeof KumoSoundboard !== 'undefined') KumoSoundboard.stop();
    limits = {};
    activeSpace = undefined;
    room = null;
    stopDisplay();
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
      peer.audio.volume = (api.config.volume * level(peer.user)) / 10000;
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
    if (typeof KumoSoundboard !== 'undefined') KumoSoundboard.mix();
  }
  function applyAudio() {
    engine?.enable(!api.muted && !api.deaf);
    stream?.getAudioTracks().forEach((t) => (t.enabled = !api.muted && !api.deaf));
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
      if (user != null && user !== who) levels.clear();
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
      const ended = () => {
        if (generation === joiningGeneration) stop();
      };
      stream.getAudioTracks()[0].onended = ended;
      engine?.onEnd(ended);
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
        const fresh = await KumoVoiceQuality.open(api.config);
        if (started !== generation || !stream) return fresh.getTracks().forEach((t) => t.stop());
        const old = stream,
          [track] = fresh.getAudioTracks();
        old.getAudioTracks().forEach((t) => (t.onended = null));
        stream = fresh;
        track.onended = stop;
        applyAudio();
        for (const peer of peers.values()) {
          if (!peer.suspended) await peer.sender.replaceTrack(track).catch(() => {});
          KumoVoiceQuality.limit(peer, peers.size);
        }
        old.getTracks().forEach((t) => t.stop());
      } catch {
        warn('Ce micro est indisponible. Le précédent reste utilisé.');
      }
    }));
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
      subscribed: msg.watching === KumoStore.id,
      queue: [],
      muted: msg.muted,
      deaf: msg.deaf,
      id: msg.from,
      suspended: false,
      streaming: !!msg.streaming,
    };
    if (msg.kind === 'ping' && !msg.to && ![...peers.values()].some((p) => p.user === msg.user))
      effect('join', msg.user);
    peers.set(msg.from, peer);
    peer.sender = pc.addTrack(stream.getAudioTracks()[0], stream);
    mix();
    pc.ontrack = (e) => {
      if (peers.get(msg.from) !== peer) return;
      if (e.track.kind === 'video') {
        peer.track = e.track;
        e.track.onended = () => {
          if (watched === peer) hideViewer();
          onChange();
        };
        onChange();
        return;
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
      if (pc.connectionState === 'connected') KumoVoiceQuality.limit(peer, peers.size);
      if (pc.connectionState === 'failed') {
        remove(msg.from);
        warn('Liaison vocale interrompue. Nouvelle tentative en cours…');
      } else onChange();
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
        if (peer.subscribed !== (msg.watching === KumoStore.id)) {
          peer.subscribed = msg.watching === KumoStore.id;
          sendDisplay(peer);
        }
        if (peer.muted !== msg.muted || peer.deaf !== msg.deaf || peer.streaming !== !!msg.streaming) {
          peer.streaming = !!msg.streaming;
          if (!peer.streaming && watched === peer) hideViewer();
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
  window.addEventListener('pagehide', stop);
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
