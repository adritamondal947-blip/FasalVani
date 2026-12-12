import React, { useState, useEffect } from 'react';
import { ASSETS } from '../assetsMap';
import { askFasalVaniAI } from '../utils/aiAssistant';
import { speakSentences, splitIntoSentences, stopSpeaking } from '../utils/speech';

// Reusable Two Audio Modes ("Read Aloud" + "Explain Simply") with synchronized active-sentence highlighting
export default function SyncAudioBox({
  cardId,
  lang,
  t,
  readAloudText,
  explainQuery,
  aiContext,
  symptomId = null,
  activeCardAudioId,
  onSetActiveCardAudioId,
}) {
  const [sentences, setSentences] = useState([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState(null); // 'read' | 'explain'

  const isThisPlaying = activeCardAudioId === cardId && activeIdx >= 0;

  // Clear stale translated output when language changes
  useEffect(() => {
    setSentences([]);
    setActiveIdx(-1);
    setMode(null);
  }, [lang]);

  const playList = (list, nextMode) => {
    setSentences(list);
    setMode(nextMode);
    onSetActiveCardAudioId?.(cardId);
    speakSentences(list, lang, {
      onStart: () => setActiveIdx(0),
      onSentenceChange: (idx) => setActiveIdx(idx),
      onEnd: () => {
        setActiveIdx(-1);
        onSetActiveCardAudioId?.((curr) => (curr === cardId ? null : curr));
      },
    });
  };

  const handleReadAloud = () => {
    if (isThisPlaying && mode === 'read') {
      stopSpeaking();
      setActiveIdx(-1);
      onSetActiveCardAudioId?.(null);
      return;
    }
    const list = splitIntoSentences(readAloudText);
    playList(list, 'read');
  };

  const handleExplainSimply = async () => {
    if (loading) return;
    if (isThisPlaying && mode === 'explain') {
      stopSpeaking();
      setActiveIdx(-1);
      onSetActiveCardAudioId?.(null);
      return;
    }
    setLoading(true);
    const { text } = await askFasalVaniAI({
      query: explainQuery,
      lang,
      mode: 'explain_simply',
      symptomId,
      context: aiContext,
    });
    setLoading(false);
    const list = splitIntoSentences(text);
    playList(list, 'explain');
  };

  return (
    <div className="flex flex-col gap-2.5 w-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleReadAloud}
          className={`min-h-[56px] px-4 rounded-full font-bold text-[15px] flex items-center justify-center gap-2 transition cursor-pointer ${
            isThisPlaying && mode === 'read'
              ? 'bg-[#124E28] text-white ring-4 ring-[#CDEBD5]'
              : 'bg-[#E8F5E9] hover:bg-[#d5ebd8] text-[#124E28]'
          }`}
        >
          <img
            src={ASSETS.speakerGreen22}
            alt=""
            className={`w-5 h-5 shrink-0 ${isThisPlaying && mode === 'read' ? 'brightness-0 invert' : ''}`}
          />
          <span>{isThisPlaying && mode === 'read' ? t.stopAudioBtn : t.readAloudBtn}</span>
        </button>

        <button
          type="button"
          onClick={handleExplainSimply}
          disabled={loading}
          className={`min-h-[56px] px-4 rounded-full font-bold text-[15px] flex items-center justify-center gap-2 transition cursor-pointer ${
            isThisPlaying && mode === 'explain'
              ? 'bg-[#E67E22] text-[#241608] ring-4 ring-[#FFF4DB]'
              : 'bg-[#F59E0B] hover:bg-[#e59208] text-[#352409]'
          }`}
        >
          <span>
            {loading
              ? t.explainingNow
              : isThisPlaying && mode === 'explain'
                ? t.stopAudioBtn
                : t.explainSimplyBtn}
          </span>
        </button>
      </div>

      {sentences.length > 0 && (
        <div className="bg-[#F8FBF7] border border-[#D5E0D7] rounded-[14px] p-3 flex flex-col gap-1.5">
          {sentences.map((line, i) => {
            const active = activeCardAudioId === cardId && activeIdx === i;
            return (
              <p
                key={i}
                className={`text-[15px] leading-relaxed rounded-[10px] px-2.5 py-1 transition ${
                  active
                    ? 'bg-[#FFF4DB] border-l-4 border-[#E67E22] font-bold text-[#124E28]'
                    : 'text-[#172E23]'
                }`}
              >
                {line}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
}
