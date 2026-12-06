import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import appDe from './locales/de/app.json';
import appEn from './locales/en/app.json';
import errorsDe from './synced/de/errors.json';
import errorsEn from './synced/en/errors.json';

export type SupportedLanguage = 'en' | 'de';

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = ['en', 'de'];

export function detectDeviceLanguage(): SupportedLanguage {
  const locales = getLocales();
  for (const locale of locales) {
    const code = locale.languageCode?.toLowerCase();
    if (code === 'de') return 'de';
    if (code === 'en') return 'en';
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
