// src/services/fasalvaniStore.js

const ACTIVE_FARMER_KEY = "fasalvani_active_farmer";
const REGISTERED_FARMERS_KEY = "fasalvani_registered_farmers";
const KVK_QUEUE_KEY = "fasalvani_kvk_tickets";

// --- 1. FIRST-TIME SIGN-UP & ONE-TAP RETURNING LOGIN ---
export function getRegisteredFarmers() {
  const raw = localStorage.getItem(REGISTERED_FARMERS_KEY);
  return raw ? JSON.parse(raw) : [];
}

export function getActiveFarmer() {
  const raw = localStorage.getItem(ACTIVE_FARMER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function registerFarmerOnce({ name, phone, village = "", language = "bn" }) {
  const cleanPhone = phone.replace(/\D/g, "");
  const farmerId = cleanPhone
    ? `farmer_${cleanPhone}`
    : `farmer_${Date.now().toString().slice(-6)}`;

  const payload = `${farmerId}|DPDP_CONSENT_GRANTED|${new Date().toISOString()}`;
  const hashBuffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(payload)
  );
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  const newProfile = {
    farmerId,
    name: name.trim() || (language === "bn" ? "কৃষক বন্ধু" : "Kisan"),
    phone: cleanPhone || "Offline ID",
    village: village.trim() || "Local Village",
    consentHash: `sha256:${hashHex.slice(0, 16)}`,
    createdAt: new Date().toLocaleDateString()
  };

  // Save to permanent registered list on this device (avoid duplicates by phone/farmerId)
  const existing = getRegisteredFarmers().filter((f) => f.farmerId !== farmerId);
  localStorage.setItem(
    REGISTERED_FARMERS_KEY,
    JSON.stringify([newProfile, ...existing])
  );

  // Set as currently logged-in farmer
  localStorage.setItem(ACTIVE_FARMER_KEY, JSON.stringify(newProfile));
  return newProfile;
}

export function loginExistingFarmer(farmerProfile) {
  localStorage.setItem(ACTIVE_FARMER_KEY, JSON.stringify(farmerProfile));
  return farmerProfile;
}

export async function loginFarmer({ phone = "", name = "", village = "", language = "bn" }) {
  return registerFarmerOnce({ name, phone, village, language });
}

export function logoutFarmer() {
  localStorage.removeItem(ACTIVE_FARMER_KEY);
}

// --- 2. INDIVIDUAL FARMER LOGBOOK (ISOLATED PER FARMER) ---
export function getFarmerLogbook(farmerId) {
  if (!farmerId) return [];
  const raw = localStorage.getItem(`fasalvani_logs_${farmerId}`);
  return raw ? JSON.parse(raw) : [];
}

// --- 3. SUBMIT PROBLEM -> UPDATES BOTH LOGBOOK & KVK OFFICER DESK ---
export function submitFarmerProblem(farmer, problemData) {
  const ticketId = `FV-${Date.now().toString().slice(-4)}`;
  const timestamp = new Date().toLocaleString();
  const needsOfficer =
    (problemData.confidence ?? 100) < 70 ||
    Boolean(problemData.requires_kvk_approval) ||
    Boolean(problemData.escalateToOfficer);

  const record = {
    ticketId,
    farmerId: farmer.farmerId,
    farmerName: farmer.name,
    farmerPhone: farmer.phone,
    consentHash: farmer.consentHash,
    timestamp,
    cropName: problemData.crop_name || "Crop",
    diseaseName: problemData.disease_name || "Symptom Query",
    confidence: problemData.confidence ?? 85,
    spokenSymptom: problemData.spokenSymptom || "",
    previewUrl: problemData.previewUrl || "",
    aiExplanation: problemData.simple_explanation || "",
    actionSteps: problemData.action_steps || [],
    status: needsOfficer ? "Under KVK Review" : "AI Verified",
    needsOfficer,
    officerReply: null,
    approvedDosage: null
  };

  // A. Save to THIS individual farmer's private logbook
  const currentLogs = getFarmerLogbook(farmer.farmerId);
  localStorage.setItem(
    `fasalvani_logs_${farmer.farmerId}`,
    JSON.stringify([record, ...currentLogs])
  );

  // B. Push to KVK Officer Desk queue so the officer sees real farmer problems
  const currentQueue = getKvkTickets();
  localStorage.setItem(KVK_QUEUE_KEY, JSON.stringify([record, ...currentQueue]));

  return record;
}

// --- 4. KVK OFFICER DESK ACTIONS (SYNC BACK TO FARMER LOGBOOK) ---
export function getKvkTickets() {
  const raw = localStorage.getItem(KVK_QUEUE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export function resolveKvkTicket(ticketId, { approvedDosage, officerReply }) {
  const queue = getKvkTickets();
  let targetFarmerId = null;

  const updatedQueue = queue.map((item) => {
    if (item.ticketId === ticketId) {
      targetFarmerId = item.farmerId;
      return {
        ...item,
        status: "KVK Approved",
        needsOfficer: false,
        approvedDosage,
        officerReply,
        resolvedAt: new Date().toLocaleString()
      };
    }
    return item;
  });

  localStorage.setItem(KVK_QUEUE_KEY, JSON.stringify(updatedQueue));

  // Mirror officer's approval & voice/text reply back into that specific farmer's logbook
  if (targetFarmerId) {
    const farmerLogs = getFarmerLogbook(targetFarmerId);
    const updatedLogs = farmerLogs.map((log) =>
      log.ticketId === ticketId
        ? {
            ...log,
            status: "KVK Approved",
            needsOfficer: false,
            approvedDosage,
            officerReply
          }
        : log
    );
    localStorage.setItem(
      `fasalvani_logs_${targetFarmerId}`,
      JSON.stringify(updatedLogs)
    );
  }

  return updatedQueue;
}
