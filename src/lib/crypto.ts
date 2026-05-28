const ENC_PREFIX = 'ENC:';
const STORAGE_SALT_KEY = 'smarttrip_crypto_salt';
const ITERATIONS = 100000;
const KEY_LENGTH = 256;

const SENSITIVE_KEYS = new Set([
  'llm_api_key',
  'amap_key',
  'weather_api_key',
]);

async function getOrCreateSalt(): Promise<Uint8Array> {
  const existing = localStorage.getItem(STORAGE_SALT_KEY);
  if (existing) {
    const decoded = base64ToArray(existing);
    if (decoded) return decoded;
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(STORAGE_SALT_KEY, arrayToBase64(salt));
  return salt;
}

async function deriveKey(salt: Uint8Array): Promise<CryptoKey> {
  const seedMaterial = new TextEncoder().encode(
    'smarttrip-secure-storage-v1'
  );

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    seedMaterial,
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptValue(plaintext: string): Promise<string> {
  try {
    const salt = await getOrCreateSalt();
    const key = await deriveKey(salt);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);

    const ciphertext = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      encoded
    );

    const parts = [
      ENC_PREFIX,
      arrayToBase64(salt),
      arrayToBase64(iv),
      arrayToBase64(new Uint8Array(ciphertext)),
    ];
    return parts.join(':');
  } catch (e) {
    console.error('[Crypto] Encryption failed:', e);
    return plaintext;
  }
}

async function decryptValue(encrypted: string): Promise<string | null> {
  if (!encrypted.startsWith(ENC_PREFIX)) {
    return null;
  }

  try {
    const parts = encrypted.slice(ENC_PREFIX.length).split(':');
    if (parts.length !== 3) {
      console.warn('[Crypto] Invalid encrypted format');
      return null;
    }

    const salt = base64ToArray(parts[0]);
    const iv = base64ToArray(parts[1]);
    const ciphertext = base64ToArray(parts[2]);

    if (!salt || !iv || !ciphertext) {
      console.warn('[Crypto] Failed to decode encrypted parts');
      return null;
    }

    const key = await deriveKey(salt);

    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      ciphertext
    );

    return new TextDecoder().decode(plaintext);
  } catch (e) {
    console.error('[Crypto] Decryption failed:', e);
    return null;
  }
}

function arrayToBase64(array: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < array.length; i++) {
    binary += String.fromCharCode(array[i]);
  }
  return btoa(binary);
}

function base64ToArray(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64);
    const array = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      array[i] = binary.charCodeAt(i);
    }
    return array;
  } catch {
    return null;
  }
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEYS.has(key);
}

export async function secureStore(value: string): Promise<string> {
  if (!value) return value;
  return encryptValue(value);
}

export async function secureRetrieve(stored: string): Promise<string> {
  if (!stored) return stored;

  if (stored.startsWith(ENC_PREFIX)) {
    const decrypted = await decryptValue(stored);
    if (decrypted !== null) return decrypted;
    console.warn('[Crypto] Failed to decrypt, treating as plaintext');
  }

  return stored;
}
