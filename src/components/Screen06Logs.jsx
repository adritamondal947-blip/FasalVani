import React, { useState } from 'react';
import { ASSETS } from '../assetsMap';

export default function Screen06Logs({
  t,
  activeFarmer,
  tickets = [],
  offlineCount,
  onSyncAll,
  onSpeak,
  isSpeakingId,
  onNavigate,
}) {
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    if (offlineCount === 0 || syncing) return;
    setSyncing(true);
    await onSyncAll?.();
    setTimeout(() => setSyncing(false), 500);
  };

  const getStatusBadge = (statusType) => {
    if (statusType === 'offline') {
      return {
        bg: 'bg-[#FFF1D2] text-[#734600]',
        title: t.s6StatusOfflineTitle,
        sub: t.s6StatusOfflineSub,
      };
    }
    if (statusType === 'Under KVK Review' || statusType === 'review') {
      return {
        bg: 'bg-[#E7F1FA] text-[#20557F]',
        title: t.s6StatusReviewTitle,
        sub: t.s6StatusReviewSub,
      };
    }
    if (statusType === 'KVK Approved' || statusType === 'ready') {
      return {
        bg: 'bg-[#124E28] text-white',
        title: t.s6StatusReadyTitle,
        sub: t.s6StatusReadySub,
      };
    }
    return {
      bg: 'bg-[#E8F5E9] text-[#124E28] border border-[#CDEBD5]',
      title: t.s6StatusAiVerified,
      sub: t.s4ModalMatchBadge,
    };
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6 sm:py-8">
      <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-6">
        {/* Action Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-bold text-[#124E28] text-[26px] sm:text-[33px] leading-tight">
              {t.s6Title}
            </h1>
            <p className="text-[#52665A] text-[16px] sm:text-[17px]">{t.s6Subtitle}</p>
            {activeFarmer && (
              <div className="inline-flex flex-wrap items-center gap-2 self-start bg-[#E8F5E9] border border-[#D5E0D7] rounded-full px-4 py-1.5 mt-1">
                <span className="text-[12px] font-bold text-[#4D6256]">{t.s6ActiveFarmerLabel}:</span>
                <span className="text-[14px] font-bold text-[#124E28]">
                  {activeFarmer.name} · {activeFarmer.phone}
                </span>
                {activeFarmer.consentHash && (
                  <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded-full text-[#4D6256]">
                    {activeFarmer.consentHash}
                  </span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSync}
            disabled={offlineCount === 0}
            className={`min-h-[56px] px-6 rounded-full font-bold text-[15px] text-white flex items-center justify-center gap-2.5 transition shrink-0 ${
              offlineCount === 0
                ? 'bg-[#4D6256] cursor-default opacity-85'
                : 'bg-[#124E28] hover:bg-[#0d3b1e] cursor-pointer shadow-xs'
            }`}
          >
            <img
              src={ASSETS.syncWhite}
              alt=""
              className={`w-5 h-5 ${syncing ? 'animate-spin' : ''}`}
            />
            <span>{syncing ? t.s6Syncing : t.s6SyncBtn(offlineCount)}</span>
          </button>
        </div>

        {/* Isolated Active Farmer Logbook Entries (from fasalvaniStore.js) */}
        <div className="flex flex-col gap-3.5">
          {tickets.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-[#D5E0D7] rounded-[22px] p-8 flex flex-col items-center text-center gap-4">
              <img src={ASSETS.cameraDark} alt="" className="w-10 h-10 opacity-75" />
              <div className="max-w-[520px] flex flex-col gap-1.5">
                <h2 className="font-bold text-[#124E28] text-[20px] sm:text-[22px]">
                  {t.s6EmptyLogsTitle}
                </h2>
                <p className="text-[#52665A] text-[15px] sm:text-[16px]">
                  {t.s6EmptyLogsSub}
                </p>
              </div>
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('scanner')}
                  className="min-h-[56px] px-7 rounded-full bg-[#E67E22] hover:bg-[#cf6e19] text-[#241608] font-bold text-[16px] cursor-pointer transition"
                >
                  {t.s6ScanFirstBtn}
                </button>
              )}
            </div>
          ) : (
            tickets.map((ticket) => {
              const keyId = ticket.ticketId || ticket.id;
              const titleDisplay =
                [ticket.cropName, ticket.diseaseName].filter(Boolean).join(' — ') ||
                ticket.farmerName ||
                activeFarmer?.name ||
                '';
              const subDisplay = [ticket.ticketId, ticket.timestamp]
                .filter(Boolean)
                .join(' · ');
              const hasOfficerReply = Boolean(ticket.officerReply || ticket.approvedDosage);
              const officerSpeech = [
                ticket.approvedDosage ? `${t.s6ApprovedDosageLabel}: ${ticket.approvedDosage}.` : '',
                ticket.officerReply ? `${t.s6OfficerAdviceLabel}: ${ticket.officerReply}` : '',
              ]
                .filter(Boolean)
                .join(' ');
              const voiceSummary =
                officerSpeech ||
                `${titleDisplay}. ${ticket.spokenSymptom || ''} ${ticket.aiExplanation || ''}`.trim();
              const thumb = ticket.previewUrl || ticket.imageUrl || ASSETS.potatoBlightThumb;

              const badge = getStatusBadge(ticket.status);
              const speakId = `s6-ticket-${keyId}`;
              const isApproved = ticket.status === 'KVK Approved' || ticket.status === 'ready';

              return (
                <article
                  key={keyId}
                  className="bg-white border border-[#D5E0D7] rounded-[22px] p-4 sm:p-5 flex flex-col gap-3.5"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <img
                        src={thumb}
                        alt={titleDisplay}
                        className="w-[88px] h-[88px] sm:w-[112px] sm:h-[112px] rounded-[14px] object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <h2 className="font-bold text-[#172E23] text-[20px] sm:text-[22px] leading-snug">
                          {titleDisplay}
                        </h2>
                        {subDisplay && (
                          <p className="text-[#52665A] text-[13px] sm:text-[14px] font-medium mt-0.5">
                            {subDisplay}
                          </p>
                        )}
                        {ticket.spokenSymptom && (
                          <p className="text-[#124E28] text-[14px] font-bold mt-1">
                            “{ticket.spokenSymptom}”
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div
                      className={`${badge.bg} rounded-[15px] px-5 py-2.5 min-h-[60px] w-full sm:w-[270px] flex flex-col items-center justify-center text-center shrink-0`}
                    >
                      <span className="font-bold text-[16px] leading-snug">{badge.title}</span>
                      <span className="text-[12px] opacity-90">{badge.sub}</span>
                    </div>

                    {/* Voice Action */}
                    <div className="w-full sm:w-[250px] flex justify-end shrink-0">
                      {isApproved || hasOfficerReply ? (
                        <button
                          type="button"
                          onClick={() => onSpeak(speakId, voiceSummary)}
                          className={`w-full sm:w-auto min-h-[56px] px-5 rounded-full font-bold text-[14px] text-white flex items-center justify-center gap-2 transition cursor-pointer ${
                            isSpeakingId === speakId
                              ? 'bg-[#124E28] ring-4 ring-[#CDEBD5]'
                              : 'bg-[#197642] hover:bg-[#124E28]'
                          }`}
                        >
                          <img src={ASSETS.speakerBtnWhite} alt="" className="w-5 h-5" />
                          <span>{t.s6PlayKvkReply}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSpeak(speakId, voiceSummary)}
                          className="flex flex-col items-center gap-1 cursor-pointer group mx-auto sm:mx-0"
                        >
                          <span
                            className={`w-[56px] h-[56px] rounded-full flex items-center justify-center transition ${
                              isSpeakingId === speakId
                                ? 'bg-[#124E28] ring-4 ring-[#CDEBD5]'
                                : 'bg-[#E8F5E9] group-hover:bg-[#d5ebd8]'
                            }`}
                          >
                            <img
                              src={ASSETS.speakerGreen22}
                              alt=""
                              className={`w-[22px] h-[22px] ${isSpeakingId === speakId ? 'brightness-0 invert' : ''}`}
                            />
                          </span>
                          <span className="font-bold text-[#124E28] text-[14px]">{t.listenShort}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Approved KVK Officer Advice & Dosage */}
                  {hasOfficerReply && (
                    <div className="bg-[#E8F5E9] border border-[#124E28]/30 rounded-[14px] p-3.5 flex flex-col gap-1">
                      {ticket.approvedDosage && (
                        <p className="text-[#124E28] font-bold text-[14px]">
                          {t.s6ApprovedDosageLabel}: {ticket.approvedDosage}
                        </p>
                      )}
                      {ticket.officerReply && (
                        <p className="text-[#172E23] text-[15px] font-medium">
                          {t.s6OfficerAdviceLabel}: {ticket.officerReply}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </main>
  );
}
