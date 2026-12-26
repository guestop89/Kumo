'use strict';
// Les comptes et la gestion des sessions restent dans le processus principal.
const fs = require('node:fs');
const { createJournal, draft } = require('./journal.cjs');
const delta = require('./dist/delta.js');
const model = require('./dist/model.js');
const { presence } = require('./dist/activity-core.js');
const accounts = require('./dist/accounts.js');
const { createProgress } = require('./progression.cjs');

const { mailer, createChallenges } = require('./mail.cjs');
const { createFiles } = require('./fichiers.cjs');
const reprise = require('./reprise074.cjs');
const medias = model.medias;
const { createDevices } = require('./sessions.cjs');
const { createHash, createHmac, randomBytes } = require('node:crypto');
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
function createService(file, provider = mailer(), verifyOwner = verifyFounder, options = {}) {
  const codes = createChallenges(provider);
  const journal = createJournal(file, accounts.fresh);
  let db = journal.load();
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
  // Les anciennes empreintes de mot de passe sont protégées dès l'ouverture, en une écriture atomique.
  if (accounts.seal(db, (value) => [...createHash('sha256').update(Buffer.from(value)).digest()]))
    try {
      journal.save(db);
    } catch {
      migrated = true;
    }
  const files = createFiles(file, options.medias);
  files.load(db.state);
  const sessions = new Map();
  const bindOf = (who) => {
    const record = db.credentials[who];
    if (!record || !model.community.active(db.state, who)) return null;
    return createHash('sha256').update(JSON.stringify(['kumo-appareil', who, record.salt, record.hash])).digest('hex');
  };
  const devices = createDevices(file + '.sessions', bindOf, options.clock);
  // Une identité inconnue reçoit toujours le même faux sel : la réponse ne la distingue pas.
  if (!db.decoy) {
    db.decoy = randomBytes(32).toString('hex');
    migrated = true;
  }
  const decoy = (name) => [
    ...createHmac('sha256', db.decoy).update(model.key(accounts.loginName(name))).digest().subarray(0, 16),
  ];
  const soundCooldown = new Map();
  let pending = Promise.resolve();
  const progress = createProgress(file + '.progression', {
    clock: options.clock,
    born: (who) => db.state.people[who]?.createdAt || db.state.people[who]?.trackedAt,
    friends: (who) =>
      db.state.relationships.filter((r) => r.accepted && (r.from === who || r.to === who)).length,
    notify(who, event) {
      const own = [...sessions.values()].filter((s) => s.who === who && s.send);
      for (const s of own) s.send(event);
      return own.length > 0;
    },
  });
  // Données de Kumo 0.7.4 : profils et progression tout de suite, émojis dès que leurs fichiers sont écrits.
  if (reprise.state074(db.state, (options.clock || Date.now)())) migrated = true;
  if (reprise.journeys(db.state, progress)) migrated = true;
  if (migrated)
    try {
      journal.save(db);
      migrated = false;
    } catch {}
  if (db.state.servers.some((s) => Array.isArray(s.emotes)))
    pending = pending.then(async () => {
      const made = await reprise.emotes(db.state, files);
      const next = draft(db);
      for (const { server, item } of made) (next.state.servers.find((s) => s.id === server).emojis ||= []).push(item);
      for (const s of next.state.servers) delete s.emotes;
      persist(next);
      files.keep(made.map((m) => m.item.id));
    }).catch(() => {});
  const beat = () => progress.tick(new Set([...sessions.values()].filter((s) => s.send).map((s) => s.who)));
  setInterval(beat, 30000).unref();
  // Les comptes sont réécrits en entier. Les opérations courantes passent par le journal.
  function persist(next, operation = false) {
    if (operation && !migrated) journal.append(db, next);
    else journal.save(next);
    const before = db.state;
    db = next;
    files.settle(before, db.state);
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
    return progress.decorate({ ...model.snapshot(db.state, who, online), account: accounts.privateInfo(db, who) });
  }
  // Un client qui annonce sa dernière vue (have) ne reçoit que les différences.
  function answer(session, input) {
    const next = view(session.who);
    return typeof input?.have === 'string' && !next.needsEmail ? session.sync(next, input.have) : next;
  }
  function open(id, who, input, device = null) {
    const session = {
      device,
      who,
      client: crypto.randomUUID(),
      last: (options.clock || Date.now)(),
      sync: delta.sender(),
      done: new Set(),
    };
    sessions.set(id, session);
    progress.seen(who);
    push({ type: 'refresh', presence: true }, id);
    return answer(session, input);
  }
  // Appelé après l'enregistrement. Seules des métadonnées sont lues, jamais un texte.
  function reward(who, op) {
    if (op.type === 'post' || op.type === 'poll') {
      const space = db.state.servers.find((s) => s.channels.some((c) => c.id === op.channel));
      // Écrire seul dans son propre serveur ne rapporte rien.
      if (space && space.members.length < 2) return;
      progress.posted(who, { channel: op.channel, reply: !!op.reply && !!db.state.messages.at(-1)?.reply });
    } else if (op.type === 'react') {
      const m = db.state.messages.find((x) => x.id === op.id);
      if (m && m.author !== who && m.reactions[op.emoji]?.includes(who)) progress.reacted(who, m.id);
    }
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
  // « Rester connecté ». Un échec d'écriture n'empêche pas la connexion ordinaire.
  function remember(id, input) {
    if (input.remember !== true) return;
    const session = sessions.get(id);
    try {
      const { token, id: device } = devices.issue(session.who);
      session.device = device;
      session.token = token;
    } catch {}
  }
  function signOut(device, except) {
    for (const [id, s] of sessions)
      if (s.device === device && id !== except) {
        s.send?.({ type: 'signed-out' });
        sessions.delete(id);
      }
  }
  // Fin de la session en mémoire. L'appareil mémorisé, lui, reste autorisé.
  function logout(id) {
    if (sessions.has(id)) {
      activity(id, '');
      progress.seen(sessions.get(id).who);
    }
    if (sessions.delete(id)) push({ type: 'refresh', presence: true });
  }
  function subscribe(id, send) {
    const session = sessions.get(id);
    if (!session) throw Error('Connexion requise.');
    session.send = send;
    progress.seen(session.who);
    beat();
    push({ type: 'refresh', presence: true });
    return () => {
      if (session.send === send) {
        beat();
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
    const keep = sessions.get(except)?.device;
    try {
      devices.revoke((device, owner) => owner === who && device !== keep);
      return true;
    } catch {
      return false; // Retiré de la mémoire. L'écriture sera réessayée.
    }
  }
  // Une personne compte pour une place, quel que soit son nombre d'appareils.
  function occupants(room, except) {
    const now = Date.now(),
      users = new Set();
    for (const s of sessions.values())
      if (s.voiceRoom === room && s.voiceUntil > now && s.who !== except) users.add(s.who);
    return users.size;
  }
  const binding = (who) => who + ':' + db.credentials[who].salt.join('.');
  // Sur un serveur public neuf, seul le détenteur du code crée le premier compte.
  function checkSetup(input) {
    if (!options.setupCode || db.state.people.length) return;
    if (String(input.activation || '').trim().toUpperCase() !== options.setupCode)
      throw Error('Saisis le code du propriétaire affiché par le serveur.');
  }
  // Qui peut lire un fichier : son auteur avant l'envoi, puis les seuls lecteurs du salon.
  // Un émoji ou un sticker suit les messages qui l'emploient : son identifiant aléatoire suffit.
  const places = new WeakMap();
  function fileAllowed(who, id) {
    const { state } = db;
    if (!model.community.active(state, who)) return false;
    const record = files.records.get(id);
    if (!record) return false;
    if (!record.used) return record.owner === who;
    if (!places.has(state.messages)) {
      const map = new Map();
      for (const m of state.messages) for (const f of m.files || []) map.set(f.id, m.channel);
      places.set(state.messages, map);
    }
    const channel = places.get(state.messages).get(id);
    if (channel) return model.mayRead(state, who, channel);
    return !!medias.find(state.servers, id);
  }
  function fileAction(session, action, input) {
    const { who, client } = session;
    if (action === 'file-open') {
      if (input.server) {
        const space = db.state.servers.find((s) => s.id === input.server);
        if (!space || !model.spaces.can(space, who, 'emoji')) throw Error('Droit de gérer les émojis requis.');
        const max = medias.limits[input.kind === 'sticker' ? 'stickerBytes' : 'emojiBytes'];
        return files.open(who, { name: input.name, size: input.size, purpose: 'emoji:' + space.id }, max);
      }
      const { channel } = input;
      if (typeof channel !== 'string' || !model.mayRead(db.state, who, channel)) throw Error('Salon introuvable.');
      const space = db.state.servers.find((s) => s.channels.some((c) => c.id === channel));
      if (space && space.kind !== 'group') {
        const room = space.channels.find((c) => c.id === channel);
        if (!model.spaces.can(space, who, 'attach', room))
          throw Error('Tes rôles ne permettent pas cette action dans ce salon.');
      }
      // Les mêmes règles d'administration que pour un message, avant de recevoir le moindre octet.
      model.community.guard(db.state, who, { type: 'post', channel, files: [{}] });
      return files.open(who, { ...input, sealed: input.sealed === true, purpose: channel });
    }
    if (action === 'file-close') return files.close(who, input.id, input);
    if (action === 'file-cancel') return files.cancel(who, input.id) || null;
    if (action === 'gif-search') return files.gifs.search(who, input);
    if (action === 'file-limits') {
      const { account } = files.usage(who);
      return { file: files.limits.file, account: files.limits.account, used: account, gifs: files.gifs.info() };
    }
    // Adresses temporaires demandées par lot, pour ce qui est visible à l'écran.
    const out = {};
    const ids = Array.isArray(input.ids) ? input.ids.slice(0, 120) : [];
    for (const id of ids)
      if (typeof id === 'string' && medias.fileId.test(id) && fileAllowed(who, id))
        out[id] = files.link('fichiers/' + id, client);
    const list = Array.isArray(input.gifs) ? input.gifs.slice(0, 120) : [];
    for (const g of list)
      if (typeof g?.url === 'string' && g.url.length <= 600 && files.gifs.trusted(g.url, g.sig))
        out[g.url] = files.link('gifs/' + Buffer.from(g.url).toString('base64url'), client);
    return out;
  }
  // Remplace les fichiers annoncés par les fiches de l'hôte. Rien d'autre n'est cru.
  function withFiles(who, op) {
    if (op.type === 'post' && op.files?.length) {
      const sealed = !!op.box;
      return { ...op, files: files.claim(who, op.files, op.channel, sealed) };
    }
    if (op.type === 'emoji-add') {
      const [file] = files.claim(who, [op.file], 'emoji:' + op.server);
      return { ...op, file };
    }
    if (op.type === 'post' && op.gif && !files.gifs.trusted(op.gif.url, op.gif.sig)) throw Error('GIF indisponible.');
    if (op.type === 'media-favorite' && op.kind === 'gif' && !files.gifs.trusted(op.value?.url, op.value?.sig))
      throw Error('GIF indisponible.');
    return op;
  }
  async function readFile(route, query, range) {
    const find = (client) => [...sessions.values()].find((s) => s.client === client);
    return files.answer(route, query, range, {
      session: find,
      allowed: (client, id) => fileAllowed(find(client).who, id),
    });
  }
  async function filePart(id, key, offset, source) {
    const session = sessions.get(id);
    if (!session) throw Error('Connexion requise.');
    session.last = Date.now();
    accounts.allowed(db, session.who);
    return files.part(session.who, key, offset, source);
  }
  async function handle(id, action, input = {}) {
    if (action === 'mail-status') return {
        kumo: true,
        enabled: codes.ready(),
        maintenance: false,
        setup: !!options.setupCode && !db.state.people.length,
      };
    if (action === 'prelogin') {
      const name = String(input.name ?? '').slice(0, 254);
      return accounts.parameters(db, accounts.find(db, name), decoy(name));
    }
    if (action === 'resume') {
      const device = devices.find(input.device);
      if (!device) throw Error('Session terminée.', { cause: 'expired' });
      return open(id, device.who, input, device.id);
    }
    if (action === 'recovery-open') return accounts.openRecovery(db, input);
    if (action === 'registration-code') {
      checkSetup(input);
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
      const next = draft(db);
      let target;
      if (action === 'reset-key') target = await accounts.recover(next, input);
      else {
        const address = accounts.email(input.email);
        target = accounts.owner(db, address);
        if (!db.credentials[target]?.verified)
          throw Error('Code incorrect ou expiré. Demande un nouveau code si nécessaire.');
        if (!input.auth) accounts.validatePassword(input.password);
        codes.consume('reset', address, binding(target), input.code);
        await accounts.forget(next, target, input);
      }
      persist(next);
      invalidate(target);
      return { changed: true };
    }
    if (action === 'login') {
      // Hors de la file : vérifier un mot de passe ne suspend pas les discussions.
      const before = db;
      const who = await accounts.authenticate(before, action, input);
      accounts.allowed(db, who);
      if (!delta.same(before.credentials[who].hash, db.credentials[who].hash))
        throw Error('Identifiant ou mot de passe incorrect.');
      if (migrated) persist(db);
      const view = open(id, who, input);
      remember(id, input);
      return view;
    }
    if (action === 'register') {
      checkSetup(input);
      const next = draft(db);
      let verified = false;
      if (codes.ready() || input.code) {
        const { name, address } = accounts.registration(next, input);
        if (!input.auth) accounts.validatePassword(input.password);
        codes.consume('register', address, model.key(name), input.code);
        verified = true;
      }
      const who = await accounts.authenticate(next, action, input, verified);
      persist(next);
      const view = open(id, who, input);
      remember(id, input);
      return view;
    }
    if (action === 'logout') {
      // « keep » : fermer une fenêtre du bureau n'oublie pas l'appareil.
      const device = input.keep === true ? null : sessions.get(id)?.device;
      logout(id);
      if (device) {
        signOut(device);
        devices.revoke((known) => known === device);
      }
      return null;
    }
    const session = sessions.get(id);
    if (!session) throw Error('Connexion requise.');
    session.last = (options.clock || Date.now)();
    if (session.device) devices.touch(session.device);
    const { who, client } = session;
    accounts.allowed(db, who);
    if (!session.send) progress.seen(who);
    if (!db.credentials[who].email && !['email-code', 'email-change', 'auth-params', 'auth-upgrade'].includes(action)) {
      if (action === 'state' && !input.op) return view(who);
      throw Error('Ajoute ton adresse e-mail avant de continuer.');
    }
    if (action === 'auth-params') return accounts.parameters(db, who);
    if (action === 'auth-upgrade') {
      const next = draft(db);
      await accounts.upgrade(next, who, input);
      persist(next);
      // Même mot de passe : les appareils déjà autorisés le restent.
      devices.rebind(who);
      return { changed: true };
    }
    if (action === 'password-change') {
      const next = draft(db);
      await accounts.changePassword(next, who, input);
      persist(next);
      if (session.device) devices.rebind(who, session.device);
      invalidate(who, id);
      return { account: accounts.privateInfo(db, who) };
    }
    if (action === 'sessions-close') {
      if (!invalidate(who, id)) throw Error('Sessions fermées, mais non enregistrées. Réessaie.');
      return { done: true };
    }
    if (action === 'vault-change') {
      const next = draft(db);
      await accounts.changeVault(next, who, input);
      persist(next);
      push({ type: 'refresh' }, id);
      return { changed: true };
    }
    if (action === 'email-code') {
      const address = accounts.available(db, input.email, who);
      await accounts.checkPassword(db.credentials[who], input);
      await codes.issue('email', address, binding(who));
      return { sent: true };
    }
    if (action === 'email-change' || action === 'recovery-key') {
      const next = draft(db);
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
    if (fileActions.has(action)) return fileAction(session, action, input || {});
    if (action === 'signal') {
      if (input.type === 'ice') return options.ice?.(who) || [];
      if (input.type === 'activity') {
        if (typeof input.text !== 'string' || input.text.length > 120) throw Error('Activité invalide.');
        const text = input.text.replace(/[\x00-\x1f\x7f]/g, ' ').trim();
        if (text && !canShareActivity(id)) throw Error('Partage d’activité désactivé.');
        activity(id, text, text ? presence(input) : {});
        return null;
      }
      if (input.type === 'progress') {
        if (input.zone !== undefined) progress.zone(who, input.zone);
        return progress.details(who);
      }
      if (input.type === 'mutual') return model.extras.mutual(db.state, who, input.member, model.community);
      if (input.type === 'voice-room') {
        if (!model.mayRead(db.state, who, input.room, true)) throw Error('Salon indisponible.');
        const room = db.state.servers.flatMap((s) => s.channels).find((c) => c.id === input.room);
        return { count: occupants(room.id, who), limit: room.limit || 0 };
      }
      if (input.type === 'soundboard') {
        // Pré-écoute privée, sur demande. Le PCM ne voyage pas dans les instantanés.
        return model.sounds.lookup(db.state, who, input.server, input.id);
      }
      if (input.type === 'call') {
        const {room,kind,callId}=input;
        if(!['ring','answer','decline','cancel'].includes(kind)||typeof room!=='string'||!room.startsWith('dm-')||
           typeof callId!=='string'||!/^[a-zA-Z0-9-]{12,64}$/.test(callId)||!model.mayRead(db.state,who,room,true))
          throw Error('Appel indisponible.');
        if(kind==='ring'){
          if(session.rangAt>Date.now()-12000)throw Error('Patiente avant de rappeler.');
          session.rangAt=Date.now();
        }
        push({type:'call',user:who,room,kind,callId,from:client,at:Date.now()},id,
          p=>model.mayRead(db.state,p,room,true)&&(p!==who||kind==='answer'||kind==='decline'));
        return null;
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
          watching: typeof input.watching==="string"?input.watching.slice(0,128):"",
          muted: !!limits.mute || deaf || !!input.muted,
          deaf,
        };
        if (kind === 'ping') {
          const seats = space?.channels.find((c) => c.id === room)?.limit;
          if (seats && !live(session) && occupants(room, who) >= seats) {
            session.send?.({ type: 'voice-full', room });
            throw Error('Ce salon vocal est complet.');
          }
          if(!live(session)) session.joinedAt=now;
          session.voiceRoom = room;
          session.voiceUntil = now + 25000;
          session.voiceMuted = !!input.muted || !!input.deaf;
          session.voiceDeaf = !!input.deaf;
          session.voiceActive = !event.muted;
          // Deux personnes différentes au moins, micro et son actifs de part et d'autre.
          const counted =
            session.voiceActive &&
            [...sessions.values()].some((s) => s.who !== who && live(s) && s.voiceActive && s.send);
          progress.voice(who, { counted, streaming: event.streaming });
        } else if (!live(session)) throw Error('Rejoins d’abord le vocal.');
        if (kind === 'sound') {
          if (!space || limits.deaf || limits.mute || session.voiceMuted || db.state.timeouts?.[who] > now)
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
          progress.leaveVoice(who);
        } else if (kind === 'ice' || kind === 'sdp') {
          if (typeof to !== 'string') throw Error('Destinataire vocal manquant.');
          if (kind === 'ice') event.candidate = input.candidate;
          else event.sdp = input.sdp;
        } else if (kind !== 'ping') throw Error('Signal vocal inconnu.');
        if(kind==='ping'||kind==='leave')push({type:'voice-presence',room,user:who,kind,muted:event.muted,
          deaf:event.deaf,streaming:event.streaming,joinedAt:session.joinedAt},id,
          p=>allowed(p)&&!model.community.blocked(db.state,who,p));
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
      // Seuls les lecteurs du salon (ou le correspondant) le savent, et rien d'autre ne transite.
      const thread = typeof input.thread === 'string' ? input.thread.slice(0, 64) : undefined;
      push(
        { type: 'typing', cid: input.cid, active: !!input.active, thread, from: client, user: who, who },
        id,
        (p) => allowed(p) && !model.community.blocked(db.state, who, p),
      );
      return null;
    }
    if (action === 'staff-read') return model.admin.read(db.state, who, input);
    if (action !== 'state') throw Error('Action inconnue.');
    // Un nouvel essai après une coupure ne publie pas deux fois le même message.
    if (input?.op && !session.done.has(input.nonce)) {
      const next = draft(db, input.op.id);
      const checked = withFiles(who, input.op);
      model.apply(next.state, who, checked);
      persist(next, true);
      files.keep([...(checked.files || []), checked.file].filter(Boolean).map((f) => f.id));
      reward(who, input.op);
      if (typeof input.nonce === 'string') {
        session.done.add(input.nonce);
        if (session.done.size > 200) session.done.delete(session.done.values().next().value);
      }
      if (['profile', 'preferences', 'moderate'].includes(input.op.type)) {
        for (const [key, peer] of sessions)
          if ((input.op.type === 'moderate' || peer.who === who) && !canShareActivity(key)) activity(key, '');
      }
      if (input.op.type === 'moderate' && ['kick', 'ban'].includes(input.op.action))
        invalidate(input.op.member);
      // Un message ne réveille que les membres qui peuvent lire son salon.
      const { op } = input;
      const room = ['post', 'poll'].includes(op.type)
        ? op.channel
        : ['edit', 'react', 'vote', 'thread-create', 'thread-edit', 'thread-delete'].includes(op.type)
          ? next.state.messages.find((m) => m.id === op.id)?.channel
          : null;
      push({ type: 'refresh', presence: true }, id, (p) => !room || model.mayRead(db.state, p, room));
    }
    return answer(session, input);
  }
  // Ces actions ne modifient pas la base. Un e-mail lent ou un mot de passe à vérifier
  // ne retarde donc ni les messages, ni les signaux vocaux.
  const fileActions = new Set(['file-open', 'file-close', 'file-cancel', 'file-links', 'file-limits', 'gif-search']);
  const direct = new Set([
    ...fileActions,
    'login', 'prelogin', 'recovery-open', 'signal', 'mail-status', 'registration-code', 'reset-request', 'email-code']);
  function request(id, action, input) {
    const task = direct.has(action)
      ? handle(id, action, input)
      : pending.then(() => handle(id, action, input));
    if (!direct.has(action)) pending = task.catch(() => {});
    return task.then((data) => {
      const session = sessions.get(id),
        token = session?.token;
      // Le jeton de l'appareil n'est remis qu'une fois, à la connexion.
      if (token) delete session.token;
      return { data, client: session?.client, ...(token ? { device: token } : {}) };
    });
  }
  // Les sessions inactives quittent la mémoire après 12 h. Un appareil mémorisé en rouvrira une.
  function expire() {
    files.expire();
    const now = (options.clock || Date.now)();
    for (const [id, s] of sessions) {
      if (s.send && s.device) devices.touch(s.device);
      if (!s.send && now - s.last > 12 * 3600 * 1000) logout(id);
    }
    devices.flush();
  }
  return {
    request,
    subscribe,
    readFile,
    filePart,
    files,
    logout,
    expire,
    empty: () => !db.state.people.length,
    close() {
      beat();
      progress.flush();
      devices.flush();
      journal.compact(db);
    },
    beat,
    canShareActivity,
    has: (id) => sessions.has(id),
    isFounder: (id) => model.community.admin(db.state, sessions.get(id)?.who),
    user: (id) => (db.credentials[sessions.get(id)?.who]?.email ? sessions.get(id)?.who : undefined),
  };
}
module.exports = { createService };
