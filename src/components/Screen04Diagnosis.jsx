import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ASSETS } from '../assetsMap';
import { askFasalVaniAI } from '../utils/aiAssistant';
import { speakSentences, splitIntoSentences, stopSpeaking } from '../utils/speech';
import SyncAudioBox from './SyncAudioBox';

const PLAYER_BAR_HEIGHTS = [
  9, 28, 15, 29, 22, 28, 29, 25, 36, 19, 41, 11, 44, 20, 43, 30, 40, 39, 33, 46,
  24, 51, 14, 52, 22, 50, 32, 44, 41, 36, 48, 26, 51, 14, 50, 20, 47, 29, 40, 36,
  32, 40, 22, 41, 13, 39, 15, 34, 21, 28, 24, 22, 25, 15,
];

export default function Screen04Diagnosis({
  lang,
  t,
  onNavigate,
  onSpeak,
  isSpeakingId,
  onSaveReport,
  onSendToKvk,
  diagnosticResult,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [simpleMode, setSimpleMode] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [sentToKvkNotice, setSentToKvkNotice] = useState(false);
  const [activeCardAudioId, setActiveCardAudioId] = useState(null);

  const [playerAiSentences, setPlayerAiSentences] = useState(null);
  const [activePlayerLineIdx, setActivePlayerLineIdx] = useState(-1);
  const [playerLoading, setPlayerLoading] = useState(false);

  useEffect(() => {
    setPlayerAiSentences(null);
    setActivePlayerLineIdx(-1);
    setSimpleMode(false);
  }, [lang, diagnosticResult?.diseaseName]);

  // No hardcoded Potato Late Blight fallback if no leaf has been scanned yet
  if (!diagnosticResult) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-10">
        <section className="max-w-[640px] w-full bg-white border-2 border-[#D5E0D7] rounded-[24px] p-8 flex flex-col items-center text-center gap-5">
          <img src={ASSETS.handAmber} alt="" className="w-12 h-12" />
          <h1 className="font-bold text-[#124E28] text-[24px] sm:text-[28px] leading-snug">
            {t.s3UnclearLeafMsg}
          </h1>
          <button
            type="button"
            onClick={() => onNavigate('scanner')}
            className="min-h-[56px] px-8 rounded-full bg-[#124E28] hover:bg-[#0d3b1e] text-white font-bold text-[17px] cursor-pointer transition"
          >
            {t.s2ScanTitle}
          </button>
        </section>
      </main>
    );
  }

  const kbMatch = diagnosticResult.kbMatch;
  const kbLoc = kbMatch?.localized?.[lang] || kbMatch?.localized?.en;

  const cropName = diagnosticResult.cropName || kbLoc?.cropName || '';
  const diseaseName = diagnosticResult.diseaseName || kbLoc?.diseaseName || '';
  const simpleExplanation = diagnosticResult.simpleExplanation || kbLoc?.simpleWhy || '';
  const actionSteps =
    diagnosticResult.actionSteps?.length > 0
      ? diagnosticResult.actionSteps
      : kbLoc?.preventiveActions || [];
  const confidence = diagnosticResult.confidence ?? 85;
  const thumbImage = diagnosticResult.imageUrl || ASSETS.potatoBlightThumb;
  const quarantineFlag = Boolean(diagnosticResult.quarantineFlag || kbMatch?.quarantinePestFlag);

  const normalLead = `${diseaseName}. ${simpleExplanation}`;
  const activeSteps =
    simpleMode && playerAiSentences ? playerAiSentences.slice(1, 4) : actionSteps;

  const isPlayerActive =
    activePlayerLineIdx >= 0 || isSpeakingId?.startsWith('s4-step-');

  const stepIcons = [ASSETS.stepLeafGreen, ASSETS.stepWaterGreen, ASSETS.stepSprayGreen];

  const handleReadAloud = () => {
    setSimpleMode(false);
    setPlayerAiSentences(null);
    setActiveCardAudioId('s4-main-player');
    const lines = [normalLead, ...actionSteps].filter(Boolean);
    speakSentences(lines, lang, {
      onStart: () => setActivePlayerLineIdx(0),
      onSentenceChange: (idx) => setActivePlayerLineIdx(idx),
      onEnd: () => {
        setActivePlayerLineIdx(-1);
        setActiveCardAudioId(null);
      },
    });
  };

  const handleExplainSimply = async () => {
    if (playerLoading) return;
    setSimpleMode(true);
    setPlayerLoading(true);
    setActiveCardAudioId('s4-main-player');

    const { text } = await askFasalVaniAI({
      query: `${cropName}: ${diseaseName}`,
      lang,
      mode: 'explain_simply',
      context: {
        type: 'diagnosis',
        crop: cropName,
        disease: diseaseName,
        confidence: `${confidence}%`,
        remedies: kbLoc?.organicRemedies || actionSteps,
      },
    });

    const lines = splitIntoSentences(text);
    setPlayerAiSentences(lines);
    setPlayerLoading(false);

    speakSentences(lines, lang, {
      onStart: () => setActivePlayerLineIdx(0),
      onSentenceChange: (idx) => setActivePlayerLineIdx(idx),
      onEnd: () => {
        setActivePlayerLineIdx(-1);
        setActiveCardAudioId(null);
      },
    });
  };

  const handleStopPlayer = () => {
    stopSpeaking();
    setActivePlayerLineIdx(-1);
    setActiveCardAudioId(null);
  };

  const handleSave = () => {
    onSaveReport?.(cropName);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleEscalateToKvk = () => {
    onSendToKvk?.({
      crop_name: cropName,
      disease_name: diseaseName,
      confidence,
      previewUrl: thumbImage,
      simple_explanation: simpleExplanation,
      action_steps: actionSteps,
      requires_kvk_approval: true,
      escalateToOfficer: true,
    });
    setSentToKvkNotice(true);
    setTimeout(() => setSentToKvkNotice(false), 3500);
  };

  const displayedSubtitle =
    simpleMode && playerAiSentences?.[0] ? playerAiSentences[0] : normalLead;

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6 sm:py-8">
      <div className="w-full max-w-[1184px] mx-auto grid grid-cols-1 lg:grid-cols-[520px_1fr] gap-6 items-start">
        {/* Left Column: Plant-First Diagnosis Card + KVK Safety Lock */}
        <div className="flex flex-col gap-5">
          <section className="bg-white border border-[#D5E0D7] rounded-[24px] p-6 flex flex-col gap-4.5">
            <div className="flex items-center gap-4">
              <img
                src={thumbImage}
                alt={diseaseName}
                className="w-[104px] h-[104px] sm:w-[120px] sm:h-[120px] rounded-[16px] object-cover shrink-0"
              />
              <div className="flex flex-col gap-1">
                <span className="text-[#4D6256] font-bold text-[14px]">{cropName}</span>
                <h1 className="font-bold text-[#124E28] text-[24px] sm:text-[27px] leading-snug">
                  {diseaseName}
                </h1>
                {kbLoc?.shortNote && (
                  <p className="text-[#52665A] text-[16px]">{kbLoc.shortNote}</p>
                )}
              </div>
            </div>

            {/* Dynamic Confidence Track (0-100%) */}
            <div className="w-full h-[44px] bg-[#E8F5E9] rounded-[12px] overflow-hidden">
              <div
                className="h-full bg-[#124E28] rounded-[12px] flex items-center justify-center px-4 transition-all duration-300"
                style={{ width: `${Math.max(25, Math.min(100, confidence))}%` }}
              >
                <span className="font-bold text-white text-[16px] sm:text-[17px] whitespace-nowrap">
                  {t.s4MatchLabel(confidence)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="bg-[#E8F5E9] inline-flex items-center gap-2 px-4 min-h-[42px] rounded-full">
                <img src={ASSETS.checkGreen} alt="" className="w-5 h-5" />
                <span className="font-bold text-[#124E28] text-[14px]">{t.s4ModalMatchBadge}</span>
              </div>
              {quarantineFlag && (
                <div className="bg-[#FCECE8] border border-[#C7554D] inline-flex items-center gap-2 px-4 min-h-[42px] rounded-full">
                  <span className="font-bold text-[#972D26] text-[14px]">
                    {t.s4QuarantineAlertTitle}
                  </span>
                </div>
              )}
            </div>

            {quarantineFlag && kbLoc?.quarantineNote && (
              <p className="bg-[#FCECE8] text-[#972D26] font-bold text-[14px] rounded-[12px] p-3">
                {kbLoc.quarantineNote}
              </p>
            )}

            {kbLoc?.organicRemedies?.length > 0 && (
              <div className="bg-[#F1F8F3] rounded-[14px] p-3.5 flex flex-col gap-1.5">
                <p className="font-bold text-[#124E28] text-[14px]">{t.s4OrganicRemediesTitle}</p>
                {kbLoc.organicRemedies.map((rem, idx) => (
                  <p key={idx} className="text-[#172E23] text-[15px] leading-snug">
                    • {rem}
                  </p>
                ))}
              </div>
            )}

            <SyncAudioBox
              cardId="s4-summary-card"
              lang={lang}
              t={t}
              readAloudText={`${cropName}. ${diseaseName}. ${simpleExplanation} ${t.s4MatchLabel(confidence)}.`}
              explainQuery={`${cropName} ${diseaseName}`}
              aiContext={{
                type: 'diagnosis',
                crop: cropName,
                disease: diseaseName,
                match: `${confidence}%`,
              }}
              activeCardAudioId={activeCardAudioId}
              onSetActiveCardAudioId={(id) => {
                setActivePlayerLineIdx(-1);
                setActiveCardAudioId(id);
              }}
            />
          </section>

          {/* Diagnostic Card 2: KVK Chemical Safety Lock */}
          <section className="bg-[#FFF8E1] border border-[#E8C36B] rounded-[24px] p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-[14px] bg-[#FFE8AD] flex items-center justify-center shrink-0">
                <img src={ASSETS.lockAmber} alt="" className="w-[26px] h-[26px]" />
              </div>
              <h2 className="flex-1 font-bold text-[#543A13] text-[20px] sm:text-[21px] leading-snug">
                {t.s4LockTitle}
              </h2>
            </div>
            <p className="text-[#634E27] text-[17px] sm:text-[18px] leading-relaxed">
              {t.s4LockBody}
            </p>

            {kbMatch?.restrictedChemicalPesticides?.length > 0 && (
              <div className="bg-[#FFE8AD]/60 rounded-[12px] p-3">
                <p className="font-bold text-[#543A13] text-[13px] mb-1">
                  {t.s4RestrictedChemicalsLabel}
                </p>
                <p className="text-[#634E27] text-[13px] font-medium">
                  {kbMatch.restrictedChemicalPesticides.join(' • ')}
                </p>
              </div>
            )}

            <SyncAudioBox
              cardId="s4-lock-card"
              lang={lang}
              t={t}
              readAloudText={`${t.s4LockTitle}. ${t.s4LockBody}`}
              explainQuery={t.s4LockTitle}
              aiContext={{ type: 'diagnosis_lock', message: t.s4LockBody }}
              activeCardAudioId={activeCardAudioId}
              onSetActiveCardAudioId={(id) => {
                setActivePlayerLineIdx(-1);
                setActiveCardAudioId(id);
              }}
            />
          </section>
        </div>

        {/* Right Column: Active Voice Player + Highlighted Subtitle + Action Steps */}
        <div className="flex flex-col gap-4">
          <section className="bg-[#124E28] rounded-[24px] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center gap-4 overflow-hidden">
              <button
                type="button"
                onClick={isPlayerActive ? handleStopPlayer : handleReadAloud}
                aria-label={isPlayerActive ? t.stopAudioBtn : t.s4ReadAloud}
                className="w-[58px] h-[58px] rounded-full bg-[#397652] hover:bg-[#468b62] flex items-center justify-center shrink-0 shadow-[0_0_14px_2px_rgba(153,255,178,0.36)] transition cursor-pointer"
              >
                <img src={ASSETS.speakerPlayerWhite} alt="" className="w-[22px] h-[22px]" />
              </button>

              <div className="flex-1 flex items-center gap-[4px] h-[52px] overflow-hidden" aria-hidden="true">
                {PLAYER_BAR_HEIGHTS.map((h, i) => (
                  <motion.div
                    key={i}
                    className={`w-[4px] rounded-[2px] shrink-0 ${
                      i % 3 === 0 ? 'bg-[#77C694]' : 'bg-[#BDE5C8]'
                    }`}
                    style={{ height: `${h}px`, transformOrigin: '50% 50%' }}
                    animate={
                      isPlayerActive && !prefersReducedMotion
                        ? { scaleY: [1, 0.55 + ((i * 7) % 5) * 0.15, 1] }
                        : { scaleY: 1 }
                    }
                    transition={{
                      duration: 0.9,
                      repeat: isPlayerActive ? Infinity : 0,
                      delay: (i % 6) * 0.08,
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleReadAloud}
                className={`h-[56px] rounded-full font-bold text-[16px] flex items-center justify-center px-5 transition cursor-pointer ${
                  !simpleMode
                    ? 'bg-white text-[#124E28] ring-2 ring-[#BDE5C8]'
                    : 'bg-white/90 text-[#124E28] hover:bg-white'
                }`}
              >
                {t.s4ReadAloud}
              </button>
              <button
                type="button"
                onClick={handleExplainSimply}
                disabled={playerLoading}
                className={`h-[56px] rounded-full font-bold text-[16px] flex items-center justify-center px-5 transition cursor-pointer ${
                  simpleMode
                    ? 'bg-[#F59E0B] text-[#352409] ring-2 ring-white'
                    : 'bg-[#F59E0B] text-[#352409] hover:bg-[#e59208]'
                }`}
              >
                {playerLoading ? t.explainingNow : t.s4ExplainSimply}
              </button>
            </div>
          </section>

          <div
            className={`rounded-[17px] p-4.5 sm:p-5 transition ${
              activeCardAudioId === 's4-main-player' && activePlayerLineIdx === 0
                ? 'bg-[#FFF4DB] border-2 border-[#E67E22]'
                : 'bg-[#E8F5E9]'
            }`}
          >
            <p className="font-bold text-[#124E28] text-[18px] sm:text-[20px] leading-snug">
              {displayedSubtitle}
            </p>
          </div>

          <div className="flex flex-col gap-3.5">
            {activeSteps.map((stepText, idx) => {
              const stepId = `s4-step-${idx}`;
              const active =
                isSpeakingId === stepId ||
                (activeCardAudioId === 's4-main-player' && activePlayerLineIdx === idx + 1);

              return (
                <div
                  key={idx}
                  className={`border rounded-[17px] p-3.5 min-h-[80px] flex items-center gap-3.5 transition ${
                    active
                      ? 'bg-[#FFF4DB] border-2 border-[#E67E22] ring-2 ring-[#FFF4DB]'
                      : 'bg-white border-[#D5E0D7]'
                  }`}
                >
                  <div className="w-12 h-12 rounded-[12px] bg-[#E8F5E9] flex items-center justify-center shrink-0">
                    <img src={stepIcons[idx % stepIcons.length]} alt="" className="w-[25px] h-[25px]" />
                  </div>
                  <p className="flex-1 font-bold text-[#172E23] text-[16px] sm:text-[17px] leading-snug">
                    {stepText}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActivePlayerLineIdx(-1);
                      setActiveCardAudioId(null);
                      onSpeak(stepId, stepText);
                    }}
                    aria-label={t.listenShort}
                    className={`w-[56px] h-[56px] rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                      isSpeakingId === stepId
                        ? 'bg-[#124E28] ring-4 ring-[#CDEBD5]'
                        : 'bg-[#E8F5E9] hover:bg-[#d5ebd8]'
                    }`}
                  >
                    <img
                      src={ASSETS.speakerGreen22}
                      alt=""
                      className={`w-[22px] h-[22px] ${isSpeakingId === stepId ? 'brightness-0 invert' : ''}`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {savedNotice ? (
              <div className="w-full min-h-[56px] bg-[#E8F5E9] border border-[#124E28] text-[#124E28] font-bold text-[15px] rounded-full px-5 flex items-center justify-center text-center">
                {t.s4SavedToast}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                className="w-full min-h-[56px] bg-white border-2 border-[#124E28] text-[#124E28] font-bold text-[15px] rounded-full px-5 hover:bg-[#E8F5E9] transition cursor-pointer"
              >
                {t.s4SaveLogBtn}
              </button>
            )}

            {sentToKvkNotice ? (
              <div className="w-full min-h-[56px] bg-[#FFF4DB] border border-[#E67E22] text-[#684000] font-bold text-[15px] rounded-full px-5 flex items-center justify-center text-center">
                {t.s4SentToKvkToast}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleEscalateToKvk}
                className="w-full min-h-[56px] bg-[#E67E22] hover:bg-[#cf6e19] text-[#241608] font-bold text-[15px] rounded-full px-5 transition cursor-pointer shadow-xs"
              >
                {t.s4SendToKvkBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
