// src/utils/voiceConsent.js

const AFFIRMATIVE_WORDS = [
  "হ্যাঁ", "হা", "হু", "জি", "ঠিক আছে", "রাজি", // Bengali
  "हाँ", "हां", "जी", "ठीक है", "सहमत",      // Hindi
  "हो", "होय",                                // Marathi
  "అవును", "సరే",                             // Telugu
  "ஆம்", "சரி",                                // Tamil
  "yes", "yeah", "yep", "ok", "okay", "agree", "allow" // English
];

const NEGATIVE_WORDS = [
  "না", "নয়", "করব না", "চাই না",             // Bengali
  "नहीं", "ना", "मत", "मना",                  // Hindi
  "नाही",                                     // Marathi
  "కాదు", "వద్దు",                            // Telugu
  "இல்லை", "வேண்டாம்",                         // Tamil
  "no", "nope", "not", "deny", "decline", "refuse", "stop" // English
];

export function evaluateSpokenConsent(transcript) {
  const clean = (transcript || "").toLowerCase().trim();
  if (!clean) return { status: "unclear", transcript: "" };

  // Check explicit negative FIRST so "No" never slips through
  const isDenied = NEGATIVE_WORDS.some((word) => clean.includes(word));
  if (isDenied) {
    return { status: "denied", transcript: clean };
  }

  const isGranted = AFFIRMATIVE_WORDS.some((word) => clean.includes(word));
  if (isGranted) {
    return { status: "granted", transcript: clean };
  }

  return { status: "unclear", transcript: clean };
}
