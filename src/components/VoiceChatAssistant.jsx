import React, { useState, useRef, useEffect } from 'react';
import { ASSETS } from '../assetsMap';
import { askFasalVaniAssistant } from '../services/voiceChatService';
import { speakSentences, splitIntoSentences, stopSpeaking } from '../utils/speech';
import VoiceMicVisualizer from './VoiceMicVisualizer';

export default function VoiceChatAssistant({
  lang,
  t,
  isOpen,
  onOpenChange,
  onBeforeSpeak,
  onSpokenSymptomCaptured,
  onVoiceProblemSubmitted,
  activeDiagnosis = null,
  activeMandiData = null,
}) {
  // Continuous conversation memory: [{ id, sender: "user" | "ai", text, sentences, timestamp }]
  const [chatHistory, setChatHistory] = useState([]);
  const [chatError, setChatError] = useState(false);
  const [inputText, setInputText] = useState('');
  const [micFailedOrWind, setMicFailedOrWind] = useState(false);
  const [isThinking, setIsThinking] = useState(false);

  // Active TTS sentence highlighting state
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(-1);

  const chatEndRef = useRef(null);
  const chatHistoryRef = useRef(chatHistory);
  chatHistoryRef.current = chatHistory;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isThinking, isOpen, chatError]);

  const playAiSentences = (msgId, sentences) => {
    onBeforeSpeak?.();
    speakSentences(sentences, lang, {
      onStart: () => {
        setSpeakingMsgId(msgId);
        setActiveSentenceIdx(0);
      },
      onSentenceChange: (idx) => {
        setActiveSentenceIdx(idx);
      },
      onEnd: () => {
        setSpeakingMsgId(null);
        setActiveSentenceIdx(-1);
      },
    });
  };

  const handleStopAudio = () => {
    stopSpeaking();
    setSpeakingMsgId(null);
    setActiveSentenceIdx(-1);
  };

  const handleSendMessage = async (queryText) => {
    const trimmed = queryText.trim();
    if (!trimmed || isThinking) return;

    onSpokenSymptomCaptured?.(trimmed);
    setChatError(false);

    const priorHistory = chatHistoryRef.current;
    const userMsg = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      sentences: [trimmed],
      timestamp: new Date().toISOString(),
    };

    setChatHistory((prev) => [...prev, userMsg]);
    setInputText('');
    setIsThinking(true);

    try {
      const replyText = await askFasalVaniAssistant({
        userMessage: trimmed,
        chatHistory: priorHistory,
        language: lang,
        activeDiagnosis,
        activeMandiData,
      });

      const aiSentences = splitIntoSentences(replyText);
      const aiMsgId = `ai-${Date.now()}`;
      const aiMsg = {
        id: aiMsgId,
        sender: 'ai',
        text: replyText,
        sentences: aiSentences.length > 0 ? aiSentences : [replyText],
        timestamp: new Date().toISOString(),
      };

      setChatHistory((prev) => [...prev, aiMsg]);
      setIsThinking(false);

      onVoiceProblemSubmitted?.({
        crop_name: activeDiagnosis?.crop_name || 'Crop',
        disease_name: trimmed,
        confidence: 85,
        spokenSymptom: trimmed,
        simple_explanation: replyText,
        action_steps: aiMsg.sentences,
      });

      // Automatically trigger localized TTS & highlight active sentence
      playAiSentences(aiMsgId, aiMsg.sentences);
    } catch (err) {
      console.error('askFasalVaniAssistant failed:', err);
      setIsThinking(false);
      setChatError(true);
    }
  };

  const symptomButtons = [
    {
      id: 'yellowSpots',
      label: t.assistantSymptoms.yellowSpots,
      icon: ASSETS.symptomYellowLeaf,
    },
    {
      id: 'curledLeaves',
      label: t.assistantSymptoms.curledLeaves,
      icon: ASSETS.symptomCurledLeaf,
    },
    {
      id: 'whiteInsects',
      label: t.assistantSymptoms.whiteInsects,
      icon: ASSETS.symptomWhiteBug,
    },
    {
      id: 'rootRot',
      label: t.assistantSymptoms.rootRot,
      icon: ASSETS.symptomRootRot,
    },
  ];

  const welcomeSentences = splitIntoSentences(t.assistantWelcome);

  if (!isOpen) {
    return (
      <div className="fixed bottom-[88px] right-4 sm:right-8 z-30">
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          className="h-[58px] px-5 sm:px-6 rounded-full bg-[#124E28] hover:bg-[#0d3b1e] text-white font-bold text-[16px] shadow-lg border-2 border-[#E8F5E9] flex items-center gap-3 transition cursor-pointer"
        >
          <img src={ASSETS.micWhite} alt="" className="w-6 h-6 shrink-0" />
          <span>{t.assistantOpenBtn}</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label={t.assistantTitle}
      className="fixed bottom-[84px] right-3 left-3 sm:left-auto sm:right-6 sm:w-[460px] z-40 bg-white border-2 border-[#124E28] rounded-[24px] shadow-2xl flex flex-col max-h-[78vh] overflow-hidden"
    >
      {/* Header */}
      <div className="bg-[#124E28] text-white px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-[#316647] flex items-center justify-center shrink-0">
            <img src={ASSETS.micWhite} alt="" className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-[17px] leading-tight truncate">
              {t.assistantTitle}
            </h2>
            <p className="text-[#CDEBD5] text-[12px] truncate">{t.assistantSubtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            handleStopAudio();
            onOpenChange(false);
          }}
          className="min-h-[44px] px-3.5 rounded-full bg-[#316647] hover:bg-[#3f7d59] text-white font-bold text-[13px] transition cursor-pointer shrink-0"
        >
          {t.assistantCloseBtn}
        </button>
      </div>

      {/* Synchronized Chat Feed with Continuous History + Active Sentence Highlighting */}
      <div className="flex-1 overflow-y-auto p-4 bg-[#FAF8F4] flex flex-col gap-3 min-h-[180px]">
        {/* Initial Welcome Bubble (UI-only, not injected into Gemini chatHistory) */}
        {chatHistory.length === 0 && (
          <div className="self-start bg-white border border-[#D5E0D7] text-[#172E23] rounded-[18px] p-3.5 max-w-[95%]">
            <div className="flex flex-col gap-1.5">
              {welcomeSentences.map((sentence, sIdx) => {
                const isActiveSentence = speakingMsgId === 'welcome' && activeSentenceIdx === sIdx;
                return (
                  <p
                    key={sIdx}
                    className={`text-[15px] sm:text-[16px] leading-relaxed rounded-[10px] px-2 py-1 transition ${
                      isActiveSentence
                        ? 'bg-[#FFF4DB] border-l-4 border-[#E67E22] font-bold text-[#124E28]'
                        : ''
                    }`}
                  >
                    {sentence}
                  </p>
                );
              })}
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => playAiSentences('welcome', welcomeSentences)}
                className="min-h-[44px] px-4 rounded-full bg-[#E8F5E9] hover:bg-[#d5ebd8] text-[#124E28] font-bold text-[13px] flex items-center gap-1.5 cursor-pointer"
              >
                <img src={ASSETS.speakerGreen22} alt="" className="w-4 h-4" />
                <span>{t.replayAudioBtn}</span>
              </button>
              <button
                type="button"
                onClick={handleStopAudio}
                className={`min-h-[44px] px-4 rounded-full font-bold text-[13px] flex items-center gap-1.5 cursor-pointer transition ${
                  speakingMsgId === 'welcome'
                    ? 'bg-[#E67E22] text-[#241608]'
                    : 'bg-[#FAF8F4] border border-[#D5E0D7] text-[#4D6256] hover:bg-[#FCECE8]'
                }`}
              >
                <span>{t.stopAudioBtn}</span>
              </button>
            </div>
          </div>
        )}

        {chatHistory.map((msg) => {
          const isAi = msg.sender === 'ai';
          const isThisSpeaking = speakingMsgId === msg.id;

          return (
            <div
              key={msg.id}
              className={`rounded-[18px] p-3.5 max-w-[95%] ${
                isAi
                  ? 'self-start bg-white border border-[#D5E0D7] text-[#172E23]'
                  : 'self-end bg-[#124E28] text-white'
              }`}
            >
              <div className="flex flex-col gap-1.5">
                {msg.sentences.map((sentence, sIdx) => {
                  const isActiveSentence = isThisSpeaking && activeSentenceIdx === sIdx;
                  return (
                    <p
                      key={sIdx}
                      className={`text-[15px] sm:text-[16px] leading-relaxed rounded-[10px] px-2 py-1 transition ${
                        isActiveSentence
                          ? 'bg-[#FFF4DB] border-l-4 border-[#E67E22] font-bold text-[#124E28]'
                          : ''
                      }`}
                    >
                      {sentence}
                    </p>
                  );
                })}
              </div>

              {isAi && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => playAiSentences(msg.id, msg.sentences)}
                    className="min-h-[44px] px-4 rounded-full bg-[#E8F5E9] hover:bg-[#d5ebd8] text-[#124E28] font-bold text-[13px] flex items-center gap-1.5 cursor-pointer"
                  >
                    <img src={ASSETS.speakerGreen22} alt="" className="w-4 h-4" />
                    <span>{t.replayAudioBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleStopAudio}
                    className={`min-h-[44px] px-4 rounded-full font-bold text-[13px] flex items-center gap-1.5 cursor-pointer transition ${
                      isThisSpeaking
                        ? 'bg-[#E67E22] text-[#241608] ring-2 ring-[#FFF4DB]'
                        : 'bg-[#FAF8F4] border border-[#D5E0D7] text-[#4D6256] hover:bg-[#FCECE8]'
                    }`}
                  >
                    <span>{t.stopAudioBtn}</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {isThinking && (
          <div className="self-start bg-[#E8F5E9] border border-[#D5E0D7] rounded-[16px] px-4 py-3 text-[#124E28] font-bold text-[15px]">
            {t.assistantThinking}
          </div>
        )}

        {chatError && (
          <div
            role="alert"
            className="self-start bg-[#FCECE8] border border-[#C7554D] rounded-[16px] px-4 py-3 text-[#972D26] font-bold text-[14px]"
          >
            {t.s3ApiRetryMsg}
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Wind-Noise / Mic Failure Fallback (4 Large Illustrated Symptom Buttons) */}
      {micFailedOrWind && (
        <div className="bg-[#FFF8E7] border-t border-[#E6A737] p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-[#573B11] text-[14px] leading-snug">
              {t.assistantMicFailNotice}
            </p>
            <button
              type="button"
              onClick={() => setMicFailedOrWind(false)}
              className="min-h-[40px] px-3 rounded-full bg-white border border-[#D5E0D7] text-[#124E28] font-bold text-[12px] shrink-0 cursor-pointer"
            >
              {t.assistantBackToMicBtn}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {symptomButtons.map((sym) => (
                <button
                key={sym.id}
                type="button"
                onClick={() => handleSendMessage(sym.label)}
                className="min-h-[84px] bg-white border-2 border-[#D5E0D7] hover:border-[#124E28] rounded-[14px] p-2.5 flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <img src={sym.icon} alt="" className="w-7 h-7" />
                <span className="font-bold text-[#124E28] text-[14px] text-center leading-tight">
                  {sym.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live AudioContext Voice Equalizer + Text Fallback Controls */}
      <div className="bg-white border-t border-[#D5E0D7] p-3.5 flex flex-col gap-2.5">
        <VoiceMicVisualizer
          language={lang}
          onFinalTranscript={(spokenText) => handleSendMessage(spokenText)}
          onStartListening={() => {
            setMicFailedOrWind(false);
            handleStopAudio();
          }}
          onMicError={() => setMicFailedOrWind(true)}
        />

        <div className="flex items-center justify-end">
          {!micFailedOrWind && (
            <button
              type="button"
              onClick={() => setMicFailedOrWind(true)}
              className="min-h-[44px] px-3.5 rounded-full bg-[#FFF8E7] border border-[#E6A737] text-[#573B11] font-bold text-[12px] hover:bg-[#ffefc9] transition cursor-pointer shrink-0"
            >
              {t.assistantWindModeBtn}
            </button>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage(inputText);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t.assistantInputPlaceholder}
            className="flex-1 h-[56px] bg-[#FAF8F4] border border-[#D5E0D7] rounded-full px-4 text-[#172E23] text-[15px] focus:outline-none focus:border-[#124E28]"
          />
          <button
            type="submit"
            disabled={!inputText.trim() || isThinking}
            className="min-h-[56px] px-5 rounded-full bg-[#E67E22] hover:bg-[#cf6e19] disabled:opacity-50 text-[#241608] font-bold text-[15px] transition cursor-pointer shrink-0"
          >
            {t.assistantSendBtn}
          </button>
        </form>
      </div>
    </aside>
  );
}
