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

// 2. Analyze ANY crop part (fruit, leaf, vegetable, stem) via Gemini Vision
export async function analyzeCropPhoto(file, language = "bn", selectedCropHint = "Auto") {
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!apiKey) {
        throw new Error("Missing VITE_GEMINI_API_KEY in .env file.");
    }

    const { base64Data, mimeType, previewUrl } = await compressCropImage(file);

    const langMap = {
        bn: "Simple everyday Bengali (বাংলা) that a rural farmer can easily understand",
        hi: "Simple everyday Hindi (हिन्दी) that a rural farmer can easily understand",
        mr: "Simple everyday Marathi (मराठी)",
        te: "Simple everyday Telugu (తెలుగు)",
        ta: "Simple everyday Tamil (தமிழ்)",
        en: "Simple everyday English"
    };

    const targetLanguage = langMap[language] || langMap.en;

    const prompt = `
You are an expert Indian agricultural scientist (KVK officer).
Inspect this image carefully. The image may show a LEAF, FRUIT (like a tomato, brinjal, chili), VEGETABLE (like onion, potato), STEM, or ROOT.
User crop hint: ${selectedCropHint}.

Rules:
1. Do NOT reject fruits, red tomatoes, onions, or stems just because they are not green leaves.
2. Only set "is_valid_crop": false if the image is completely unrelated to plants/agriculture (e.g., a selfie, blank wall, car, or pitch black).
3. Identify the exact crop species first, then identify any visible disease, pest damage, or nutrient deficiency valid for THAT crop.
4. Write "diagnosis_title", "simple_explanation", and "action_steps" in ${targetLanguage}. Keep sentences short (8-12 words) and free of complex jargon.

Return ONLY valid JSON with this exact structure:
{
  "is_valid_crop": true,
  "crop_name": "Tomato",
  "plant_part": "fruit",
  "disease_name": "Tomato Fruit Borer / Blossom End Rot",
  "confidence": 88,
  "requires_kvk_approval": false,
  "simple_explanation": "Short friendly explanation in target language...",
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
        throw new Error(`Gemini API Error (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
        throw new Error("Empty response from AI vision model.");
    }

    const parsed = JSON.parse(rawText);
    return { ...parsed, previewUrl };
}