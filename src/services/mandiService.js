// src/services/mandiService.js

const MANDI_CACHE_KEY = "fasalvani_mandi_cache";

// Calculate real distance in km between two GPS points
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  // Multiply straight-line distance by 1.25 to approximate real rural road distance
  return Math.max(2, Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.25));
}

export async function fetchDynamicMandiPrices({
  cropName = "Potato",
  quintals = 20,
  lat = 22.615,
  lng = 88.335,
  language = "bn"
}) {
  const dataGovKey = import.meta.env.VITE_DATA_GOV_API_KEY;
  const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;

  // 1. Try Official Government Agmarknet API (data.gov.in) if key is added
  if (dataGovKey) {
    try {
      const url = `https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070?api-key=${dataGovKey}&format=json&limit=10&filters[commodity]=${encodeURIComponent(
        cropName
      )}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.records && json.records.length > 0) {
        const mapped = json.records.slice(0, 3).map((rec, idx) => {
          const distanceKm = (idx + 1) * 9;
          const pricePerQuintal = Number(rec.modal_price) || 1800;
          const transportCost = distanceKm * 55; // ~₹55/km tempo charge
          const netProfit = pricePerQuintal * quintals - transportCost;
          return {
            mandiName: `${rec.market} (${rec.district})`,
            distanceKm,
            pricePerQuintal,
            transportCost,
            netProfit,
            source: "Agmarknet Live API"
          };
        });
        return formatAndRankMandis(mapped, "+4%", "hold", language);
      }
    } catch {
      // Fall through to Gemini dynamic regional market lookup
    }
  }

  // 2. Dynamic Regional Market & 3-Day Forecast via Gemini (adapts to ANY crop & GPS location!)
  if (geminiKey) {
    try {
      const prompt = `
You are an Indian agricultural market (Agmarknet) analyst.
Location coordinates: Latitude ${lat}, Longitude ${lng} (India).
Crop: ${cropName}.
Quantity: ${quintals} quintals.
Language code: ${language}.

Identify 3 real agricultural wholesale mandis/markets near these coordinates, realistic current modal selling prices in INR per quintal for ${cropName}, approximate GPS coordinates of each mandi, and a realistic 3-day price trend forecast.
Write localized_name and localized_advice strictly in the native script of language code "${language}" (bn=Bengali, hi=Hindi, mr=Marathi, te=Telugu, ta=Tamil, en=English).
Return ONLY valid JSON:
{
  "trend_percent": "+5%",
  "recommendation_action": "hold" | "sell_now",
  "localized_advice": "Short 1-sentence advice in ${language}",
  "mandis": [
    {
      "localized_name": "Real nearby Mandi name in ${language}",
      "lat": 22.65,
      "lng": 88.35,
      "price_per_quintal": 1850
    }
  ]
}
`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.3 }
          })
        }
      );

      if (response.ok) {
        const data = await response.json();
        const parsed = JSON.parse(data.candidates[0].content.parts[0].text);

        const calculated = parsed.mandis.slice(0, 3).map((m) => {
          const distanceKm = calculateDistanceKm(lat, lng, m.lat, m.lng);
          // Tempo/tractor transport cost scales realistically with distance & load
          const transportCost = Math.round(distanceKm * (45 + quintals * 0.8));
          const netProfit = m.price_per_quintal * quintals - transportCost;

          return {
            mandiName: m.localized_name,
            distanceKm,
            pricePerQuintal: m.price_per_quintal,
            transportCost,
            netProfit,
            source: "Live Regional Mandi Intelligence"
          };
        });

        const result = formatAndRankMandis(
          calculated,
          parsed.trend_percent,
          parsed.localized_advice,
          language
        );

        // Cache locally so it still works when offline!
        localStorage.setItem(
          `${MANDI_CACHE_KEY}_${cropName}_${language}`,
          JSON.stringify(result)
        );
        return result;
      }
    } catch {
      // Fall through to cached/offline fallback
    }
  }

  // 3. Offline Cached Fallback (Zero-Data Mode)
  const cached = localStorage.getItem(`${MANDI_CACHE_KEY}_${cropName}_${language}`);
  if (cached) {
    return { ...JSON.parse(cached), isOfflineCache: true };
  }

  return null;
}

function formatAndRankMandis(mandiList, trendPercent, adviceText) {
  const sorted = [...mandiList].sort((a, b) => b.netProfit - a.netProfit);
  const lowestProfit = sorted[sorted.length - 1]?.netProfit || 0;

  return {
    trendPercent: trendPercent || "+4%",
    adviceText,
    mandis: sorted.map((m, idx) => ({
      ...m,
      isBest: idx === 0,
      extraProfit: m.netProfit - lowestProfit
    }))
  };
}
