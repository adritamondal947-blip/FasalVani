import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ASSETS } from '../assetsMap';

const OFFICER_AUDIO_BARS = [
  7, 22, 12, 23, 18, 23, 24, 20, 29, 16, 33, 10, 36, 17, 36, 25, 33, 32, 28, 39,
  21, 43, 12, 44, 19, 42, 28, 38, 35, 31, 41, 22, 44, 13, 44, 18, 41, 26, 35, 32,
  28, 35, 20, 36, 12, 35, 14, 31, 19, 26, 22, 20, 23, 14, 23, 9, 20,
];

export default function Screen07OfficerDesk({
  t,
  onSpeak,
  isSpeakingId,
  envData,
  kvkTickets = [],
  onResolveTicket,
}) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [selectedDosagePreset, setSelectedDosagePreset] = useState('');
  const [customDosage, setCustomDosage] = useState('');
  const [officerReply, setOfficerReply] = useState('');
  const [voiceReady, setVoiceReady] = useState(false);

  useEffect(() => {
    if (kvkTickets.length === 0) {
      setSelectedTicketId(null);
      return;
    }
    const stillExists = kvkTickets.some((tk) => tk.ticketId === selectedTicketId);
    if (!stillExists) {
      setSelectedTicketId(kvkTickets[0].ticketId);
    }
  }, [kvkTickets, selectedTicketId]);

  const activeTicket =
    kvkTickets.find((tk) => tk.ticketId === selectedTicketId) || kvkTickets[0] || null;

  useEffect(() => {
    if (activeTicket) {
      setSelectedDosagePreset(activeTicket.approvedDosage || '');
      setCustomDosage('');
      setOfficerReply(activeTicket.officerReply || '');
      setVoiceReady(false);
    }
  }, [activeTicket?.ticketId]);

  if (!activeTicket) {
    return (
      <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-10">
        <section className="max-w-[640px] w-full bg-white border-2 border-dashed border-[#D5E0D7] rounded-[24px] p-8 flex flex-col items-center text-center gap-4">
          <img src={ASSETS.satDark} alt="" className="w-12 h-12 opacity-75" />
          <h1 className="font-bold text-[#124E28] text-[24px] sm:text-[26px]">
            {t.s7EmptyQueueTitle}
          </h1>
          <p className="text-[#52665A] text-[16px] leading-relaxed">
            {t.s7EmptyQueueSub}
          </p>
        </section>
      </main>
    );
  }

  const isApproved = activeTicket.status === 'KVK Approved';
  const isAudioPlaying = isSpeakingId === `s7-audio-${activeTicket.ticketId}`;
  const effectiveDosage = (customDosage.trim() || selectedDosagePreset || t.s7DosageOptions[0]).trim();
  const effectiveReply = officerReply.trim() || effectiveDosage;

  const liveTelemetryLine = envData
    ? t.envTelemetrySummary(
        envData.temperatureC,
        envData.humidityPct,
        envData.rainfallMm,
        envData.ndviScore,
        t.envNdviLabels[envData.ndviStatus]
      )
    : null;

  const handleApprove = () => {
    onResolveTicket?.(activeTicket.ticketId, {
      approvedDosage: effectiveDosage,
      officerReply: effectiveReply,
    });
    onSpeak(`s7-approved-${activeTicket.ticketId}`, `${t.s7ApprovedBanner}. ${effectiveReply}`);
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
      <div className="w-full max-w-[1360px] mx-auto grid grid-cols-1 lg:grid-cols-[300px_1fr_460px] xl:grid-cols-[300px_520px_500px] gap-5 items-stretch">
        {/* Panel 1: Live Farmer Escalation Queue */}
        <section className="bg-white border border-[#D5E0D7] rounded-[20px] p-4.5 flex flex-col gap-4">
          <h2 className="font-bold text-[#124E28] text-[22px]">{t.s7QueueTitle}</h2>
          <div className="h-px bg-[#D5E0D7] w-full" />

          <div className="flex flex-col gap-3 overflow-y-auto max-h-[620px]">
            {kvkTickets.map((item) => {
              const active = activeTicket.ticketId === item.ticketId;
              const approved = item.status === 'KVK Approved';
              const underReview = item.status === 'Under KVK Review';

              return (
                <button
                  key={item.ticketId}
                  type="button"
                  onClick={() => setSelectedTicketId(item.ticketId)}
                  className={`w-full text-left rounded-[14px] p-3.5 min-h-[92px] flex flex-col gap-1.5 transition cursor-pointer ${
                    active
                      ? 'bg-[#FFF8E7] border-2 border-[#E4A930]'
                      : 'bg-[#F6F8F6] border border-[#D5E0D7] hover:bg-[#EFF6F0]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className="font-mono font-bold text-[#124E28] text-[13px]">
                      {item.ticketId}
                    </span>
                    <span
                      className={`font-bold text-[11px] px-2.5 py-0.5 rounded-full ${
                        approved
                          ? 'bg-[#E8F5E9] text-[#124E28]'
                          : underReview
                            ? 'bg-[#FCECE8] text-[#9D3025]'
                            : 'bg-[#E7F1FA] text-[#20557F]'
                      }`}
                    >
                      {approved
                        ? t.s7ApprovedTag
                        : underReview
                          ? t.s6StatusReviewTitle
                          : t.s6StatusAiVerified}
                    </span>
                  </div>
                  <p className="font-bold text-[#172E23] text-[15px] leading-snug">
                    {item.cropName} — {item.diseaseName}
                  </p>
                  <p className="text-[#4D6256] text-[12px] font-medium">
                    {item.farmerName} · {item.farmerPhone}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Panel 2: Farmer Evidence & Live Microclimate */}
        <section className="bg-white border border-[#D5E0D7] rounded-[20px] p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-[#124E28] text-[22px] sm:text-[23px]">
              {t.s7EvidenceTitle}
            </h2>
            <span className="bg-[#E8F5E9] text-[#124E28] font-bold text-[13px] px-3 py-1 rounded-full">
              {t.s7ConfidenceLabel(activeTicket.confidence)}
            </span>
          </div>

          <div className="bg-[#F8FBF7] border border-[#D5E0D7] rounded-[12px] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[13px]">
            <span className="font-bold text-[#124E28]">
              {activeTicket.farmerName} ({activeTicket.farmerPhone})
            </span>
            <span className="font-mono text-[#4D6256]">
              {activeTicket.ticketId} · {activeTicket.timestamp}
            </span>
          </div>

          <img
            src={activeTicket.previewUrl || ASSETS.potatoBlightScan}
            alt={`${activeTicket.cropName} — ${activeTicket.diseaseName}`}
            className="w-full h-[240px] sm:h-[300px] rounded-[14px] object-cover"
          />

          {/* Audio Player + Spoken Symptom & AI Summary */}
          <div className="bg-[#EFF6F0] rounded-[15px] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 overflow-hidden">
              <button
                type="button"
                onClick={() =>
                  onSpeak(
                    `s7-audio-${activeTicket.ticketId}`,
                    `${activeTicket.cropName} ${activeTicket.diseaseName}. ${activeTicket.spokenSymptom || ''} ${activeTicket.aiExplanation || ''}`
                  )
                }
                aria-label={t.listenShort}
                className="w-[56px] h-[56px] rounded-[12px] bg-[#124E28] hover:bg-[#0d3b1e] flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <img src={ASSETS.playWhite} alt="" className="w-[22px] h-[22px]" />
              </button>

              <div className="flex-1 flex items-center gap-[3px] h-[44px] overflow-hidden" aria-hidden="true">
                {OFFICER_AUDIO_BARS.map((h, i) => (
                  <motion.div
                    key={i}
                    className="w-[3px] rounded-[2px] bg-[#328352] shrink-0"
                    style={{ height: `${h}px`, transformOrigin: '50% 50%' }}
                    animate={
                      isAudioPlaying && !prefersReducedMotion
                        ? { scaleY: [1, 0.5 + ((i * 5) % 4) * 0.2, 1] }
                        : { scaleY: 1 }
                    }
                    transition={{
                      duration: 0.85,
                      repeat: isAudioPlaying ? Infinity : 0,
                      delay: (i % 5) * 0.07,
                    }}
                  />
                ))}
              </div>
            </div>

            {activeTicket.spokenSymptom && (
              <p className="font-bold text-[#124E28] text-[18px] sm:text-[19px]">
                “{activeTicket.spokenSymptom}”
              </p>
            )}
            <p className="text-[#52665A] text-[15px]">
              {activeTicket.aiExplanation || `${activeTicket.cropName} — ${activeTicket.diseaseName}`}
            </p>
          </div>

          {/* Live Open-Meteo Weather & Sentinel-2 NDVI Telemetry */}
          {liveTelemetryLine && (
            <div className="bg-[#F4F6F5] border border-[#D5E0D7] rounded-[14px] overflow-hidden">
              <div className="flex items-center gap-2.5 px-3.5 min-h-[48px]">
                <img src={ASSETS.cloudDark} alt="" className="w-5 h-5 shrink-0" />
                <span className="font-bold text-[#172E23] text-[14px] sm:text-[15px]">
                  {liveTelemetryLine}
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Panel 3: TrueForge Governed Tool Gate */}
        <section className="bg-white border border-[#D5E0D7] rounded-[20px] p-5 flex flex-col gap-4">
          <h2 className="font-bold text-[#124E28] text-[22px] sm:text-[23px]">
            {t.s7GateTitle}
          </h2>

          <div className="flex flex-col gap-2.5">
            {t.s7GateSteps.map((step, i) => (
              <div
                key={i}
                className="bg-[#F4F8F4] rounded-[12px] px-3 py-2.5 min-h-[48px] flex items-center gap-3"
              >
                <div className="w-7 h-7 rounded-full bg-[#DCEFE0] flex items-center justify-center shrink-0">
                  <img src={ASSETS.checkGateGreen} alt="" className="w-4 h-4" />
                </div>
                <span className="font-bold text-[#124E28] text-[15px]">
                  {step}
                </span>
              </div>
            ))}

            {isApproved ? (
              <div className="bg-[#E8F5E9] border border-[#124E28] rounded-[13px] px-3 py-3 min-h-[56px] flex items-center gap-3">
                <div className="w-7 h-7 rounded-full bg-[#124E28] flex items-center justify-center shrink-0">
                  <img src={ASSETS.checkGateGreen} alt="" className="w-4 h-4 brightness-0 invert" />
                </div>
                <span className="font-bold text-[#124E28] text-[15px]">
                  {t.s7GateDone}
                </span>
              </div>
            ) : (
              <div className="bg-[#FFF1C9] border border-[#E7B955] rounded-[13px] px-3 py-3 min-h-[56px] flex items-center gap-3">
                <img src={ASSETS.pauseAmber} alt="" className="w-[25px] h-[25px] shrink-0" />
                <span className="font-bold text-[#684000] text-[15px]">
                  {t.s7GatePause}
                </span>
              </div>
            )}
          </div>

          {/* Officer Action Box */}
          <div className="bg-[#F6F8F6] border border-[#D5E0D7] rounded-[16px] p-3.5 flex flex-col gap-3 mt-auto">
            <div className="relative">
              <select
                value={selectedDosagePreset}
                onChange={(e) => setSelectedDosagePreset(e.target.value)}
                aria-label={t.s7DosagePlaceholder}
                className="w-full h-[56px] bg-white border border-[#D5E0D7] rounded-[12px] pl-3.5 pr-10 text-[#172E23] font-medium text-[15px] appearance-none cursor-pointer focus:outline-none focus:border-[#124E28]"
              >
                <option value="">{t.s7DosagePlaceholder}</option>
                {t.s7DosageOptions.map((opt, idx) => (
                  <option key={idx} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <img
                src={ASSETS.chevronDown}
                alt=""
                className="w-[19px] h-[19px] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>

            <input
              type="text"
              value={customDosage}
              onChange={(e) => setCustomDosage(e.target.value)}
              placeholder={t.s7CustomDosagePlaceholder}
              className="w-full h-[52px] bg-white border border-[#D5E0D7] rounded-[12px] px-3.5 text-[#172E23] text-[15px] focus:outline-none focus:border-[#124E28]"
            />

            <textarea
              rows={2}
              value={officerReply}
              onChange={(e) => setOfficerReply(e.target.value)}
              placeholder={t.s7OfficerReplyPlaceholder}
              className="w-full bg-white border border-[#D5E0D7] rounded-[12px] p-3 text-[#172E23] text-[15px] focus:outline-none focus:border-[#124E28] resize-none"
            />

            <button
              type="button"
              onClick={() => {
                setVoiceReady(true);
                onSpeak(`s7-gen-${activeTicket.ticketId}`, effectiveReply);
              }}
              className={`w-full h-[56px] rounded-[12px] border font-bold text-[15px] flex items-center justify-center gap-2.5 px-4 transition cursor-pointer ${
                voiceReady
                  ? 'bg-[#E8F5E9] border-[#124E28] text-[#124E28]'
                  : 'bg-white border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
              }`}
            >
              <img src={ASSETS.micOfficerGreen} alt="" className="w-[19px] h-[19px]" />
              <span>{voiceReady ? t.s7VoiceReadyNotice : t.s7RecordReplyBtn}</span>
            </button>

            <button
              type="button"
              onClick={handleApprove}
              className={`w-full h-[60px] rounded-[12px] font-bold text-[16px] text-white flex items-center justify-center px-4 transition cursor-pointer ${
                isApproved
                  ? 'bg-[#197642] hover:bg-[#124E28]'
                  : 'bg-[#124E28] hover:bg-[#0d3b1e]'
              }`}
            >
              {isApproved ? t.s7ApprovedBanner : t.s7ApproveSendBtn}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
