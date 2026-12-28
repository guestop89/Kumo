'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createService } = require('./service.cjs');
const model = require('./dist/model.js');

function signalPCM(frames = 3200) {
  const bytes = Buffer.alloc(frames * 2);
  for (let i = 0; i < frames; i++) bytes.writeInt16LE(Math.round(4000 * Math.sin(i / 5)), i * 2);
  return bytes.toString('base64');
}

test('Soundboard : durée réelle, silence, limites personnelles, visibilité et retrait', () => {
  const state = model.initialState();
  for (const name of ['Orange', 'Sauge']) model.addUser(state, name);
  const add = (name, pcm = signalPCM(), props = {}) =>
    model.apply(state, 0, { type: 'sound-add', name, pcm, ...props });
  for (const pcm of ['', '!!!=', signalPCM(100), signalPCM(80001), Buffer.alloc(8000).toString('base64')])
    assert.throws(() => add('Test', pcm));
  assert.equal(state.sounds, undefined);
  for (let i = 0; i < 3; i++) add('Note ' + i);
  assert.throws(() => add('Encore'));
  assert.equal(model.snapshot(state, 1).sounds.length, 0);
  const clip = state.sounds[0];
  assert.throws(() => model.apply(state, 1, { type: 'sound-delete', id: clip.id }));
  model.apply(state, 0, { type: 'sound-delete', id: clip.id });
  add('Nouveau', signalPCM(80000));
  assert.equal(state.sounds.at(-1).duration, 5);
  for (let i = 0; i < model.sounds.maxServer; i++) add('Club ' + i, signalPCM(), { server: 'home-0' });
  assert.throws(() => add('Encore', signalPCM(), { server: 'home-0' }));
  assert.equal(model.snapshot(state, 1).sounds.length, 0);
  assert(!JSON.stringify(model.snapshot(state, 0)).includes(signalPCM()));
});

test('Vocal : diffusion authentifiée, limitée au salon, restrictions du serveur et anti-spam', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kumo-voice-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const db = path.join(dir, 'vocal.json');
  const service = createService(db, { enabled: () => false });
  const events = [[], [], [], []];
  for (const [i, name] of ['Source', 'Oreille', 'Absent', 'Sourdine'].entries()) {
    await service.request(i, 'register', {
      name,
      email: name + '@example.test',
      password: crypto.randomUUID(),
      langue: 'fr',
    });
    service.subscribe(i, (m) => {
      if (m.type === 'voice') events[i].push(m);
    });
  }
  const server = 'home-0',
    room = server + '-lounge';
  const op = async (id, type, fields) =>
    (await service.request(id, 'state', { op: { type, ...fields } })).data;
  const signal = (id, kind, props) => service.request(id, 'signal', { type: 'voice', room, kind, ...props });
  const restrict = (member, limit, enabled) => op(0, 'space-voice', { member, limit, enabled, server });
  const invite = (await op(0, 'space-invite', { server })).spaceInvites[0];
  await assert.rejects(signal(1, 'ping'));
  for (const i of [1, 2, 3]) await op(i, 'space-join', { code: invite.code });
  const pcm = signalPCM();
  const owned = (await op(1, 'sound-add', { name: 'Mon son', pcm })).sounds[0];
  const clip = (await op(0, 'sound-add', { server, name: 'Serveur', pcm })).sounds[0];
  await assert.rejects(op(1, 'sound-add', { server, name: 'Interdit', pcm }));
  await assert.rejects(op(1, 'sound-delete', { server, id: clip.id }));
  await assert.rejects(service.request(0, 'signal', { type: 'soundboard', server, id: owned.id }));
  const preview = await service.request(1, 'signal', { type: 'soundboard', server, id: clip.id });
  assert.equal(preview.data.pcm, pcm);
  await assert.rejects(signal(1, 'sound', { id: owned.id }));
  for (const i of [0, 1, 3]) await signal(i, 'ping');
  await assert.rejects(signal(0, 'sound', { id: owned.id }));
  await restrict(1, 'mute', true);
  await signal(1, 'ping', { muted: false, user: 0 });
  assert.equal(events[0].at(-1).muted, true);
  assert.equal(events[0].at(-1).user, 1);
  await assert.rejects(signal(1, 'sound', { id: owned.id }));
  await restrict(1, 'mute', false);
  await restrict(3, 'deaf', true);
  await signal(1, 'sound', { id: owned.id, user: 3, clip: { pcm: 'truc' } });
  assert.equal(events[0].at(-1).clip.pcm, pcm);
  assert.equal(events[0].at(-1).user, 1);
  assert(!events[2].length);
  assert(!events[3].some((e) => e.kind === 'sound'));
  await assert.rejects(signal(1, 'sound', { id: owned.id }), /Attends/);
  await assert.rejects(signal(0, 'sound', { id: clip.id }), /Attends/);
  await signal(1, 'leave');
  await assert.rejects(signal(1, 'sound', { id: owned.id }), /Rejoins/);
  await op(0, 'remove-member', { member: 1, server });
  await assert.rejects(signal(1, 'ping'));
  await assert.rejects(service.request(1, 'signal', { type: 'soundboard', server, id: clip.id }));
});

