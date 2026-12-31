import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OWNER_COOKIE_NAME,
  createOwnerSessionToken,
  evaluateOwnerAccess,
  verifyOwnerSessionToken,
} from './owner-guard.mjs';
import {
  checkNoStubs,
  runValidation,
  validateSpanishDays,
  validateTrilingualSets,
} from '../scripts/validate-packs.mjs';

test('course pack validation passes with 60 Spanish days, French parallels, and everyday scenarios', async () => {
  const result = await runValidation(process.cwd());
  assert.equal(result.ok, true, result.errors.join('\n'));
  assert.equal(result.spanishCount, 60);
  assert.ok(result.trilingualCount >= 30, `Expected >=30 trilingual sets, got ${result.trilingualCount}`);
  assert.equal(result.frenchCount, 30);
  assert.ok(result.scenarioCount >= 6, `Expected >=6 everyday scenarios, got ${result.scenarioCount}`);
});

test('validator rejects TODO/TBD/ellipsis stubs', () => {
  const errors = checkNoStubs('sample.ts', 'const a = "TODO: finish later"; const b = "wait...";');
  assert.ok(errors.some((e) => e.includes('TODO')));
  assert.ok(errors.some((e) => e.includes('Ellipsis')));
});

test('validator rejects incomplete Spanish days and missing flip targets', () => {
  const errors = validateSpanishDays([
    {
      day: 1,
      phase: 1,
      title: 'Test Day',
      objective: 'Test objective here',
      deductionRule: 'Test deduction rule here',
      frames: [],
      prompts: [{ id: 'p1', mode: 'flip', promptEn: 'Go', hint: 'ir', targetEs: 'voy' }],
      recyclingTags: ['core'],
    },
  ]);
  assert.ok(errors.some((e) => e.includes('at least 2 sentence frames')));
  assert.ok(errors.some((e) => e.includes('flipLabel')));
  assert.ok(errors.some((e) => e.includes('Missing Spanish day: 2')));
});

test('validator rejects trilingual sets missing pinyin, hangul, drills, or warnings', () => {
  const errors = validateTrilingualSets([
    {
      id: 'bad-1',
      pack: 1,
      category: 'Test',
      coreMeaning: 'I want water',
      wordOrderNote: 'SVO vs SOV',
      es: { text: 'Quiero agua', flippedText: 'No quiero agua', grammarNote: 'neg' },
      zh: { hanzi: '我要水', pinyin: '', flippedHanzi: '', flippedPinyin: '' },
      ko: { hangul: '물을 원해요', romanization: '', flippedHangul: '', flippedRomanization: '' },
      drills: [{ mode: 'recognise', targetLang: 'es', instruction: 'Read', answer: 'Quiero agua' }],
      interferenceWarnings: [],
    },
  ]);
  assert.ok(errors.some((e) => e.includes('incomplete Mandarin')));
  assert.ok(errors.some((e) => e.includes('incomplete Korean')));
  assert.ok(errors.some((e) => e.includes('missing "build"')));
  assert.ok(errors.some((e) => e.includes('interference warning')));
});

test('owner guard allows traffic when OWNER_ONLY_LOCK is disabled', () => {
  const status = evaluateOwnerAccess({ env: { OWNER_ONLY_LOCK: 'false' } });
  assert.equal(status.allowed, true);
  assert.equal(status.locked, false);
});

test('owner guard fails closed when enabled without server secrets', () => {
  const status = evaluateOwnerAccess({ env: { OWNER_ONLY_LOCK: 'true' } });
  assert.equal(status.allowed, false);
  assert.equal(status.locked, true);
  assert.equal(status.reason, 'misconfigured_fail_closed');
});

test('owner guard accepts valid HMAC session cookie and rejects expired/tampered tokens', () => {
  const secret = 'this-is-a-secure-test-secret-value';
  const env = {
    OWNER_ONLY_LOCK: 'true',
    OWNER_ACCESS_KEY: 'owner-secret-key',
    OWNER_SESSION_SECRET: secret,
  };
  const now = 1_700_000_000_000;
  const token = createOwnerSessionToken(secret, 60_000, now);

  assert.equal(verifyOwnerSessionToken(token, secret, now + 1000), true);
  assert.equal(verifyOwnerSessionToken(token, secret, now + 61_000), false);
  assert.equal(verifyOwnerSessionToken(`${token}x`, secret, now + 1000), false);

  const ok = evaluateOwnerAccess({
    cookieHeader: `${OWNER_COOKIE_NAME}=${encodeURIComponent(token)}`,
    env,
    nowMs: now + 1000,
  });
  assert.equal(ok.allowed, true);
  assert.equal(ok.reason, 'valid_session');

  const denied = evaluateOwnerAccess({ cookieHeader: '', env, nowMs: now + 1000 });
  assert.equal(denied.allowed, false);
  assert.equal(denied.reason, 'auth_required');
});
