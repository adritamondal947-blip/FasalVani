// IndexedDB offline-first store for FasalVani
// Stores: leaf scans, voice transcripts, DPDP consent hashes, and multi-farmer tickets.

const DB_NAME = 'fasalvani_offline_db';
const DB_VERSION = 1;

const INITIAL_TICKETS = [];

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('scans')) {
        db.createObjectStore('scans', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('transcripts')) {
        db.createObjectStore('transcripts', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('consents')) {
        db.createObjectStore('consents', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('tickets')) {
        db.createObjectStore('tickets', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function putRecord(storeName, record) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(record);
      tx.oncomplete = () => resolve(record);
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    return record;
  }
}

async function getAllRecords(storeName) {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveLeafScan(scan) {
  const record = {
    id: scan.id || `scan-${Date.now()}`,
    createdAt: new Date().toISOString(),
    ...scan,
  };
  return putRecord('scans', record);
}

export async function getLeafScans() {
  return getAllRecords('scans');
}

export async function saveVoiceTranscript(entry) {
  const record = {
    id: entry.id || `voice-${Date.now()}`,
    createdAt: new Date().toISOString(),
    ...entry,
  };
  return putRecord('transcripts', record);
}

export async function getVoiceTranscripts() {
  return getAllRecords('transcripts');
}

export async function saveConsentHash(consent) {
  const record = {
    id: consent.id || `consent-${Date.now()}`,
    ...consent,
  };
  return putRecord('consents', record);
}

export async function getConsentHashes() {
  const list = await getAllRecords('consents');
  return list.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
}

export async function seedAndGetTickets() {
  const existing = await getAllRecords('tickets');
  if (existing.length > 0) {
    return existing.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }
  for (const item of INITIAL_TICKETS) {
    await putRecord('tickets', item);
  }
  return INITIAL_TICKETS;
}

export async function addFarmerTicket(ticket) {
  const record = {
    id: ticket.id || `t-${Date.now()}`,
    code: ticket.code || `#${Math.floor(814 + (Date.now() % 180))}`,
    createdAt: new Date().toISOString(),
    status: ticket.status || 'offline',
    ...ticket,
  };
  await putRecord('tickets', record);
  return record;
}

export async function syncPendingTicketsToOfficer() {
  const all = await seedAndGetTickets();
  const pending = all.filter((t) => t.status === 'offline');
  if (pending.length === 0) return { syncedCount: 0, tickets: all };

  const updated = [];
  for (const item of all) {
    if (item.status === 'offline') {
      const next = {
        ...item,
        status: 'review',
        syncedAt: new Date().toISOString(),
      };
      await putRecord('tickets', next);
      updated.push(next);
    } else {
      updated.push(item);
    }
  }
  return {
    syncedCount: pending.length,
    tickets: updated.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
  };
}

export async function clearAllOfflineData() {
  try {
    const db = await openDB();
    const stores = ['scans', 'transcripts', 'consents', 'tickets'];
    await new Promise((resolve, reject) => {
      const tx = db.transaction(stores, 'readwrite');
      stores.forEach((s) => tx.objectStore(s).clear());
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB clear errors
  }
}