test('WebRTC : coupure à la source, mixage local et levée de restriction sans rallumer le micro', async () => {
  const effects = [],
    events = [];
  let receive;
  const room = 'vocal';
  const space = { members: [1, 2], channels: [{ id: room, group: 2 }], owner: 1 };
  const mic = {
    enabled: true,
    stop() {
      this.stopped = true;
    },
  };
  class Connection {
    addTrack(track) {
      return {
        track,
        async replaceTrack(next) {
          this.track = next;
        },
      };
    }
    close() {}
  }
  const context = {
    data: { servers: [space] },
    navigator: {
      mediaDevices: {
        getUserMedia: async () => ({ getTracks: () => [mic], getAudioTracks: () => [mic] }),
      },
    },
    RTCPeerConnection: Connection,
    Audio: class {},
    window: { RTCPeerConnection: Connection, addEventListener() {}, dispatchEvent() {} },
    document: { addEventListener() {} },
    KumoStore: {
      id: 'a',
      on(fn) {
        receive = fn;
      },
      signal: (m) => events.push(m),
    },
    KumoVoiceControls: { effect: (...args) => effects.push(args) },
    KumoSpacesModel: model.spaces,
    Event,
    setTimeout, clearTimeout,
    setInterval() {},
    clearInterval() {},
  };
  const src = ['sounds', 'voice-quality', 'voice']
    .map((name) => fs.readFileSync(require.resolve('./dist/' + name + '.js'), 'utf8'))
    .join('\n');
  const voice = require('node:vm').runInNewContext(src + '\nVoice;', context);
  await voice.join(room, 1);
  const event = { type: 'voice', room, kind: 'ping', user: 2, from: 'b' };
  await receive(event);
  await receive(event);
  const remote = voice.peers.get('b');
  assert.equal(remote.sender.track, mic);
  voice.setLevel(2, 50);
  voice.setVolume(80);
  assert.equal(remote.audio.volume, 0.4);
  voice.sync({ ...space, voiceLimits: { 2: { deaf: true } } });
  assert.equal(remote.sender.track, null);
  assert(remote.audio.muted);
  voice.sync({ ...space, voiceLimits: { 1: { mute: true } } });
  assert.equal(remote.sender.track, mic);
  assert(!remote.audio.muted);
  assert(voice.locked('mic'));
  assert(!voice.locked('sound'));
  assert(!mic.enabled);
  assert(events.at(-1).muted);
  voice.sync(space);
  assert(!voice.locked('mic'));
  assert(!mic.enabled);
  voice.muted = false;
  voice.update();
  assert(mic.enabled);
  await receive({ ...event, kind: 'leave' });
  voice.stop();
  assert(mic.stopped);
  assert.deepEqual(effects, [
    ['join', 1],
    ['join', 2],
    ['leave', 2],
    ['leave', 1],
  ]);
});
