// src/components/RealFarmMap.jsx
import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const MAP_TEXT = {
  bn: {
    title: "আশেপাশের এলাকা ও জমির লাইভ অবস্থা (Nearby Field Status)",
    searchPh: "গ্রামের বা ব্লকের নাম লিখুন (যেমন: Singur, Domjur)...",
    searchBtn: "খুঁজুন",
    myFarmBtn: "আমার জমি (My GPS)",
    tapHint: "মানচিত্রের যেকোনো জমিতে ক্লিক করে সেখানকার মাটি ও আবহাওয়া দেখুন",
    good: "চাষের জন্য উপযুক্ত (মাটি ও আবহাওয়া ভালো)",
    moderate: "মাঝারি ঝুঁকি (নজরদারি প্রয়োজন)",
    unsuitable: "ঝুঁকিপূর্ণ জমি (অতিরিক্ত আর্দ্রতা/খরা বা রোগের ঝুঁকি)",
    loading: "নির্বাচিত এলাকার মাটি ও আবহাওয়ার তথ্য আনা হচ্ছে..."
  },
  hi: {
    title: "आस-पास के गाँवों और खेतों की लाइव स्थिति (Nearby Field Status)",
    searchPh: "गाँव या ब्लॉक का नाम लिखें (जैसे: Singur, Domjur)...",
    searchBtn: "खोजें",
    myFarmBtn: "मेरा खेत (My GPS)",
    tapHint: "नक्शे पर किसी भी खेत पर क्लिक करके वहाँ की मिट्टी और मौसम देखें",
    good: "खेती के लिए उपयुक्त (मिट्टी की नमी और मौसम अनुकूल)",
    moderate: "मध्यम जोखिम (निगरानी आवश्यक)",
    unsuitable: "जोखिमपूर्ण क्षेत्र (अधिक नमी/सूखा या रोग का खतरा)",
    loading: "चुने गए क्षेत्र की मिट्टी और मौसम का डेटा लिया जा रहा है..."
  },
  mr: {
    title: "जवळपासच्या गावांची व शेतांची थेट स्थिती",
    searchPh: "गाव किंवा ब्लॉकचे नाव लिहा (उदा. Singur, Domjur)...",
    searchBtn: "शोधा",
    myFarmBtn: "माझे शेत (GPS)",
    tapHint: "नकाशावर कोणत्याही शेतावर क्लिक करून तेथील माती व हवामान पहा",
    good: "शेतीसाठी योग्य (मातीची ओल आणि हवामान अनुकूल)",
    moderate: "मध्यम धोका (देखरेख आवश्यक)",
    unsuitable: "धोकादायक जमीन (अतिओलावा, कोरडेपणा किंवा रोगाचा धोका)",
    loading: "निवडलेल्या भागातील माती व हवामानाची माहिती आणली जात आहे..."
  },
  te: {
    title: "సమీప గ్రామాలు మరియు పొలాల లైవ్ పరిస్థితి",
    searchPh: "గ్రామం లేదా బ్లాక్ పేరు రాయండి (ఉదా: Singur, Domjur)...",
    searchBtn: "వెతకండి",
    myFarmBtn: "నా పొలం (GPS)",
    tapHint: "మ్యాప్‌లో ఏ పొలంపైనా క్లిక్ చేసి అక్కడి నేల తేమ మరియు వాతావరణం చూడండి",
    good: "సాగుకు అనుకూలం (నేల మరియు వాతావరణం బాగుంది)",
    moderate: "మధ్యస్థ ప్రమాదం (పర్యవేక్షణ అవసరం)",
    unsuitable: "ప్రమాదకర ప్రాంతం (అధిక తేమ, పొడి వాతావరణం లేదా తెగులు ముప్పు)",
    loading: "ఎంచుకున్న ప్రాంతపు నేల తేమ మరియు వాతావరణ సమాచారం తెస్తున్నాము..."
  },
  ta: {
    title: "அருகிலுள்ள கிராமங்கள் மற்றும் வயல்களின் நேரலை நிலை",
    searchPh: "கிராமம் அல்லது வட்டத்தின் பெயரை எழுதவும் (உதா: Singur, Domjur)...",
    searchBtn: "தேடு",
    myFarmBtn: "என் வயல் (GPS)",
    tapHint: "வரைபடத்தில் எந்த வயலையும் தொட்டு மண் ஈரம் மற்றும் வானிலையைப் பார்க்கவும்",
    good: "சாகுபடிக்கு ஏற்றது (மண் மற்றும் வானிலை நன்று)",
    moderate: "மிதமான ஆபத்து (கண்காணிப்பு தேவை)",
    unsuitable: "ஆபத்தான நிலம் (அதிக ஈரம், வறட்சி அல்லது நோய் அபாயம்)",
    loading: "தேர்ந்தெடுத்த பகுதியின் மண் ஈரம் மற்றும் வானிலை தகவல்களைப் பெறுகிறது..."
  },
  en: {
    title: "Nearby Villages & Regional Field Suitability Map",
    searchPh: "Search nearby village or block (e.g., Singur, Tarakeswar)...",
    searchBtn: "Check Area",
    myFarmBtn: "My Farm GPS",
    tapHint: "Click anywhere on the satellite map to inspect that field's live soil & weather",
    good: "Suitable for Farming (Optimal Soil Moisture & Temp)",
    moderate: "Moderate Stress (Needs Irrigation / Monitoring)",
    unsuitable: "High Risk / Unsuitable (Waterlogged, Dry, or Blight Threshold)",
    loading: "Fetching live regional soil moisture & microclimate grid..."
  }
};

