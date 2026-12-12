import * as tf from '@tensorflow/tfjs';
import { GoogleGenAI } from '@google/genai';
import { findVerifiedDisease, VERIFIED_DISEASE_DB } from '../data/verifiedDiseaseDB';

const VERIFIED_DISEASE_IDS = [...VERIFIED_DISEASE_DB.diseases.map((d) => d.id), 'unknown'];

const BLUR_VARIANCE_THRESHOLD = 8;

const LANG_NAME_MAP = {
  bn: 'Bengali (বাংলা)',
  hi: 'Hindi (हिन्दी)',
  mr: 'Marathi (मराठी)',
  te: 'Telugu (తెలుగు)',
  ta: 'Tamil (தமிழ்)',
  en: 'English',
};

const PLANT_DIAGNOSIS_SCHEMA = {
  type: 'object',
  properties: {
    crop_or_plant_visible: { type: 'boolean' },
    plant_part: {
      type: 'string',
      enum: ['leaf', 'fruit', 'stem', 'root'],
    },
    crop_name: { type: 'string' },
    disease_id: { type: 'string', enum: VERIFIED_DISEASE_IDS },
    disease_name: { type: 'string' },
    symptom_category: {
      type: 'string',
      enum: ['blight_spots', 'leaf_curl', 'insects', 'rust_spots', 'root_rot', 'healthy'],
    },
    confidence: { type: 'number' },
    simple_explanation: { type: 'string' },
    action_steps: {
      type: 'array',
      items: { type: 'string' },
    },
    quarantine_flag: { type: 'boolean' },
    box: {
      type: 'object',
      properties: {
        x: { type: 'number' },
        y: { type: 'number' },
        w: { type: 'number' },
        h: { type: 'number' },
      },
      required: ['x', 'y', 'w', 'h'],
    },
  },
  required: [
    'crop_or_plant_visible',
    'plant_part',
    'crop_name',
    'disease_name',
    'symptom_category',
    'confidence',
    'simple_explanation',
    'action_steps',
  ],
};

