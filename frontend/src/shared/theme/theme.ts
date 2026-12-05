import { useSyncExternalStore } from 'react';

type Theme = 'light' | 'dark';
const key = 'nexus.theme';
const event = 'nexus:theme-changed';
let preference: Theme | null = null;

function readPreference(): Theme | null {
  try {
    const value = localStorage.getItem(key);
    return value === 'dark' || value === 'light' ? value : null;
  } catch { return null; }
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.bsTheme = theme;
  window.dispatchEvent(new Event(event));
}

export function initializeTheme() {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  preference = readPreference();
  apply(preference ?? (system.matches ? 'dark' : 'light'));
  system.addEventListener('change', () => {
    if (!preference) apply(system.matches ? 'dark' : 'light');
  });
  window.addEventListener('storage', change => {
    if (change.key !== key && change.key !== null) return;
    preference = readPreference();
    apply(preference ?? (system.matches ? 'dark' : 'light'));
  });
}

function setDark(dark: boolean) {
  preference = dark ? 'dark' : 'light';
  try { localStorage.setItem(key, preference); } catch { /* Keep the choice for this visit. */ }
  apply(preference);
}

function subscribe(listener: () => void) {
  window.addEventListener(event, listener);
  return () => window.removeEventListener(event, listener);
}

export function useTheme() {
  const dark = useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'dark', () => false);
  return { dark, setDark };
}
