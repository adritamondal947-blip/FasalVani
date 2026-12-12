import React from 'react';
import { ASSETS } from '../assetsMap';
import { localizeDigits } from '../translations';
import RealFarmMap from './RealFarmMap';

export default function Screen08OutbreakMap({
  lang,
  t,
  persistedConsents = [],
}) {

  const liveRows = persistedConsents.map((rec, i) => ({
    id: `#${localizeDigits(810 + i, lang)}`,
    hash: rec.shortHash,
    purge: rec.erased
      ? t.s8AuditRows[4]?.purge
      : t.s8LiveConsentPurge(rec.purgeSeconds),
    gate: rec.erased
      ? t.s8AuditRows[4]?.gate
      : t.s8LiveConsentGate,
    erased: Boolean(rec.erased),
    isLive: true,
  }));

  const allAuditRows = [...liveRows, ...t.s8AuditRows];

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
      <div className="w-full max-w-[1340px] mx-auto grid grid-cols-1 lg:grid-cols-[1.06fr_1fr] gap-5 items-stretch">
        {/* Left: Village Outbreak & NDVI Map */}
        <section className="bg-white border border-[#D5E0D7] rounded-[20px] p-5 flex flex-col gap-4">
          <h1 className="font-bold text-[#124E28] text-[22px] sm:text-[23px] leading-snug">
            {t.s8MapTitle}
          </h1>

          {/* Interactive Live GPS + Open-Meteo Soil Moisture & Esri Satellite Map */}
          <RealFarmMap language={lang} />
        </section>

        {/* Right: DPDP Consent Audit Trail */}
        <section className="bg-white border border-[#D5E0D7] rounded-[20px] p-5 flex flex-col gap-4">
          <h2 className="font-bold text-[#124E28] text-[22px] sm:text-[25px] leading-snug">
            {t.s8AuditTitle}
          </h2>

          <div className="bg-[#E8F5E9] inline-flex items-center gap-2 px-3.5 py-2 rounded-full self-start">
            <img src={ASSETS.shieldAuditGreen} alt="" className="w-[17px] h-[17px] shrink-0" />
            <span className="font-bold text-[#124E28] text-[12px] sm:text-[13px]">
              {t.s8ZeroBiometricBadge}
            </span>
          </div>

          <div className="border border-[#D5E0D7] rounded-[12px] overflow-x-auto">
            <table className="w-full min-w-[500px] border-collapse text-left">
              <thead>
                <tr className="bg-[#EAF1EC] border-b border-[#D5E0D7]">
                  <th className="p-3 font-bold text-[#172E23] text-[13px]">{t.s8ColTicket}</th>
                  <th className="p-3 font-bold text-[#172E23] text-[13px]">{t.s8ColHash}</th>
                  <th className="p-3 font-bold text-[#172E23] text-[13px]">{t.s8ColPurge}</th>
                  <th className="p-3 font-bold text-[#172E23] text-[13px]">{t.s8ColGate}</th>
                </tr>
              </thead>
              <tbody>
                {allAuditRows.map((row, idx) => (
                  <tr
                    key={`${row.id}-${idx}`}
                    className={`border-b last:border-b-0 border-[#D5E0D7] ${
                      row.isLive
                        ? 'bg-[#FFFDF5]'
                        : idx % 2 === 1
                          ? 'bg-[#F9FBF9]'
                          : 'bg-white'
                    }`}
                  >
                    <td className="p-3 font-mono font-bold text-[#172E23] text-[13px] whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="p-3 font-mono text-[#52665A] text-[12px] whitespace-nowrap">
                      {row.hash}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-block rounded-[13px] px-2.5 py-1.5 font-bold text-[12px] leading-snug ${
                          row.erased
                            ? 'bg-[#FBE8E4] text-[#932E26]'
                            : 'bg-[#E8F5E9] text-[#124E28]'
                        }`}
                      >
                        {row.purge}
                      </span>
                    </td>
                    <td className="p-3 text-[#172E23] text-[13px] font-medium">
                      {row.gate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
