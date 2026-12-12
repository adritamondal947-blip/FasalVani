import React, { useState, useCallback, useEffect, useRef } from 'react';
import { TRANSLATIONS } from './translations';
import { speakText, stopSpeaking, preloadVoices } from './utils/speech';
import { fetchHyperlocalEnv } from './utils/envIntelligence';
import {
  saveConsentHash,
  getConsentHashes,
  saveLeafScan,
  saveVoiceTranscript,
  clearAllOfflineData,
} from './utils/offlineDb';
import {
  getActiveFarmer,
  logoutFarmer,
  getFarmerLogbook,
  submitFarmerProblem,
  getKvkTickets,
  resolveKvkTicket,
} from './services/fasalvaniStore';
import TopHeader from './components/TopHeader';
import BottomNav from './components/BottomNav';
import VoiceChatAssistant from './components/VoiceChatAssistant';
import FarmerAuthScreen from './components/FarmerAuthScreen';
import Screen01Consent from './components/Screen01Consent';
import Screen02Home from './components/Screen02Home';
import Screen03Scanner from './components/Screen03Scanner';
import Screen04Diagnosis from './components/Screen04Diagnosis';
import Screen05Mandi from './components/Screen05Mandi';
import Screen06Logs from './components/Screen06Logs';
import Screen07OfficerDesk from './components/Screen07OfficerDesk';
import Screen08OutbreakMap from './components/Screen08OutbreakMap';

const SCREEN_KEYS = [
  'consent',
  'home',
  'scanner',
  'diagnosis',
  'mandi',
  'logs',
  'officer',
  'outbreak',
];

const FARMER_PROTECTED_SCREENS = new Set([
  'home',
  'scanner',
  'diagnosis',
  'mandi',
  'logs',
]);

