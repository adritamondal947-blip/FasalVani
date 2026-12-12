import React, { useState, useEffect } from 'react';
import { ASSETS } from '../assetsMap';
import { formatCurrency } from '../translations';
import { calculateMandiArbitrage } from '../utils/mandiIntelligence';
import SyncAudioBox from './SyncAudioBox';

const CROP_KEYS = ['potato', 'rice', 'wheat', 'tomato'];

export default function Screen05Mandi({ lang, t, onSpeak, isSpeakingId, onMandiContextChange }) {
  const [crop, setCrop] = useState('potato');
  const [qty, setQty] = useState(20);
  const [vehicleType, setVehicleType] = useState('tractor'); // 'tractor' | 'tempo'
  const [activeCardAudioId, setActiveCardAudioId] = useState(null);

  const { commodity, perKmRate, bestMandi, extraProfitOverLocal, orderedMandis } =
    calculateMandiArbitrage({
      cropKey: crop,
      quintals: qty,
      vehicleType,
    });

  const bestMandiInfo = t.s5Mandis[bestMandi.key];

  useEffect(() => {
    onMandiContextChange?.({
      crop: t.s5Crops[crop],
      bestMandi: bestMandiInfo.name,
      netProfit: bestMandi.netProfit,
    });
  }, [bestMandi.netProfit, bestMandiInfo.name, crop, onMandiContextChange, t.s5Crops]);
  const trendText =
    commodity.trendAction === 'sell_now'
      ? t.s5TrendSellNow(commodity.trend3DayPct)
      : t.s5TrendWait(commodity.trend3DayPct);

  const handleListenBestProfit = () => {
    setActiveCardAudioId(null);
    const speech = [
      `${t.s5BestProfitRibbon}: ${bestMandiInfo.name} (${bestMandiInfo.dist}).`,
      `${t.s5NetProfitPrefix} ${formatCurrency(bestMandi.netProfit, lang)}.`,
      extraProfitOverLocal > 0 ? t.s5ExtraProfit(extraProfitOverLocal) : '',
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
              <span>{t.s5AgmarknetNote}</span>
            </div>
            <h1 className="font-bold text-[#124E28] text-[28px] sm:text-[36px] leading-tight">
              {t.s5Title}
            </h1>
            <p className="text-[#52665A] text-[16px] sm:text-[17px]">{t.s5Subtitle}</p>
          </div>
          <img
            src={ASSETS.mandiPotatoes}
            alt={t.s5Crops[crop]}
            className="w-full md:w-[344px] h-[74px] rounded-[14px] object-cover shrink-0"
          />
        </div>

        {/* Commodity Selector + Quantity Stepper + Vehicle Rate + 3-Day Trend */}
        <section className="bg-white border border-[#D5E0D7] rounded-[20px] p-4 sm:p-5 flex flex-col gap-4">
          {/* Row 1: 4 Agmarknet Crops + Tractor/Tempo Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-[#4D6256] text-[14px] mr-1">{t.s5CropLabel}</span>
              {CROP_KEYS.map((key) => {
                const active = crop === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCrop(key)}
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

            <div className="flex items-center gap-2">
              {['tractor', 'tempo'].map((v) => {
                const active = vehicleType === v;
                const label = v === 'tractor' ? t.s5VehicleTractor : t.s5VehicleTempo;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVehicleType(v)}
                    className={`min-h-[56px] px-4 rounded-full font-bold text-[14px] transition cursor-pointer ${
                      active
                        ? 'bg-[#E67E22] text-[#241608]'
                        : 'bg-[#F8FBF7] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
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

            <div className="bg-[#E8F5E9] rounded-[36px] px-4 py-3 flex items-center gap-3 flex-1 min-w-[260px] max-w-[410px]">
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

        {/* Three Mandi Arbitrage Comparison Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          {orderedMandis.map((m) => {
            const isBest = m.key === bestMandi.key;
            const extra = isBest ? extraProfitOverLocal : 0;
            const mandiInfo = t.s5Mandis[m.key];

            const readAloudText = [
              `${mandiInfo.name} (${mandiInfo.dist}).`,
              `${t.s5SellPriceLabel}: ${formatCurrency(m.modalPrice, lang)} / ${t.s5PerQuintal}.`,
              `${t.s5TransportLabel}: ${formatCurrency(-m.transportCost, lang)}.`,
              `${t.s5NetProfitPrefix} ${formatCurrency(m.netProfit, lang)}.`,
              extra > 0 ? t.s5ExtraProfit(extra) : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <article
                key={m.key}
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
                    {mandiInfo.name} ({mandiInfo.dist})
                  </h2>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#52665A] text-[16px]">{t.s5SellPriceLabel}</span>
                    <span className="font-bold text-[#172E23] text-[18px]">
                      {formatCurrency(m.modalPrice, lang)} / {t.s5PerQuintal}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-[#52665A] text-[16px]">{t.s5TransportLabel}</span>
                      <span className="text-[#4D6256] text-[12px]">
                        {t.s5DistanceFormula(m.distanceKm, perKmRate)}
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
                      cardId={`s5-mandi-${m.key}`}
                      lang={lang}
                      t={t}
                      readAloudText={readAloudText}
                      explainQuery={`${mandiInfo.name} (${t.s5Crops[crop]}, ${qty})`}
                      aiContext={{
                        type: 'mandi',
                        name: mandiInfo.name,
                        dist: mandiInfo.dist,
                        crop: t.s5Crops[crop],
                        quantity: qty,
                        rate: m.modalPrice,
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
