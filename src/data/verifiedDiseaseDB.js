import knowledgeBase from './diseaseKnowledgeBase.json';

export const VERIFIED_DISEASE_DB = knowledgeBase;

export function findVerifiedDisease(cropName = '', diseaseName = '') {
  const c = cropName.toLowerCase();
  const d = diseaseName.toLowerCase();

  const exact = knowledgeBase.diseases.find((item) =>
    Object.values(item.localized).some((loc) => {
      const dn = loc.diseaseName.toLowerCase();
      return d.includes(dn) || dn.includes(d);
    })
  );
  if (exact) return exact;

  const isTomato =
    c.includes('tomato') ||
    c.includes('টমেটো') ||
    c.includes('टमाटर') ||
    c.includes('टोमॅटो') ||
    c.includes('టమాటా') ||
    c.includes('தக்காளி');

  if (isTomato) {
    if (d.includes('borer') || d.includes('hole') || d.includes('ছিদ্র') || d.includes('छेद') || d.includes('पोखर') || d.includes('తొలుచు') || d.includes('துளை')) {
      return knowledgeBase.diseases.find((item) => item.id === 'tomato_fruit_borer') || null;
    }
    if (d.includes('blossom') || d.includes('calcium') || d.includes('নিচে কালো') || d.includes('कैल्शियम') || d.includes('अడుగు') || d.includes('சுண்ணாம்பு')) {
      return knowledgeBase.diseases.find((item) => item.id === 'tomato_blossom_end_rot') || null;
    }
    if (d.includes('anthracnose') || d.includes('অ্যানথ্রাকনোজ') || d.includes('एंथ्रेक्नोज') || d.includes('अँथ्रॅकनोज') || d.includes('ఆంత్రాక్నోజ్') || d.includes('ஆந்த்ராக்னோஸ்')) {
      return knowledgeBase.diseases.find((item) => item.id === 'tomato_anthracnose') || null;
    }
    if (d.includes('blight') || d.includes('ধসা') || d.includes('झुलसा') || d.includes('करपा') || d.includes('బ్లైట్') || d.includes('கருகல்')) {
      return knowledgeBase.diseases.find((item) => item.id === 'tomato_fruit_late_blight') || null;
    }
    return knowledgeBase.diseases.find((item) => item.id === 'tomato_leaf_curl') || null;
  }

  const isRice =
    c.includes('rice') ||
    c.includes('paddy') ||
    c.includes('ধান') ||
    c.includes('धान') ||
    c.includes('भात') ||
    c.includes('వరి') ||
    c.includes('நெல்');

  if (isRice) {
    if (d.includes('brown') || d.includes('বাদামি') || d.includes('भूर') || d.includes('तपकिरी') || d.includes('గోధుమ') || d.includes('பழுப்பு')) {
      return knowledgeBase.diseases.find((item) => item.id === 'rice_brown_spot') || null;
    }
    if (d.includes('bacterial') || d.includes('blight') || d.includes('ঝলসা') || d.includes('झुलसा') || d.includes('ఎండు') || d.includes('கருகல்')) {
      return knowledgeBase.diseases.find((item) => item.id === 'rice_bacterial_blight') || null;
    }
    return knowledgeBase.diseases.find((item) => item.id === 'rice_blast') || null;
  }

  return (
    knowledgeBase.diseases.find((item) =>
      Object.values(item.localized).some((loc) => c.includes(loc.cropName.toLowerCase()))
    ) || null
  );
}
