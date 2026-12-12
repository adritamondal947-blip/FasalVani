import React, { useState, useRef, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ASSETS } from '../assetsMap';
import { LANGUAGES } from '../translations';
import { generateConsentHash, purgeRawAudioBuffer } from '../utils/dpdpConsent';
import { evaluateSpokenConsent } from '../utils/voiceConsent';

const WAVEFORM_TIMES = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
const WAVEFORM_DURATION = 2.4;

const CONSENT_WAVEFORM_BARS = [
  { h: 10, scaleY: [1, 1.179536, 0.85651, 0.464172, 0.747356, 1.168451, 0.928029, 0.482519, 1] },
  { h: 30, scaleY: [1, 1.005581, 0.521341, 0.604091, 1.096734, 1.064011, 0.568045, 0.550403, 1] },
  { h: 17, scaleY: [1, 0.635403, 0.501956, 0.9723, 1.15351, 0.701568, 0.474464, 0.903344, 1] },
  { h: 33, scaleY: [1, 0.460408, 0.818853, 1.179476, 0.857651, 0.464348, 0.746233, 1.168161, 1] },
  { h: 26, scaleY: [1, 0.665625, 1.136963, 1.006562, 0.521982, 0.603174, 1.095999, 1.064853, 1] },
  { h: 34, scaleY: [1, 1.03407, 1.119934, 0.636388, 0.501421, 0.97126, 1.15394, 0.702651, 1] },
  { h: 35, scaleY: [1, 1.176169, 0.785772, 0.460355, 0.817707, 1.179412, 0.858791, 0.464527, 1] },
  { h: 31, scaleY: [1, 0.941676, 0.487801, 0.66459, 1.136417, 1.007542, 0.522627, 0.60226, 1] },
  { h: 43, scaleY: [1, 0.578529, 0.541078, 1.033147, 1.120566, 0.637376, 0.500888, 0.970219, 1] },
  { h: 24, scaleY: [1, 0.4707, 0.889272, 1.176334, 0.786914, 0.460306, 0.81656, 1.179345, 1] },
  { h: 48, scaleY: [1, 0.732201, 1.164221, 0.942754, 0.488244, 0.663556, 1.135869, 1.00852, 1] },
  { h: 15, scaleY: [1, 1.086535, 1.075211, 0.579381, 0.540355, 1.032221, 1.121196, 0.638365, 1] },
  { h: 49, scaleY: [1, 1.15905, 0.716355, 0.470425, 0.888146, 1.176495, 0.788056, 0.460261, 1] },
  { h: 23, scaleY: [1, 0.873073, 0.467088, 0.731089, 1.163884, 0.943832, 0.488691, 0.662524, 1] },
  { h: 46, scaleY: [1, 0.530979, 0.59097, 1.085763, 1.076018, 0.580235, 0.539634, 1.031294, 1] },
  { h: 31, scaleY: [1, 0.49448, 0.957016, 1.159434, 0.717453, 0.470153, 0.88702, 1.176653, 1] },
  { h: 39, scaleY: [1, 0.802167, 1.178189, 0.874207, 0.467316, 0.729979, 1.163543, 0.944908, 1] },
  { h: 36, scaleY: [1, 1.12871, 1.020633, 0.531664, 0.590086, 1.084988, 1.076823, 0.581092, 1] },
  { h: 30, scaleY: [1, 1.12884, 0.65094, 0.493992, 0.955955, 1.159814, 0.718553, 0.469884, 1] },
  { h: 38, scaleY: [1, 0.80242, 0.460001, 0.801022, 1.178072, 0.87534, 0.467548, 0.728869, 1] },
  { h: 20, scaleY: [1, 0.494588, 0.649705, 1.128118, 1.021585, 0.532352, 0.589205, 1.084211, 1] },
  { h: 35, scaleY: [1, 0.530828, 1.019469, 1.129428, 0.651953, 0.493507, 0.954892, 1.160191, 1] },
  { h: 12, scaleY: [1, 0.872822, 1.178326, 0.803566, 0.460005, 0.799877, 1.177952, 0.876473, 1] },
  { h: 30, scaleY: [1, 1.158965, 0.95831, 0.49508, 0.648695, 1.127524, 1.022534, 0.533043, 1] },
  { h: 14, scaleY: [1, 1.086706, 0.592052, 0.530146, 1.018514, 1.130013, 0.652968, 0.493026, 1] },
];

