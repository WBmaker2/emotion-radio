(function attachStorageHelpers(global) {
  const STORY_KEY = 'emotion-radio-stories-v2';
  const LEGACY_STORY_KEY = 'emotion-radio-stories-v1';
  const PIN_KEY = 'emotion-radio-teacher-pin-v1';

  function safeGet(key) {
    try {
      return global.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function safeSet(key, value) {
    try {
      global.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      return false;
    }
  }

  function safeRemove(key) {
    try {
      global.localStorage.removeItem(key);
    } catch (error) {
      // The UI will continue to work in memory when storage is unavailable.
    }
  }

  function normalizeStory(story) {
    return {
      id: story.id || createId(),
      alias: story.alias || story.name || '익명 친구',
      title: story.title || '마음 방송',
      emotionKey: story.emotionKey || 'joy',
      situation: story.situation || '',
      bodySignal: story.bodySignal || '',
      helpMessage: story.helpMessage || '',
      sentence: story.sentence || '',
      fallbackNote: story.fallbackNote || '',
      audioDataUrl: story.audioDataUrl || '',
      activityMode: story.activityMode || (story.audioDataUrl ? 'voice' : 'text'),
      status: story.status || 'approved',
      createdAt: story.createdAt || new Date().toISOString()
    };
  }

  function loadStories() {
    const raw = safeGet(STORY_KEY) || safeGet(LEGACY_STORY_KEY);
    if (!raw) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(normalizeStory) : [];
    } catch (error) {
      return [];
    }
  }

  function saveStories(stories) {
    return safeSet(STORY_KEY, JSON.stringify(stories));
  }

  function loadPinRecord() {
    const raw = safeGet(PIN_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw);
      return parsed && parsed.salt && parsed.hash ? parsed : null;
    } catch (error) {
      return null;
    }
  }

  function savePinRecord(record) {
    return safeSet(PIN_KEY, JSON.stringify(record));
  }

  function clearPinRecord() {
    safeRemove(PIN_KEY);
  }

  function createId() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }

    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function bytesToBase64(bytes) {
    let binary = '';
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return global.btoa(binary);
  }

  function createSalt() {
    const bytes = new Uint8Array(16);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      global.crypto.getRandomValues(bytes);
      return bytesToBase64(bytes);
    }

    return `${Date.now()}-${Math.random()}`;
  }

  function fallbackHash(value) {
    let hash = 2166136261;
    for (let index = 0; index < value.length; index += 1) {
      hash ^= value.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return String(hash >>> 0);
  }

  async function hashPin(pin, salt) {
    const value = `${salt}:${pin}`;
    if (global.crypto && global.crypto.subtle && global.TextEncoder) {
      const data = new TextEncoder().encode(value);
      const digest = await global.crypto.subtle.digest('SHA-256', data);
      return bytesToBase64(new Uint8Array(digest));
    }

    return fallbackHash(value);
  }

  async function createPinRecord(pin) {
    const salt = createSalt();
    const hash = await hashPin(pin, salt);
    return {
      algorithm: global.crypto && global.crypto.subtle ? 'SHA-256' : 'local-fallback-hash',
      salt,
      hash
    };
  }

  async function verifyPin(pin, record) {
    if (!record) {
      return false;
    }

    const candidate = await hashPin(pin, record.salt);
    return candidate === record.hash;
  }

  global.EmotionRadioStorage = {
    clearPinRecord,
    createId,
    createPinRecord,
    loadPinRecord,
    loadStories,
    savePinRecord,
    saveStories,
    verifyPin
  };
}(window));
