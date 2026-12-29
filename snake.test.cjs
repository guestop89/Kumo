'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { create, step, turn, W } = require('./dist/snake.js');

test('Snake classique bloque les demi-tours et termine la partie au mur', () => {
  const s = create();
  assert.equal(turn(s, 'gauche'), false);
  s.body[0][0] = W - 1;
  assert.equal(step(s).kind, 'fin');
  assert.equal(s.over, 'mur');
});

test('Snake infini traverse le bord et perd sa queue en cas de morsure', () => {
  const s = create('infini');
  s.body = [[W-1, 3], [W-2, 3], [W-3, 3]];
  step(s);
  assert.deepEqual(s.body[0], [0, 3]);
  s.body = [[0, 3], [0, 2], [1, 2], [1, 3], [2, 3]];
  assert.equal(step(s).kind, 'coupe');
  assert.equal(s.cuts, 1);
  assert.equal(s.over, '');
});

test('Snake fait apparaître une pomme dorée à la cinquième pomme', () => {
  const s = create();
  s.apples = 4;
  s.apple = [6, 7];
  assert.equal(step(s, () => 0).kind, 'pomme');
  assert.equal(s.score, 10);
  assert.deepEqual(s.apple, [0, 0]);
  assert.deepEqual(s.gold, [1, 0]);
  step(s);
  assert.equal(s.body.length, 4);
});