function evaluateZoneSuitability(temp, humidity, soilMoisture) {
  if (soilMoisture === null || soilMoisture === undefined) {
    return { status: "moderate", color: "#D97706", reason: "Partial telemetry" };
  }
  if (soilMoisture < 0.12) {
    return {
      status: "unsuitable",
      color: "#DC2626",
      reason: `Dry Soil Stress (${(soilMoisture * 100).toFixed(0)}% moisture)`
    };
  }
  if (soilMoisture > 0.45 || (humidity > 88 && temp >= 16 && temp <= 24)) {
    return {
      status: "unsuitable",
      color: "#DC2626",
      reason:
        soilMoisture > 0.45
          ? `Waterlogged Soil (${(soilMoisture * 100).toFixed(0)}% moisture)`
          : `High Fungal Blight Risk (${humidity}% Humidity, ${temp}°C)`
    };
  }
  if (soilMoisture >= 0.18 && soilMoisture <= 0.38 && temp >= 12 && temp <= 35) {
    return {
      status: "good",
      color: "#16A34A",
      reason: `Good for Farming (Moisture ${(soilMoisture * 100).toFixed(0)}%, ${temp}°C)`
    };
  }
  return {
    status: "moderate",
    color: "#D97706",
    reason: `Moderate Stress (Moisture ${(soilMoisture * 100).toFixed(0)}%, ${temp}°C)`
  };
}

