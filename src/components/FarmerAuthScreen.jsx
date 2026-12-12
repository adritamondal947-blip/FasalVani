// src/components/FarmerAuthScreen.jsx
import React, { useState } from "react";
import {
  getRegisteredFarmers,
  registerFarmerOnce,
  loginExistingFarmer
} from "../services/fasalvaniStore";

const TEXT = {
  bn: {
    brand: "ফসলবাণী • FasalVani",
    signupTitle: "প্রথমবার খাতা খুলুন (First-Time Sign Up)",
    signupSub: "শুধুমাত্র একবার নাম ও মোবাইল নম্বর দিন — পাসওয়ার্ড লাগবে না",
    loginTitle: "আবার স্বাগতম! লগ ইন করুন (Easy Login)",
    loginSub: "আপনার নামের উপর চাপ দিয়ে নিজের খাতায় প্রবেশ করুন",
    speakBtn: "মুখে নাম ও নম্বর বলুন",
    listening: "শুনছি... নাম ও মোবাইল নম্বর বলুন",
    nameLabel: "কৃষকের নাম",
    namePh: "যেমন: রামপ্রসাদ মাহাতো",
    phoneLabel: "মোবাইল নম্বর",
    phonePh: "৯৮XXXXXXXX",
    villageLabel: "গ্রামের নাম (ঐচ্ছিক)",
    villagePh: "যেমন: সিঙ্গুর",
    createBtn: "খাতা তৈরি করুন ও প্রবেশ করুন",
    tapToLogin: "প্রবেশ করুন (Tap to Log In)",
    switchToSignup: "+ নতুন কৃষক অ্যাকাউন্ট তৈরি করুন",
    switchToLogin: "আগে থেকেই খাতা আছে? লগ ইন করুন",
    dpdp: "DPDP সুরক্ষিত: অডিও যাচাইয়ের পর মুছে ফেলা হয়",
    officerDesk: "KVK কৃষি অফিসার ডেস্ক →",
    errRequired: "দয়া করে কৃষকের নাম এবং মোবাইল নম্বর দিন"
  },
  hi: {
    brand: "फसलवाणी • FasalVani",
    signupTitle: "पहली बार खाता बनाएं (First-Time Sign Up)",
    signupSub: "केवल एक बार नाम और मोबाइल नंबर दें — पासवर्ड नहीं चाहिए",
    loginTitle: "वापस स्वागत है! लॉग इन करें (Easy Login)",
    loginSub: "अपने नाम पर दबाकर अपने खाते में प्रवेश करें",
    speakBtn: "बोलकर नाम और नंबर बताएं",
    listening: "सुन रहा हूँ... नाम और मोबाइल नंबर बोलें",
    nameLabel: "किसान का नाम",
    namePh: "जैसे: रामप्रसाद",
    phoneLabel: "मोবাইল नंबर",
    phonePh: "98XXXXXXXX",
    villageLabel: "गाँव का नाम (वैकल्पिक)",
    villagePh: "जैसे: सिंगूर",
    createBtn: "खाता बनाएं और प्रवेश करें",
    tapToLogin: "लॉग इन करें (Tap to Log In)",
    switchToSignup: "+ नया किसान खाता बनाएं",
    switchToLogin: "पहले से खाता बना है? लॉग इन करें",
    dpdp: "DPDP सुरक्षित: आवाज़ सत्यापन के बाद हटा दी जाती है",
    officerDesk: "KVK कृषि अधिकारी डेस्क →",
    errRequired: "कृपया किसान का नाम और मोबाइल नंबर दर्ज करें"
  },
  mr: {
    brand: "फसलवाणी",
    signupTitle: "पहिल्यांदा खाते तयार करा",
    signupSub: "फक्त एकदाच नाव आणि मोबाईल नंबर द्या — पासवर्डची गरज नाही",
    loginTitle: "पुन्हा स्वागत आहे! लॉग इन करा",
    loginSub: "तुमच्या नावावर दाबून तुमच्या वहीत प्रवेश करा",
    speakBtn: "बोलून नाव आणि नंबर सांगा",
    listening: "ऐकत आहोत... नाव आणि मोबाईल नंबर सांगा",
    nameLabel: "शेतकऱ्याचे नाव",
    namePh: "उदा. रामप्रसाद",
    phoneLabel: "मोबाईल नंबर",
    phonePh: "९८XXXXXXXX",
    villageLabel: "गावाचे नाव (ऐच्छिक)",
    villagePh: "उदा. सिंगूर",
    createBtn: "खाते तयार करा आणि प्रवेश करा",
    tapToLogin: "प्रवेश करा",
    switchToSignup: "+ नवीन शेतकरी खाते तयार करा",
    switchToLogin: "आधीच खाते आहे? लॉग इन करा",
    dpdp: "सुरक्षित संमती: तपासणीनंतर आवाज लगेच मिटवला जातो",
    officerDesk: "कृषी अधिकारी कक्ष →",
    errRequired: "कृपया शेतकऱ्याचे नाव आणि मोबाईल नंबर भरा"
  },
  te: {
    brand: "ఫసల్‌వాణి",
    signupTitle: "మొదటిసారి ఖాతా తెరవండి",
    signupSub: "ఒక్కసారి పేరు మరియు మొబైల్ నంబర్ ఇవ్వండి — పాస్‌వర్డ్ అవసరం లేదు",
    loginTitle: "తిరిగి స్వాగతం! లాగిన్ చేయండి",
    loginSub: "మీ పేరుపై నొక్కి మీ ఖాతాను తెరవండి",
    speakBtn: "పేరు మరియు నంబర్ చెప్పండి",
    listening: "వింటున్నాము... పేరు మరియు మొబైల్ నంబర్ చెప్పండి",
    nameLabel: "రైతు పేరు",
    namePh: "ఉదా: రాంప్రసాద్",
    phoneLabel: "మొబైల్ నంబర్",
    phonePh: "98XXXXXXXX",
    villageLabel: "గ్రామం పేరు (ఐచ్ఛికం)",
    villagePh: "ఉదా: సింగూర్",
    createBtn: "ఖాతా సృష్టించి ప్రవేశించండి",
    tapToLogin: "లాగిన్ చేయండి",
    switchToSignup: "+ కొత్త రైతు ఖాతా సృష్టించండి",
    switchToLogin: "ఇప్పటికే ఖాతా ఉందా? లాగిన్ చేయండి",
    dpdp: "సురక్షిత సమ్మతి: పరిశీలన తర్వాత ఆడియో తొలగించబడుతుంది",
    officerDesk: "వ్యవసాయ అధికారి డెస్క్ →",
    errRequired: "దయచేసి రైతు పేరు మరియు మొబైల్ నంబర్ నమోదు చేయండి"
  },
  ta: {
    brand: "பசல்வாணி",
    signupTitle: "முதல் முறை கணக்கு தொடங்கவும்",
    signupSub: "ஒருமுறை மட்டும் பெயரும் கைபேசி எண்ணும் போதும் — கடவுச்சொல் தேவையில்லை",
    loginTitle: "மீண்டும் வருக! உள்நுழையவும்",
    loginSub: "உங்கள் பெயரைத் தொட்டு உங்கள் குறிப்பேட்டில் நுழையுங்கள்",
    speakBtn: "பெயர் மற்றும் எண்ணைச் சொல்லுங்கள்",
    listening: "கேட்கிறோம்... பெயரும் கைபேசி எண்ணும் சொல்லுங்கள்",
    nameLabel: "விவசாயி பெயர்",
    namePh: "உதா: ராம்பிரசாத்",
    phoneLabel: "கைபேசி எண்",
    phonePh: "98XXXXXXXX",
    villageLabel: "கிராமம் (விருப்பமானது)",
    villagePh: "உதா: சிங்கூர்",
    createBtn: "கணக்கு உருவாக்கி நுழையவும்",
    tapToLogin: "உள்நுழையவும்",
    switchToSignup: "+ புதிய விவசாயி கணக்கு உருவாக்குக",
    switchToLogin: "ஏற்கனவே கணக்கு உள்ளதா? உள்நுழையவும்",
    dpdp: "பாதுகாப்பான ஒப்புதல்: சரிபார்த்த பின் குரல் அழிக்கப்படும்",
    officerDesk: "வேளாண் அதிகாரி மேசை →",
    errRequired: "தயவுசெய்து விவசாயி பெயர் மற்றும் கைபேசி எண்ணை உள்ளிடவும்"
  },
  en: {
    brand: "FasalVani",
    signupTitle: "First-Time Farmer Sign Up",
    signupSub: "Create your account once — no password required",
    loginTitle: "Welcome Back — One-Tap Login",
    loginSub: "Tap your name below to open your personal farm logbook",
    speakBtn: "Speak Name & Mobile Number",
    listening: "Listening... Say your name and number",
    nameLabel: "Farmer Name",
    namePh: "e.g., Ramprasad",
    phoneLabel: "Mobile Number",
    phonePh: "98XXXXXXXX",
    villageLabel: "Village (Optional)",
    villagePh: "e.g., Singur",
    createBtn: "Create Account & Enter",
    tapToLogin: "Tap to Log In",
    switchToSignup: "+ Register Another Farmer",
    switchToLogin: "Already created an account? Log In",
    dpdp: "DPDP Compliant: Spoken consent hashed, raw audio auto-purged",
    officerDesk: "KVK Officer Desk →",
    errRequired: "Please enter both Farmer Name and Mobile Number"
  }
};

