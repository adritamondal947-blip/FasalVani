import React, { useState, useEffect } from 'react';
import { ASSETS } from '../assetsMap';
import { formatCurrency, localizeDigits } from '../translations';
import { fetchDynamicMandiPrices } from '../services/mandiService';
import { calculateMandiArbitrage } from '../utils/mandiIntelligence';
import SyncAudioBox from './SyncAudioBox';

const CROP_KEYS = ['potato', 'rice', 'wheat', 'tomato'];

export default function Screen05Mandi({
  lang,
  t,
  onSpeak,
  isSpeakingId,
  onMandiContextChange,
  activeDiagnosis = null,
  userCoords = null,
}) {
  const diagnosedCropName = activeDiagnosis?.crop_name?.trim() || '';
  const [selectedCrop, setSelectedCrop] = useState(
    diagnosedCropName ? 'diagnosed' : 'potato'
  );
  const [qty, setQty] = useState(20);
  const [gpsCoords, setGpsCoords] = useState(() => ({
    latitude: userCoords?.latitude ?? 22.615,
    longitude: userCoords?.longitude ?? 88.335,
  }));
  const [dynamicResult, setDynamicResult] = useState(null);
  const [loadingPrices, setLoadingPrices] = useState(false);
  const [activeCardAudioId, setActiveCardAudioId] = useState(null);

  // Auto-select newly diagnosed crop whenever the farmer scans a new crop
  useEffect(() => {
    if (diagnosedCropName) {
      setSelectedCrop('diagnosed');
    }
  }, [diagnosedCropName]);

  // Keep GPS synced with App coords or live browser geolocation
  useEffect(() => {
    if (userCoords?.latitude && userCoords?.longitude) {
      setGpsCoords({
        latitude: userCoords.latitude,
        longitude: userCoords.longitude,
      });
      return;
    }
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsCoords({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        () => {}
      );
    }
  }, [userCoords?.latitude, userCoords?.longitude]);

  const effectiveCropQuery =
    selectedCrop === 'diagnosed' && diagnosedCropName
      ? diagnosedCropName
      : selectedCrop.charAt(0).toUpperCase() + selectedCrop.slice(1);

  const effectiveCropDisplay =
    selectedCrop === 'diagnosed' && diagnosedCropName
      ? diagnosedCropName
      : t.s5Crops[selectedCrop] || t.s5Crops.potato;

  // Fetch dynamic regional mandi prices, distances, transport & 3-day forecast
  useEffect(() => {
    let active = true;
    setLoadingPrices(true);

    fetchDynamicMandiPrices({
      cropName: effectiveCropQuery,
      quintals: qty,
      lat: gpsCoords.latitude,
      lng: gpsCoords.longitude,
      language: lang,
    })
      .then((res) => {
        if (!active) return;
        setDynamicResult(res);
      })
      .catch(() => {
        if (!active) return;
        setDynamicResult(null);
      })
      .finally(() => {
        if (active) setLoadingPrices(false);
      });

    return () => {
      active = false;
    };
  }, [effectiveCropQuery, qty, gpsCoords.latitude, gpsCoords.longitude, lang]);

  // Build offline fallback dataset if both live APIs & local cache are unavailable
  const fallbackKey = CROP_KEYS.includes(selectedCrop) ? selectedCrop : 'potato';
  const offlineFallback = calculateMandiArbitrage({
    cropKey: fallbackKey,
    quintals: qty,
    vehicleType: 'tempo',
  });

  const orderedMandis = dynamicResult?.mandis?.length
    ? dynamicResult.mandis
    : offlineFallback.orderedMandis.map((m, idx) => ({
        mandiName: t.s5Mandis[m.key].name,
        distanceKm: m.distanceKm,
        pricePerQuintal: m.modalPrice,
        transportCost: m.transportCost,
        netProfit: m.netProfit,
        isBest: idx === 0,
        extraProfit: idx === 0 ? offlineFallback.extraProfitOverLocal : 0,
        source: t.s5AgmarknetNote,
      }));

  const bestMandi = orderedMandis.find((m) => m.isBest) || orderedMandis[0];
  const trendText = dynamicResult?.adviceText
    ? `${t.s5ForecastLabel(dynamicResult.trendPercent || '+4%')} ${dynamicResult.adviceText}`
    : offlineFallback.commodity.trendAction === 'sell_now'
      ? t.s5TrendSellNow(offlineFallback.commodity.trend3DayPct)
      : t.s5TrendWait(offlineFallback.commodity.trend3DayPct);

  useEffect(() => {
    if (bestMandi) {
      onMandiContextChange?.({
        crop: effectiveCropDisplay,
        bestMandi: bestMandi.mandiName,
        netProfit: bestMandi.netProfit,
      });
    }
  }, [bestMandi?.mandiName, bestMandi?.netProfit, effectiveCropDisplay, onMandiContextChange]);

  const handleListenBestProfit = () => {
    if (!bestMandi) return;
    setActiveCardAudioId(null);
    const distDisplay = `${localizeDigits(bestMandi.distanceKm, lang)} ${t.s5PerKmUnit}`;
    const speech = [
      `${t.s5BestProfitRibbon}: ${bestMandi.mandiName} (${distDisplay}).`,
      `${t.s5NetProfitPrefix} ${formatCurrency(bestMandi.netProfit, lang)}.`,
      bestMandi.extraProfit > 0 ? t.s5ExtraProfit(bestMandi.extraProfit) : '',
      trendText,
    ]
      .filter(Boolean)
      .join(' ');
    onSpeak('s5-listen-all', speech);
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6 sm:py-8">
      <div className="w-full max-w-[1160px] mx-auto flex flex-col gap-6">
        {/* Title Row + Mandi Photo */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="inline-flex items-center gap-2 bg-[#E8F5E9] text-[#124E28] font-bold text-[12px] px-3 py-1 rounded-full self-start mb-1">
              <span>{bestMandi?.source || t.s5AgmarknetNote}</span>
            </div>
            <h1 className="font-bold text-[#124E28] text-[28px] sm:text-[36px] leading-tight">
              {t.s5Title}
            </h1>
            <p className="text-[#52665A] text-[16px] sm:text-[17px]">{t.s5Subtitle}</p>
          </div>
          <img
            src={ASSETS.mandiPotatoes}
            alt={effectiveCropDisplay}
            className="w-full md:w-[344px] h-[74px] rounded-[14px] object-cover shrink-0"
          />
        </div>

        {/* Commodity Selector + Quantity Stepper + 3-Day Trend + Listen to Profit */}
        <section className="bg-white border border-[#D5E0D7] rounded-[20px] p-4 sm:p-5 flex flex-col gap-4">
          {/* Row 1: Scanned Crop Pill (if any) + Commodity Chips */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#4D6256] text-[14px] mr-1">{t.s5CropLabel}</span>
              {diagnosedCropName && (
                <button
                  type="button"
                  onClick={() => setSelectedCrop('diagnosed')}
                  className={`min-h-[56px] px-4 rounded-full font-bold text-[15px] transition cursor-pointer flex items-center gap-1.5 ${
                    selectedCrop === 'diagnosed'
                      ? 'bg-[#E67E22] text-[#241608] ring-2 ring-[#FFF4DB]'
                      : 'bg-[#FFF8E7] border border-[#E67E22] text-[#573B11] hover:bg-[#ffe7b3]'
                  }`}
                >
                  <span>{diagnosedCropName}</span>
                  <span className="text-[11px] opacity-85">({t.s5ScannedCropTag})</span>
                </button>
              )}
              {CROP_KEYS.map((key) => {
                const active = selectedCrop === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedCrop(key)}
                    className={`min-h-[56px] px-4 rounded-full font-bold text-[15px] transition cursor-pointer ${
                      active
                        ? 'bg-[#124E28] text-white'
                        : 'bg-[#E8F5E9] text-[#124E28] hover:bg-[#d5ebd8]'
                    }`}
                  >
                    {t.s5Crops[key]}
                  </button>
                );
              })}
            </div>

            {loadingPrices && (
              <span className="text-[13px] font-bold text-[#E67E22] animate-pulse">
                {t.s5LoadingPrices}
              </span>
            )}
          </div>

          {/* Row 2: Quantity Stepper + 3-Day Trend + Listen to Highest Profit */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#D5E0D7]">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(5, q - 5))}
                aria-label="-"
                className="w-[56px] h-[56px] rounded-full bg-[#F4F8F4] border border-[#D5E0D7] hover:bg-[#E8F5E9] font-bold text-[#124E28] text-[26px] flex items-center justify-center transition cursor-pointer"
              >
                −
              </button>

              <span className="font-bold text-[#172E23] text-[16px] px-1 whitespace-nowrap">
                {t.s5QuantityLabel(qty)}
              </span>

              <button
                type="button"
                onClick={() => setQty((q) => Math.min(100, q + 5))}
                aria-label="+"
                className="w-[56px] h-[56px] rounded-full bg-[#F4F8F4] border border-[#D5E0D7] hover:bg-[#E8F5E9] font-bold text-[#124E28] text-[26px] flex items-center justify-center transition cursor-pointer"
              >
                +
              </button>
            </div>

            <div className="bg-[#E8F5E9] rounded-[36px] px-4 py-3 flex items-center gap-3 flex-1 min-w-[260px] max-w-[440px]">
              <img src={ASSETS.trendGreen} alt="" className="w-[23px] h-[23px] shrink-0" />
              <p className="font-bold text-[#124E28] text-[14px] sm:text-[15px] leading-snug">
                {trendText}
              </p>
            </div>

            <button
              type="button"
              onClick={handleListenBestProfit}
              className={`min-h-[56px] px-6 rounded-full font-bold text-[15px] text-white flex items-center justify-center gap-2 transition cursor-pointer w-full sm:w-auto ${
                isSpeakingId === 's5-listen-all'
                  ? 'bg-[#197642] ring-4 ring-[#CDEBD5]'
                  : 'bg-[#124E28] hover:bg-[#0d3b1e]'
              }`}
            >
              <img src={ASSETS.speakerBtnWhite} alt="" className="w-5 h-5" />
              <span>{t.s5ListenProfit}</span>
            </button>
          </div>
        </section>

        {/* Three Nearest Regional Mandi Arbitrage Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          {orderedMandis.map((m, idx) => {
            const isBest = Boolean(m.isBest);
            const extra = m.extraProfit || 0;
            const distLabel = `${localizeDigits(m.distanceKm, lang)} ${t.s5PerKmUnit}`;
            const ratePerKm = Math.max(45, Math.round(m.transportCost / Math.max(1, m.distanceKm)));

            const readAloudText = [
              `${m.mandiName} (${distLabel}).`,
              `${t.s5SellPriceLabel}: ${formatCurrency(m.pricePerQuintal, lang)} / ${t.s5PerQuintal}.`,
              `${t.s5TransportLabel}: ${formatCurrency(-m.transportCost, lang)}.`,
              `${t.s5NetProfitPrefix} ${formatCurrency(m.netProfit, lang)}.`,
              extra > 0 ? t.s5ExtraProfit(extra) : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <article
                key={`${m.mandiName}-${idx}`}
                className={`bg-white rounded-[22px] overflow-hidden flex flex-col ${
                  isBest
                    ? 'border-[3px] border-[#124E28] shadow-sm'
                    : 'border border-[#D5E0D7]'
                }`}
              >
                {isBest ? (
                  <div className="bg-[#124E28] h-[38px] flex items-center justify-center px-3">
                    <span className="font-bold text-white text-[14px] tracking-wide">
                      {t.s5BestProfitRibbon}
                    </span>
                  </div>
                ) : (
                  <div className="h-[38px]" aria-hidden="true" />
                )}

                <div className="p-6 flex flex-col gap-3.5 flex-1">
                  <h2 className="font-bold text-[#124E28] text-[22px] leading-snug">
                    {m.mandiName} ({distLabel})
                  </h2>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52665A] text-[16px]">{t.s5SellPriceLabel}</span>
                    <span className="font-bold text-[#172E23] text-[18px]">
                      {formatCurrency(m.pricePerQuintal, lang)} / {t.s5PerQuintal}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-[#52665A] text-[16px]">{t.s5TransportLabel}</span>
                      <span className="text-[#4D6256] text-[12px]">
                        {t.s5DistanceFormula(m.distanceKm, ratePerKm)}
                      </span>
                    </div>
                    <span className="font-bold text-[#172E23] text-[18px]">
                      {formatCurrency(-m.transportCost, lang)}
                    </span>
                  </div>

                  <div className="h-px bg-[#D5E0D7] w-full" />

                  <div className="flex flex-col">
                    <span className="font-bold text-[#124E28] text-[22px] sm:text-[24px] leading-tight">
                      {t.s5NetProfitPrefix} {formatCurrency(m.netProfit, lang)}
                    </span>
                    {extra > 0 && (
                      <span className="font-bold text-[#197642] text-[14px] mt-1">
                        {t.s5ExtraProfit(extra)}
                      </span>
                    )}
                  </div>

                  {/* Two Audio Modes: Read Aloud + Explain Simply */}
                  <div className="pt-1 mt-auto">
                    <SyncAudioBox
                      cardId={`s5-mandi-${idx}`}
                      lang={lang}
                      t={t}
                      readAloudText={readAloudText}
                      explainQuery={`${m.mandiName} (${effectiveCropDisplay}, ${qty})`}
                      aiContext={{
                        type: 'mandi',
                        name: m.mandiName,
                        dist: distLabel,
                        crop: effectiveCropDisplay,
                        quantity: qty,
                        rate: m.pricePerQuintal,
                        freight: m.transportCost,
                        net: m.netProfit,
                        extra,
                        forecast: trendText,
                      }}
                      activeCardAudioId={activeCardAudioId}
                      onSetActiveCardAudioId={setActiveCardAudioId}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