// Prepare both a 400px pre-compression sharpness canvas AND a 768px 0.75 JPEG payload
export function prepareVisionSample(imageSource, { blurMaxSide = 400, visionMaxSide = 768, quality = 0.75 } = {}) {
  return new Promise((resolve, reject) => {
    let objectUrl = null;

    const renderToCanvas = (el, w, h, maxSide) => {
      const scale = Math.min(1, maxSide / Math.max(w || 1, h || 1));
      const cw = Math.max(32, Math.round(w * scale));
      const ch = Math.max(32, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(el, 0, 0, cw, ch);
      return canvas;
    };

    const handleLoaded = (el, w, h) => {
      const blurCanvas = renderToCanvas(el, w, h, blurMaxSide);
      const visionCanvas = renderToCanvas(el, w, h, visionMaxSide);
      const dataUrl = visionCanvas.toDataURL('image/jpeg', quality);
      const base64Data = dataUrl.split(',')[1];
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve({ blurCanvas, dataUrl, base64Data, mimeType: 'image/jpeg' });
    };

    if (imageSource instanceof HTMLCanvasElement) {
      handleLoaded(imageSource, imageSource.width, imageSource.height);
      return;
    }

    if (imageSource instanceof HTMLVideoElement) {
      handleLoaded(imageSource, imageSource.videoWidth || 640, imageSource.videoHeight || 480);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => handleLoaded(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
    img.onerror = (err) => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(err);
    };

    if (typeof imageSource === 'string') {
      img.src = imageSource;
    } else {
      objectUrl = URL.createObjectURL(imageSource);
      img.src = objectUrl;
    }
  });
}

// Compute Laplacian variance ONLY on the center 50% x 50% crop ROI of the 400px pre-JPEG sample
export async function computeLaplacianVariance(blurCanvas, { forceBlur = false } = {}) {
  if (forceBlur) {
    return {
      variance: 3.2,
      threshold: BLUR_VARIANCE_THRESHOLD,
      isBlurry: true,
    };
  }

  const fullW = blurCanvas.width;
  const fullH = blurCanvas.height;
  const startX = Math.floor(fullW * 0.25);
  const startY = Math.floor(fullH * 0.25);
  const roiW = Math.max(16, Math.floor(fullW * 0.5));
  const roiH = Math.max(16, Math.floor(fullH * 0.5));

  const roiCanvas = document.createElement('canvas');
  roiCanvas.width = roiW;
  roiCanvas.height = roiH;
  const roiCtx = roiCanvas.getContext('2d', { willReadFrequently: true });
  roiCtx.drawImage(blurCanvas, startX, startY, roiW, roiH, 0, 0, roiW, roiH);

  let varianceVal = 0;
  try {
    varianceVal = tf.tidy(() => {
      const rgb = tf.browser.fromPixels(roiCanvas).toFloat();
      const weights = tf.tensor1d([0.299, 0.587, 0.114]);
      const gray = rgb.mul(weights).sum(2).expandDims(0).expandDims(-1);
      const kernel = tf
        .tensor2d([
          [0, 1, 0],
          [1, -4, 1],
          [0, 1, 0],
        ])
        .expandDims(-1)
        .expandDims(-1);
      const laplacian = tf.conv2d(gray, kernel, 1, 'valid');
      const { variance } = tf.moments(laplacian);
      return variance.dataSync()[0];
    });
  } catch {
    const { data, width, height } = roiCtx.getImageData(0, 0, roiW, roiH);
    const gray = new Float32Array(width * height);
    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
      gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    let sum = 0;
    let sumSq = 0;
    let count = 0;
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const idx = y * width + x;
        const val =
          gray[idx - width] +
          gray[idx - 1] -
          4 * gray[idx] +
          gray[idx + 1] +
          gray[idx + width];
        sum += val;
        sumSq += val * val;
        count += 1;
      }
    }
    const mean = sum / Math.max(1, count);
    varianceVal = sumSq / Math.max(1, count) - mean * mean;
  }

  const rounded = Number(varianceVal.toFixed(1));
  return {
    variance: rounded,
    threshold: BLUR_VARIANCE_THRESHOLD,
    isBlurry: rounded < BLUR_VARIANCE_THRESHOLD,
  };
}

