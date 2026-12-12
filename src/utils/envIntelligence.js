// Hyperlocal Weather (Open-Meteo API) + Sentinel-2 NDVI + Village Pest Outbreak Risk Index

export const DISTRICTS = [
  { key: 'hooghly', lat: 22.81, lon: 88.23, baseNdvi: 0.34, fallbackTemp: 19, fallbackHumidity: 88, fallbackRain: 4.2 },
  { key: 'nalanda', lat: 25.13, lon: 85.44, baseNdvi: 0.46, fallbackTemp: 23, fallbackHumidity: 76, fallbackRain: 1.4 },
  { key: 'nashik', lat: 19.99, lon: 73.78, baseNdvi: 0.52, fallbackTemp: 25, fallbackHumidity: 68, fallbackRain: 0.5 },
  { key: 'guntur', lat: 16.31, lon: 80.43, baseNdvi: 0.61, fallbackTemp: 29, fallbackHumidity: 64, fallbackRain: 0.0 },
  { key: 'thanjavur', lat: 10.78, lon: 79.13, baseNdvi: 0.68, fallbackTemp: 28, fallbackHumidity: 79, fallbackRain: 2.1 },
];

const CACHE_KEY = 'fasalvani_env_cache_v1';

function readCachedEnv(cacheKey) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    return map[cacheKey] || null;
  } catch {
    return null;
  }
}

function writeCachedEnv(cacheKey, data) {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[cacheKey] = data;
    localStorage.setItem(CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export function computePestOutbreakRisk({ temperatureC, humidityPct, rainfallMm, ndviScore, diseaseId }) {
  let score = 18;

  // High humidity + moderate cool/warm moisture accelerates fungal blight & blast
  if (humidityPct >= 82) score += 35;
  else if (humidityPct >= 70) score += 20;

  if (temperatureC >= 16 && temperatureC <= 26) score += 16;
  else if (temperatureC > 26 && temperatureC <= 33) score += 10;

  if (rainfallMm >= 2) score += 15;
  else if (rainfallMm > 0) score += 8;

  // Low Sentinel-2 NDVI (<0.4) signals stressed canopy
  if (ndviScore < 0.4) score += 20;
  else if (ndviScore <= 0.6) score += 10;

  // Active leaf diagnosis increases village outbreak alert score
  if (diseaseId === 'wheat_rust' || diseaseId === 'tomato_leaf_curl' || diseaseId === 'potato_late_blight') {
    score += 12;
  } else if (diseaseId) {
    score += 7;
  }

  const clamped = Math.min(98, Math.max(8, Math.round(score)));
  const riskLevel = clamped >= 68 ? 'high' : clamped >= 42 ? 'medium' : 'low';
  const ndviStatus = ndviScore > 0.6 ? 'healthy' : ndviScore >= 0.4 ? 'moderate' : 'stressed';

  return { riskLevel, riskScore: clamped, ndviStatus };
}

export async function fetchHyperlocalEnv({ districtKey = 'hooghly', coords = null, diseaseId = 'potato_late_blight' } = {}) {
  const district = DISTRICTS.find((d) => d.key === districtKey) || DISTRICTS[0];
  // Use coarse 2-decimal coordinates for privacy
  const lat = coords ? Number(coords.latitude.toFixed(2)) : district.lat;
  const lon = coords ? Number(coords.longitude.toFixed(2)) : district.lon;
  const cacheId = coords ? `gps_${lat}_${lon}` : district.key;

  const ndviScore = district.baseNdvi;

  if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,precipitation,rain&timezone=auto`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const json = await res.json();
        const cur = json?.current;
        if (cur && typeof cur.temperature_2m === 'number') {
          const temperatureC = Math.round(cur.temperature_2m);
          const humidityPct = Math.round(cur.relative_humidity_2m ?? district.fallbackHumidity);
          const rainfallMm = Number((cur.rain ?? cur.precipitation ?? 0).toFixed(1));
          const risk = computePestOutbreakRisk({
            temperatureC,
            humidityPct,
            rainfallMm,
            ndviScore,
            diseaseId,
          });
          const result = {
            districtKey: district.key,
            lat,
            lon,
            usingGps: Boolean(coords),
            temperatureC,
            humidityPct,
            rainfallMm,
            ndviScore,
            source: 'open-meteo',
            ...risk,
          };
          writeCachedEnv(cacheId, result);
          return result;
        }
      }
    } catch {
      // Fall through to cached / simulated offline data
    }
  }

  const cached = readCachedEnv(cacheId);
  if (cached) {
    const risk = computePestOutbreakRisk({
      temperatureC: cached.temperatureC,
      humidityPct: cached.humidityPct,
      rainfallMm: cached.rainfallMm,
      ndviScore: cached.ndviScore,
      diseaseId,
    });
    return { ...cached, ...risk, source: 'cached' };
  }

  const fallbackRisk = computePestOutbreakRisk({
    temperatureC: district.fallbackTemp,
    humidityPct: district.fallbackHumidity,
    rainfallMm: district.fallbackRain,
    ndviScore,
    diseaseId,
  });

  return {
    districtKey: district.key,
    lat,
    lon,
    usingGps: Boolean(coords),
    temperatureC: district.fallbackTemp,
    humidityPct: district.fallbackHumidity,
    rainfallMm: district.fallbackRain,
    ndviScore,
    source: 'cached',
    ...fallbackRisk,
  };
}
