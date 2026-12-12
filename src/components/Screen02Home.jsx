import React from 'react';
import { ASSETS } from '../assetsMap';
import { DISTRICTS } from '../utils/envIntelligence';
import RealFarmMap from './RealFarmMap';

export default function Screen02Home({
  lang,
  t,
  onNavigate,
  onSpeak,
  isSpeakingId,
  onOpenAssistant,
  envData,
  districtKey,
  onChangeDistrict,
  onRequestLocation,
  locatingGps,
}) {
  const handleOpenVoice = () => {
    onSpeak('s2-mic', t.s2ListeningBanner);
    onOpenAssistant?.();
  };

  const riskLevel = envData?.riskLevel || 'high';
  const riskLabel = t.envRiskLevels[riskLevel];
  const districtName = t.envDistricts[envData?.districtKey || districtKey] || t.envDistricts.hooghly;
  const ndviStatusLabel = t.envNdviLabels[envData?.ndviStatus || 'stressed'];

  const riskTitle = t.envRiskTitle(districtName, riskLabel);
  const riskSub = t.envTelemetrySummary(
    envData?.temperatureC ?? 19,
    envData?.humidityPct ?? 88,
    envData?.rainfallMm ?? 4.2,
    envData?.ndviScore ?? 0.34,
    ndviStatusLabel
  );

  const borderColorClass =
    riskLevel === 'high'
      ? 'border-[#E67E22]'
      : riskLevel === 'medium'
        ? 'border-[#F59E0B]'
        : 'border-[#124E28]';

  const riskBadgeClass =
    riskLevel === 'high'
      ? 'bg-[#FCECE8] text-[#972D26]'
      : riskLevel === 'medium'
        ? 'bg-[#FFF4DB] text-[#684000]'
        : 'bg-[#E8F5E9] text-[#124E28]';

  return (
    <main className="flex-1 flex flex-col justify-center px-4 sm:px-8 py-6 sm:py-10">
      <div className="w-full max-w-[1120px] mx-auto flex flex-col gap-6">
        {/* Primary Two Big Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-[40px]">
          {/* Speak your problem card -> opens synchronized Voice + Chat Assistant */}
          <div
            onClick={handleOpenVoice}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleOpenVoice();
            }}
            className="relative bg-[#124E28] rounded-[24px] p-6 sm:p-8 min-h-[320px] flex flex-col justify-end gap-3 overflow-hidden cursor-pointer hover:brightness-105 transition shadow-sm"
          >
            <img
              src={ASSETS.farmerField}
              alt=""
              className="hidden sm:block absolute top-4 right-4 w-[280px] lg:w-[330px] h-[164px] object-cover rounded-[14px] pointer-events-none opacity-95"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSpeak('s2-speak-card', `${t.s2SpeakTitle}. ${t.s2SpeakSub}`);
              }}
              aria-label={t.listenShort}
              className={`absolute top-5 right-5 w-[56px] h-[56px] rounded-full flex items-center justify-center transition cursor-pointer z-10 ${
                isSpeakingId === 's2-speak-card'
                  ? 'bg-white text-[#124E28] ring-4 ring-[#99FFB2]/60'
                  : 'bg-[#316647] hover:bg-[#3f7d59]'
              }`}
            >
              <img
                src={ASSETS.speakerWhite}
                alt=""
                className={`w-6 h-6 ${isSpeakingId === 's2-speak-card' ? 'brightness-0' : ''}`}
              />
            </button>

            <div className="flex items-center gap-2 relative z-10 mt-14 sm:mt-0">
              <img src={ASSETS.micLargeWhite} alt="" className="w-[68px] h-[68px] sm:w-[76px] sm:h-[76px]" />
              <img src={ASSETS.waveWhite} alt="" className="w-[40px] h-[40px]" />
            </div>

            <h2 className="font-bold text-[30px] sm:text-[36px] text-white leading-tight relative z-10">
              {t.s2SpeakTitle}
            </h2>
            <p className="text-[#E9F5EC] text-[18px] sm:text-[21px] relative z-10">
              {t.s2SpeakSub}
            </p>
          </div>

          {/* Take leaf photo card */}
          <div
            onClick={() => onNavigate('scanner')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onNavigate('scanner');
            }}
            className="relative bg-[#E67E22] rounded-[24px] p-6 sm:p-8 min-h-[320px] flex flex-col justify-end gap-3 overflow-hidden cursor-pointer hover:brightness-105 transition shadow-sm"
          >
            <img
              src={ASSETS.scanningLeaf}
              alt=""
              className="hidden sm:block absolute top-4 right-4 w-[280px] lg:w-[330px] h-[164px] object-cover rounded-[14px] pointer-events-none opacity-95"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSpeak('s2-scan-card', `${t.s2ScanTitle}. ${t.s2ScanSub}`);
              }}
              aria-label={t.listenShort}
              className={`absolute top-5 right-5 w-[56px] h-[56px] rounded-full flex items-center justify-center transition cursor-pointer z-10 ${
                isSpeakingId === 's2-scan-card'
                  ? 'bg-white ring-4 ring-[#FFF4DB]'
                  : 'bg-[#8E450E] hover:bg-[#74370a]'
              }`}
            >
              <img
                src={ASSETS.speakerWhite}
                alt=""
                className={`w-6 h-6 ${isSpeakingId === 's2-scan-card' ? 'brightness-0' : ''}`}
              />
            </button>

            <div className="flex items-center gap-2 relative z-10 mt-14 sm:mt-0">
              <img src={ASSETS.cameraDark} alt="" className="w-[68px] h-[68px] sm:w-[76px] sm:h-[76px]" />
              <img src={ASSETS.leafDark} alt="" className="w-[40px] h-[40px]" />
            </div>

            <h2 className="font-bold text-[30px] sm:text-[36px] text-[#241608] leading-tight relative z-10">
              {t.s2ScanTitle}
            </h2>
            <p className="text-[#2D1A0C] text-[18px] sm:text-[21px] relative z-10">
              {t.s2ScanSub}
            </p>
          </div>
        </div>

        {/* Hyperlocal Weather + Sentinel-2 NDVI Village Pest Outbreak Risk Alert */}
        <section className={`bg-white border-2 ${borderColorClass} rounded-[20px] p-5 sm:p-6 flex flex-col gap-4`}>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-[22px]">
            <div className="bg-[#FFF4DB] rounded-[18px] w-[72px] h-[72px] sm:w-[78px] sm:h-[78px] flex items-center justify-center shrink-0">
              <img src={ASSETS.satelliteAmber} alt="" className="w-[42px] h-[42px]" />
            </div>

            <div className="flex-1 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`font-bold text-[13px] px-3 py-1 rounded-full ${riskBadgeClass}`}>
                  {riskLabel}
                </span>
                <span className="bg-[#F1F8F3] text-[#124E28] font-bold text-[12px] px-3 py-1 rounded-full">
                  {envData?.source === 'open-meteo' ? t.envSourceLive : t.envSourceCached}
                </span>
              </div>
              <h3 className="font-bold text-[#172E23] text-[21px] sm:text-[25px] leading-snug">
                {riskTitle}
              </h3>
              <p className="text-[#4D6256] text-[15px] sm:text-[17px] font-medium">
                {riskSub}
              </p>
            </div>

            <div className="flex flex-col items-center gap-1 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => onSpeak('s2-risk', `${riskTitle}. ${riskSub}`)}
                aria-label={t.listenShort}
                className={`w-[56px] h-[56px] rounded-full flex items-center justify-center transition cursor-pointer ${
                  isSpeakingId === 's2-risk'
                    ? 'bg-[#E67E22] ring-4 ring-[#FFF4DB]'
                    : 'bg-[#124E28] hover:bg-[#0d3b1e]'
                }`}
              >
                <img src={ASSETS.speakerWhite} alt="" className="w-6 h-6" />
              </button>
              <span className="font-bold text-[#124E28] text-[13px]">{t.listenShort}</span>
            </div>
          </div>

          {/* District selector + Coarse GPS button */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#D5E0D7]">
            {DISTRICTS.map((d) => {
              const active = d.key === districtKey && !envData?.usingGps;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => onChangeDistrict?.(d.key)}
                  className={`min-h-[44px] px-3.5 rounded-full font-bold text-[13px] transition cursor-pointer ${
                    active
                      ? 'bg-[#124E28] text-white'
                      : 'bg-[#F8FBF7] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
                  }`}
                >
                  {t.envDistricts[d.key]}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onRequestLocation}
              disabled={locatingGps}
              className="min-h-[44px] px-4 rounded-full bg-[#FFF4DB] border border-[#E67E22] text-[#573B11] font-bold text-[13px] hover:bg-[#ffe7b3] transition cursor-pointer ml-auto"
            >
              {t.envUseLocationBtn}
            </button>
          </div>
        </section>

        {/* Live Open-Meteo Soil Moisture & Esri Satellite Suitability Map */}
        <RealFarmMap language={lang} />
      </div>
    </main>
  );
}
