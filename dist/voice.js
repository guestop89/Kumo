'use strict';
// WebRTC entre les onglets ouverts. Les signaux traversent le même bus que la saisie.
const Voice = (() => {
  let room,
    user,
    stream,
    heartbeat,
    onChange = () => {},
    warn = () => {},
    joining = false;
  const peers = new Map();
  const api = {
    config: { volume: 80, echo: true, noise: true, gain: true, muteJoin: false },
    muted: false,
    deaf: false,
    peers,
    get room() {
      return room;
    },
    get joining() {
      return joining;
    },
  };
  const emit = (kind, fields = {}) => KumoStore.signal({ type: 'voice', kind, room, user, ...fields });
  function remove(id) {
    const entry = peers.get(id);
    if (!entry) return;
    peers.delete(id);
    entry.pc.close();
    entry.audio.srcObject = null;
    onChange();
  }
  function stop() {
    if (room) emit('leave');
    room = null;
    clearInterval(heartbeat);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    for (const id of peers.keys()) remove(id);
    onChange();
  }
  function update() {
    stream?.getTracks().forEach((t) => (t.enabled = !api.muted && !api.deaf));
    for (const peer of peers.values()) {
      peer.audio.muted = api.deaf;
      peer.audio.volume = api.config.volume / 100;
      if (!api.deaf && peer.audio.srcObject) peer.audio.play().catch(() => {});
    }
    if (room) emit('ping', { muted: api.muted || api.deaf });
    onChange();
  }
  async function join(roomId, who) {
    if (joining || room === roomId) return;
    stop();
    joining = true;
    onChange();
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw Error();
      const cfg = api.config;
      if (cfg.muteJoin) api.muted = true;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: cfg.echo, noiseSuppression: cfg.noise, autoGainControl: cfg.gain },
      });
      user = who;
      room = roomId;
      stream.getAudioTracks()[0].onended = stop;
      update();
      heartbeat = setInterval(() => {
        for (const [id, p] of peers) if (Date.now() - p.seen > 25000) remove(id);
        emit('ping', { muted: api.muted || api.deaf });
      }, 6000);
    } catch {
      stop();
      warn('Micro indisponible. Autorise son accès pour rejoindre le vocal.');
    } finally {
      joining = false;
      onChange();
    }
  }
  function makePeer(msg) {
    const pc = new RTCPeerConnection({ iceServers: [] });
    const audio = new Audio();
    audio.muted = api.deaf;
    audio.volume = api.config.volume / 100;
    const peer = { pc, audio, user: msg.user, seen: Date.now(), queue: [], muted: msg.muted };
    peers.set(msg.from, peer);
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0];
      audio.play().catch(() => warn('Active le son avec le bouton casque.'));
    };
    pc.onicecandidate = (e) => {
      if (e.candidate) emit('ice', { to: msg.from, candidate: e.candidate.toJSON() });
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') remove(msg.from);
      else onChange();
    };
    onChange();
    return peer;
  }
  KumoStore.on(async (msg) => {
    if (msg.type !== 'voice' || !room || msg.room !== room || (msg.to && msg.to !== KumoStore.id)) return;
    const id = msg.from;
    if (msg.kind === 'leave') return remove(id);
    try {
      const known = peers.has(id);
      const peer = peers.get(id) || makePeer(msg);
      const { pc, queue } = peer;
      peer.seen = Date.now();
      if (msg.kind === 'ping') {
        if (peer.muted !== msg.muted) {
          peer.muted = msg.muted;
          onChange();
        }
        if (!known) emit('ping', { to: id, muted: api.muted || api.deaf });
        // Un seul côté envoie l’offre, même en cas d’arrivée simultanée.
        if (id < KumoStore.id && !pc.localDescription && !peer.offering) {
          peer.offering = true;
          await pc.setLocalDescription(await pc.createOffer());
          emit('sdp', { to: id, sdp: pc.localDescription.toJSON() });
        }
      } else if (msg.kind === 'ice') {
        if (pc.remoteDescription) await pc.addIceCandidate(msg.candidate);
        else queue.push(msg.candidate);
      } else if (msg.kind === 'sdp') {
        await pc.setRemoteDescription(msg.sdp);
        if (msg.sdp.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          emit('sdp', { to: id, sdp: pc.localDescription.toJSON() });
        }
        while (queue.length) await pc.addIceCandidate(queue.shift());
      }
    } catch {
      remove(id);
    }
  });
  window.addEventListener('pagehide', stop);
  return Object.assign(api, {
    join,
    stop,
    update,
    setup(change, warning) {
      onChange = change;
      warn = warning;
    },
  });
})();
