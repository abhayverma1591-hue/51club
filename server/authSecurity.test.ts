import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPasswordScrypt,
  verifyPasswordScrypt,
  verifyUserPassword,
  sha256Hex,
  timingSafeStringEqual,
} from './authSecurity';

test('hashPasswordScrypt and verifyPasswordScrypt validate matching passwords', () => {
  const hash = hashPasswordScrypt('secretPass123');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPasswordScrypt('secretPass123', hash), true);
  assert.equal(verifyPasswordScrypt('wrongPass', hash), false);
});

test('verifyUserPassword supports scrypt and legacy sha256 upgrade path', () => {
  const scryptHash = hashPasswordScrypt('player42');
  assert.deepEqual(verifyUserPassword('player42', scryptHash), {
    valid: true,
    needsUpgrade: false,
  });

  const legacyHash = sha256Hex('legacyPass');
  assert.deepEqual(verifyUserPassword('legacyPass', legacyHash), {
    valid: true,
    needsUpgrade: true,
  });
  assert.deepEqual(verifyUserPassword('nope', legacyHash), {
    valid: false,
    needsUpgrade: false,
  });
});

test('timingSafeStringEqual compares equal and unequal strings accurately', () => {
  assert.equal(timingSafeStringEqual('abc123', 'abc123'), true);
  assert.equal(timingSafeStringEqual('abc123', 'abc124'), false);
});
