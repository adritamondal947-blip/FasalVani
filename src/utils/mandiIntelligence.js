// Agmarknet-structured commodity datasets (Potato, Rice, Wheat, Tomato)
// Net Take-Home Profit = (Mandi Rate * Quintals) - (Distance km * Tractor/Tempo Rate)

export const VEHICLE_RATES = {
  tractor: 64, // ₹64 per km
  tempo: 48,   // ₹48 per km
};

// Structured similarly to data.gov.in / Agmarknet commodity records
export const AGMARKNET_COMMODITIES = {
  potato: {
    commodityCode: 'POT-AGMK',
    trend3DayPct: 6, // +6% expected rise -> wait 2 days
    trendAction: 'wait',
    mandis: [
      { key: 'azadpur', distanceKm: 22, minPrice: 1740, maxPrice: 1890, modalPrice: 1820 },
      { key: 'local', distanceKm: 5, minPrice: 1540, maxPrice: 1650, modalPrice: 1600 },
      { key: 'district', distanceKm: 38, minPrice: 1810, maxPrice: 1940, modalPrice: 1890 },
    ],
  },
  rice: {
    commodityCode: 'RIC-AGMK',
    trend3DayPct: 4, // +4% expected rise -> wait 2 days
    trendAction: 'wait',
    mandis: [
      { key: 'azadpur', distanceKm: 22, minPrice: 2380, maxPrice: 2520, modalPrice: 2450 },
      { key: 'local', distanceKm: 5, minPrice: 2100, maxPrice: 2240, modalPrice: 2180 },
      { key: 'district', distanceKm: 38, minPrice: 2440, maxPrice: 2590, modalPrice: 2510 },
    ],
  },
  wheat: {
    commodityCode: 'WHT-AGMK',
    trend3DayPct: 3, // +3% steady rise -> hold 1-2 days
    trendAction: 'wait',
    mandis: [
      { key: 'azadpur', distanceKm: 22, minPrice: 2460, maxPrice: 2620, modalPrice: 2540 },
      { key: 'local', distanceKm: 5, minPrice: 2310, maxPrice: 2420, modalPrice: 2360 },
      { key: 'district', distanceKm: 38, minPrice: 2510, maxPrice: 2660, modalPrice: 2590 },
    ],
  },
  tomato: {
    commodityCode: 'TOM-AGMK',
    trend3DayPct: -4, // -4% perishable dip -> sell today!
    trendAction: 'sell_now',
    mandis: [
      { key: 'azadpur', distanceKm: 22, minPrice: 1950, maxPrice: 2210, modalPrice: 2100 },
      { key: 'local', distanceKm: 5, minPrice: 1740, maxPrice: 1900, modalPrice: 1820 },
      { key: 'district', distanceKm: 38, minPrice: 1980, maxPrice: 2250, modalPrice: 2140 },
    ],
  },
};

export function calculateMandiArbitrage({ cropKey = 'potato', quintals = 20, vehicleType = 'tractor' }) {
  const commodity = AGMARKNET_COMMODITIES[cropKey] || AGMARKNET_COMMODITIES.potato;
  const perKmRate = VEHICLE_RATES[vehicleType] || VEHICLE_RATES.tractor;

  const computed = commodity.mandis.map((m) => {
    const grossRevenue = m.modalPrice * quintals;
    const transportCost = m.distanceKm * perKmRate;
    const netProfit = grossRevenue - transportCost;
    return {
      ...m,
      perKmRate,
      grossRevenue,
      transportCost,
      netProfit,
    };
  });

  const sortedByNet = [...computed].sort((a, b) => b.netProfit - a.netProfit);
  const bestMandi = sortedByNet[0];
  const localMandi = computed.find((m) => m.key === 'local') || sortedByNet[sortedByNet.length - 1];
  const extraProfitOverLocal = bestMandi.netProfit - localMandi.netProfit;

  const orderedMandis = [
    bestMandi,
    ...computed.filter((m) => m.key !== bestMandi.key),
  ];

  return {
    commodity,
    perKmRate,
    bestMandi,
    extraProfitOverLocal,
    orderedMandis,
  };
}
