import React, { useState, useRef, useEffect, useCallback } from 'react';
import { ASSETS } from '../assetsMap';
import { localizeDigits } from '../translations';
import { analyzeCropPhoto } from '../services/visionService';
import { findVerifiedDisease } from '../data/verifiedDiseaseDB';
import { evaluateAudioVisualConflict } from '../utils/conflictDetector';
import knowledgeBase from '../data/diseaseKnowledgeBase.json';

const CROP_OVERRIDE_KEYS = ['auto', 'onion', 'potato', 'rice', 'tomato'];

function toBlobFromCanvas(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not capture photo from camera'))),
      'image/jpeg',
      0.85
    );
  });
}

function inferSymptomCategory(diseaseName = '', kbMatch = null) {
  if (kbMatch?.symptomCategory) return kbMatch.symptomCategory;
  const lower = String(diseaseName).toLowerCase();
  if (lower.includes('root') || lower.includes('wilt')) return 'root_rot';
  if (lower.includes('aphid') || lower.includes('borer') || lower.includes('insect') || lower.includes('whitefly')) return 'insects';
  if (lower.includes('curl')) return 'leaf_curl';
  return 'blight_spots';
}

export default function Screen03Scanner({
  lang,
  t,
  consentGranted = true,
  onNavigate,
  onSpeak,
  onStopSpeak,
  isSpeakingId,
  spokenSymptomText = null,
  onChangeSpokenSymptom,
  onDiagnosisReady,
  onScanRecorded,
}) {
  const [imageSrc, setImageSrc] = useState(ASSETS.potatoBlightScan);
  const [cropOverride, setCropOverride] = useState('auto');
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [scanResult, setScanResult] = useState(null); // null | { status: 'unclear' | 'error' | 'ready', ... }
  const [apiError, setApiError] = useState(null);
  const [selectedSymptomTile, setSelectedSymptomTile] = useState(null);
  const [conflictResolution, setConflictResolution] = useState(null);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const lastSpokenAlertRef = useRef('');

  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setWebcamActive(false);
  }, []);

  useEffect(() => {
    return () => stopWebcam();
  }, [stopWebcam]);

  const runPipeline = useCallback(
    async (source, { override = cropOverride } = {}) => {
      // Show instant loading state immediately on file selection / capture
      setAnalyzing(true);
      setApiError(null);
      setScanResult(null);
      setConflictResolution(null);
      const startedAt = Date.now();
      try {
        let imageFile = source;
        if (typeof HTMLCanvasElement !== 'undefined' && source instanceof HTMLCanvasElement) {
          imageFile = await toBlobFromCanvas(source);
        } else if (typeof source === 'string') {
          const resp = await fetch(source);
          if (!resp.ok) {
            throw new Error(`Could not load sample image (${resp.status})`);
          }
          imageFile = await resp.blob();
        }

        const selectedCropHint =
          override === 'auto'
            ? 'Auto'
            : override.charAt(0).toUpperCase() + override.slice(1);

        const res = await analyzeCropPhoto(imageFile, lang, selectedCropHint);

        if (res.is_valid_crop === false) {
          setScanResult({
            status: 'unclear',
            previewUrl: res.previewUrl,
          });
          onSpeak('s3-unclear-auto', t.s3UnclearLeafMsg);
          return;
        }

        const kbMatch = findVerifiedDisease(res.crop_name, res.disease_name);
        const symptomCategory = inferSymptomCategory(res.disease_name, kbMatch);
        const normalizedConfidence = Math.round(Number(res.confidence) || 85);
        const needsKvk = Boolean(res.requires_kvk_approval || kbMatch?.quarantinePestFlag);
        const steps = Array.isArray(res.action_steps) ? res.action_steps : [];
        const voiceSummary =
          res.voice_summary?.trim() ||
          `${res.crop_name} — ${res.disease_name}. ${res.simple_explanation || ''}`.trim();
        const voiceId = `s3-voice-${startedAt}`;

        const readyPayload = {
          status: 'ready',
          cropName: res.crop_name,
          plantPart: res.plant_part,
          diseaseName: res.disease_name,
          confidence: normalizedConfidence,
          requiresKvkApproval: Boolean(res.requires_kvk_approval),
          voiceSummary,
          voiceId,
          simpleExplanation: res.simple_explanation,
          actionSteps: steps,
          previewUrl: res.previewUrl,
          inferenceSource: 'gemini-vision',
          latencyMs: Date.now() - startedAt,
          symptomCategory,
          quarantineFlag: needsKvk,
          kbMatch,
        };

        setScanResult(readyPayload);

        // Automatically speak localized voice_summary right after picture inspection finishes
        if (voiceSummary) {
          onSpeak(voiceId, voiceSummary);
        }

        onScanRecorded?.({
          crop_name: res.crop_name,
          disease_name: res.disease_name,
          confidence: normalizedConfidence,
          requires_kvk_approval: needsKvk,
          spokenSymptom: spokenSymptomText || '',
          previewUrl: res.previewUrl,
          simple_explanation: res.simple_explanation,
          action_steps: steps,
        });
      } catch (err) {
        console.error('analyzeCropPhoto failed:', err);
        setApiError(true);
        setScanResult({
          status: 'error',
        });
        onSpeak('s3-error-auto', t.s3ApiRetryMsg);
      } finally {
        setAnalyzing(false);
      }
    },
    [cropOverride, lang, onScanRecorded, onSpeak, spokenSymptomText, t.s3ApiRetryMsg, t.s3UnclearLeafMsg]
  );

  const visualReady = scanResult?.status === 'ready' ? scanResult : null;
  const hasActiveSymptom = Boolean(
    selectedSymptomTile !== null || (spokenSymptomText && spokenSymptomText.trim())
  );
  const conflict = hasActiveSymptom
    ? evaluateAudioVisualConflict(
        visualReady ? { symptomCategory: visualReady.symptomCategory } : null,
        spokenSymptomText,
        selectedSymptomTile === 'rootRot'
          ? 'root_rot'
          : selectedSymptomTile === 'whiteBug'
            ? 'insects'
            : selectedSymptomTile === 'curledLeaf'
              ? 'leaf_curl'
              : selectedSymptomTile === 'yellowLeaf'
                ? 'blight_spots'
                : null
      )
    : { hasConflict: false, spokenCategory: null };

  const conflictPaused = Boolean(
    visualReady && hasActiveSymptom && conflict.hasConflict && !conflictResolution
  );

  useEffect(() => {
    if (conflictPaused && visualReady) {
      const alertKey = `${lang}-${visualReady.diseaseName}-${conflict.spokenCategory}`;
      if (lastSpokenAlertRef.current !== alertKey) {
        lastSpokenAlertRef.current = alertKey;
        const voiceName =
          conflict.spokenCategory === 'root_rot'
            ? t.s3Symptoms.rootRot
            : conflict.spokenCategory === 'insects'
              ? t.s3Symptoms.whiteBug
              : conflict.spokenCategory === 'leaf_curl'
                ? t.s3Symptoms.curledLeaf
                : t.s3Symptoms.yellowLeaf;
        onSpeak('s3-conflict-auto', t.s3ConflictVoiceAsk(visualReady.diseaseName, voiceName));
      }
    }
  }, [conflictPaused, conflict.spokenCategory, lang, onSpeak, t, visualReady]);

  const handleOpenWebcam = async () => {
    setWebcamError(false);
    if (!consentGranted) {
      setWebcamError(true);
      onSpeak('s3-consent-denied', t.s1ConsentDeniedMsg);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setWebcamActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setWebcamError(true);
    }
  };

  const handleCaptureWebcam = async () => {
    const video = videoRef.current;
    if (!video) return;
    setAnalyzing(true);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const previewDataUrl = canvas.toDataURL('image/jpeg', 0.75);
    stopWebcam();
    setImageSrc(previewDataUrl);
    await runPipeline(canvas);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    stopWebcam();

    // Instant loading state immediately on file selection
    setAnalyzing(true);
    setApiError(null);
    setScanResult(null);

    const previewUrl = URL.createObjectURL(file);
    setImageSrc(previewUrl);
    runPipeline(file);
  };

  const handleSelectSample = async (sample) => {
    stopWebcam();
    setImageSrc(sample.src);
    await runPipeline(sample.src);
  };

  const proceedToDiagnosis = (resolvedMode = 'photo') => {
    if (resolvedMode === 'voice' && conflict.spokenCategory === 'root_rot') {
      const rootEntry = knowledgeBase.voiceOnlyIssues.root_rot;
      const loc = rootEntry.localized[lang] || rootEntry.localized.en;
      onDiagnosisReady({
        cropName: loc.cropName,
        diseaseName: loc.diseaseName,
        simpleExplanation: loc.simpleWhy,
        actionSteps: loc.preventiveActions,
        confidence: 88,
        imageUrl: imageSrc,
        quarantineFlag: false,
        kbMatch: rootEntry,
      });
    } else if (visualReady) {
      onDiagnosisReady({
        cropName: visualReady.cropName,
        plantPart: visualReady.plantPart,
        diseaseName: visualReady.diseaseName,
        simpleExplanation: visualReady.simpleExplanation,
        actionSteps: visualReady.actionSteps,
        confidence: visualReady.confidence,
        imageUrl: visualReady.previewUrl || imageSrc,
        quarantineFlag: visualReady.quarantineFlag,
        requiresKvkApproval: visualReady.requiresKvkApproval,
        kbMatch: visualReady.kbMatch,
      });
    }
    onNavigate('diagnosis');
  };

  const symptoms = [
    { id: 'yellowLeaf', label: t.s3Symptoms.yellowLeaf, icon: ASSETS.symptomYellowLeaf },
    { id: 'curledLeaf', label: t.s3Symptoms.curledLeaf, icon: ASSETS.symptomCurledLeaf },
    { id: 'whiteBug', label: t.s3Symptoms.whiteBug, icon: ASSETS.symptomWhiteBug },
    { id: 'rootRot', label: t.s3Symptoms.rootRot, icon: ASSETS.symptomRootRot },
  ];

  const isUnclear = scanResult?.status === 'unclear';
  const hasApiError = Boolean(apiError || scanResult?.status === 'error');
  const voiceIssueName =
    conflict.spokenCategory === 'root_rot'
      ? t.s3Symptoms.rootRot
      : conflict.spokenCategory === 'insects'
        ? t.s3Symptoms.whiteBug
        : conflict.spokenCategory === 'leaf_curl'
          ? t.s3Symptoms.curledLeaf
          : t.s3Symptoms.yellowLeaf;

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6 sm:py-8">
      <div className="w-full max-w-[1184px] mx-auto grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
        {/* Left: Live Leaf Scanner + Crop Override + Compression + Blur Check + Plant-First Vision */}
        <section className="bg-white border border-[#D5E0D7] rounded-[24px] p-5 sm:p-[30px] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="bg-[#E8F5E9] inline-flex items-center gap-2 min-h-[42px] px-4 rounded-full">
              <img src={ASSETS.boltGreen} alt="" className="w-5 h-5" />
              <span className="font-bold text-[#124E28] text-[14px] sm:text-[15px]">
                {visualReady
                  ? t.s3VisionBadge(
                      visualReady.inferenceSource,
                      visualReady.latencyMs,
                      visualReady.confidence
                    )
                  : t.s3OfflineAiBadge}
              </span>
            </div>

            {scanResult?.status === 'ready' && (
              <span className="text-[13px] font-bold px-3 py-1.5 rounded-full bg-[#F1F8F3] text-[#124E28]">
                {visualReady.cropName}
              </span>
            )}
          </div>

          {/* Crop Override Selector right above the upload/preview area */}
          <div className="bg-[#F8FBF7] border border-[#D5E0D7] rounded-[16px] p-3 flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#4D6256] text-[13px] mr-1">
              {t.s3CropOverrideLabel}
            </span>
            {CROP_OVERRIDE_KEYS.map((key) => {
              const active = cropOverride === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCropOverride(key)}
                  className={`min-h-[44px] px-3.5 rounded-full font-bold text-[13px] transition cursor-pointer ${
                    active
                      ? 'bg-[#124E28] text-white'
                      : 'bg-white border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
                  }`}
                >
                  {t.s3CropOverrides[key]}
                </button>
              );
            })}
          </div>

          {/* Scanner Preview / Webcam Viewport */}
          <div className="relative w-full h-[300px] sm:h-[380px] rounded-[16px] overflow-hidden bg-[#172E23]">
            {webcamActive ? (
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={imageSrc}
                alt={visualReady?.diseaseName || t.s2ScanTitle}
                className="w-full h-full object-cover transition duration-300"
              />
            )}

            <img
              src={ASSETS.scanBrackets}
              alt=""
              className="absolute inset-0 w-full h-full object-fill pointer-events-none"
            />

            {/* Instant Loading State Overlay */}
            {analyzing && (
              <div className="absolute inset-0 bg-[#124E28]/75 flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="w-12 h-12 rounded-full border-4 border-white/30 border-t-white animate-spin" />
                <p className="font-bold text-white text-[20px] sm:text-[22px]">
                  {t.s3AnalyzingLeaf}
                </p>
              </div>
            )}

            {/* Affected Area Highlight Overlay */}
            {!analyzing && !webcamActive && visualReady?.affectedBox && (
              <div
                style={{
                  left: `${visualReady.affectedBox.x}%`,
                  top: `${visualReady.affectedBox.y}%`,
                  width: `${visualReady.affectedBox.w}%`,
                  height: `${visualReady.affectedBox.h}%`,
                }}
                className="absolute border-[3px] border-[#E67E22] bg-[#E67E22]/15 rounded-[12px] pointer-events-none"
              >
                <span className="absolute -top-7 left-0 bg-[#E67E22] text-[#241608] font-bold text-[12px] px-2.5 py-0.5 rounded-full whitespace-nowrap shadow-xs">
                  {t.s3AffectedAreaLabel} · {localizeDigits(visualReady.confidence, lang)}%
                </span>
              </div>
            )}

            {/* Friendly Localized Retry Banner on Vision Service Error */}
            {!analyzing && !webcamActive && hasApiError && (
              <div
                role="alert"
                className="absolute top-4 left-4 right-4 sm:left-7 sm:right-7 bg-[#FCECE8] border-2 border-[#C7554D] rounded-[22px] p-3.5 sm:px-4 flex items-center gap-3 shadow-md z-10"
              >
                <img src={ASSETS.handAmber} alt="" className="w-7 h-7 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-[#972D26] text-[15px] sm:text-[16px] leading-snug">
                    {t.s3ApiErrorTitle}
                  </p>
                  <p className="text-[#6E1F1A] text-[14px] sm:text-[15px] font-medium leading-snug mt-0.5">
                    {t.s3ApiRetryMsg}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSpeak('s3-error', `${t.s3ApiErrorTitle}. ${t.s3ApiRetryMsg}`)}
                  aria-label={t.listenShort}
                  className="w-[56px] h-[56px] rounded-full bg-[#C7554D] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <img src={ASSETS.speakerWhite} alt="" className="w-[22px] h-[22px]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApiError(null);
                    setScanResult(null);
                  }}
                  aria-label={t.s3ApiErrorTitle}
                  className="min-w-[44px] min-h-[44px] px-3 rounded-full bg-white border border-[#C7554D] text-[#972D26] font-bold text-[14px] shrink-0 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Unclear / Non-Crop Banner (only when is_valid_crop === false) */}
            {!analyzing && !webcamActive && isUnclear && !hasApiError && (
              <div className="absolute top-4 left-4 right-4 sm:left-7 sm:right-7 bg-[#FCECE8] border-2 border-[#C7554D] rounded-[22px] p-3.5 sm:px-4 flex items-center gap-3 shadow-sm">
                <img src={ASSETS.handAmber} alt="" className="w-7 h-7 shrink-0" />
                <p className="flex-1 font-bold text-[#972D26] text-[16px] sm:text-[18px] leading-snug">
                  {t.s3UnclearLeafMsg}
                </p>
                <button
                  type="button"
                  onClick={() => onSpeak('s3-unclear', t.s3UnclearLeafMsg)}
                  aria-label={t.listenShort}
                  className="w-[56px] h-[56px] rounded-full bg-[#C7554D] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <img src={ASSETS.speakerWhite} alt="" className="w-[22px] h-[22px]" />
                </button>
              </div>
            )}
          </div>

          {webcamError && (
            <p className="text-[#972D26] bg-[#FCECE8] rounded-[12px] px-4 py-2.5 text-[14px] font-bold">
              {t.s3WebcamUnavailable}
            </p>
          )}

          {/* Camera / Upload Controls (56px+ touch targets) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {webcamActive ? (
              <>
                <button
                  type="button"
                  onClick={handleCaptureWebcam}
                  className="h-[58px] bg-[#E67E22] hover:bg-[#cf6e19] text-[#241608] font-bold text-[17px] rounded-full flex items-center justify-center gap-2 cursor-pointer"
                >
                  <img src={ASSETS.cameraDark} alt="" className="w-5 h-5" />
                  <span>{t.s3CaptureNowBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={stopWebcam}
                  className="h-[58px] bg-[#F4F8F4] border border-[#D5E0D7] text-[#124E28] font-bold text-[16px] rounded-full flex items-center justify-center cursor-pointer"
                >
                  {t.s3StopWebcamBtn}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleOpenWebcam}
                  className="h-[58px] bg-[#124E28] hover:bg-[#0d3b1e] text-white font-bold text-[16px] sm:text-[17px] rounded-full flex items-center justify-center gap-2 cursor-pointer px-4"
                >
                  <img src={ASSETS.cameraWhite} alt="" className="w-5 h-5" />
                  <span>{isUnclear || hasApiError ? t.s3RetakeBtn : t.s3OpenWebcamBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-[58px] bg-[#F1F8F3] border border-[#D5E0D7] hover:bg-[#E8F5E9] text-[#124E28] font-bold text-[16px] sm:text-[17px] rounded-full flex items-center justify-center gap-2 cursor-pointer px-4"
                >
                  <span>{t.s3UploadPhotoBtn}</span>
                </button>
              </>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          {/* Quick Sample Presets for Desktop Testing */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[13px] font-bold text-[#4D6256]">{t.s3SamplePresetsTitle}</span>
            {[
              { key: 'blight', label: t.s3SampleBlight, src: ASSETS.potatoBlightScan },
              { key: 'rice', label: t.s5Crops.rice, src: ASSETS.riceLeafThumb },
              { key: 'curl', label: t.s3SampleTomatoCurl, src: ASSETS.tomatoLeafThumb },
            ].map((sample) => (
              <button
                key={sample.key}
                type="button"
                onClick={() => handleSelectSample(sample)}
                className="min-h-[44px] px-3.5 rounded-full bg-[#FAF8F4] border border-[#D5E0D7] hover:bg-[#E8F5E9] text-[#124E28] font-bold text-[13px] transition cursor-pointer"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {/* Plant-First Localized Diagnosis Result + Auto-Voice Controls + Proceed Button */}
          {visualReady && (
            <div className="bg-[#F8FBF7] border-2 border-[#124E28]/30 rounded-[18px] p-4 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-[#124E28] text-[19px] sm:text-[21px] leading-snug">
                    {visualReady.cropName} — {visualReady.diseaseName}
                  </p>
                  <p className="text-[#4D6256] text-[14px] font-bold mt-0.5">
                    {t.s4MatchLabel(visualReady.confidence)}
                  </p>
                </div>
              </div>

              {(visualReady.voiceSummary || visualReady.simpleExplanation) && (
                <p className="text-[#172E23] text-[15px] leading-relaxed bg-white border border-[#D5E0D7] rounded-[12px] p-3">
                  {visualReady.voiceSummary || visualReady.simpleExplanation}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onSpeak(visualReady.voiceId, visualReady.voiceSummary)}
                  className={`min-h-[56px] px-4 rounded-full font-bold text-[14px] flex items-center gap-2 transition cursor-pointer ${
                    isSpeakingId === visualReady.voiceId
                      ? 'bg-[#124E28] text-white ring-2 ring-[#CDEBD5]'
                      : 'bg-[#E8F5E9] hover:bg-[#d5ebd8] text-[#124E28]'
                  }`}
                >
                  <img
                    src={ASSETS.speakerGreen22}
                    alt=""
                    className={`w-5 h-5 ${isSpeakingId === visualReady.voiceId ? 'brightness-0 invert' : ''}`}
                  />
                  <span>{t.replayAudioBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onStopSpeak?.()}
                  className={`min-h-[56px] px-4 rounded-full font-bold text-[14px] flex items-center gap-1.5 transition cursor-pointer ${
                    isSpeakingId === visualReady.voiceId
                      ? 'bg-[#FCECE8] border-2 border-[#C7554D] text-[#972D26]'
                      : 'bg-white border border-[#D5E0D7] text-[#4D6256] hover:bg-[#FCECE8]'
                  }`}
                >
                  <span>{t.stopAudioBtn}</span>
                </button>

                <button
                  type="button"
                  disabled={conflictPaused || analyzing}
                  onClick={() => proceedToDiagnosis(conflictResolution || 'photo')}
                  className={`min-h-[56px] px-6 rounded-full font-bold text-[16px] transition shrink-0 ml-auto w-full sm:w-auto ${
                    conflictPaused
                      ? 'bg-[#D5E0D7] text-[#4D6256] cursor-not-allowed'
                      : 'bg-[#E67E22] hover:bg-[#cf6e19] text-[#241608] cursor-pointer'
                  }`}
                >
                  {t.s3ProceedDiagnosisBtn}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Wind-Noise Symptoms + Cross-Modal Audio-Visual Conflict Detection */}
        <div className="flex flex-col gap-5">
          {/* Wind noise / symptom fallback */}
          <section className="bg-white border border-[#D5E0D7] rounded-[24px] p-5 sm:p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <img src={ASSETS.windGreen} alt="" className="w-7 h-7 shrink-0" />
              <h2 className="flex-1 font-bold text-[#124E28] text-[18px] leading-snug">
                {t.s3WindTitle}
              </h2>
              <button
                type="button"
                onClick={() => onSpeak('s3-wind', t.s3WindTitle)}
                aria-label={t.listenShort}
                className={`w-[56px] h-[56px] rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                  isSpeakingId === 's3-wind'
                    ? 'bg-[#124E28] ring-4 ring-[#CDEBD5]'
                    : 'bg-[#E8F5E9] hover:bg-[#d5ebd8]'
                }`}
              >
                <img
                  src={ASSETS.speakerGreen22}
                  alt=""
                  className={`w-[22px] h-[22px] ${isSpeakingId === 's3-wind' ? 'brightness-0 invert' : ''}`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {symptoms.map((sym) => {
                const active = selectedSymptomTile === sym.id;
                return (
                  <button
                    key={sym.id}
                    type="button"
                    onClick={() => {
                      const nextTile = active ? null : sym.id;
                      setSelectedSymptomTile(nextTile);
                      setConflictResolution(null);
                      onChangeSpokenSymptom?.(nextTile ? sym.label : null);
                      if (nextTile) {
                        onSpeak(`sym-${sym.id}`, sym.label);
                      }
                    }}
                    className={`h-[106px] rounded-[16px] border-2 flex flex-col items-center justify-center gap-2 px-2 transition cursor-pointer ${
                      active
                        ? 'bg-[#E8F5E9] border-[#124E28] shadow-xs'
                        : 'bg-[#F1F8F3] border-[#D5E0D7] hover:border-[#124E28]/60'
                    }`}
                  >
                    <img src={sym.icon} alt="" className="w-8 h-8" />
                    <span className="font-bold text-[#124E28] text-[16px] text-center">
                      {sym.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="bg-[#FAF8F4] border border-[#D5E0D7] rounded-[14px] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-[#4D6256]">{t.s3SpokenContextLabel}</p>
                {hasActiveSymptom && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSymptomTile(null);
                      setConflictResolution(null);
                      onChangeSpokenSymptom?.(null);
                    }}
                    className="text-[12px] font-bold text-[#972D26] hover:underline cursor-pointer"
                  >
                    {t.s3ClearSymptomBtn}
                  </button>
                )}
              </div>
              <p className="font-bold text-[#124E28] text-[15px]">
                {spokenSymptomText ? `“${spokenSymptomText}”` : t.s3NoSymptomSelected}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSymptomTile(null);
                    setConflictResolution(null);
                    onChangeSpokenSymptom?.(t.s3SpokenPresetMatching);
                  }}
                  className="min-h-[40px] px-3 rounded-full bg-white border border-[#D5E0D7] text-[#124E28] font-bold text-[12px] cursor-pointer hover:bg-[#E8F5E9]"
                >
                  {t.s3SpokenPresetMatching}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSymptomTile('rootRot');
                    setConflictResolution(null);
                    onChangeSpokenSymptom?.(t.s3SpokenPresetConflict);
                  }}
                  className="min-h-[40px] px-3 rounded-full bg-white border border-[#D5E0D7] text-[#124E28] font-bold text-[12px] cursor-pointer hover:bg-[#FFF8E7]"
                >
                  {t.s3SpokenPresetConflict}
                </button>
              </div>
            </div>
          </section>

          {/* Audio-Visual Conflict Detection Alert (only runs/renders when symptom is selected/spoken) */}
          {visualReady && hasActiveSymptom ? (
            <section
              className={`border rounded-[24px] p-5 sm:p-6 flex flex-col gap-3.5 transition ${
                conflictPaused
                  ? 'bg-[#FFF8E7] border-2 border-[#E67E22] shadow-sm'
                  : 'bg-[#F8FBF7] border border-[#D5E0D7]'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onSpeak(
                      's3-mismatch',
                      conflictPaused
                        ? t.s3ConflictVoiceAsk(visualReady.diseaseName, voiceIssueName)
                        : `${t.s3MismatchTitle}. ${t.s3MismatchQuestion}`
                    )
                  }
                  aria-label={t.listenShort}
                  className={`w-[56px] h-[56px] rounded-full flex items-center justify-center shrink-0 transition cursor-pointer ${
                    isSpeakingId === 's3-mismatch'
                      ? 'bg-[#573B11] ring-4 ring-white'
                      : 'bg-[#FFE6AD] hover:bg-[#ffd985]'
                  }`}
                >
                  <img
                    src={ASSETS.speakerAmber}
                    alt=""
                    className={`w-[22px] h-[22px] ${isSpeakingId === 's3-mismatch' ? 'brightness-0 invert' : ''}`}
                  />
                </button>
                <div className="min-w-0">
                  <h2 className="font-bold text-[#573B11] text-[19px] leading-snug">
                    {conflictPaused ? t.s3MismatchTitle : t.s4ModalMatchBadge}
                  </h2>
                  {conflictPaused && (
                    <p className="text-[#604618] text-[13px] font-bold mt-0.5">
                      {t.s3ConflictPausedNote}
                    </p>
                  )}
                </div>
              </div>

              {conflictPaused ? (
                <>
                  <p className="text-[#604618] text-[17px]">{t.s3MismatchQuestion}</p>
                  <div className="grid grid-cols-1 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConflictResolution('photo');
                        proceedToDiagnosis('photo');
                      }}
                      className="min-h-[56px] px-4 rounded-full font-bold text-[15px] bg-[#124E28] hover:bg-[#0d3b1e] text-white transition cursor-pointer"
                    >
                      {t.s3TreatPhotoBtn(visualReady.diseaseName)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConflictResolution('voice');
                        proceedToDiagnosis('voice');
                      }}
                      className="min-h-[56px] px-4 rounded-full font-bold text-[15px] bg-white border-2 border-[#124E28] text-[#124E28] hover:bg-[#E8F5E9] transition cursor-pointer"
                    >
                      {t.s3TreatVoiceBtn(voiceIssueName)}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-[#4D6256] text-[15px]">
                  {`${visualReady.cropName} — ${visualReady.diseaseName} (${localizeDigits(visualReady.confidence, lang)}%)`}
                </p>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </main>
  );
}