// Strict Plant-First Gemini Vision inference for any crop part (leaf, fruit, stem, root)
export async function analyzeLeafImage(
  imageSource,
  { lang = 'bn', cropOverride = 'auto', forceBlur = false, bypassBlur = false } = {}
) {
  const t0 = performance.now();
  const sample = await prepareVisionSample(imageSource, {
    blurMaxSide: 400,
    visionMaxSide: 768,
    quality: 0.75,
  });
  const blur = await computeLaplacianVariance(sample.blurCanvas, { forceBlur });

  if (blur.isBlurry && !bypassBlur) {
    return {
      status: 'blurry',
      blurVariance: blur.variance,
      blurThreshold: blur.threshold,
      previewUrl: sample.dataUrl,
    };
  }

  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return {
      status: 'unclear',
      blurVariance: blur.variance,
      previewUrl: sample.dataUrl,
      reason: 'offline_or_no_key',
    };
  }

  const targetLanguage = LANG_NAME_MAP[lang] || 'Bengali (বাংলা)';
  const cropConstraint =
    cropOverride && cropOverride !== 'auto'
      ? `The farmer locked the crop as "${cropOverride}". You MUST diagnose ONLY for "${cropOverride}" (never switch to another crop).`
      : `First identify the exact agricultural crop in the photo (e.g., Tomato, Onion, Potato, Rice, Wheat, Chilli, etc.) regardless of whether the photo shows a fruit, vegetable, tuber, bulb, stem, root, or leaf.`;

  const prompt = [
    `You are an expert ICAR/KVK crop pathologist.`,
    `Identify the crop and inspect leaves, fruits (such as tomato blossom end rot, fruit borer, anthracnose, sunscald, late blight on fruit), stems, or roots. Only reject the image (crop_or_plant_visible: false) if it is completely unrelated to farming/plants (e.g., a blank wall, face, or pitch-black frame).`,
    `Do NOT reject red, yellow, brown, or spotted fruits/vegetables/tubers—always set crop_or_plant_visible: true for any plant part and set plant_part to "leaf", "fruit", "stem", or "root".`,
    `${cropConstraint}`,
    `Diagnose the specific disease/pest valid ONLY for that identified crop_name and plant_part.`,
    `LANGUAGE RULE: Write crop_name, disease_name, simple_explanation, and the 3 action_steps ONLY in ${targetLanguage} at a warm 6th-grade rural reading level. If ${lang} is not 'en', use ZERO English words.`,
    `SAFETY RULE: Keep action_steps safe (removing sick fruits/leaves, draining water, safe natural neem/copper, staking). Never prescribe toxic chemical dosages.`,
    `Return strict JSON matching the schema with confidence (0-100) and box {x,y,w,h} in percentages (0-90).`,
  ].join(' ');

  try {
    const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [{
        role: 'user',
        parts: [
          { text: prompt },
          { inlineData: { mimeType: compressed.mimeType, data: compressed.base64Data } },
        ],
      }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: PLANT_DIAGNOSIS_SCHEMA,
        temperature: 0.1,
      },
    });

    const raw = response?.text || '';
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return {
        status: 'unclear',
        blurVariance: blur.variance,
        previewUrl: sample.dataUrl,
        reason: 'invalid_json',
      };
    }

    const parsed = JSON.parse(jsonMatch[0]);
    if (!parsed.crop_or_plant_visible || !parsed.crop_name || !parsed.disease_name) {
      return {
        status: 'unclear',
        blurVariance: blur.variance,
        previewUrl: sample.dataUrl,
        reason: 'no_crop_visible',
      };
    }

    const confidence = Math.max(15, Math.min(99, Math.round(Number(parsed.confidence) || 82)));
    const affectedBox =
      parsed.box && typeof parsed.box.x === 'number'
        ? parsed.box
        : { x: 24, y: 24, w: 48, h: 48 };

    const kbMatch = parsed.disease_id === 'unknown' ? null : VERIFIED_DISEASE_DB.diseases.find((d) => d.id === parsed.disease_id) || null;
    if (!kbMatch || kbMatch.cropKey?.toLowerCase() !== parsed.crop_name.toLowerCase()) {
      return { status: 'unclear', blurVariance: blur.variance, previewUrl: sample.dataUrl, reason: 'unverified_disease' };
    }
    const verifiedLocalized = kbMatch.localized?.[lang] || kbMatch.localized?.en;
    const latencyMs = Math.max(120, Math.round(performance.now() - t0));

    return {
      status: 'ready',
      blurVariance: blur.variance,
      previewUrl: sample.dataUrl,
      plantPart: parsed.plant_part || 'leaf',
      cropName: parsed.crop_name,
      diseaseName: parsed.disease_name,
      symptomCategory: parsed.symptom_category || 'blight_spots',
      confidence,
      simpleExplanation: parsed.simple_explanation || '',
      actionSteps: Array.isArray(parsed.action_steps) ? parsed.action_steps.slice(0, 3) : [],
      quarantineFlag: Boolean(parsed.quarantine_flag || kbMatch?.quarantinePestFlag),
      kbMatch,
      affectedBox,
      inferenceSource: 'gemini-vision',
      latencyMs,
    };
  } catch (err) {
    console.error('Gemini Vision call failed:', err?.message || err, err?.status || '');
    return {
      status: 'unclear',
      blurVariance: blur.variance,
      previewUrl: sample.dataUrl,
      reason: 'api_error',
    };
  }
}
