import React, { useState, useRef, useEffect } from 'react';
import { ASSETS } from '../assetsMap';
import { LANGUAGES } from '../translations';
import { loginFarmer } from '../services/fasalvaniStore';

export default function FarmerLoginPage({
  lang,
  onSelectLang,
  t,
  onSpeak,
  isSpeakingId,
  onLoginSuccess,
  onOpenOfficerDesk,
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
    };
  }, []);

  const completeLogin = async ({ overridePhone = phone, overrideName = name } = {}) => {
    if (loading) return;
    setLoading(true);
    try {
      const profile = await loginFarmer({
        phone: overridePhone,
        name: overrideName,
        language: lang,
      });
      onLoginSuccess?.(profile);
    } finally {
      setLoading(false);
    }
  };

  const handleVoiceLogin = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      setListening(false);
      return;
    }

    const speechLocale =
      LANGUAGES.find((item) => item.code === lang)?.speechLang || 'bn-IN';
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      // Fall back to instant 1-tap voice/quick-start login when browser lacks STT
      completeLogin({ overridePhone: phone, overrideName: name });
      return;
    }

    try {
      let settled = false;
      const recognition = new SpeechRecognition();
      recognition.lang = speechLocale;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);

      recognition.onresult = (event) => {
        if (settled) return;
        settled = true;
        setListening(false);
        const transcript = (event.results?.[0]?.[0]?.transcript || '').trim();
        const digits = transcript.replace(/\D/g, '');
        const spokenName = digits.length >= 6 ? name : transcript;
        const spokenPhone = digits.length >= 6 ? digits : phone;
        if (spokenName) setName(spokenName);
        if (spokenPhone) setPhone(spokenPhone);
        completeLogin({
          overridePhone: spokenPhone,
          overrideName: spokenName,
        });
      };

      recognition.onerror = () => {
        setListening(false);
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      completeLogin({ overridePhone: phone, overrideName: name });
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] flex flex-col">
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <section className="w-full max-w-[740px] bg-white border-2 border-[#D5E0D7] rounded-[24px] p-6 sm:p-9 flex flex-col items-center gap-5 shadow-xs">
          {/* Brand + Read Aloud */}
          <div className="w-full flex items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src={ASSETS.brandLeaf} alt="" className="w-9 h-9 shrink-0" />
              <div>
                <h1 className="font-bold text-[#124E28] text-[26px] sm:text-[32px] leading-tight">
                  {t.loginTitle}
                </h1>
                <p className="text-[#4D6256] text-[15px] sm:text-[17px]">
                  {t.loginSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSpeak?.('login-read', `${t.loginTitle}. ${t.loginSubtitle}`)}
              aria-label={t.listenShort}
              className={`w-[56px] h-[56px] shrink-0 rounded-full flex items-center justify-center transition cursor-pointer ${
                isSpeakingId === 'login-read'
                  ? 'bg-[#124E28] ring-4 ring-[#CDEBD5]'
                  : 'bg-[#E8F5E9] hover:bg-[#d5ebd8]'
              }`}
            >
              <img
                src={ASSETS.speakerGreen}
                alt=""
                className={`w-6 h-6 ${isSpeakingId === 'login-read' ? 'brightness-0 invert' : ''}`}
              />
            </button>
          </div>

          {/* 6-Language Switcher Pills */}
          <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {LANGUAGES.map((item) => {
              const active = item.code === lang;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onSelectLang(item.code)}
                  className={`min-h-[56px] rounded-full font-bold text-[18px] sm:text-[20px] flex items-center justify-center transition cursor-pointer ${
                    active
                      ? 'bg-[#124E28] text-white shadow-sm'
                      : 'bg-[#F8FBF7] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* 1-Tap Voice Login */}
          <button
            type="button"
            disabled={loading}
            onClick={handleVoiceLogin}
            className={`w-full min-h-[64px] px-6 rounded-full font-bold text-[19px] text-white flex items-center justify-center gap-3 transition cursor-pointer shadow-sm ${
              listening
                ? 'bg-[#E67E22] text-[#241608] ring-4 ring-[#FFF4DB]'
                : 'bg-[#124E28] hover:bg-[#0d3b1e]'
            }`}
          >
            <img
              src={ASSETS.micWhite}
              alt=""
              className={`w-6 h-6 ${listening ? 'brightness-0' : ''}`}
            />
            <span>{listening ? t.loginVoiceListening : t.loginVoiceBtn}</span>
          </button>

          {/* Mobile Number (No Password) + Optional Name */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              completeLogin();
            }}
            className="w-full bg-[#F8FBF7] border border-[#D5E0D7] rounded-[20px] p-4 sm:p-5 flex flex-col gap-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1.5">
                <span className="font-bold text-[#124E28] text-[14px]">
                  {t.loginPhoneLabel}
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.loginPhonePlaceholder}
                  className="h-[56px] bg-white border border-[#D5E0D7] rounded-[14px] px-4 text-[#172E23] font-medium text-[16px] focus:outline-none focus:border-[#124E28]"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-bold text-[#124E28] text-[14px]">
                  {t.loginNameLabel}
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.loginNamePlaceholder}
                  className="h-[56px] bg-white border border-[#D5E0D7] rounded-[14px] px-4 text-[#172E23] font-medium text-[16px] focus:outline-none focus:border-[#124E28]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="submit"
                disabled={loading}
                className="min-h-[56px] px-5 rounded-full bg-[#E67E22] hover:bg-[#cf6e19] text-[#241608] font-bold text-[16px] cursor-pointer transition"
              >
                {t.loginSubmitBtn}
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => completeLogin({ overridePhone: '', overrideName: '' })}
                className="min-h-[56px] px-5 rounded-full bg-white border-2 border-[#124E28] text-[#124E28] hover:bg-[#E8F5E9] font-bold text-[16px] cursor-pointer transition"
              >
                {t.loginQuickStartBtn}
              </button>
            </div>
          </form>

          {/* DPDP Privacy Assurance + Officer Quick Access */}
          <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <img src={ASSETS.shieldGreen} alt="" className="w-5 h-5 shrink-0" />
              <span className="text-[#4D6256] text-[13px] font-medium">
                {t.loginPrivacyBadge}
              </span>
            </div>
            {onOpenOfficerDesk && (
              <button
                type="button"
                onClick={onOpenOfficerDesk}
                className="min-h-[44px] px-4 rounded-full bg-[#F1F5F1] border border-[#D5E0D7] text-[#124E28] font-bold text-[13px] hover:bg-[#E8F5E9] cursor-pointer transition"
              >
                {t.screens.officer}
              </button>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
