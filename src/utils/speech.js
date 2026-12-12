import { LANGUAGES } from '../translations';

let activeTimer = null;
let playbackToken = 0;
let cachedVoices = [];
let audioCtx = null;

// Preload and cache regional speechSynthesis voices on app mount
export function preloadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return () => {};
  }

  const refreshVoices = () => {
    try {
      const list = window.speechSynthesis.getVoices();
      if (list && list.length > 0) {
        cachedVoices = list;
      }
    } catch {
      // Ignore browser voice list errors
    }
  };

  refreshVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
  window.speechSynthesis.onvoiceschanged = refreshVoices;

  return () => {
    window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
  };
}

// 60ms Web Audio API confirmation tone to eliminate perceived cold-start delay
export function playConfirmationTone() {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  try {
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + 0.065);
  } catch {
    // Ignore audio context restrictions
  }
}

export function stopSpeaking() {
  playbackToken += 1;
  if (activeTimer) {
    clearTimeout(activeTimer);
    activeTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function splitIntoSentences(text) {
  if (!text) return [];
  return String(text)
    .split(/(?<=[।.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function pickVoiceForLang(speechLang) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = cachedVoices.length ? cachedVoices : window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const exact = voices.find((v) => v.lang.toLowerCase() === speechLang.toLowerCase());
  if (exact) return exact;
  const prefix = speechLang.split('-')[0].toLowerCase();
  return voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) || null;
}

export function speakSentences(textOrSentences, langCode, { onStart, onSentenceChange, onEnd } = {}) {
  // Immediately cancel any active speech and play 60ms Web Audio confirmation tone
  stopSpeaking();
  playConfirmationTone();

  const sentences = Array.isArray(textOrSentences)
    ? textOrSentences.map((s) => String(s).trim()).filter(Boolean)
    : splitIntoSentences(textOrSentences);

  if (!sentences.length) {
    onEnd?.();
    return;
  }

  const token = ++playbackToken;
  const langObj = LANGUAGES.find((l) => l.code === langCode) || LANGUAGES[0];
  onStart?.(sentences);

  const playAt = (index) => {
    if (token !== playbackToken) return;
    if (index >= sentences.length) {
      onSentenceChange?.(-1);
      onEnd?.();
      return;
    }

    onSentenceChange?.(index);
    const sentence = sentences[index];

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(sentence);
        utterance.lang = langObj.speechLang;
        const matchedVoice = pickVoiceForLang(langObj.speechLang);
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
        utterance.rate = 0.94;

        let advanced = false;
        const advance = () => {
          if (advanced || token !== playbackToken) return;
          advanced = true;
          if (activeTimer) {
            clearTimeout(activeTimer);
            activeTimer = null;
          }
          playAt(index + 1);
        };

        utterance.onend = advance;
        utterance.onerror = advance;
        window.speechSynthesis.speak(utterance);

        const estimatedMs = Math.max(2000, Math.min(6500, sentence.length * 78));
        activeTimer = setTimeout(advance, estimatedMs);
        return;
      } catch {
        // Fall through to visual timer fallback
      }
    }

    const fallbackMs = Math.max(1900, Math.min(5500, sentence.length * 70));
    activeTimer = setTimeout(() => {
      playAt(index + 1);
    }, fallbackMs);
  };

  playAt(0);
}

export function speakText(text, langCode, { onStart, onEnd } = {}) {
  speakSentences(text, langCode, {
    onStart: () => onStart?.(),
    onEnd,
  });
}
