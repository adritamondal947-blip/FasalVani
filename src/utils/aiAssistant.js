import { GoogleGenAI } from '@google/genai';
import { TRANSLATIONS } from '../translations';

const LANG_NAME_MAP = {
  bn: 'Bengali (বাংলা)',
  hi: 'Hindi (हिन्दी)',
  mr: 'Marathi (मराठी)',
  te: 'Telugu (తెలుగు)',
  ta: 'Tamil (தமிழ்)',
  en: 'English',
};

let aiClient = null;

function getClient() {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({ apiKey: apiKey.trim() });
  }
  return aiClient;
}

function buildOfflineFallback({ lang, mode, symptomId, context }) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.bn;

  if (mode === 'explain_simply' && context?.type === 'mandi') {
    return t.aiFallbackMandiExplain(context);
  }

  if (mode === 'explain_simply' && context?.type === 'diagnosis_lock') {
    return t.aiFallbackLockExplain;
  }

  if (mode === 'explain_simply' && context?.type === 'diagnosis') {
    return t.aiFallbackDiagnosisExplain;
  }

  if (symptomId && t.aiSymptomResponses?.[symptomId]) {
    return t.aiSymptomResponses[symptomId];
  }

  return t.aiFallbackGeneral;
}

export async function askFasalVaniAI({ query, lang, mode = 'chat', symptomId = null, context = {} }) {
  const client = getClient();
  const targetLanguage = LANG_NAME_MAP[lang] || 'Bengali (বাংলা)';

  if (!client || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return {
      text: buildOfflineFallback({ lang, mode, symptomId, context }),
      source: 'offline',
    };
  }

  const systemInstruction = [
    `You are FasalVani, a warm, reassuring agricultural helper speaking to a smallholder Indian farmer.`,
    `CRITICAL LANGUAGE RULE: Respond ONLY in ${targetLanguage}. If ${lang} is not 'en', you MUST use ZERO English letters or words—write every single word, unit, and measure in ${targetLanguage}'s native script.`,
    `READING LEVEL: Use very simple, warm, conversational everyday rural words (6th-grade level). No scientific or technical jargon.`,
    `SAFETY RULE: Never prescribe exact chemical pesticide dosages or brand names. Always recommend safe immediate actions (removing sick leaves, draining standing water, safe natural neem/copper) and note that a local farm scientist checks strong medicines.`,
    `FORMAT RULE: Give 3 to 4 short, clear sentences. Put each sentence on its own line so the farmer can follow step by step while listening.`,
  ].join(' ');

  const prompt =
    mode === 'explain_simply'
      ? `Explain simply and warmly why this happened and the exact safe steps the farmer should take today.\nContext: ${JSON.stringify(context)}\nRequest: ${query}`
      : `Farmer question or symptom: ${query}\nContext: ${JSON.stringify(context)}`;

  try {
    const interaction = await client.interactions.create({
      model: 'gemini-4-hydrogen',
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
    });

    const out = interaction?.output_text?.trim();
    if (out) {
      return { text: out, source: 'gemini' };
    }
  } catch (err) {
    console.warn('FasalVani AI fallback triggered:', err?.message || err);
  }

  return {
    text: buildOfflineFallback({ lang, mode, symptomId, context }),
    source: 'offline',
  };
}
