// src/services/voiceChatService.js

const LANG_INSTRUCTIONS = {
  bn: "Simple, warm, everyday Bengali (বাংলা) that a rural farmer can easily understand. Keep sentences short (8-12 words).",
  hi: "Simple, warm, everyday Hindi (हिन्दी) that a rural farmer can easily understand. Keep sentences short (8-12 words).",
  mr: "Simple, warm, everyday Marathi (मराठी). Keep sentences short.",
  te: "Simple, warm, everyday Telugu (తెలుగు). Keep sentences short.",
  ta: "Simple, warm, everyday Tamil (தமிழ்). Keep sentences short.",
  en: "Simple, warm, everyday English. Keep sentences short."
};

export async function askFasalVaniAssistant({
  userMessage,
  chatHistory = [],
  language = "bn",
  activeDiagnosis = null,
  activeMandiData = null
}) {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing VITE_GEMINI_API_KEY in .env file.");
  }

  const targetLang = LANG_INSTRUCTIONS[language] || LANG_INSTRUCTIONS.en;

  // Give the AI live context about whatever leaf scan or mandi screen the farmer is looking at
  const contextSummary = `
Current Farm Context:
- Diagnosed Crop/Disease: ${
    activeDiagnosis
      ? `${activeDiagnosis.crop_name} — ${activeDiagnosis.disease_name} (Confidence: ${activeDiagnosis.confidence}%)`
      : "No photo scanned yet"
  }
- Active Mandi Info: ${
    activeMandiData
      ? `${activeMandiData.crop} best mandi: ${activeMandiData.bestMandi} at ₹${activeMandiData.netProfit} net profit`
      : "Not checked yet"
  }
`;

  const systemInstruction = `
You are FasalVani (ফসলবাণী), a helpful, continuous agricultural voice assistant for Indian smallholder farmers.
Rules:
1. Answer the farmer's SPECIFIC question directly and naturally. Never repeat generic canned greetings or identical stock responses.
2. Remember previous messages in this conversation so follow-up questions ("how do I apply it?", "what if it rains?") make full sense.
3. Respond strictly in ${targetLang}.
4. Keep the spoken response concise (2 to 4 short sentences) so it sounds natural when read aloud by Text-to-Speech.
5. Safety Rule: Never prescribe restricted or toxic chemical pesticide dosages directly. Recommend safe organic/cultural practices first, and if a strong chemical is needed, advise waiting for KVK agricultural officer approval.
${contextSummary}
`;

  // Format prior turns so Gemini maintains continuous memory
  const formattedContents = [
    ...chatHistory.slice(-8).map((msg) => ({
      role: msg.sender === "user" ? "user" : "model",
      parts: [{ text: msg.text }]
    })),
    {
      role: "user",
      parts: [{ text: userMessage }]
    }
  ];

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: formattedContents,
        generationConfig: {
          temperature: 0.5,
          maxOutputTokens: 250
        }
      })
    }
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Chat API Error (${response.status}): ${err}`);
  }

  const data = await response.json();
  const replyText =
    data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

  if (!replyText) {
    throw new Error("Empty reply from assistant.");
  }

  return replyText;
}
