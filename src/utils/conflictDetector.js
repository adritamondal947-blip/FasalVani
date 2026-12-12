// Cross-Modal Audio-Visual Conflict Detector
// Compares visual leaf diagnosis against the farmer's spoken/chat symptom across all 6 languages.

const SYMPTOM_KEYWORDS = {
  root_rot: [
    'root', 'rot', 'rotting', 'waterlog',
    'শিকড়', 'গোড়া', 'পচা',
    'जड़', 'सड़न', 'सड़',
    'मूळ', 'मुळ', 'कुज',
    'వేరు', 'వేర్లు', 'కుళ్ళు',
    'வேர்', 'அழுகல்',
  ],
  insects: [
    'aphid', 'bug', 'whitefly', 'insect', 'pest', 'fly',
    'পোকা', 'সাদা মাছি', 'জাব',
    'कीड़', 'कीड़ा', 'माहू', 'मक्खी', 'सफ़ेद',
    'कीड', 'मावा', 'माशी',
    'పురుగు', 'దోమ', 'పేను',
    'பூச்சி', 'ஈ', 'அசுவினி',
  ],
  leaf_curl: [
    'curl', 'curled', 'curling', 'twist', 'virus',
    'কোঁকড়', 'কুঁকড়', 'কুঁকড়ে',
    'मुड़', 'मरोड़', 'सिकुड़',
    'वाक', 'आकस', 'पानगूळ',
    'ముడత', 'ముడుచు',
    'சுருள்', 'சுருட்டு',
  ],
  rust_spots: [
    'rust', 'orange', 'dust',
    'মরিচা', 'রাস্ট',
    'रतुआ', 'कंडुआ', 'जंग',
    'तांबेरा', 'गंजा',
    'తుప్పు',
    'துரு',
  ],
  blight_spots: [
    'blight', 'black', 'brown', 'spot', 'yellow',
    'ধসা', 'কালো', 'দাগ', 'হলুদ',
    'झुलसा', 'झोंका', 'दाग', 'धब्बे', 'पील',
    'करपा', 'डाग', 'पिवळ',
    'మచ్చ', 'అగ్గి', 'బ్లైట్', 'పసుపు',
    'கருகல்', 'புள்ளி', 'மஞ்சள்',
  ],
};

export function detectSpokenSymptomCategory(spokenText) {
  if (!spokenText || !spokenText.trim()) return null;
  const normalized = spokenText.toLowerCase();

  for (const [category, words] of Object.entries(SYMPTOM_KEYWORDS)) {
    if (words.some((w) => normalized.includes(w.toLowerCase()))) {
      return category;
    }
  }
  return null;
}

export function evaluateAudioVisualConflict(visualDisease, spokenText, explicitSpokenCategory = null) {
  if (!visualDisease) {
    return { hasConflict: false, spokenCategory: null };
  }

  const spokenCategory = explicitSpokenCategory || detectSpokenSymptomCategory(spokenText);
  if (!spokenCategory) {
    return { hasConflict: false, spokenCategory: null };
  }

  const visualCategory = visualDisease.symptomCategory;
  if (spokenCategory === visualCategory) {
    return { hasConflict: false, spokenCategory };
  }

  // Foliar spot/rust/curl/insect vs Root Rot OR insects vs spots -> Conflict!
  return {
    hasConflict: true,
    visualCategory,
    spokenCategory,
  };
}