export default function RealFarmMap({ language = "bn" }) {
  const t = MAP_TEXT[language] || MAP_TEXT.en;
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);

  const [myGps, setMyGps] = useState({ lat: 22.615, lng: 88.335 });
  const [inspectCenter, setInspectCenter] = useState({
    lat: 22.615,
    lng: 88.335,
    label: "Current Area"
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);

  // 1. Detect user's own GPS on mount
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setMyGps(coords);
          setInspectCenter({ ...coords, label: "My Farm (GPS)" });
        },
        () => {}
      );
    }
  }, []);

  // 2. Search any nearby village/block via free OpenStreetMap Nominatim Geocoder
  const handleSearchLocation = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery + ", India"
        )}&limit=1`
      );
      const data = await res.json();
      if (data && data.length > 0) {
        setInspectCenter({
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          label: data[0].display_name.split(",")[0]
        });
      }
    } catch {
      // Keep current view if offline
    } finally {
      setLoading(false);
    }
  };

  // 3. Fetch real 9-point nearby regional grid (~5 km spacing) from Open-Meteo
  useEffect(() => {
    let active = true;
    setLoading(true);

    const offsets = [-0.045, 0, 0.045]; // Covers ~10km x 10km nearby villages/fields
    const gridPoints = [];
    offsets.forEach((dLat) => {
      offsets.forEach((dLng) => {
        gridPoints.push({
          lat: Number((inspectCenter.lat + dLat).toFixed(4)),
          lng: Number((inspectCenter.lng + dLng).toFixed(4))
        });
      });
    });

    const lats = gridPoints.map((p) => p.lat).join(",");
    const lngs = gridPoints.map((p) => p.lng).join(",");

    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,soil_moisture_0_to_7cm`
    )
      .then((res) => res.json())
      .then((results) => {
        if (!active) return;
        const list = Array.isArray(results) ? results : [results];

        const evaluated = list.map((item, idx) => {
          const temp = item?.current?.temperature_2m ?? 25;
          const humidity = item?.current?.relative_humidity_2m ?? 65;
          const soilMoisture = item?.current?.soil_moisture_0_to_7cm ?? 0.25;
          const assessment = evaluateZoneSuitability(temp, humidity, soilMoisture);

          return {
            lat: gridPoints[idx].lat,
            lng: gridPoints[idx].lng,
            temp,
            humidity,
            soilMoisture,
            ...assessment
          };
        });

        setZones(evaluated);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [inspectCenter]);

  // 4. Render interactive Satellite + Street map with Click-to-Inspect anywhere
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
    }

    const map = L.map(mapContainerRef.current).setView(
      [inspectCenter.lat, inspectCenter.lng],
      11
    );
    mapInstanceRef.current = map;

    const satelliteLayer = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "&copy; Esri World Imagery" }
    );
    const streetLayer = L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      { attribution: "&copy; OpenStreetMap" }
    );

    satelliteLayer.addTo(map);
    L.control.layers({ "Satellite View": satelliteLayer, "Street Map": streetLayer }).addTo(map);

    // Click anywhere on the map to inspect that nearby field's soil & weather!
    map.on("click", (e) => {
      setInspectCenter({
        lat: Number(e.latlng.lat.toFixed(4)),
        lng: Number(e.latlng.lng.toFixed(4)),
        label: `Selected Field (${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)})`
      });
    });

    // Draw regional suitability zones
    zones.forEach((z) => {
      const bounds = [
        [z.lat - 0.021, z.lng - 0.021],
        [z.lat + 0.021, z.lng + 0.021]
      ];
      L.rectangle(bounds, {
        color: z.color,
        weight: 1.5,
        fillColor: z.color,
        fillOpacity: 0.26
      })
        .addTo(map)
        .bindPopup(
          `<div style="font-size:13px;">
            <b>${z.reason}</b><br/>
            Coords: ${z.lat}, ${z.lng}<br/>
            Temp: ${z.temp}°C | Humidity: ${z.humidity}%<br/>
            Topsoil Moisture: ${(z.soilMoisture * 100).toFixed(1)}%
          </div>`
        );
    });

    // Pin for currently inspected nearby location
    L.marker([inspectCenter.lat, inspectCenter.lng])
      .addTo(map)
      .bindPopup(`<b>Inspecting: ${inspectCenter.label}</b>`)
      .openPopup();

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [inspectCenter, zones]);

  return (
    <div className="rounded-2xl border border-stone-300 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-lg font-extrabold text-[#124E28]">{t.title}</h3>
          <p className="text-xs text-stone-600">{t.tapHint}</p>
        </div>

        <button
          type="button"
          onClick={() => setInspectCenter({ ...myGps, label: "My Farm (GPS)" })}
          className="min-h-[44px] rounded-xl bg-[#E8F5E9] border border-[#124E28] px-3 py-1.5 text-xs font-bold text-[#124E28] hover:bg-emerald-100 cursor-pointer"
        >
          📍 {t.myFarmBtn}
        </button>
      </div>

      {/* Nearby Village / Block Search Bar */}
      <form onSubmit={handleSearchLocation} className="mb-3 flex gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.searchPh}
          className="flex-1 min-h-[48px] rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-[#124E28] focus:outline-none"
        />
        <button
          type="submit"
          className="min-h-[48px] rounded-xl bg-[#124E28] px-4 py-2 text-sm font-bold text-white hover:bg-emerald-900 cursor-pointer"
        >
          {t.searchBtn}
        </button>
      </form>

      {loading && (
        <div className="mb-2 text-xs font-semibold text-amber-700 animate-pulse">
          {t.loading}
        </div>
      )}

      <div
        ref={mapContainerRef}
        style={{ height: "380px", width: "100%", borderRadius: "14px", zIndex: 1 }}
      />

      {/* Color Legend */}
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-bold">
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-emerald-900">
          <span className="h-3.5 w-3.5 rounded-sm bg-green-600 shrink-0" />
          <span>{t.good}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 p-2 text-amber-900">
          <span className="h-3.5 w-3.5 rounded-sm bg-amber-600 shrink-0" />
          <span>{t.moderate}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 p-2 text-red-900">
          <span className="h-3.5 w-3.5 rounded-sm bg-red-600 shrink-0" />
          <span>{t.unsuitable}</span>
        </div>
      </div>
    </div>
  );
}
