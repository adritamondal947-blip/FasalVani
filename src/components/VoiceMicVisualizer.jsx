// src/components/VoiceMicVisualizer.jsx
import React, { useEffect, useRef, useState } from "react";

const MIC_LABELS = {
  bn: {
    tapToSpeak: "কথা বলতে মাইক চাপুন",
    listening: "শুনছি... এখন বলুন",
    stopBtn: "বলা শেষ (Send)",
    noMicError: "মাইক চালু হয়নি — ব্রাউজারে Mic অনুমতি দিন বা নিচে লিখুন"
  },
  hi: {
    tapToSpeak: "बोलने के लिए माइक दबाएं",
    listening: "सुन रहा हूँ... अब बोलें",
    stopBtn: "बोलना पूरा हुआ (Send)",
    noMicError: "माइक चालू नहीं हुआ — ब्राउज़र में Mic की अनुमति दें या नीचे लिखें"
  },
  mr: {
    tapToSpeak: "बोलण्यासाठी माइक दाबा",
    listening: "ऐकत आहोत... आता बोला",
    stopBtn: "बोलून झाले (पाठवा)",
    noMicError: "माइक सुरू झाला नाही — परवानगी द्या किंवा खाली लिहा"
  },
  te: {
    tapToSpeak: "మాట్లాడటానికి మైక్ నొక్కండి",
    listening: "వింటున్నాము... ఇప్పుడు చెప్పండి",
    stopBtn: "మాట్లాడటం పూర్తయింది (పంపండి)",
    noMicError: "మైక్ ఆన్ కాలేదు — అనుమతి ఇవ్వండి లేదా కింద రాయండి"
  },
  ta: {
    tapToSpeak: "பேச மைக்கைத் தொடவும்",
    listening: "கேட்கிறோம்... இப்போது பேசுங்கள்",
    stopBtn: "பேசி முடித்தேன் (அனுப்பு)",
    noMicError: "மைக் இயங்கவில்லை — அனுமதி வழங்கவும் அல்லது கீழே தட்டச்சு செய்யவும்"
  },
  en: {
    tapToSpeak: "Tap Mic to Speak",
    listening: "Listening... Speak now",
    stopBtn: "Done Speaking (Send)",
    noMicError: "Mic blocked — allow microphone permission or type below"
  }
};

export default function VoiceMicVisualizer({
  language = "bn",
  onFinalTranscript,
  onStartListening,
  onMicError
}) {
  const t = MIC_LABELS[language] || MIC_LABELS.en;
  const [isListening, setIsListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [bars, setBars] = useState([18, 28, 40, 24, 36, 20, 32, 18]);
  const [micError, setMicError] = useState("");

  const recognitionRef = useRef(null);
  const audioCtxRef = useRef(null);
  const streamRef = useRef(null);
  const animFrameRef = useRef(null);
  const finalBufferRef = useRef("");

  const cleanupAudio = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setBars([18, 28, 40, 24, 36, 20, 32, 18]);
  };

  useEffect(() => {
    return () => {
      cleanupAudio();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
    };
  }, []);

  const stopListening = (shouldSend = true) => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    cleanupAudio();
    setIsListening(false);

    const spokenText = finalBufferRef.current.trim();
    if (shouldSend && spokenText && onFinalTranscript) {
      onFinalTranscript(spokenText);
      setLiveTranscript("");
      finalBufferRef.current = "";
    }
  };

  const startListening = async () => {
    onStartListening?.();
    setMicError("");
    setLiveTranscript("");
    finalBufferRef.current = "";

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setMicError(t.noMicError);
      onMicError?.();
      return;
    }

    try {
      // 1. Capture live mic audio stream so the dashes/bars move with your voice!
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const updateWaveform = () => {
        analyser.getByteFrequencyData(dataArray);
        // Map 8 frequency bins into dynamic bar heights (16px to 56px)
        const nextBars = Array.from({ length: 8 }, (_, idx) => {
          const val = dataArray[idx * 2] || 0;
          return Math.max(16, Math.min(56, Math.round((val / 255) * 56) + 14));
        });
        setBars(nextBars);
        animFrameRef.current = requestAnimationFrame(updateWaveform);
      };
      updateWaveform();

      // 2. Start SpeechRecognition with live interim results
      const localeMap = {
        bn: "bn-IN",
        hi: "hi-IN",
        mr: "mr-IN",
        te: "te-IN",
        ta: "ta-IN",
        en: "en-IN"
      };

      const recognition = new SpeechRecognition();
      recognition.lang = localeMap[language] || "bn-IN";
      recognition.continuous = true;
      recognition.interimResults = true;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = "";
        let finalized = "";
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalized += piece + " ";
          } else {
            interim += piece;
          }
        }
        finalBufferRef.current = (finalized + interim).trim();
        setLiveTranscript(finalBufferRef.current);
      };

      recognition.onerror = (e) => {
        if (e.error !== "aborted") {
          setMicError(t.noMicError);
          onMicError?.();
        }
        stopListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        cleanupAudio();
      };

      recognition.start();
    } catch {
      cleanupAudio();
      setMicError(t.noMicError);
      onMicError?.();
    }
  };

  return (
    <div className="rounded-2xl border-2 border-[#124E28] bg-[#F1F8F3] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Start / Stop Mic Button */}
        {!isListening ? (
          <button
            type="button"
            onClick={startListening}
            className="min-h-[56px] flex items-center gap-3 rounded-2xl bg-[#124E28] px-5 py-3.5 text-white font-bold text-base shadow hover:bg-emerald-900 transition cursor-pointer"
          >
            <span className="text-xl">🎙️</span>
            <span>{t.tapToSpeak}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => stopListening(true)}
            className="min-h-[56px] flex items-center gap-3 rounded-2xl bg-red-600 px-5 py-3.5 text-white font-bold text-base shadow animate-pulse cursor-pointer"
          >
            <span>⏹️</span>
            <span>{t.stopBtn}</span>
          </button>
        )}

        {/* Live Moving Equalizer Dashes / Bars */}
        <div
          className="flex items-center gap-1.5 h-14 px-4 rounded-xl bg-white border border-emerald-200"
          aria-label="Live voice level"
        >
          {bars.map((height, idx) => (
            <span
              key={idx}
              style={{ height: `${isListening ? height : 14}px` }}
              className={`w-2 rounded-full transition-all duration-75 ${
                isListening ? "bg-emerald-600" : "bg-stone-300"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Live Interim Transcript Preview so farmer knows it hears them */}
      {isListening && (
        <div className="mt-3 rounded-xl bg-white border border-emerald-300 p-3">
          <div className="text-xs font-bold text-emerald-800 mb-1">
            🟢 {t.listening}
          </div>
          <div className="text-base font-semibold text-stone-900 min-h-[24px]">
            {liveTranscript || "..."}
          </div>
        </div>
      )}

      {micError && (
        <p className="mt-2 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-lg p-2">
          {micError}
        </p>
      )}
    </div>
  );
}
