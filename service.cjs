'use strict';
// Les comptes et la gestion des sessions restent dans le processus principal.
const fs = require('node:fs');
const model = require('./dist/model.js');
const { presence } = require('./dist/activity-core.js');
const accounts = require('./dist/accounts.js');

const { mailer, createChallenges } = require('./mail.cjs');
// Le certificat reste sur le poste du fondateur, hors de la distribution.
// Un ancien drapeau ADMIN ou une inscription en première position ne suffit jamais.
function verifyFounder(file, db) {
  try {
    const p = db.state.people[0],
      email = db.credentials[0]?.email;
    const since = p?.createdAt || p?.trackedAt;
    if (!email || !since || p.id !== 0) return false;
    const identity = Buffer.from(JSON.stringify(['kumo-local-owner-v1', email, since]));
    return require('node:crypto').verify(
      null,
      identity,
      fs.readFileSync(require('node:path').join(__dirname, 'release.pub')),
      fs.readFileSync(file + '.owner'),
    );
  } catch {
    return false;
  }
}
function createService(file, provider = mailer(), verifyOwner = verifyFounder) {
  const codes = createChallenges(provider);
  let db = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : accounts.fresh();
  let migrated = accounts.migrate(db);
  delete db.state.founderId;
  db.state.founderVerified = verifyOwner(file, db) === true;
  for (const p of db.state.people) {
    p.admin = p.id === 0 && db.state.founderVerified;
    if (
      p.admin &&
      p.name === 'AzuRT' &&
      !db.state.people.some((other) => model.key(other.name) === 'azurt_')
    ) {
      p.name = 'AzuRT_';
      const home = db.state.servers.find((s) => s.id === 'home-0');
      if (home && !home.customName) home.name = 'Chez ' + p.name;
      migrated = true;
    }
    if (!p.admin) delete p.adminAt;
  }
  const sessions = new Map();
  const soundCooldown = new Map();
  let pending = Promise.resolve();
  function persist(next) {
    const temp = file + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(next), { mode: 0o600 });
    fs.renameSync(temp, file);
    db = next;
    migrated = false;
  }
  const push = (event, except, allowed = () => true) => {
    for (const [id, s] of sessions) if (id !== except && allowed(s.who)) s.send?.(event);
  };
  function view(who) {
    accounts.allowed(db, who);
    if (!db.credentials[who].email) return { who, needsEmail: true, account: accounts.privateInfo(db, who) };
    const online = new Set([...sessions.values()].filter((s) => s.send).map((s) => s.who));
    online.add(who);
    return { ...model.snapshot(db.state, who, online), account: accounts.privateInfo(db, who) };
  }
  function canShareActivity(id) {
    const who = sessions.get(id)?.who;
    if (!model.community.active(db.state, who) || !db.credentials[who]?.email) return false;
    if (!model.community.permitted(db.state, who, 'activity')) return false;
    const prefs = model.community.prefs(db.state, who);
    return (
      prefs.shareActivity === true && prefs.showOnline !== false && db.state.people[who].status !== 'offline'
    );
  }
  function activity(id, text, details = {}) {
    const { who, client } = sessions.get(id);
    push({ type: 'activity', who, from: client, text, ...details }, id, (p) =>
      model.areFriends(db.state, who, p),
    );
  }
  function logout(id) {
    if (sessions.has(id)) activity(id, '');
    if (sessions.delete(id)) push({ type: 'refresh', presence: true });
  }
  function subscribe(id, send) {
    const session = sessions.get(id);
    if (!session) throw Error('Connexion requise.');
    session.send = send;
    push({ type: 'refresh', presence: true });
    return () => {
      if (session.send === send) {
        session.send = null;
        push({ type: 'refresh', presence: true });
      }
    };
  }
  function invalidate(who, except = null) {
    for (const [id, s] of sessions)
      if (s.who === who && id !== except) {
        s.send?.({ type: 'signed-out' });
        sessions.delete(id);
      }
    push({ type: 'refresh', presence: true });
  }
  const binding = (who) => who + ':' + db.credentials[who].salt.join('.');
  async function handle(id, action, input = {}) {
    if (action === 'mail-status') return { enabled: codes.ready() };
    if (action === 'registration-code') {
      const { name, address } = accounts.registration(db, input);
      await codes.issue('register', address, model.key(name));
      return { sent: true };
    }
    if (action === 'reset-request') {
      if (!codes.ready()) throw Error('L’envoi d’e-mails n’est pas configuré.');
      const address = accounts.email(input.email);
      const who = accounts.owner(db, address);
      const canSend = !!db.credentials[who]?.verified;
      // Réponse identique et asynchrone, que le compte existe ou non.
      codes.issue('reset', address, canSend ? binding(who) : '', canSend).catch(() => {});
      return { requested: true };
    }
    if (action === 'reset-confirm' || action === 'reset-key') {
      const next = structuredClone(db);
      let target;
      if (action === 'reset-key') target = await accounts.recover(next, input);
      else {
        const address = accounts.email(input.email);
        target = accounts.owner(db, address);
        if (!db.credentials[target]?.verified)
          throw Error('Code incorrect ou expiré. Demande un nouveau code si nécessaire.');
        accounts.validatePassword(input.password);
        codes.consume('reset', address, binding(target), input.code);
        await accounts.reset(next, target, input.password);
      }
      persist(next);
      invalidate(target);
      return { changed: true };
    }
    if (action === 'register' || action === 'login') {
      const next = structuredClone(db);
      let verified = false;
      if (action === 'register' && (codes.ready() || input.code)) {
        const { name, address } = accounts.registration(next, input);
        accounts.validatePassword(input.password);
        codes.consume('register', address, model.key(name), input.code);
        verified = true;
      }
      const who = await accounts.authenticate(next, action, input, verified);
      if (action === 'register' || migrated) persist(next);
      sessions.set(id, { who, client: crypto.randomUUID(), last: Date.now() });
      push({ type: 'refresh', presence: true }, id);
      return view(who);
    }
    if (action === 'logout') {
      logout(id);
      return null;
    }
    const session = sessions.get(id);
    if (!session) throw Error('Connexion requise.');
    session.last = Date.now();
    const { who, client } = session;
    accounts.allowed(db, who);
    if (!db.credentials[who].email && !['email-code', 'email-change'].includes(action)) {
      if (action === 'state' && !input.op) return view(who);
      throw Error('Ajoute ton adresse e-mail avant de continuer.');
    }
    if (action === 'password-change') {
      await accounts.checkPassword(db.credentials[who], input.current);
      const next = structuredClone(db);
      await accounts.reset(next, who, input.password);
      persist(next);
      invalidate(who, id);
      return { account: accounts.privateInfo(db, who) };
    }
    if (action === 'sessions-close') {
      invalidate(who, id);
      return { done: true };
    }
    if (action === 'vault-change') {
      const next = structuredClone(db);
      await accounts.changeVault(next, who, input);
      persist(next);
      push({ type: 'refresh' }, id);
      return { changed: true };
    }
    if (action === 'email-code') {
      const address = accounts.available(db, input.email, who);
      await accounts.checkPassword(db.credentials[who], input.password);
      await codes.issue('email', address, binding(who));
      return { sent: true };
    }
    if (action === 'email-change' || action === 'recovery-key') {
      const next = structuredClone(db);
      let key;
      if (action === 'email-change') {
        const address = accounts.available(next, input.email, who);
        const verify = codes.ready() || !!input.code;
        await accounts.changeEmail(next, who, input, verify);
        if (verify) codes.consume('email', address, binding(who), input.code);
      } else key = await accounts.makeRecovery(next, who, input);
      persist(next);
      push({ type: 'refresh' }, id, (p) => p === who);
      return { account: accounts.privateInfo(db, who), key };
    }
    if (action === 'signal') {
      if (input.type === 'activity') {
        if (typeof input.text !== 'string' || input.text.length > 120) throw Error('Activité invalide.');
        const text = input.text.replace(/[\x00-\x1f\x7f]/g, ' ').trim();
        if (text && !canShareActivity(id)) throw Error('Partage d’activité désactivé.');
        activity(id, text, text ? presence(input) : {});
        return null;
      }
      if (input.type === 'soundboard') {
        // Pré-écoute privée, sur demande. Le PCM ne voyage pas dans les instantanés.
        return model.sounds.lookup(db.state, who, input.server, input.id);
      }
      if (input.type === 'voice') {
        const { room, kind, to } = input;
        const now = Date.now();
        const allowed = (p) => model.mayRead(db.state, p, room, true);
        const live = (s) => s.voiceRoom === room && s.voiceUntil > now;
        if (!allowed(who)) throw Error('Salon indisponible.');
        const space = db.state.servers.find((s) => s.channels.some((c) => c.id === room));
        const limits = model.spaces.voiceLimits(space, who);
        const deaf = !!limits.deaf || !!input.deaf;
        const event = {
          type: 'voice',
          kind,
          room,
          from: client,
          user: who,
          streaming: !!input.streaming,
          muted: !!limits.mute || deaf || !!input.muted,
          deaf,
        };
        if (kind === 'ping') {
          session.voiceRoom = room;
          session.voiceUntil = now + 25000;
          session.voiceMuted = !!input.muted || !!input.deaf;
          session.voiceDeaf = !!input.deaf;
        } else if (!live(session)) throw Error('Rejoins d’abord le vocal.');
        if (kind === 'sound') {
          if (limits.deaf || limits.mute || session.voiceMuted || db.state.timeouts?.[who] > now)
            throw Error('Diffusion impossible en sourdine ou avec le micro coupé.');
          const clip = model.sounds.lookup(db.state, who, space.id, input.id);
          // Limiter sur le compte (toutes sessions) et le salon, y compris les sons personnels.
          for (const [k, until] of soundCooldown) if (until <= now) soundCooldown.delete(k);
          if (soundCooldown.has(who) || soundCooldown.has(room))
            throw Error('Attends la fin du son et réessaie.');
          soundCooldown.set(who, now + Math.max(3000, 1000 * clip.duration + 300));
          soundCooldown.set(room, now + 1000 * clip.duration + 300);
          event.clip = clip;
        } else if (kind === 'leave') {
          delete session.voiceRoom;
        } else if (kind === 'ice' || kind === 'sdp') {
          if (typeof to !== 'string') throw Error('Destinataire vocal manquant.');
          if (kind === 'ice') event.candidate = input.candidate;
          else event.sdp = input.sdp;
        } else if (kind !== 'ping') throw Error('Signal vocal inconnu.');
        if (kind !== 'sound' && to) event.to = to;
        for (const [key, peer] of sessions) {
          if (key === id || !peer.send || !live(peer) || (event.to && event.to !== peer.client)) continue;
          if (!allowed(peer.who)) continue;
          if (
            kind === 'sound' &&
            (peer.voiceDeaf ||
              model.spaces.voiceLimits(space, peer.who).deaf ||
              model.community.blocked(db.state, who, peer.who))
          )
            continue;
          peer.send(event);
        }
        return event.clip || null;
      }
      const allowed = (p) => model.mayRead(db.state, p, input.cid);
      if (input.type !== 'typing' || !allowed(who)) throw Error('Salon indisponible.');
      if (model.community.prefs(db.state, who).typing === false && input.active) return null;
      push({ ...input, from: client, user: who, who }, id, allowed);
      return null;
    }
    if (action !== 'state') throw Error('Action inconnue.');
    if (input?.op) {
      const next = structuredClone(db);
      model.apply(next.state, who, input.op);
      persist(next);
      if (['profile', 'preferences', 'moderate'].includes(input.op.type)) {
        for (const [key, peer] of sessions)
          if ((input.op.type === 'moderate' || peer.who === who) && !canShareActivity(key)) activity(key, '');
      }
      if (input.op.type === 'moderate' && ['kick', 'ban'].includes(input.op.action))
        invalidate(input.op.member);
      push({ type: 'refresh', presence: true }, id);
    }
    return view(who);
  }
  function request(id, action, input) {
    const task = pending.then(() => handle(id, action, input));
    pending = task.catch(() => {});
    return task.then((data) => ({ data, client: sessions.get(id)?.client }));
  }
  function expire() {
    for (const [id, s] of sessions) if (!s.send && Date.now() - s.last > 12 * 3600 * 1000) logout(id);
  }
  return {
    request,
    subscribe,
    logout,
    expire,
    canShareActivity,
    has: (id) => sessions.has(id),
    isFounder: (id) => model.community.admin(db.state, sessions.get(id)?.who),
    user: (id) => (db.credentials[sessions.get(id)?.who]?.email ? sessions.get(id)?.who : undefined),
  };
}
module.exports = { createService };
