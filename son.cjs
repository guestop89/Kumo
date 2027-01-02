'use strict';
// Son du partage d'écran sous Linux. PipeWire relie le son des autres programmes à une entrée virtuelle,
// en plus de leur sortie habituelle : rien ne change pour les oreilles. Le son de Kumo n'y est jamais
// relié, sinon les amis s'entendraient en écho. Tout est retiré à la fin du partage.
const { execFile } = require('node:child_process');
const SINK = 'kumo-partage',
  SOURCE = 'kumo-son',
  LABEL = 'Son-du-partage-Kumo';

function create({ run = execFile, mine = () => [], platform = process.platform } = {}) {
  const call = (file, args, max = 2e7) =>
    new Promise((ok, no) => run(file, args, { timeout: 5000, maxBuffer: max, encoding: 'utf8' }, (error, out) => (error ? no(error) : ok(String(out)))));
  let modules = [],
    timer = null,
    linked = new Set(),
    busy = Promise.resolve();

  // Programmes qui jouent du son, sans Kumo ni les entrées virtuelles. Rend les paires de ports à relier.
  function pairs(dump, own) {
    const ours = new Set(own.map(Number));
    const nodes = new Map(),
      clients = new Map(),
      ports = new Map();
    for (const o of dump) {
      const p = o.info?.props || {};
      if (/:Client$/.test(o.type || '')) clients.set(o.id, Number(p['application.process.id'] || p['pipewire.sec.pid']) || 0);
      if (/:Node$/.test(o.type || '')) nodes.set(o.id, p);
      if (/:Port$/.test(o.type || '')) {
        const node = Number(p['node.id']);
        if (!ports.has(node)) ports.set(node, []);
        ports.get(node).push({ id: o.id, out: o.info.direction === 'output', channel: p['audio.channel'] || '', monitor: p['port.monitor'] === true || p['port.monitor'] === 'true' });
      }
    }
    const sink = [...nodes].find(([, p]) => p['node.name'] === SINK)?.[0];
    if (sink === undefined) return [];
    const ins = (ports.get(sink) || []).filter((p) => !p.out),
      to = (channel) => ins.find((p) => p.channel === channel);
    const list = [];
    for (const [id, p] of nodes) {
      if (p['media.class'] !== 'Stream/Output/Audio') continue;
      const pid = Number(p['application.process.id']) || clients.get(Number(p['client.id'])) || 0;
      if (ours.has(pid) || /^kumo$/i.test(p['application.name'] || '') || [SINK, SOURCE].some((n) => String(p['node.name'] || '').includes(n))) continue;
      for (const out of (ports.get(id) || []).filter((x) => x.out && !x.monitor))
        // Un son mono ou centré va des deux côtés.
        for (const target of ['FL', 'FR'].includes(out.channel) ? [to(out.channel)] : /^(?:MONO|FC|AUX0|)$/.test(out.channel) ? [to('FL'), to('FR')] : /^.L$/.test(out.channel) ? [to('FL')] : /^.R$/.test(out.channel) ? [to('FR')] : []) if (target) list.push([out.id, target.id]);
    }
    return list;
  }
  async function link() {
    const dump = JSON.parse(await call('/usr/bin/pw-dump', []));
    const now = pairs(dump, mine());
    const keys = new Set(now.map((p) => p.join('>')));
    for (const key of linked) if (!keys.has(key)) linked.delete(key);
    for (const [a, b] of now) {
      const key = a + '>' + b;
      if (linked.has(key)) continue;
      linked.add(key);
      await call('/usr/bin/pw-link', [String(a), String(b)]).catch(() => {});
    }
  }
  // Restes d'un arrêt brutal.
  async function sweep() {
    const text = await call('/usr/bin/pactl', ['list', 'short', 'modules']).catch(() => '');
    for (const line of text.split('\n')) if (line.includes(SINK)) await call('/usr/bin/pactl', ['unload-module', line.split('\t')[0]]).catch(() => {});
  }
  async function begin() {
    await end();
    await sweep();
    const load = async (...args) => {
      const id = (await call('/usr/bin/pactl', ['load-module', ...args])).trim();
      if (!/^\d+$/.test(id)) throw Error('module');
      modules.push(id);
    };
    try {
      await load('module-null-sink', 'sink_name=' + SINK, 'channels=2', 'channel_map=front-left,front-right', 'sink_properties=device.description=' + LABEL + '-Sortie');
      await load('module-remap-source', 'master=' + SINK + '.monitor', 'source_name=' + SOURCE, 'source_properties=device.description=' + LABEL);
      await link();
    } catch (error) {
      await end();
      throw error;
    }
    // Un jeu lancé pendant le partage est relié à son tour.
    timer = setInterval(() => (busy = busy.then(link).catch(() => {})), 3000);
    timer.unref?.();
    return { label: LABEL };
  }
  async function end() {
    clearInterval(timer);
    timer = null;
    linked = new Set();
    const old = modules.reverse();
    modules = [];
    for (const id of old) await call('/usr/bin/pactl', ['unload-module', id]).catch(() => {});
  }
  return {
    pairs,
    async set(on) {
      if (platform !== 'linux') return {};
      try {
        if (on) return await begin();
        await end();
        return {};
      } catch {
        // PulseAudio seul, ou outils absents : le partage part sans son.
        return { none: true };
      }
    },
  };
}
module.exports = { create, LABEL };
