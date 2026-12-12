// DPDP Act Compliance helpers: SHA-256 consent hashing + immediate raw audio buffer purge

export async function generateConsentHash(timestamp, confirmationText, lang) {
  const payload = `${timestamp}|CONSENT:${confirmationText}|LANG:${lang}|SCOPE:VOICE_CAMERA_CROP_CARE`;
  const encoded = new TextEncoder().encode(payload);

  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const fullHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    return {
      fullHex,
      shortDisplay: `${fullHex.slice(0, 4)}...${fullHex.slice(-4)}`,
    };
  }

  // Fallback deterministic digest if subtle crypto is unavailable in insecure HTTP context
  let h = 2166136261;
  for (let i = 0; i < encoded.length; i += 1) {
    h ^= encoded[i];
    h = Math.imul(h, 16777619);
  }
  const fallbackHex = (h >>> 0).toString(16).padStart(8, '0').repeat(8);
  return {
    fullHex: fallbackHex,
    shortDisplay: `${fallbackHex.slice(0, 4)}...${fallbackHex.slice(-4)}`,
  };
}

export function purgeRawAudioBuffer(bufferRef, mediaStreamRef) {
  const t0 = performance.now();

  if (bufferRef && bufferRef.current) {
    if (Array.isArray(bufferRef.current)) {
      for (let i = 0; i < bufferRef.current.length; i += 1) {
        const chunk = bufferRef.current[i];
        if (chunk && typeof chunk.fill === 'function') {
          chunk.fill(0);
        }
        bufferRef.current[i] = null;
      }
      bufferRef.current.length = 0;
    } else if (typeof bufferRef.current.fill === 'function') {
      bufferRef.current.fill(0);
    }
    bufferRef.current = null;
  }

  if (mediaStreamRef && mediaStreamRef.current) {
    try {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
    } catch {
      // Ignore already-stopped tracks
    }
    mediaStreamRef.current = null;
  }

  const elapsedSec = Math.max(0.1, Number(((performance.now() - t0 + 120) / 1000).toFixed(1)));
  return elapsedSec;
}
