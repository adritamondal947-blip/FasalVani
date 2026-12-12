// src/services/logbookStorage.js

const ACTIVE_FARMER_KEY = "fasalvani_active_farmer";

export function getActiveFarmer() {
    const saved = localStorage.getItem(ACTIVE_FARMER_KEY);
    if (saved) return JSON.parse(saved);

    // Default single farmer profile (no fake multi-farmer list)
    const defaultProfile = {
        farmerId: "farmer_self_01",
        name: "আমার খাতা (My Farm)",
        village: "Local Block"
    };
    localStorage.setItem(ACTIVE_FARMER_KEY, JSON.stringify(defaultProfile));
    return defaultProfile;
}

export function setActiveFarmer(profile) {
    localStorage.setItem(ACTIVE_FARMER_KEY, JSON.stringify(profile));
}

export function getFarmerLogs(farmerId) {
    const raw = localStorage.getItem(`fasalvani_logs_${farmerId}`);
    return raw ? JSON.parse(raw) : [];
}

export function addFarmerLog(farmerId, entry) {
    const existing = getFarmerLogs(farmerId);
    const newEntry = {
        id: `FV-${Date.now().toString().slice(-4)}`,
        farmerId,
        timestamp: new Date().toLocaleString(),
        ...entry
    };
    const updated = [newEntry, ...existing];
    localStorage.setItem(`fasalvani_logs_${farmerId}`, JSON.stringify(updated));
    return updated;
}

export function clearFarmerLogs(farmerId) {
    localStorage.removeItem(`fasalvani_logs_${farmerId}`);
}