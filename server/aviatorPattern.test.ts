import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AVIATOR_GAME_1_PATTERN,
  createAviatorPatternSequencer,
} from './aviatorPattern';

const EXPECTED_PATTERN = [
  1.24, 2.15, 1.08, 3.76, 1.52, 7.21, 1.11, 2.84, 1.67, 4.32,
  1.03, 5.18, 2.42, 1.89, 12.65, 1.31, 3.14, 1.06, 2.73, 8.42,
  1.48, 6.15, 2.09, 1.22, 15.84, 3.61, 1.77, 4.95, 1.02, 2.31,
  9.18, 1.56, 3.28, 1.14, 21.47, 2.65, 1.91, 5.72, 1.37, 4.16,
  1.05, 13.29, 2.18, 1.63, 7.84, 3.92, 1.26, 2.57, 18.63, 1.72,
  1.09, 6.48, 2.94, 1.43, 11.25, 3.17, 1.18, 5.36, 2.46, 1.81,
  24.91, 4.73, 1.12, 3.54, 8.19, 2.27, 1.68, 14.72, 1.39, 6.83,
  2.11, 1.94, 32.58, 3.86, 1.07, 4.61, 2.78, 10.34, 1.59, 19.86,
  2.36, 1.16, 5.94, 3.42, 1.73, 42.15, 7.63, 2.04, 1.28, 16.91,
  4.27, 1.84, 3.09, 28.74, 1.46, 2.62, 67.38,
];

test('AVIATOR_GAME_1_PATTERN matches all 97 configured multipliers in exact order', () => {
  assert.equal(AVIATOR_GAME_1_PATTERN.length, 97);
  assert.deepEqual([...AVIATOR_GAME_1_PATTERN], EXPECTED_PATTERN);
});

test('sequencer yields exact multipliers in order and wraps around cleanly after 67.38x', () => {
  const seq = createAviatorPatternSequencer(AVIATOR_GAME_1_PATTERN);
  const fullCycle: number[] = [];
  for (let i = 0; i < EXPECTED_PATTERN.length; i += 1) {
    fullCycle.push(seq.next());
  }
  assert.deepEqual(fullCycle, EXPECTED_PATTERN);
  assert.equal(seq.next(), 1.24);
  assert.equal(seq.next(), 2.15);
  assert.equal(seq.next(), 1.08);
});

test('getPreviousValues returns preceding tail values in newest-first order', () => {
  const seq = createAviatorPatternSequencer(AVIATOR_GAME_1_PATTERN);
  assert.deepEqual(seq.getPreviousValues(4, 0), [67.38, 2.62, 1.46, 28.74]);
});
