import React from 'react';
import { ASSETS } from '../assetsMap';
import { LANGUAGES } from '../translations';

export default function TopHeader({
  lang,
  onSelectLang,
  t,
  currentScreen,
  onNavigate,
  workMode,
  onToggleWorkMode,
  offlineCount,
  isOnline,
  activeFarmer,
  onLogoutFarmer,
  kvkPendingCount = 0,
  kvkQuarantineCount = 0,
}) {
  const isOfficerScreen = currentScreen === 'officer' || currentScreen === 'outbreak';

  if (isOfficerScreen) {
    return (
      <header className="sticky top-0 z-30 w-full bg-white border-b border-[#D5E0D7] px-4 lg:px-9 py-2.5">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Left: Brand + Desk title + Harness badge */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2.5 text-left min-h-[48px] cursor-pointer hover:opacity-85 transition"
              title={t.s7BackToFarmer}
            >
              <img src={ASSETS.brandLeaf} alt="" className="w-[29px] h-[29px] shrink-0" />
              <span className="font-bold text-[#124E28] text-[17px] sm:text-[19px]">
                {t.s7HeaderTitle}
              </span>
            </button>
            <div className="bg-[#E8F5E9] flex items-center gap-1.5 px-3 py-2 rounded-full">
              <img src={ASSETS.offlineCheck} alt="" className="w-4 h-4 shrink-0" />
              <span className="font-bold text-[#124E28] text-[12px] whitespace-nowrap">
                {t.s7HarnessBadge}
              </span>
            </div>
          </div>

          {/* Center: Language pills so zero English text remains on switch */}
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Language switcher">
            {LANGUAGES.map((item) => {
              const active = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onSelectLang(item.code)}
                  className={`px-3 min-h-[44px] rounded-full text-[13px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-[#124E28] text-white shadow-xs'
                      : 'bg-[#FAF8F4] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Right: Governance KPIs + Back to Farmer */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-[#FFF5DD] text-[#805000] font-bold text-[12px] sm:text-[13px] px-3 py-2 rounded-full whitespace-nowrap">
              {t.s7KpiPending(kvkPendingCount)}
            </span>
            <span className="bg-[#FCECE8] text-[#972D26] font-bold text-[12px] sm:text-[13px] px-3 py-2 rounded-full whitespace-nowrap">
              {t.s7KpiQuarantine(kvkQuarantineCount)}
            </span>
            <span className="bg-[#E8F5E9] text-[#124E28] font-bold text-[12px] sm:text-[13px] px-3 py-2 rounded-full whitespace-nowrap">
              {t.s7KpiConsent}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="bg-[#124E28] text-white font-bold text-[13px] px-4 min-h-[44px] rounded-full hover:bg-[#0d3b1e] transition cursor-pointer whitespace-nowrap"
            >
              {t.s7BackToFarmer}
            </button>
          </div>
        </div>
      </header>
    );
  }

  const isConsentScreen = currentScreen === 'consent';

  return (
    <header className="sticky top-0 z-30 w-full bg-white border-b border-[#D5E0D7] px-4 lg:px-11 py-2.5">
      <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2.5 min-h-[48px] cursor-pointer hover:opacity-85 transition"
        >
          <img src={ASSETS.brandLeaf} alt="" className="w-[29px] h-[29px] shrink-0" />
          <span className="font-bold text-[#124E28] text-[21px] sm:text-[22px] whitespace-nowrap">
            {t.brandName}
          </span>
        </button>

        {/* 6-Language Switcher Pills (always present so switching updates every screen immediately) */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Language switcher">
          {LANGUAGES.map((item) => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => onSelectLang(item.code)}
                className={`px-3 min-h-[44px] rounded-full text-[13px] font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#124E28] text-white shadow-xs'
                    : 'bg-[#FAF8F4] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Right: Logged-in Farmer + Switch Farmer / Logout + Live Connectivity */}
        <div className="flex flex-wrap items-center gap-2">
          {activeFarmer && (
            <div className="flex items-center gap-1.5 bg-[#F8FBF7] border border-[#D5E0D7] rounded-full pl-3 pr-1.5 py-1 min-h-[44px]">
              <span className="font-bold text-[#124E28] text-[13px] whitespace-nowrap">
                {activeFarmer.name}
              </span>
              {onLogoutFarmer && (
                <button
                  type="button"
                  onClick={onLogoutFarmer}
                  className="min-h-[34px] px-3 rounded-full bg-[#FFF4DB] hover:bg-[#ffe7b3] text-[#573B11] font-bold text-[12px] cursor-pointer transition whitespace-nowrap"
                >
                  {t.switchFarmerBtn}
                </button>
              )}
            </div>
          )}

          <div
            className={`flex items-center gap-1.5 px-3 py-2 rounded-full min-h-[40px] border ${
              isOnline
                ? 'bg-[#E8F5E9] border-[#CDEBD5] text-[#124E28]'
                : 'bg-[#FFF4DB] border-[#E67E22] text-[#684000]'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                isOnline ? 'bg-[#197642]' : 'bg-[#E67E22] animate-pulse'
              }`}
            />
            <span className="font-bold text-[13px] whitespace-nowrap">
              {isOnline ? t.netOnlineBadge : t.netOfflineBadge}
            </span>
          </div>

          <div className="bg-[#E8F5E9] flex items-center gap-1.5 px-3 py-2 rounded-full min-h-[40px]">
            <img src={ASSETS.offlineCheck} alt="" className="w-4 h-4 shrink-0" />
            <span className="font-bold text-[#124E28] text-[13px] whitespace-nowrap">
              {isConsentScreen
                ? t.offlineReady
                : t.syncQueueCounter(offlineCount)}
            </span>
          </div>

          {!isConsentScreen && (
            <button
              type="button"
              onClick={onToggleWorkMode}
              className="bg-[#F5F7F4] border border-[#D5E0D7] flex items-center gap-2 px-3 min-h-[44px] rounded-full cursor-pointer hover:bg-[#E8F5E9] transition"
            >
              <span
                className={`text-[12px] whitespace-nowrap ${
                  workMode === 'farmer' ? 'font-bold text-[#124E28]' : 'font-normal text-[#4D6256]'
                }`}
              >
                {t.modeFarmer}
              </span>
              <img
                src={workMode === 'volunteer' ? ASSETS.switchOn : ASSETS.switchOff}
                alt=""
                className="w-[30px] h-[17px] shrink-0"
              />
              <span
                className={`text-[12px] whitespace-nowrap ${
                  workMode === 'volunteer' ? 'font-bold text-[#124E28]' : 'font-normal text-[#4D6256]'
                }`}
              >
                {workMode === 'volunteer' ? t.modeFieldActive : t.modeVolunteer}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
