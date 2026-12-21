import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import appCa from './locales/ca/app.json';
import appDe from './locales/de/app.json';
import appEn from './locales/en/app.json';
import errorsCa from './synced/ca/errors.json';
import errorsDe from './synced/de/errors.json';
import errorsEn from './synced/en/errors.json';

export type SupportedLanguage = 'en' | 'de' | 'ca';

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['en', 'de', 'ca'];

export const LANGUAGE_LABELS: Readonly<Record<SupportedLanguage, string>> = {
  en: 'English',
  de: 'Deutsch',
  ca: 'Català',
};

export const CATALAN_MIN_API_VERSION = 38;

export function isSupportedLanguage(code: string | null | undefined): code is SupportedLanguage {
  return typeof code === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(code);
}

/**
 * Normalizes a BCP 47 tag (e.g. `ca-ES`, `de-AT`) to a supported app language,
 * falling back to English when unsupported.
 */
export function resolveSupportedLanguage(tag: string | null | undefined): SupportedLanguage {
  const primary = tag?.toLowerCase().split(/[-_]/)[0];
  return isSupportedLanguage(primary) ? primary : 'en';
}

export function detectDeviceLanguage(): SupportedLanguage {
  const locales = getLocales();
  for (const locale of locales) {
    const code = locale.languageCode?.toLowerCase();
    if (isSupportedLanguage(code)) return code;
  }
  return 'en';
}

export const resources = {
  en: {
    app: appEn,
    errors: errorsEn,
  },
  de: {
    app: appDe,
    errors: errorsDe,
  },
  ca: {
    app: appCa,
    errors: errorsCa,
  },
} as const;

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: detectDeviceLanguage(),
  fallbackLng: 'en',
  defaultNS: 'app',
  ns: ['app', 'errors'],
  interpolation: {
    escapeValue: false,
  },
  compatibilityJSON: 'v4',
  showSupportNotice: false,
});

export default i18n;