export default function App() {
  const [activeFarmer, setActiveFarmer] = useState(() => getActiveFarmer());
  const [lang, setLang] = useState('bn');
  const [currentScreen, setCurrentScreen] = useState(() =>
    getActiveFarmer() ? 'home' : 'consent'
  );
  const [consentGranted, setConsentGranted] = useState(() => Boolean(getActiveFarmer()));
  const [workMode, setWorkMode] = useState('farmer'); // 'farmer' | 'volunteer'
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [tickets, setTickets] = useState(() => {
    const f = getActiveFarmer();
    return f ? getFarmerLogbook(f.farmerId) : [];
  });
  const [kvkTickets, setKvkTickets] = useState(() => getKvkTickets());
  const [persistedConsents, setPersistedConsents] = useState([]);
  const [autoSyncNotice, setAutoSyncNotice] = useState(0);

  const [isSpeakingId, setIsSpeakingId] = useState(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [latestConsentRecord, setLatestConsentRecord] = useState(null);

  // Cross-modal Vision + Spoken Symptom state (starts null/empty until farmer selects or speaks)
  const [spokenSymptomText, setSpokenSymptomText] = useState(null);
  const [diagnosticResult, setDiagnosticResult] = useState(null);
  const [activeMandiData, setActiveMandiData] = useState(null);

  // Hyperlocal Weather (Open-Meteo) + Sentinel-2 NDVI + Outbreak Risk state
  const [districtKey, setDistrictKey] = useState('hooghly');
  const [userCoords, setUserCoords] = useState(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [envData, setEnvData] = useState(null);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.bn;
  const tRef = useRef(t);
  tRef.current = t;

  const offlineCount = tickets.filter((tk) => tk.status === 'offline').length;

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = t.brandName;
  }, [lang, t.brandName]);

  // Preload speechSynthesis voices & hydrate Logbook + KVK queue + Consent hashes on mount
  useEffect(() => {
    const cleanupVoices = preloadVoices();
    if (activeFarmer?.farmerId) {
      setTickets(getFarmerLogbook(activeFarmer.farmerId));
    } else {
      setTickets([]);
    }
    setKvkTickets(getKvkTickets());
    getConsentHashes().then((list) => {
      setPersistedConsents(list);
      if (list[0]) setLatestConsentRecord(list[0]);
    });

    return () => {
      cleanupVoices();
      stopSpeaking();
    };
  }, [activeFarmer?.farmerId]);

  const handleSyncAll = useCallback(async ({ silent = false } = {}) => {
    if (!activeFarmer?.farmerId) return;
    const currentLogs = getFarmerLogbook(activeFarmer.farmerId);
    const pendingCount = currentLogs.filter((tk) => tk.status === 'offline').length;
    if (pendingCount === 0) return;

    const now = new Date().toISOString();
    const updated = currentLogs.map((tk) =>
      tk.status === 'offline' ? { ...tk, status: 'Under KVK Review', syncedAt: now } : tk
    );
    localStorage.setItem(`fasalvani_logs_${activeFarmer.farmerId}`, JSON.stringify(updated));
    setTickets(updated);

    setAutoSyncNotice(pendingCount);
    if (!silent) {
      speakText(tRef.current.autoSyncedToast(pendingCount), lang);
    }
    setTimeout(() => setAutoSyncNotice(0), 5000);
  }, [activeFarmer?.farmerId, lang]);

  // Live connectivity detection + automatic background sync when internet returns
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      handleSyncAll({ silent: false });
    };
    const onOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [handleSyncAll]);

  useEffect(() => {
    let cancelled = false;
    fetchHyperlocalEnv({
      districtKey,
      coords: userCoords,
      diseaseId: diagnosticResult?.kbMatch?.id,
    }).then((data) => {
      if (!cancelled) setEnvData(data);
    });
    return () => {
      cancelled = true;
    };
  }, [districtKey, userCoords, diagnosticResult?.kbMatch?.id]);

  const handleSelectLang = useCallback((newLang) => {
    stopSpeaking();
    setIsSpeakingId(null);
    setLang(newLang);
  }, []);

  const handleNavigate = useCallback((screen) => {
    stopSpeaking();
    setIsSpeakingId(null);
    if (FARMER_PROTECTED_SCREENS.has(screen) && !activeFarmer) {
      setCurrentScreen('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (FARMER_PROTECTED_SCREENS.has(screen) && !consentGranted) {
      setCurrentScreen('consent');
      speakText(tRef.current.s1ConsentDeniedMsg, lang);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setCurrentScreen(screen);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeFarmer, consentGranted, lang]);

  const handleSpeak = useCallback(
    (id, text) => {
      if (isSpeakingId === id) {
        stopSpeaking();
        setIsSpeakingId(null);
        return;
      }
      speakText(text, lang, {
        onStart: () => setIsSpeakingId(id),
        onEnd: () => setIsSpeakingId((curr) => (curr === id ? null : curr)),
      });
    },
    [isSpeakingId, lang]
  );

  const handleToggleWorkMode = () => {
    setWorkMode((m) => (m === 'farmer' ? 'volunteer' : 'farmer'));
  };

  const handleDiagnosisReady = async (result) => {
    setDiagnosticResult(result);
    await saveLeafScan({
      cropName: result.cropName,
      diseaseName: result.diseaseName,
      confidence: result.confidence,
      lang,
    });
  };

  const handleSpokenSymptomCaptured = async (text) => {
    setSpokenSymptomText(text || null);
    if (text && text.trim()) {
      await saveVoiceTranscript({ text, lang });
    }
  };

  const handleSubmitProblemToStore = useCallback(
    (problemData) => {
      if (!activeFarmer) return null;
      const record = submitFarmerProblem(activeFarmer, problemData);
      setTickets(getFarmerLogbook(activeFarmer.farmerId));
      setKvkTickets(getKvkTickets());
      return record;
    },
    [activeFarmer]
  );

  const handleResolveKvkTicket = useCallback(
    (ticketId, resolution) => {
      const updatedQueue = resolveKvkTicket(ticketId, resolution);
      setKvkTickets(updatedQueue);
      if (activeFarmer?.farmerId) {
        setTickets(getFarmerLogbook(activeFarmer.farmerId));
      }
    },
    [activeFarmer?.farmerId]
  );

  const handleLoginSuccess = (profile) => {
    setActiveFarmer(profile);
    setConsentGranted(true);
    setTickets(getFarmerLogbook(profile.farmerId));
    setKvkTickets(getKvkTickets());
    setCurrentScreen('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogoutFarmer = () => {
    stopSpeaking();
    setIsSpeakingId(null);
    setAssistantOpen(false);
    logoutFarmer();
    setActiveFarmer(null);
    setConsentGranted(false);
    setTickets([]);
    setDiagnosticResult(null);
    setSpokenSymptomText(null);
    setCurrentScreen('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveReport = async (cropName) => {
    handleSubmitProblemToStore({
      crop_name: cropName || diagnosticResult?.cropName || t.s5Crops.potato,
      disease_name: diagnosticResult?.diseaseName || t.s4DiseaseName,
      confidence: diagnosticResult?.confidence ?? 85,
      spokenSymptom: spokenSymptomText || '',
      previewUrl: diagnosticResult?.imageUrl || '',
      simple_explanation: diagnosticResult?.simpleExplanation || '',
      action_steps: diagnosticResult?.actionSteps || [],
      requires_kvk_approval: Boolean(diagnosticResult?.requiresKvkApproval || diagnosticResult?.quarantineFlag),
    });
  };

  const handleGrantConsent = async (record) => {
    setConsentGranted(true);
    const saved = await saveConsentHash({ ...record, erased: false });
    setLatestConsentRecord(saved);
    setPersistedConsents((prev) => [saved, ...prev]);
    setTimeout(() => {
      stopSpeaking();
      setIsSpeakingId(null);
      setCurrentScreen('home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 850);
  };

  const handleDenyConsent = () => {
    setConsentGranted(false);
    setCurrentScreen('consent');
  };

  const handleEraseData = async () => {
    await clearAllOfflineData();
    if (activeFarmer?.farmerId) {
      localStorage.removeItem(`fasalvani_logs_${activeFarmer.farmerId}`);
    }
    setConsentGranted(false);
    setTickets([]);
    setPersistedConsents([]);
    setSpokenSymptomText(null);
    setDiagnosticResult(null);
    setLatestConsentRecord((prev) =>
      prev ? { ...prev, erased: true } : null
    );
  };

  const handleChangeDistrict = (newDistrict) => {
    setUserCoords(null);
    setDistrictKey(newDistrict);
  };

  const handleRequestLocation = () => {
    if (!navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
      },
      { timeout: 6000, maximumAge: 300000 }
    );
  };

  const isFarmerWorkspace =
    Boolean(activeFarmer) &&
    (currentScreen === 'home' ||
      currentScreen === 'scanner' ||
      currentScreen === 'diagnosis' ||
      currentScreen === 'mandi' ||
      currentScreen === 'logs');

  const isOfficerWorkspace = currentScreen === 'officer' || currentScreen === 'outbreak';

  // Gate the farmer app behind First-Time Sign-Up / One-Tap Login if no active farmer session exists
  if (!activeFarmer && !isOfficerWorkspace) {
    return (
      <FarmerAuthScreen
        language={lang}
        onLanguageChange={handleSelectLang}
        onAuthSuccess={handleLoginSuccess}
        onOpenOfficerDesk={() => setCurrentScreen('officer')}
      />
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col ${
        isOfficerWorkspace ? 'bg-[#F4F6F5]' : 'bg-[#FAF8F4]'
      }`}
    >
      <TopHeader
        lang={lang}
        onSelectLang={handleSelectLang}
        t={t}
        currentScreen={currentScreen}
        onNavigate={handleNavigate}
        workMode={workMode}
        onToggleWorkMode={handleToggleWorkMode}
        offlineCount={offlineCount}
        isOnline={isOnline}
        activeFarmer={activeFarmer}
        onLogoutFarmer={handleLogoutFarmer}
        kvkPendingCount={kvkTickets.filter((tk) => tk.status === 'Under KVK Review').length}
        kvkQuarantineCount={kvkTickets.filter((tk) => tk.needsOfficer).length}
      />

      {/* Auto-sync Toast when Internet Returns */}
      {autoSyncNotice > 0 && (
        <div className="w-full bg-[#124E28] text-white px-4 py-2.5 text-center font-bold text-[15px]">
          {t.autoSyncedToast(autoSyncNotice)}
        </div>
      )}

      {/* Desktop Testing & 8-Screen Quick Switcher */}
      <div className="w-full bg-[#F1F5F1] border-b border-[#D5E0D7] px-4 py-2">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center gap-1.5">
          <span className="text-[12px] font-bold text-[#4D6256] mr-1.5 uppercase tracking-wide">
            {t.navScreenLabel}:
          </span>
          {SCREEN_KEYS.map((key) => {
            const active = currentScreen === key;
            const locked = FARMER_PROTECTED_SCREENS.has(key) && !consentGranted;
            return (
              <button
                key={key}
                type="button"
                disabled={locked}
                onClick={() => handleNavigate(key)}
                className={`px-3 min-h-[38px] rounded-full text-[12px] font-bold transition ${
                  active
                    ? 'bg-[#E67E22] text-[#241608] shadow-xs cursor-pointer'
                    : locked
                      ? 'bg-[#EAEFEA] border border-[#D5E0D7] text-[#8FA296] opacity-60 cursor-not-allowed'
                      : 'bg-white border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9] cursor-pointer'
                }`}
              >
                {t.screens[key]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Screen */}
      {currentScreen === 'consent' && (
        <Screen01Consent
          lang={lang}
          onSelectLang={handleSelectLang}
          t={t}
          onSpeak={handleSpeak}
          isSpeakingId={isSpeakingId}
          onGrantConsent={handleGrantConsent}
          onDenyConsent={handleDenyConsent}
          onEraseData={handleEraseData}
          latestConsentRecord={latestConsentRecord}
        />
      )}

      {currentScreen === 'home' && (
        <Screen02Home
          lang={lang}
          t={t}
          onNavigate={handleNavigate}
          onSpeak={handleSpeak}
          isSpeakingId={isSpeakingId}
          onOpenAssistant={() => setAssistantOpen(true)}
          envData={envData}
          districtKey={districtKey}
          onChangeDistrict={handleChangeDistrict}
          onRequestLocation={handleRequestLocation}
          locatingGps={locatingGps}
        />
      )}

      {currentScreen === 'scanner' && (
        <Screen03Scanner
          lang={lang}
          t={t}
          consentGranted={consentGranted}
          onNavigate={handleNavigate}
          onSpeak={handleSpeak}
          onStopSpeak={() => {
            stopSpeaking();
            setIsSpeakingId(null);
          }}
          isSpeakingId={isSpeakingId}
          spokenSymptomText={spokenSymptomText}
          onChangeSpokenSymptom={handleSpokenSymptomCaptured}
          onDiagnosisReady={handleDiagnosisReady}
          onScanRecorded={handleSubmitProblemToStore}
        />
      )}

      {currentScreen === 'diagnosis' && (
        <Screen04Diagnosis
          lang={lang}
          t={t}
          onNavigate={handleNavigate}
          onSpeak={handleSpeak}
          isSpeakingId={isSpeakingId}
          onSaveReport={handleSaveReport}
          onSendToKvk={handleSubmitProblemToStore}
          diagnosticResult={diagnosticResult}
        />
      )}

      {currentScreen === 'mandi' && (
        <Screen05Mandi
          lang={lang}
          t={t}
          onSpeak={handleSpeak}
          isSpeakingId={isSpeakingId}
          onMandiContextChange={setActiveMandiData}
          activeDiagnosis={
            diagnosticResult
              ? {
                  crop_name: diagnosticResult.cropName,
                  disease_name: diagnosticResult.diseaseName,
                  confidence: diagnosticResult.confidence,
                }
              : null
          }
          userCoords={userCoords}
        />
      )}

      {currentScreen === 'logs' && (
        <Screen06Logs
          t={t}
          activeFarmer={activeFarmer}
          tickets={tickets}
          offlineCount={offlineCount}
          onSyncAll={() => handleSyncAll({ silent: true })}
          onSpeak={handleSpeak}
          isSpeakingId={isSpeakingId}
          onNavigate={handleNavigate}
        />
      )}

      {currentScreen === 'officer' && (
        <Screen07OfficerDesk
          t={t}
          onSpeak={handleSpeak}
          isSpeakingId={isSpeakingId}
          envData={envData}
          kvkTickets={kvkTickets}
          onResolveTicket={handleResolveKvkTicket}
        />
      )}

      {currentScreen === 'outbreak' && (
        <Screen08OutbreakMap
          lang={lang}
          t={t}
          onSpeak={handleSpeak}
          persistedConsents={persistedConsents}
        />
      )}

      {/* Synchronized Voice + Chat Assistant across all farmer screens */}
      {isFarmerWorkspace && (
        <VoiceChatAssistant
          lang={lang}
          t={t}
          isOpen={assistantOpen}
          onOpenChange={setAssistantOpen}
          onBeforeSpeak={() => setIsSpeakingId(null)}
          onSpokenSymptomCaptured={handleSpokenSymptomCaptured}
          onVoiceProblemSubmitted={handleSubmitProblemToStore}
          activeDiagnosis={
            diagnosticResult
              ? {
                  crop_name: diagnosticResult.cropName,
                  disease_name: diagnosticResult.diseaseName,
                  confidence: diagnosticResult.confidence,
                }
              : null
          }
          activeMandiData={activeMandiData}
        />
      )}

      {/* Officer Sub-navigation bar */}
      {isOfficerWorkspace && (
        <nav className="sticky bottom-0 z-20 w-full bg-white border-t border-[#D5E0D7] py-3 px-4">
          <div className="max-w-[720px] mx-auto grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleNavigate('officer')}
              className={`min-h-[56px] px-4 rounded-full font-bold text-[15px] transition cursor-pointer ${
                currentScreen === 'officer'
                  ? 'bg-[#124E28] text-white'
                  : 'bg-[#F5F8F4] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
              }`}
            >
              {t.s7TabDesk}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('outbreak')}
              className={`min-h-[56px] px-4 rounded-full font-bold text-[15px] transition cursor-pointer ${
                currentScreen === 'outbreak'
                  ? 'bg-[#124E28] text-white'
                  : 'bg-[#F5F8F4] border border-[#D5E0D7] text-[#124E28] hover:bg-[#E8F5E9]'
              }`}
            >
              {t.s7TabMap}
            </button>
          </div>
        </nav>
      )}

      {/* Farmer / Volunteer Bottom Navigation */}
      {isFarmerWorkspace && (
        <BottomNav currentScreen={currentScreen} onNavigate={handleNavigate} t={t} />
      )}
    </div>
  );
}
