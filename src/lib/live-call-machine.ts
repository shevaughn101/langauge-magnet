export type LiveCallState = 'idle' | 'speaking_tts' | 'listening' | 'processing' | 'error';

export type SupportedLang = 'es' | 'fr' | 'zh' | 'ko';

export interface LiveCallMachineState {
  callActive: boolean;
  state: LiveCallState;
  turnId: number;
  sessionSeq: number;
  activeLang: SupportedLang;
  audioStart: boolean;
  speechStart: boolean;
  lastError: string | null;
  endReason: string | null;
}

export type LiveCallAction =
  | { type: 'START_CALL'; lang: SupportedLang }
  | { type: 'END_CALL' }
  | { type: 'SWITCH_LANG'; lang: SupportedLang }
  | { type: 'BEGIN_TTS'; turnId?: number }
  | { type: 'TTS_COMPLETE'; sessionSeq: number }
  | { type: 'BEGIN_LISTEN'; sessionSeq: number }
  | { type: 'AUDIO_STARTED'; sessionSeq: number }
  | { type: 'SPEECH_STARTED'; sessionSeq: number }
  | { type: 'SUBMIT_INPUT'; source: 'voice' | 'text'; sessionSeq?: number; advanceTurn?: boolean }
  | { type: 'PROCESSING_COMPLETE'; sessionSeq: number }
  | { type: 'MIC_ERROR'; sessionSeq: number; error: string; endReason: string }
  | { type: 'MIC_ENDED'; sessionSeq: number; endReason: string }
  | { type: 'RESET_TO_IDLE' };

export function createInitialLiveCallState(lang: SupportedLang): LiveCallMachineState {
  return {
    callActive: false,
    state: 'idle',
    turnId: 0,
    sessionSeq: 0,
    activeLang: lang,
    audioStart: false,
    speechStart: false,
    lastError: null,
    endReason: null,
  };
}

/**
 * Pure deterministic state machine for 1-on-1 Live Call turns.
 * Every asynchronous TTS/STT event must carry the current sessionSeq,
 * so stale callbacks from prior turns are strictly ignored.
 */
export function liveCallReducer(
  prev: LiveCallMachineState,
  action: LiveCallAction,
): LiveCallMachineState {
  switch (action.type) {
    case 'START_CALL':
      return {
        callActive: true,
        state: 'speaking_tts',
        turnId: 1,
        sessionSeq: prev.sessionSeq + 1,
        activeLang: action.lang,
        audioStart: false,
        speechStart: false,
        lastError: null,
        endReason: null,
      };

    case 'END_CALL':
      return {
        ...prev,
        callActive: false,
        state: 'idle',
        sessionSeq: prev.sessionSeq + 1,
        audioStart: false,
        speechStart: false,
        endReason: 'user_ended',
      };

    case 'SWITCH_LANG':
      return {
        ...prev,
        activeLang: action.lang,
        sessionSeq: prev.sessionSeq + 1,
        state: prev.callActive ? 'speaking_tts' : 'idle',
        turnId: prev.callActive ? 1 : 0,
        audioStart: false,
        speechStart: false,
        lastError: null,
        endReason: 'lang_switched',
      };

    case 'BEGIN_TTS':
      return {
        ...prev,
        callActive: true,
        state: 'speaking_tts',
        turnId: action.turnId ?? prev.turnId,
        sessionSeq: prev.sessionSeq + 1,
        audioStart: false,
        speechStart: false,
        lastError: null,
        endReason: null,
      };

    case 'TTS_COMPLETE':
      if (action.sessionSeq !== prev.sessionSeq) return prev;
      if (prev.state !== 'speaking_tts') return prev;
      return {
        ...prev,
        state: 'idle',
        endReason: 'tts_complete',
      };

    case 'BEGIN_LISTEN':
      // Ignore stale or overlapping listen starts if already listening on the same session.
      if (!prev.callActive) return prev;
      if (action.sessionSeq < prev.sessionSeq) return prev;
      if (action.sessionSeq === prev.sessionSeq && prev.state === 'listening') return prev;
      return {
        ...prev,
        state: 'listening',
        sessionSeq: action.sessionSeq,
        audioStart: false,
        speechStart: false,
        lastError: null,
        endReason: null,
      };

    case 'AUDIO_STARTED':
      if (action.sessionSeq !== prev.sessionSeq || prev.state !== 'listening') return prev;
      return {
        ...prev,
        audioStart: true,
      };

    case 'SPEECH_STARTED':
      if (action.sessionSeq !== prev.sessionSeq || prev.state !== 'listening') return prev;
      return {
        ...prev,
        audioStart: true,
        speechStart: true,
      };

    case 'SUBMIT_INPUT':
      if (action.source === 'voice' && action.sessionSeq !== undefined && action.sessionSeq !== prev.sessionSeq) {
        return prev;
      }
      return {
        ...prev,
        state: 'processing',
        turnId: action.advanceTurn ? prev.turnId + 1 : prev.turnId,
        sessionSeq: prev.sessionSeq + 1,
        lastError: null,
        endReason: action.source === 'voice' ? 'voice_submitted' : 'text_submitted',
      };

    case 'PROCESSING_COMPLETE':
      if (action.sessionSeq !== prev.sessionSeq || prev.state !== 'processing') return prev;
      return {
        ...prev,
        state: 'idle',
        endReason: 'processing_complete',
      };

    case 'MIC_ERROR':
      if (action.sessionSeq !== prev.sessionSeq) return prev;
      return {
        ...prev,
        state: 'error',
        lastError: action.error,
        endReason: action.endReason,
      };

    case 'MIC_ENDED':
      if (action.sessionSeq !== prev.sessionSeq) return prev;
      // Only return to idle if still actively listening; never clobber speaking_tts / processing / error.
      if (prev.state !== 'listening') return prev;
      return {
        ...prev,
        state: 'idle',
        endReason: action.endReason,
      };

    case 'RESET_TO_IDLE':
      return {
        ...prev,
        state: 'idle',
        sessionSeq: prev.sessionSeq + 1,
        audioStart: false,
        speechStart: false,
        endReason: 'manual_reset',
      };
  }
}
