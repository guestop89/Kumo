'use strict';
// Liaison de l'application de bureau avec un serveur Kumo public. Le jeton reste
// dans le processus principal : la page ne le voit jamais.
const ACTIONS = new Set([
  'mail-status',
  'registration-code',
  'reset-request',
  'reset-confirm',
  'reset-key',
  'password-change',
  'email-code',
  'email-change',
  'recovery-key',
  'login',
  'register',
  'state',
  'signal',
  'vault-change',
  'sessions-close',
  'staff-read',
  'logout',
  'file-open',
  'file-close',
  'file-cancel',
  'file-links',
  'file-limits',
  'gif-search',
  'prelogin',
  'recovery-open',
  'auth-params',
  'auth-upgrade',
]);
const OPEN = new Set([
  'mail-status',
  'registration-code',
  'reset-request',
  'reset-confirm',
  'reset-key',
  'login',
  'register',
  'logout',
  'prelogin',
  'recovery-open',
]);
const offline = 'Connexion au serveur impossible. Vérifie ta connexion et réessaie.';
function normalize(value) {
  let text = String(value || '').trim();
  if (text && !/^[a-z]+:\/\//i.test(text)) text = 'https://' + text;
  let url;
  try {
    url = new URL(text);
  } catch {
    throw Error('Adresse invalide. Exemple : kumo.exemple.fr');
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))
    throw Error('L’adresse doit commencer par https://');
  return url.origin;
}
function createCloudClient({ fetch, version, send, origin = '', keeper = null }) {
  const profiles = new Map();
  const post = (base, action, input, token, signal) =>
    fetch(base + '/api/' + action, {
      method: 'POST',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Kumo-Version': version,
        Authorization: 'Bearer ' + (token || ''),
      },
      body: JSON.stringify(input || {}),
      signal,
    });
  function drop(id) {
    const profile = profiles.get(id);
    if (!profile) return;
    profiles.delete(id);
    clearTimeout(profile.timer);
    clearTimeout(profile.watchdog);
    profile.abort?.abort();
  }
  // Suivre le partage d'activité à travers les vues complètes et les différences.
  function observe(profile, view) {
    const { full, delta } = view?.sync || {};
    if (full) {
      profile.who = full.who;
      profile.allowed = full.activityAllowed;
      profile.settings = full.settings;
    } else if (delta) {
      if (Object.hasOwn(delta.set, 'activityAllowed')) profile.allowed = delta.set.activityAllowed;
      if (delta.set.settings) profile.settings = delta.set.settings;
    }
    const own = (full?.people || delta?.lists.people?.put || []).find((p) => p.id === profile.who);
    if (own) profile.status = own.status;
    profile.activity =
      profile.allowed !== false &&
      profile.settings?.shareActivity === true &&
      profile.settings.showOnline !== false &&
      profile.status !== 'offline';
  }
  async function listen(id, profile) {
    const current = () => profiles.get(id) === profile;
    clearTimeout(profile.timer);
    profile.abort?.abort();
    const abort = (profile.abort = new AbortController());
    const alive = () => {
      clearTimeout(profile.watchdog);
      profile.watchdog = setTimeout(() => abort.abort(), 50000);
      profile.watchdog.unref?.();
    };
    alive();
    try {
      const res = await post(profile.origin, 'events', {}, profile.token, abort.signal);
      if (res.status === 401) {
        if (!current()) return;
        // Serveur redémarré ou longue veille : l'appareil mémorisé rouvre une session.
        const again = await reopen(id, profile.origin);
        if (again?.data) send(id, { type: 'refresh', presence: true });
        else if (again) throw Error();
        else if (current()) {
          drop(id);
          send(id, { type: 'signed-out' });
        }
        return;
      }
      if (res.status === 426) {
        const { upgrade } = await res.json();
        if (current()) send(id, { type: 'upgrade', release: upgrade });
        return;
      }
      if (!res.ok) throw Error();
      const reader = res.body.getReader(),
        decoder = new TextDecoder();
      let part = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done || !current()) break;
        alive();
        if (profile.retries > 1) send(id, { type: 'reconnected' });
        profile.retries = 0;
        part += decoder.decode(value, { stream: true });
        const lines = part.split('\n');
        part = lines.pop();
        for (const line of lines) if (line) send(id, JSON.parse(line));
      }
    } catch {
      /* Coupure ou silence prolongé : une nouvelle tentative suit. */
    }
    clearTimeout(profile.watchdog);
    if (!current()) return;
    if (++profile.retries === 2) send(id, { type: 'disconnected' });
    const delay = profile.retries === 1 ? 250 : Math.min(15000, 500 * 2 ** (profile.retries - 1));
    profile.timer = setTimeout(() => listen(id, profile), delay * (0.7 + Math.random() * 0.6));
    profile.timer.unref?.();
  }
  function adopt(id, base, result) {
    const next = { origin: base, token: result.token, retries: 0 };
    observe(next, result.data);
    drop(id);
    profiles.set(id, next);
    listen(id, next);
    delete result.token;
  }
  // Rend la réponse de connexion, {} si le serveur est injoignable, ou null s'il faut un mot de passe.
  const opening = new Map();
  function reopen(id, ...rest) {
    if (!opening.has(id)) opening.set(id, renew(id, ...rest).finally(() => opening.delete(id)));
    return opening.get(id);
  }
  async function renew(id, base, input, alive = () => true) {
    const device = keeper?.get(base);
    if (!device) return null;
    try {
      const res = await post(base, 'resume', { have: input?.have || '', device }, '', AbortSignal.timeout(25000));
      const result = await res.json();
      if (res.status === 401) {
        keeper.drop(base, device);
        return null;
      }
      if (!res.ok || !result.token) return { failed: result };
      if (!alive() || base !== origin) {
        post(base, 'logout', { keep: true }, result.token).catch(() => {});
        return {};
      }
      adopt(id, base, result);
      return result;
    } catch {
      return {};
    }
  }
  async function request(id, action, input, alive = () => true) {
    if (!ACTIONS.has(action)) return { error: 'Action indisponible sur ce compte.' };
    if (!origin) return { error: 'Indique d’abord l’adresse de ton serveur Kumo.' };
    const profile = profiles.get(id),
      base = profile?.origin || origin;
    if (!profile && !OPEN.has(action)) {
      const again = action === 'state' && !input?.op && (await reopen(id, base, input, alive));
      if (again?.data) return again;
      if (again) return { error: again.failed?.error || offline, upgrade: again.failed?.upgrade };
      return { expired: true, error: 'Session terminée.' };
    }
    if (input?.remember === true && !keeper?.available()) input = { ...input, remember: false };
    try {
      const heavy = input?.op?.image || input?.op?.box;
      const res = await post(base, action, input, profile?.token, AbortSignal.timeout(heavy ? 90000 : 25000));
      const result = await res.json();
      if (res.status === 401) {
        // Le flux d'événements a déjà rouvert une session entre-temps.
        if (profile && profiles.get(id) && profiles.get(id) !== profile) return request(id, action, input, alive);
        const again = profile && (await reopen(id, base, input));
        // Le serveur n'a rien appliqué : la même demande peut repartir avec la nouvelle session.
        if (again?.data) return action === 'state' && !input?.op ? again : request(id, action, input, alive);
        if (again) return { error: offline };
        drop(id);
        return { error: result.error || 'Session terminée.', expired: true };
      }
      if (!res.ok || result.error)
        return { error: result.error || 'Serveur indisponible.', upgrade: result.upgrade };
      if (result.token) {
        drop(id);
        // La fenêtre a pu être fermée pendant la connexion.
        if (!alive() || base !== origin) {
          post(base, 'logout', {}, result.token).catch(() => {});
          return { error: 'Session terminée.' };
        }
        // Le jeton durable reste dans ce processus. La page sait seulement s'il a pu être gardé.
        if (result.device) result.remembered = keeper.set(base, result.device);
        else keeper?.drop(base);
        delete result.device;
        adopt(id, base, result);
      } else if (profile && action === 'state') observe(profile, result.data);
      return result;
    } catch {
      return { error: offline };
    } finally {
      if (action === 'logout') {
        drop(id);
        if (input?.keep !== true) keeper?.drop(base);
      }
    }
  }
  // Une partie de fichier. Le jeton est ajouté ici, hors de portée de la page.
  async function part(id, file, offset, bytes) {
    const profile = profiles.get(id);
    if (!profile) return { expired: true, error: 'Session terminée.' };
    try {
      const res = await fetch(profile.origin + '/api/file-part', {
        method: 'POST',
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Kumo-Version': version,
          'X-Kumo-File': String(file),
          'X-Kumo-Offset': String(offset),
          Authorization: 'Bearer ' + profile.token,
        },
        body: bytes,
        signal: AbortSignal.timeout(180000),
      });
      const result = await res.json();
      return res.ok ? result : { error: result.error || 'Serveur indisponible.' };
    } catch {
      return { error: offline };
    }
  }
  // Lecture par l'adresse signée que le serveur a déjà remise à la page.
  function read(route, range) {
    return fetch(origin + '/' + route, {
      redirect: 'error',
      credentials: 'omit',
      headers: range ? { Range: range } : {},
    });
  }
  async function connect(value) {
    const next = normalize(value);
    let res, body;
    try {
      res = await post(next, 'mail-status', {}, '', AbortSignal.timeout(12000));
      body = await res.json();
    } catch {
      throw Error('Aucun serveur Kumo ne répond à cette adresse.');
    }
    if (res.status === 426)
      throw Error('Ce serveur utilise Kumo ' + body.upgrade?.version + '. Installe la même version.');
    if (!res.ok || body.data?.kumo !== true) throw Error('Aucun serveur Kumo ne répond à cette adresse.');
    if (next !== origin)
      for (const id of [...profiles.keys()]) {
        close(id);
        send(id, { type: 'signed-out' });
      }
    origin = next;
    return origin;
  }
  // Fermeture d'une fenêtre : libérer aussi la session du serveur.
  function close(id) {
    const profile = profiles.get(id);
    drop(id);
    if (profile)
      post(profile.origin, 'logout', { keep: true }, profile.token, AbortSignal.timeout(5000)).catch(() => {});
  }
  return { request, part, read, connect, close, profile: (id) => profiles.get(id), origin: () => origin };
}
module.exports = { createCloudClient, normalize };
