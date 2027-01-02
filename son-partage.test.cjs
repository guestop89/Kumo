'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('./son.cjs');

const node = (id, props) => ({ id, type: 'PipeWire:Interface:Node', info: { props } });
const port = (id, node, direction, channel, extra = {}) => ({ id, type: 'PipeWire:Interface:Port', info: { direction, props: { 'node.id': node, 'audio.channel': channel, ...extra } } });
const dump = [
  { id: 5, type: 'PipeWire:Interface:Client', info: { props: { 'application.process.id': 900 } } },
  node(10, { 'node.name': 'kumo-partage', 'media.class': 'Audio/Sink' }),
  port(11, 10, 'input', 'FL'), port(12, 10, 'input', 'FR'), port(13, 10, 'output', 'FL', { 'port.monitor': true }),
  node(20, { 'node.name': 'jeu', 'media.class': 'Stream/Output/Audio', 'application.process.id': 700 }),
  port(21, 20, 'output', 'FL'), port(22, 20, 'output', 'FR'), port(23, 20, 'output', 'RL'), port(24, 20, 'output', 'LFE'),
  node(30, { 'node.name': 'Kumo', 'media.class': 'Stream/Output/Audio', 'application.process.id': 800 }), port(31, 30, 'output', 'FL'),
  node(40, { 'node.name': 'autre', 'media.class': 'Stream/Output/Audio', 'client.id': 5 }), port(41, 40, 'output', 'MONO'),
  node(50, { 'node.name': 'micro', 'media.class': 'Stream/Input/Audio' }), port(51, 50, 'input', 'FL'),
];
test('Son du partage : tous les programmes sauf Kumo, chaque voie du bon côté', () => {
  const s = create({ platform: 'linux' });
  assert.deepEqual(s.pairs(dump, [800]), [[21, 11], [22, 12], [23, 11], [41, 11], [41, 12]]);
  assert.deepEqual(s.pairs(dump, [800, 900]), [[21, 11], [22, 12], [23, 11]]);
  assert.deepEqual(s.pairs([], []), []);
});
test('Son du partage : tout est retiré à la fin, et un outil absent n’empêche pas le partage', async () => {
  const calls = [];
  const run = (file, args, _o, done) => {
    calls.push(file.split('/').at(-1) + ' ' + args.slice(0, 2).join(' '));
    if (args[0] === 'list') return done(null, '7\tmodule-null-sink\tsink_name=kumo-partage\n8\tautre\n');
    if (args[0] === 'load-module') return done(null, String(100 + calls.length));
    done(null, file.endsWith('pw-dump') ? JSON.stringify(dump) : '');
  };
  const s = create({ run, mine: () => [800], platform: 'linux' });
  assert.ok((await s.set(true)).label);
  assert.ok(calls.includes('pactl unload-module 7') && !calls.includes('pactl unload-module 8'));
  assert.equal(calls.filter((c) => c.startsWith('pw-link')).length, 5);
  await s.set(false);
  assert.equal(calls.filter((c) => c.startsWith('pactl unload-module 1')).length, 2);
  const broken = create({ run: (_f, _a, _o, done) => done(Error('absent')), platform: 'linux' });
  assert.deepEqual(await broken.set(true), { none: true });
});