export default function FarmerAuthScreen({
  language = "bn",
  onLanguageChange,
  onAuthSuccess,
  onOpenOfficerDesk
}) {
  const t = TEXT[language] || TEXT.en;
  const savedFarmers = getRegisteredFarmers();

  // Default to "login" if an account was already created on this device; otherwise "signup"
  const [mode, setMode] = useState(savedFarmers.length > 0 ? "login" : "signup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [village, setVillage] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState("");

  const handleVoiceFill = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const localeMap = { bn: "bn-IN", hi: "hi-IN", mr: "mr-IN", te: "te-IN", ta: "ta-IN", en: "en-IN" };
    const recognition = new SpeechRecognition();
    recognition.lang = localeMap[language] || "bn-IN";
    setIsListening(true);

    recognition.onresult = (e) => {
      const spoken = e.results[0][0].transcript;
      const digits = spoken.replace(/\D/g, "");
      const words = spoken.replace(/[0-9]/g, "").trim();
      if (words) setName(words);
      if (digits.length >= 6) setPhone(digits.slice(-10));
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    if (!name.trim() || phone.replace(/\D/g, "").length < 6) {
      setError(t.errRequired);
      return;
    }
    const profile = await registerFarmerOnce({ name, phone, village, language });
    onAuthSuccess(profile);
  };

  const handleOneTapLogin = (farmer) => {
    const active = loginExistingFarmer(farmer);
    onAuthSuccess(active);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C2A20] flex flex-col justify-between p-4">
      {/* Top Language Bar */}
      <header className="max-w-4xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 py-2">
        <div className="flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-[#124E28] text-white flex items-center justify-center text-xl">
            🌱
          </span>
          <span className="text-2xl font-extrabold text-[#124E28]">{t.brand}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { code: "bn", label: "বাংলা" },
            { code: "hi", label: "हिन्दी" },
            { code: "mr", label: "मराठी" },
            { code: "te", label: "తెలుగు" },
            { code: "ta", label: "தமிழ்" },
            { code: "en", label: "English" }
          ].map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => onLanguageChange && onLanguageChange(l.code)}
              className={`min-h-[44px] px-3.5 py-2 rounded-full font-bold text-sm transition cursor-pointer ${
                language === l.code
                  ? "bg-[#124E28] text-white"
                  : "bg-white border border-stone-300 text-stone-800"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Card: Automatically shows First-Time Sign Up OR One-Tap Login */}
      <main className="max-w-lg w-full mx-auto bg-white rounded-3xl border-2 border-[#D5E0D7] p-6 sm:p-8 shadow-sm my-auto">
        {mode === "login" && savedFarmers.length > 0 ? (
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#124E28] text-center">
              {t.loginTitle}
            </h1>
            <p className="text-stone-600 text-center mt-1 mb-6">{t.loginSub}</p>

            {/* One-Tap Existing Farmer Cards */}
            <div className="space-y-3 mb-6">
              {savedFarmers.map((farmer) => (
                <button
                  key={farmer.farmerId}
                  type="button"
                  onClick={() => handleOneTapLogin(farmer)}
                  className="w-full min-h-[64px] p-4 rounded-2xl border-2 border-[#124E28] bg-[#F1F8F3] hover:bg-emerald-100 flex items-center justify-between transition text-left cursor-pointer"
                >
                  <div>
                    <div className="text-xl font-extrabold text-[#124E28]">
                      {farmer.name}
                    </div>
                    <div className="text-sm font-semibold text-stone-600">
                      📞 {farmer.phone} • {farmer.village}
                    </div>
                  </div>
                  <span className="px-4 py-2.5 rounded-xl bg-[#124E28] text-white font-bold text-sm shrink-0">
                    {t.tapToLogin} →
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setError("");
              }}
              className="w-full min-h-[56px] py-3.5 rounded-2xl border-2 border-dashed border-stone-400 text-stone-800 font-bold hover:bg-stone-50 transition cursor-pointer"
            >
              {t.switchToSignup}
            </button>
          </div>
        ) : (
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#124E28] text-center">
              {t.signupTitle}
            </h1>
            <p className="text-stone-600 text-center mt-1 mb-5">{t.signupSub}</p>

            {/* Voice-Fill Helper */}
            <button
              type="button"
              onClick={handleVoiceFill}
              className={`w-full min-h-[56px] py-3.5 px-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 mb-5 border-2 border-[#124E28] transition cursor-pointer ${
                isListening
                  ? "bg-amber-500 text-white animate-pulse"
                  : "bg-[#E8F5E9] text-[#124E28]"
              }`}
            >
              <span>🎙️</span>
              <span>{isListening ? t.listening : t.speakBtn}</span>
            </button>

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <label className="block font-bold text-stone-800 mb-1">
                  {t.nameLabel}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError("");
                  }}
                  placeholder={t.namePh}
                  className="w-full h-14 px-4 text-lg rounded-2xl border-2 border-stone-300 focus:border-[#124E28] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-800 mb-1">
                  {t.phoneLabel}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setError("");
                  }}
                  placeholder={t.phonePh}
                  className="w-full h-14 px-4 text-xl font-bold tracking-wider rounded-2xl border-2 border-stone-300 focus:border-[#124E28] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-800 mb-1">
                  {t.villageLabel}
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={t.villagePh}
                  className="w-full h-14 px-4 text-base rounded-2xl border-2 border-stone-300 focus:border-[#124E28] focus:outline-none"
                />
              </div>

              {error && (
                <p className="text-red-700 bg-red-50 border border-red-200 rounded-xl p-3 text-sm font-semibold">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full h-16 rounded-2xl bg-[#124E28] hover:bg-emerald-900 text-white text-xl font-extrabold shadow transition cursor-pointer"
              >
                {t.createBtn}
              </button>
            </form>

            {savedFarmers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className="w-full min-h-[44px] mt-4 text-center text-sm font-bold text-[#124E28] underline cursor-pointer"
              >
                {t.switchToLogin}
              </button>
            )}
          </div>
        )}

        <div className="mt-5 pt-3 border-t border-stone-200 text-xs text-stone-600 flex items-center gap-2">
          <span>🛡️</span>
          <span>{t.dpdp}</span>
        </div>
      </main>

      {/* KVK Officer Quick Access */}
      <footer className="max-w-4xl w-full mx-auto flex justify-end py-2">
        {onOpenOfficerDesk && (
          <button
            type="button"
            onClick={onOpenOfficerDesk}
            className="min-h-[44px] text-sm font-bold text-[#124E28] underline cursor-pointer"
          >
            {t.officerDesk}
          </button>
        )}
      </footer>
    </div>
  );
}
