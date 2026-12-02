/**
 * Device capability adapters. Every feature is opt-in and safely stoppable.
 */

export function speak(text, options = {}) {
  if (!('speechSynthesis' in globalThis) || !text) return false;
  globalThis.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = options.lang || 'ja-JP';
  utterance.rate = options.rate || 1;
  globalThis.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking() {
  globalThis.speechSynthesis?.cancel();
}

export function vibrate(pattern = [80, 120, 80]) {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
    ? navigator.vibrate(pattern)
    : false;
}

export function stopVibration() {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(0);
}

export const INTERVENTION_STORAGE_KEY = 'life_pilot_intervention_v1';
export const DEFAULT_INTERVENTION_SETTINGS = {
  speech: true,
  vibration: true,
  shake: true,
  orientation: true,
  notifications: false
};

export function loadInterventionSettings(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(INTERVENTION_STORAGE_KEY) || '{}');
    return { ...DEFAULT_INTERVENTION_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_INTERVENTION_SETTINGS };
  }
}

export function saveInterventionSettings(settings, storage = globalThis.localStorage) {
  const next = { ...DEFAULT_INTERVENTION_SETTINGS, ...settings };
  try { storage?.setItem(INTERVENTION_STORAGE_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export async function requestSensorPermission() {
  const result = { motion: 'unsupported', orientation: 'unsupported' };
  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    try { result.motion = await DeviceMotionEvent.requestPermission(); } catch { result.motion = 'denied'; }
  } else if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) result.motion = 'granted';
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    try { result.orientation = await DeviceOrientationEvent.requestPermission(); } catch { result.orientation = 'denied'; }
  } else if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) result.orientation = 'granted';
  return result;
}

export async function requestNotificationPermission() {
  if (!('Notification' in globalThis)) return 'unsupported';
  if (Notification.permission === 'default') return Notification.requestPermission();
  return Notification.permission;
}

export function notifyUser(title, options = {}) {
  if (!('Notification' in globalThis) || Notification.permission !== 'granted') return false;
  new Notification(title, { body: options.body || '', icon: './icon.svg' });
  return true;
}

export function createOrientationDetector({ tolerance = 10, onChange } = {}) {
  let active = false;
  const handleOrientation = (event) => {
    const beta = Number(event.beta);
    const gamma = Number(event.gamma);
    const supported = Number.isFinite(beta) && Number.isFinite(gamma);
    const flat = supported && (Math.abs(beta) <= tolerance || Math.abs(Math.abs(beta) - 180) <= tolerance) && Math.abs(gamma) <= tolerance;
    onChange?.({ supported, flat, beta, gamma });
  };
  return {
    start() {
      if (active || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
      window.addEventListener('deviceorientation', handleOrientation);
      active = true;
      return true;
    },
    stop() {
      if (!active || typeof window === 'undefined') return;
      window.removeEventListener('deviceorientation', handleOrientation);
      active = false;
    },
    get active() { return active; }
  };
}

export function createShakeDetector({ threshold = 18, onShake } = {}) {
  let active = false;
  let last = 0;
  const handleMotion = (event) => {
    const acceleration = event.accelerationIncludingGravity || event.acceleration;
    if (!acceleration) return;
    const magnitude = Math.sqrt(
      (Number(acceleration.x) || 0) ** 2
      + (Number(acceleration.y) || 0) ** 2
      + (Number(acceleration.z) || 0) ** 2
    );
    const now = Date.now();
    if (magnitude >= threshold && now - last > 450) {
      last = now;
      onShake?.({ magnitude });
    }
  };
  return {
    start() {
      if (active || typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return false;
      window.addEventListener('devicemotion', handleMotion);
      active = true;
      return true;
    },
    stop() {
      if (!active || typeof window === 'undefined') return;
      window.removeEventListener('devicemotion', handleMotion);
      active = false;
    },
    get active() { return active; }
  };
}
