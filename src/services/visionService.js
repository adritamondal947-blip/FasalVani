// src/services/visionService.js

// 1. Compress image safely without rejecting non-green crops (fruits, stems, leaves)
export async function compressCropImage(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement("canvas");
                const MAX_SIZE = 800;
                let width = img.width;
                let height = img.height;

                if (width > height && width > MAX_SIZE) {
                    height = Math.round((height * MAX_SIZE) / width);
                    width = MAX_SIZE;
                } else if (height > MAX_SIZE) {
                    width = Math.round((width * MAX_SIZE) / height);
                    height = MAX_SIZE;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
                const base64Data = dataUrl.split(",")[1];
                resolve({ base64Data, mimeType: "image/jpeg", previewUrl: dataUrl });
            };
            img.onerror = () => reject(new Error("Could not load image file."));
            img.src = event.target.result;
        };
        reader.onerror = () => reject(new Error("Could not read file."));
        reader.readAsDataURL(file);
    });
}

// 2. Analyze ANY crop part (fruit, vegetable, leaf, stem) via Gemini Vision
export async function analyzeCropPhoto(file, language = "bn", selectedCropHint = "Auto") {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing VITE_GEMINI_API_KEY in .env file.");
  }

  const { base64Data, mimeType, previewUrl } = await compressCropImage(file);

  const langRules = {
    bn: "Write crop_name, disease_name, simple_explanation, action_steps, and voice_summary strictly in simple everyday Bengali script (বাংলা) — NEVER leave disease_name or crop_name in English only.",
    hi: "Write crop_name, disease_name, simple_explanation, action_steps, and voice_summary strictly in simple everyday Hindi script (हिन्दी) — NEVER leave disease_name or crop_name in English only.",
    mr: "Write all text fields strictly in simple Marathi script (मराठी).",
    te: "Write all text fields strictly in simple Telugu script (తెలుగు).",
    ta: "Write all text fields strictly in simple Tamil script (தமிழ்).",
    en: "Write all text fields in simple everyday English."
  };

  const targetRule = langRules[language] || langRules.en;

  const prompt = `
You are an Indian KVK agricultural officer helping a farmer.
Inspect this image carefully. It may be a VEGETABLE (tomato, potato, onion, brinjal, chili), FRUIT, LEAF, STEM, or ROOT.
User crop hint: ${selectedCropHint}.

Strict Rules:
1. ${targetRule}
2. For example, if the language is Bengali and the disease is Rice Blast, write "crop_name": "ধান" and "disease_name": "ধানের ব্লাস্ট রোগ". If Tomato Fruit Borer, write "crop_name": "টমেটো" and "disease_name": "ফল ছিদ্রকারী পোকা".
3. Do NOT reject vegetables or fruits just because they are not leaves.
4. "voice_summary" must be 2 to 3 warm, clear sentences in the target language telling the farmer what crop and problem was found and the immediate first step to take.

Return ONLY valid JSON:
{
  "is_valid_crop": true,
  "crop_name": "Localized crop name",
  "plant_part": "vegetable | fruit | leaf | stem",
  "disease_name": "Localized disease or pest name",
  "confidence": 89,
  "requires_kvk_approval": false,
  "voice_summary": "Spoken readout in target language...",
  "simple_explanation": "Simple explanation in target language...",
  "action_steps": [
    "Step 1 in target language",
    "Step 2 in target language",
    "Step 3 in target language"
  ]
}
`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2
        }
      })
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Vision API Error (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Empty response from AI vision model.");
  }

  const parsed = JSON.parse(rawText);
  return { ...parsed, previewUrl };
}