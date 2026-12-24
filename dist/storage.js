'use strict';
const cryptoDM = KumoDM.create();
const KumoStore = (() => {
  const desktop = window.kumoDesktop;
  if (desktop?.online || document.documentElement.hasAttribute('data-online')) return onlineStore(desktop);
  const shared = document.documentElement.hasAttribute('data-shared');
  const uuid = () =>
    crypto.randomUUID?.() ||
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const b = crypto.getRandomValues(new Uint8Array(1))[0];
      return (c === 'x' ? b % 16 : 8 + (b % 4)).toString(16);
    });
  let id = uuid(),
    bus,
    token = '',
    stream,
    db,
    who = null;
  const listeners = new Set();
  const receive = (event) => {
    if (event && event.from !== id) for (const fn of listeners) fn(event);
  };
  desktop?.onEvent(receive);

  // L'aperçu autonome a son propre stockage local. Les clients connectés utilisent le serveur.
  function open() {
    return new Promise((ok, fail) => {
      const req = indexedDB.open('kumo-v2', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kumo');
      req.onerror = () => fail(Error('Stockage local indisponible.'));
      req.onsuccess = () => ok(req.result);
    });
  }
  async function local(action, input) {
    if (action === 'mail-status') return { enabled: false };
    db ||= await open();
    const run = async () => {
      const store = (mode) => db.transaction('kumo', mode).objectStore('kumo');
      const state = await new Promise((ok, fail) => {
        const req = store('readonly').get('data');
        req.onsuccess = () => ok(req.result || KumoAccounts.fresh());
        req.onerror = () => fail(req.error);
      });
      const migrated = KumoAccounts.migrate(state);
      const auth = action === 'login' || action === 'register';
      const recovery = action === 'reset-key';
      const current = auth ? await KumoAccounts.authenticate(state, action, input) : who;
      if (current === null && !recovery) throw Error('Connexion requise.');
      if (!recovery) {
        KumoAccounts.allowed(state, current);
        if (!state.credentials[current].email && action !== 'email-change') {
          if (auth || (action === 'state' && !input?.op)) {
            who = current;
            return { who, needsEmail: true, account: KumoAccounts.privateInfo(state, current) };
          }
          throw Error('Adresse e-mail requise.');
        }
      }
      let key, revoked;
      if (action === 'password-change') {
        await KumoAccounts.checkPassword(state.credentials[current], input.current);
        await KumoAccounts.reset(state, current, input.password);
      }
      if (action === 'password-change' || action === 'sessions-close')
        bus?.postMessage({ type: 'revoke', who: current });
      if (action === 'sessions-close') return { done: true };
      if (action === 'vault-change') await KumoAccounts.changeVault(state, current, input);
      if (action === 'email-change') await KumoAccounts.changeEmail(state, current, input);
      if (action === 'recovery-key') key = await KumoAccounts.makeRecovery(state, current, input);
      if (recovery) revoked = await KumoAccounts.recover(state, input);
      if (action === 'state' && input?.op) KumoModel.apply(state.state, current, input.op);
      if (
        migrated ||
        ['register', 'password-change', 'vault-change', 'email-change', 'recovery-key', 'reset-key'].includes(
          action,
        ) ||
        input?.op
      ) {
        await new Promise((ok, fail) => {
          const s = store('readwrite');
          s.transaction.oncomplete = ok;
          s.transaction.onabort = () => fail(Error('Enregistrement impossible.'));
          s.put(state, 'data');
        });
        if (recovery) {
          if (window.BroadcastChannel) {
            const revoke = new BroadcastChannel('kumo-v2');
            revoke.postMessage({ type: 'revoke', who: revoked });
            revoke.close();
          }
          return { changed: true };
        }
        if (input?.op?.type === 'moderate' && ['ban', 'kick'].includes(input.op.action))
          bus?.postMessage({ type: 'revoke', who: input.op.member });
        bus?.postMessage({ type: 'refresh', from: id });
      }
      who = current;
      const account = KumoAccounts.privateInfo(state, current);
      if (['email-change', 'password-change', 'recovery-key'].includes(action)) return { account, key };
      return { ...KumoModel.snapshot(state.state, who, new Set([who, ...presence.values()])), account };
    };
    return navigator.locks ? navigator.locks.request('kumo-v2-write', run) : run();
  }
  const presence = new Map();
  function openChannel() {
    if (bus || !window.BroadcastChannel) return;
    bus = new BroadcastChannel('kumo-v2');
    bus.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'revoke') {
        if (msg.who === who) receive({ type: 'signed-out' });
        return;
      }
      if (msg.type === 'online' || msg.type === 'offline') {
        if (msg.type === 'online') {
          if (!presence.has(msg.from)) bus.postMessage({ type: 'online', from: id, who });
          presence.set(msg.from, msg.who);
        } else presence.delete(msg.from);
        receive({ type: 'refresh', presence: true });
      } else receive(msg);
    };
    bus.postMessage({ type: 'online', from: id, who });
    window.addEventListener('pagehide', () => bus.postMessage({ type: 'offline', from: id, who }));
  }
  function options(input) {
    return {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Kumo-Version': currentRelease,
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify(input || {}),
    };
  }
  async function request(action, input) {
    if (!desktop && !shared) return local(action, input);
    let response;
    if (desktop) response = await desktop.request(action, input);
    else {
      const res = await fetch('api/' + action, options(input));
      if (res.status === 401 && token) {
        sessionStorage.removeItem('kumo.token');
        location.reload();
      }
      response = await res.json();
    }
    if (response.upgrade) KumoRelease.requireUpdate(response.upgrade);
    if (response.error) throw Error(response.error);
    if (response.token) {
      token = response.token;
      sessionStorage.setItem('kumo.token', token);
    }
    if (response.client) id = response.client;
    return response.data;
  }
  async function subscribe() {
    stream?.abort();
    const abort = new AbortController();
    stream = abort;
    try {
      const res = await fetch('api/events', { ...options(), signal: abort.signal });
      if (res.status === 401) {
        sessionStorage.removeItem('kumo.token');
        return location.reload();
      }
      if (res.status === 426) {
        KumoRelease.requireUpdate((await res.json()).upgrade);
        return;
      }
      if (!res.ok) throw Error();
      const reader = res.body.getReader(),
        decoder = new TextDecoder();
      let part = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        part += decoder.decode(value, { stream: true });
        const lines = part.split('\n');
        part = lines.pop();
        for (const line of lines) if (line) receive(JSON.parse(line));
      }
    } catch {}
    if (!abort.signal.aborted && token) {
      receive({ type: 'disconnected' });
      setTimeout(() => {
        if (token) subscribe();
      }, 2400);
    }
  }
  async function login(action, input) {
    const data = await request(action, input);
    who = data.who;
    if (shared) subscribe();
    else if (!desktop) openChannel();
    return data.needsEmail ? data : cryptoDM.open(data);
  }
  async function resume() {
    if (shared) token = sessionStorage.getItem('kumo.token') || '';
    if (!token && !desktop) return null;
    try {
      return await login('state');
    } catch {
      return null;
    }
  }
  async function logout() {
    stream?.abort();
    if (desktop || shared) await request('logout');
    cryptoDM.lock();
    who = null;
    token = '';
    sessionStorage.removeItem('kumo.token');
  }
  function signal(msg) {
    if (desktop || shared) request('signal', msg).catch(() => {});
    else bus?.postMessage({ ...msg, from: id });
  }
  return {
    get id() {
      return id;
    },
    uuid,
    shared,
    desktop,
    signal,
    login,
    logout,
    resume,
    account: request,
    on: (fn) => listeners.add(fn),
    state: async (_, op) => cryptoDM.open(await request('state', { op: await cryptoDM.seal(op) })),
  };
})();
