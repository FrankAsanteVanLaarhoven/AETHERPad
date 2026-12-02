export type ColorSchemePref = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'color-scheme';
const FONT_KEY = 'aetherpad-readable-font';

export function getStoredColorScheme(): ColorSchemePref {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // Storage blocked
  }
  return 'system';
}

export function getEffectiveColorScheme(): 'light' | 'dark' {
  const stored = getStoredColorScheme();
  if (stored !== 'system') return stored;
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function setColorSchemePreference(pref: ColorSchemePref): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (pref === 'system') {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    if (meta) meta.content = 'light dark';
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, pref);
  } catch {
    // Ignore
  }
  if (meta) meta.content = pref;
}

/**
 * Two-state quick toggle per Modern Web Guidance dark-mode-toggle:
 * switches to the opposite of the currently rendered scheme, clearing storage
 * when returning to the system preference rather than invisibly pinning it.
 */
export function toggleQuickColorScheme(): ColorSchemePref {
  const currentRendered = getEffectiveColorScheme();
  const target: 'light' | 'dark' = currentRendered === 'dark' ? 'light' : 'dark';
  const systemScheme: 'light' | 'dark' =
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  const next: ColorSchemePref = target === systemScheme ? 'system' : target;
  setColorSchemePreference(next);
  return next;
}

export function getReadableFontEnabled(): boolean {
  try {
    return localStorage.getItem(FONT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setReadableFontEnabled(enabled: boolean): void {
  document.documentElement.dataset.readableFont = enabled ? 'true' : 'false';
  try {
    localStorage.setItem(FONT_KEY, String(enabled));
  } catch {
    // Ignore
  }
}
