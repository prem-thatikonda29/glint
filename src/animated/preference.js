// "Use default cursor" switch for site visitors (PRD 8.4). Works for both sets:
// data-cursor="native" on <html> turns the Static CSS and the Animated cursor off.
//
//   applyNativePreference();            // as early as possible on page load
//   toggle.onchange = (e) => setNativePreference(e.target.checked);

const KEY = 'cursor-library:native';

export function getNativePreference() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false; // storage blocked: fall back to the custom cursor
  }
}

export function applyNativePreference(on = getNativePreference()) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  if (on) html.setAttribute('data-cursor', 'native');
  else if (html.getAttribute('data-cursor') === 'native') html.removeAttribute('data-cursor');
}

export function setNativePreference(on) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Not persisted, but still applied for this page view.
  }
  applyNativePreference(on);
}
