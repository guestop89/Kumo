'use strict';
function onlineStore(desktop) {
  const listeners = new Set();
  let id = sessionStorage.getItem('kumo.cloud') || '',
    stamp = '',
    cursor = 0,
    timer,
    generation = 0;
  const receive = (m) => {
    if (m.from !== id) for (const handler of listeners) handler(m);
  };
  async function request(action, input = {}) {
    let out,
      expired = false;
    if (desktop) {
      out = await desktop.request(action, input);
      expired = out.expired;
    } else {
      const res = await fetch('/api/' + action, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Kumo-Version': currentRelease,
          'X-Kumo-Session': sessionStorage.getItem('kumo.auth') || '',
        },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(18000),
      });
      out = await res.json();
      expired = res.status === 401;
      if (!res.ok && !out.error) throw Error('Connexion interrompue.');
    }
    if (out.upgrade) KumoRelease.requireUpdate(out.upgrade);
    if (expired && id) {
      clearTimeout(timer);
      generation++;
      id = '';
      sessionStorage.removeItem('kumo.cloud');
      sessionStorage.removeItem('kumo.auth');
      if (data) {
        receive({ type: 'signed-out' });
      }
    }
    if (out.error) throw Error(out.error);
    if (out.client) {
      if (!desktop && out.token) sessionStorage.setItem('kumo.auth', out.token);
      id = out.client;
      sessionStorage.setItem('kumo.cloud', id);
      stamp = out.online;
    }
    return Object.hasOwn(out, 'data') ? out.data : out;
  }
  async function watch(gen) {
    if (!id || gen !== generation) return;
    try {
      const r = await request('events', { cursor });
      if (gen !== generation) return;
      document.body.classList.remove('lost-network');
      if (data && (data.revision < r.revision || r.online !== stamp))
        receive({ type: 'refresh', presence: true });
      for (const ev of r.events) receive(ev);
      cursor = r.cursor;
    } catch {
      document.body.classList.add('lost-network');
    }
    if (gen === generation)
      timer = setTimeout(() => watch(gen), Voice.room ? 900 : document.hidden ? 10000 : 2600);
  }
  async function login(action, input) {
    const state = await request(action, input);
    const opened = await cryptoDM.open(state);
    clearTimeout(timer);
    cursor = 0;
    watch(++generation);
    return opened;
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && id) {
      clearTimeout(timer);
      watch(++generation);
    }
  });
  desktop?.onEvent(receive);
  return {
    shared: true,
    online: true,
    desktop,
    get id() {
      return id;
    },
    uuid: () => crypto.randomUUID(),
    account: request,
    login,
    async resume() {
      if (!id) return null;
      try {
        return await login('state');
      } catch {
        return null;
      }
    },
    async logout() {
      ++generation;
      clearTimeout(timer);
      try {
        await request('logout');
      } catch (e) {
        if (!desktop) throw e;
      }
      cryptoDM.lock();
      id = '';
      sessionStorage.removeItem('kumo.cloud');
      sessionStorage.removeItem('kumo.auth');
    },
    on: (f) => listeners.add(f),
    signal: (m) => request('signal', m).catch(() => {}),
    state: async (_, op) => cryptoDM.open(await request('state', { op: await cryptoDM.seal(op) })),
  };
}
