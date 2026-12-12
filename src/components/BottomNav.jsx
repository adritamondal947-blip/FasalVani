import React from 'react';
import { ASSETS } from '../assetsMap';

export default function BottomNav({ currentScreen, onNavigate, t }) {
  const tabs = [
    {
      id: 'home',
      label: t.navHome,
      icon: ASSETS.navHomeWhite,
      isHomeIcon: true,
    },
    {
      id: 'mandi',
      label: t.navMandi,
      icon: ASSETS.navTrendGreen,
      isHomeIcon: false,
    },
    {
      id: 'logs',
      label: t.navLogs,
      icon: ASSETS.navBookGreen,
      isHomeIcon: false,
    },
  ];

  return (
    <nav className="sticky bottom-0 z-20 w-full bg-white border-t border-[#D5E0D7] py-3 px-4">
      <div className="max-w-[1120px] mx-auto grid grid-cols-3 gap-3">
        {tabs.map((tab) => {
          const active =
            currentScreen === tab.id ||
            (tab.id === 'home' && (currentScreen === 'scanner' || currentScreen === 'diagnosis'));

          // nav-home-white.svg is white by default; the others are green by default
          const iconFilterClass = tab.isHomeIcon
            ? active
              ? ''
              : 'brightness-0 saturate-100 opacity-80'
            : active
              ? 'brightness-0 invert'
              : '';

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`flex items-center justify-center gap-2.5 min-h-[60px] px-3 rounded-full font-bold text-[15px] sm:text-[17px] transition cursor-pointer ${
                active
                  ? 'bg-[#124E28] text-white shadow-sm'
                  : 'bg-[#F5F8F4] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
              }`}
            >
              <img
                src={tab.icon}
                alt=""
                className={`w-[21px] h-[21px] shrink-0 ${iconFilterClass}`}
              />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
