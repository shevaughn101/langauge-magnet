import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialLiveCallState,
  liveCallReducer,
} from '../src/lib/live-call-machine.ts';

test('alternating voice -> voice -> voice turns progress cleanly with zero stuck states', () => {
  let s = createInitialLiveCallState('es');
  s = liveCallReducer(s, { type: 'START_CALL', lang: 'es' });
  assert.equal(s.state, 'speaking_tts');
  assert.equal(s.turnId, 1);

  // Turn 1 TTS finishes -> user speaks "La situación"
  s = liveCallReducer(s, { type: 'TTS_COMPLETE', sessionSeq: s.sessionSeq });
  assert.equal(s.state, 'idle');

  const listen1Seq = s.sessionSeq + 1;
  s = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: listen1Seq });
  assert.equal(s.state, 'listening');
  assert.equal(s.audioStart, false);

  s = liveCallReducer(s, { type: 'AUDIO_STARTED', sessionSeq: listen1Seq });
  assert.equal(s.audioStart, true);

  s = liveCallReducer(s, { type: 'SPEECH_STARTED', sessionSeq: listen1Seq });
  assert.equal(s.speechStart, true);

  s = liveCallReducer(s, { type: 'SUBMIT_INPUT', source: 'voice', sessionSeq: listen1Seq, advanceTurn: true });
  assert.equal(s.state, 'processing');
  assert.equal(s.turnId, 2);

  // Turn 2 teacher speaks -> finishes -> user speaks "Quiero hablar español"
  s = liveCallReducer(s, { type: 'BEGIN_TTS' });
  assert.equal(s.state, 'speaking_tts');
  assert.equal(s.audioStart, false);
  const tts2Seq = s.sessionSeq;

  // Stale MIC_ENDED from Turn 1 MUST NOT overwrite Turn 2 speaking_tts state
  const afterStale = liveCallReducer(s, { type: 'MIC_ENDED', sessionSeq: listen1Seq, endReason: 'late_onend' });
  assert.equal(afterStale.state, 'speaking_tts');

  s = liveCallReducer(s, { type: 'TTS_COMPLETE', sessionSeq: tts2Seq });
  assert.equal(s.state, 'idle');

  const listen2Seq = s.sessionSeq + 1;
  s = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: listen2Seq });
  s = liveCallReducer(s, { type: 'AUDIO_STARTED', sessionSeq: listen2Seq });
  s = liveCallReducer(s, { type: 'SPEECH_STARTED', sessionSeq: listen2Seq });
  s = liveCallReducer(s, { type: 'SUBMIT_INPUT', source: 'voice', sessionSeq: listen2Seq, advanceTurn: true });
  assert.equal(s.state, 'processing');
  assert.equal(s.turnId, 3);

  // Turn 3 works identically
  s = liveCallReducer(s, { type: 'BEGIN_TTS' });
  s = liveCallReducer(s, { type: 'TTS_COMPLETE', sessionSeq: s.sessionSeq });
  const listen3Seq = s.sessionSeq + 1;
  s = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: listen3Seq });
  assert.equal(s.state, 'listening');
  assert.equal(s.activeLang, 'es');
});

test('voice -> audio_start_timeout -> text submit -> voice recovers cleanly', () => {
  let s = createInitialLiveCallState('es');
  s = liveCallReducer(s, { type: 'START_CALL', lang: 'es' });
  s = liveCallReducer(s, { type: 'TTS_COMPLETE', sessionSeq: s.sessionSeq });

  // Voice Turn 1 succeeds
  const seq1 = s.sessionSeq + 1;
  s = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: seq1 });
  s = liveCallReducer(s, { type: 'SUBMIT_INPUT', source: 'voice', sessionSeq: seq1, advanceTurn: true });
  s = liveCallReducer(s, { type: 'BEGIN_TTS' });
  s = liveCallReducer(s, { type: 'TTS_COMPLETE', sessionSeq: s.sessionSeq });

  // Voice Turn 2 stalls before onaudiostart -> watchdog triggers error
  const seq2 = s.sessionSeq + 1;
  s = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: seq2 });
  s = liveCallReducer(s, {
    type: 'MIC_ERROR',
    sessionSeq: seq2,
    error: 'Microphone started but received no audio frames.',
    endReason: 'audio_start_timeout',
  });
  assert.equal(s.state, 'error');
  assert.equal(s.endReason, 'audio_start_timeout');
  assert.equal(s.activeLang, 'es');

  // User types answer instead -> resets cleanly and advances turn
  s = liveCallReducer(s, { type: 'SUBMIT_INPUT', source: 'text', advanceTurn: true });
  assert.equal(s.state, 'processing');
  assert.equal(s.lastError, null);
  assert.equal(s.endReason, 'text_submitted');
  assert.equal(s.turnId, 3);

  // Next TTS + Voice Turn 3 succeeds cleanly
  s = liveCallReducer(s, { type: 'BEGIN_TTS' });
  s = liveCallReducer(s, { type: 'TTS_COMPLETE', sessionSeq: s.sessionSeq });
  const seq3 = s.sessionSeq + 1;
  s = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: seq3 });
  assert.equal(s.state, 'listening');
  assert.equal(s.lastError, null);
  assert.equal(s.activeLang, 'es');
});

test('stale callbacks and overlapping BEGIN_LISTEN calls are ignored', () => {
  let s = createInitialLiveCallState('fr');
  s = liveCallReducer(s, { type: 'START_CALL', lang: 'fr' });
  const ttsSeq = s.sessionSeq;
  s = liveCallReducer(s, { type: 'TTS_COMPLETE', sessionSeq: ttsSeq });

  const listenSeq = s.sessionSeq + 1;
  s = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: listenSeq });
  s = liveCallReducer(s, { type: 'AUDIO_STARTED', sessionSeq: listenSeq });

  // Duplicate BEGIN_LISTEN on same sessionSeq is a no-op
  const dup = liveCallReducer(s, { type: 'BEGIN_LISTEN', sessionSeq: listenSeq });
  assert.equal(dup, s);

  // Stale error from older sessionSeq is ignored
  const staleErr = liveCallReducer(s, {
    type: 'MIC_ERROR',
    sessionSeq: listenSeq - 1,
    error: 'stale',
    endReason: 'aborted',
  });
  assert.equal(staleErr, s);
  assert.equal(s.state, 'listening');
  assert.equal(s.audioStart, true);
});

test('language switch preserves clean state across es, fr, zh, ko', () => {
  let s = createInitialLiveCallState('es');
  s = liveCallReducer(s, { type: 'START_CALL', lang: 'es' });
  for (const nextLang of ['fr', 'zh', 'ko']) {
    s = liveCallReducer(s, { type: 'SWITCH_LANG', lang: nextLang });
    assert.equal(s.activeLang, nextLang);
    assert.equal(s.state, 'speaking_tts');
    assert.equal(s.turnId, 1);
    assert.equal(s.lastError, null);
  }
});