export default function Screen01Consent({
  lang,
  onSelectLang,
  t,
  onSpeak,
  isSpeakingId,
  onGrantConsent,
  onDenyConsent,
  onEraseData,
  latestConsentRecord,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [consentPhase, setConsentPhase] = useState('idle'); // idle | listening | granted | denied | unclear
  const [erasedNotice, setErasedNotice] = useState(false);

  // Temporary in-memory raw audio buffer refs that are zero-filled & purged immediately after consent
  const rawAudioBufferRef = useRef([]);
  const mediaStreamRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      purgeRawAudioBuffer(rawAudioBufferRef, mediaStreamRef);
    };
  }, []);

  const finalizeConsentAndPurge = async (spokenConfirmation) => {
    const timestamp = new Date().toISOString();
    const { fullHex, shortDisplay } = await generateConsentHash(
      timestamp,
      spokenConfirmation || t.s1SpeakYes,
      lang
    );

    // Immediately zero-fill and purge raw audio buffer from memory
    const purgeSeconds = purgeRawAudioBuffer(rawAudioBufferRef, mediaStreamRef);

    setConsentPhase('granted');
    onGrantConsent({
      timestamp,
      fullHash: fullHex,
      shortHash: shortDisplay,
      purgeSeconds,
    });
  };

  const handleDenyConsent = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    purgeRawAudioBuffer(rawAudioBufferRef, mediaStreamRef);
    setConsentPhase('denied');
    onDenyConsent?.();
    onSpeak('consent-denied', t.s1ConsentDeniedMsg);
  };

  const handleUnclearConsent = () => {
    purgeRawAudioBuffer(rawAudioBufferRef, mediaStreamRef);
    setConsentPhase('unclear');
    onSpeak('consent-unclear', t.s1ConsentUnclearMsg);
  };

  const handleSpeakOrTapConsent = async () => {
    if (consentPhase === 'listening' || consentPhase === 'granted') return;
    setConsentPhase('listening');
    setErasedNotice(false);

    // Allocate an ephemeral in-memory audio buffer (representing live mic frame buffer)
    rawAudioBufferRef.current = [new Uint8Array(1024)];

    const speechLocale =
      LANGUAGES.find((item) => item.code === lang)?.speechLang || 'bn-IN';

    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (SpeechRecognition) {
      try {
        let settled = false;
        const recognition = new SpeechRecognition();
        recognition.lang = speechLocale;
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event) => {
          if (settled) return;
          settled = true;
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          const verdict = evaluateSpokenConsent(transcript);

          if (verdict.status === 'granted') {
            finalizeConsentAndPurge(verdict.transcript);
          } else if (verdict.status === 'denied') {
            handleDenyConsent();
          } else {
            handleUnclearConsent();
          }
        };

        // Never grant consent on error or silence (onend)
        recognition.onerror = () => {
          if (settled) return;
          settled = true;
          handleUnclearConsent();
        };

        recognition.onend = () => {
          if (settled) return;
          settled = true;
          handleUnclearConsent();
        };

        recognitionRef.current = recognition;
        recognition.start();
        return;
      } catch {
        // Fall through to unclear prompt without granting consent
      }
    }

    handleUnclearConsent();
  };

  const handleErase = () => {
    purgeRawAudioBuffer(rawAudioBufferRef, mediaStreamRef);
    onEraseData();
    setConsentPhase('idle');
    setErasedNotice(true);
    onSpeak('consent-erase', t.s1EraseDone);
    setTimeout(() => setErasedNotice(false), 3500);
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
      <section className="w-full max-w-[760px] bg-white border-2 border-[#D5E0D7] rounded-[24px] p-6 sm:p-[34px] flex flex-col items-center gap-5 shadow-xs">
        {/* Title row + Speaker */}
        <div className="w-full max-w-[660px] flex items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-bold text-[#124E28] text-[26px] sm:text-[34px] leading-tight">
              {t.s1Title}
            </h1>
            <p className="text-[#4D6256] text-[15px] sm:text-[17px]">
              {t.s1Subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSpeak('s1-card', t.s1ReadCard)}
            aria-label={t.listenShort}
            className={`w-[56px] h-[56px] shrink-0 rounded-full flex items-center justify-center transition cursor-pointer ${
              isSpeakingId === 's1-card'
                ? 'bg-[#124E28] ring-4 ring-[#CDEBD5]'
                : 'bg-[#E8F5E9] hover:bg-[#d5ebd8]'
            }`}
          >
            <img
              src={ASSETS.speakerGreen}
              alt=""
              className={`w-6 h-6 ${isSpeakingId === 's1-card' ? 'brightness-0 invert' : ''}`}
            />
          </button>
        </div>

        {/* 6-Language Selection Grid */}
        <div className="w-full max-w-[580px] grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-[14px]">
          {LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onSelectLang(item.code)}
                className={`h-[64px] rounded-full font-bold text-[20px] sm:text-[22px] flex items-center justify-center transition cursor-pointer ${
                  active
                    ? 'bg-[#124E28] text-white shadow-sm'
                    : 'bg-[#F8FBF7] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Voice Consent Box with Figma Motion */}
        <div className="w-full max-w-[660px] bg-[#F1F8F3] rounded-[18px] px-5 py-6 flex flex-col items-center justify-center gap-3 min-h-[142px]">
          <div className="flex items-center justify-center gap-3.5">
            <motion.div
              className="w-[56px] h-[56px] rounded-full bg-[#CDEBD5] flex items-center justify-center shrink-0"
              style={{ transformOrigin: '50% 50%' }}
              initial={{ scale: 1 }}
              animate={
                prefersReducedMotion
                  ? { scale: 1 }
                  : { scale: [1, 1.12, 1, 1.12, 1] }
              }
              transition={{
                duration: WAVEFORM_DURATION,
                times: [0, 0.25, 0.5, 0.75, 1],
                ease: 'easeInOut',
                repeat: Infinity,
              }}
            >
              <img src={ASSETS.micGreen} alt="" className="w-6 h-6" />
            </motion.div>

            <div className="flex items-center gap-[4px] h-[48px]" aria-hidden="true">
              {CONSENT_WAVEFORM_BARS.map((bar, idx) => (
                <motion.div
                  key={idx}
                  className="w-[4px] rounded-[2px] bg-[#2F995C]"
                  style={{ height: `${bar.h}px`, transformOrigin: '50% 50%' }}
                  initial={{ scaleY: 1 }}
                  animate={prefersReducedMotion ? { scaleY: 1 } : { scaleY: bar.scaleY }}
                  transition={{
                    duration: WAVEFORM_DURATION,
                    times: WAVEFORM_TIMES,
                    ease: 'easeInOut',
                    repeat: Infinity,
                  }}
                />
              ))}
            </div>
          </div>

          <p
            className={`font-bold text-[18px] sm:text-[20px] text-center ${
              consentPhase === 'denied'
                ? 'text-[#972D26]'
                : consentPhase === 'unclear'
                  ? 'text-[#684000]'
                  : 'text-[#124E28]'
            }`}
          >
            {consentPhase === 'listening'
              ? t.s1Listening
              : consentPhase === 'granted'
                ? t.s1ConsentSuccess
                : consentPhase === 'denied'
                  ? t.s1ConsentDeniedMsg
                  : consentPhase === 'unclear'
                    ? t.s1ConsentUnclearMsg
                    : t.s1Prompt}
          </p>

          {latestConsentRecord && !latestConsentRecord.erased && consentPhase !== 'denied' && (
            <div className="bg-white border border-[#D5E0D7] rounded-[12px] px-4 py-2 text-center">
              <p className="font-bold text-[#124E28] text-[13px]">
                {t.s1ConsentHashLabel}:{' '}
                <span className="font-mono">{latestConsentRecord.shortHash}</span>
              </p>
              <p className="text-[#4D6256] text-[12px]">
                {t.s1BufferPurgedLabel(latestConsentRecord.purgeSeconds)}
              </p>
            </div>
          )}
        </div>

        {/* Speak 'Yes' or 'No' Voice Consent CTA */}
        <button
          type="button"
          onClick={handleSpeakOrTapConsent}
          className={`h-[64px] w-full sm:w-[340px] rounded-full font-bold text-[19px] text-white flex items-center justify-center gap-2.5 transition cursor-pointer shadow-sm ${
            consentPhase === 'listening'
              ? 'bg-[#197642] ring-4 ring-[#CDEBD5]'
              : 'bg-[#124E28] hover:bg-[#0d3b1e]'
          }`}
        >
          <img src={ASSETS.micWhite} alt="" className="w-[22px] h-[22px]" />
          <span>
            {consentPhase === 'listening'
              ? t.s1Listening
              : consentPhase === 'granted'
                ? t.s1ConsentSuccess
                : t.s1SpeakYes}
          </span>
        </button>

        {/* Explicit 56px Tap Consent Controls (Yes vs No) */}
        {consentPhase !== 'granted' && (
          <div className="w-full max-w-[460px] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => finalizeConsentAndPurge(t.s1TapYesBtn)}
              className="min-h-[56px] px-5 rounded-full bg-[#E8F5E9] border-2 border-[#124E28] text-[#124E28] hover:bg-[#CDEBD5] font-bold text-[16px] cursor-pointer transition"
            >
              {t.s1TapYesBtn}
            </button>
            <button
              type="button"
              onClick={handleDenyConsent}
              className="min-h-[56px] px-5 rounded-full bg-[#FCECE8] border-2 border-[#C7554D] text-[#972D26] hover:bg-[#f9dcd5] font-bold text-[16px] cursor-pointer transition"
            >
              {t.s1TapNoBtn}
            </button>
          </div>
        )}

        {/* Privacy & Right-to-Forget Footer */}
        <div className="w-full max-w-[660px] flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2.5">
            <img src={ASSETS.shieldGreen} alt="" className="w-[22px] h-[22px] shrink-0" />
            <p className="text-[#4D6256] text-[13px] sm:text-[14px]">
              {erasedNotice ? t.s1EraseDone : t.s1PrivacyNote}
            </p>
          </div>
          <button
            type="button"
            onClick={handleErase}
            className="bg-white border border-[#C7554D] text-[#A82E2B] font-bold text-[13px] sm:text-[14px] min-h-[56px] px-5 rounded-full hover:bg-[#FCECE8] transition cursor-pointer shrink-0"
          >
            {t.s1EraseData}
          </button>
        </div>
      </section>
    </main>
  );
}
