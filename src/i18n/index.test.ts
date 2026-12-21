import * as Localization from 'expo-localization';

import i18n, {
  detectDeviceLanguage,
  isSupportedLanguage,
  LANGUAGE_LABELS,
  resolveSupportedLanguage,
  SUPPORTED_LANGUAGES,
} from './index';

describe('i18n', () => {
  afterEach(async () => {
    jest.restoreAllMocks();
    await i18n.changeLanguage('en');
  });

  it('registers English, German, and Catalan', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(['en', 'de', 'ca']);
    expect(LANGUAGE_LABELS).toEqual({
      en: 'English',
      de: 'Deutsch',
      ca: 'Català',
    });
  });

  it('validates supported languages', () => {
    expect(isSupportedLanguage('en')).toBe(true);
    expect(isSupportedLanguage('de')).toBe(true);
    expect(isSupportedLanguage('ca')).toBe(true);
    expect(isSupportedLanguage('fr')).toBe(false);
    expect(isSupportedLanguage(null)).toBe(false);
    expect(isSupportedLanguage(undefined)).toBe(false);
  });

  it('resolves BCP 47 language tags to supported languages', () => {
    expect(resolveSupportedLanguage('ca')).toBe('ca');
    expect(resolveSupportedLanguage('ca-ES')).toBe('ca');
    expect(resolveSupportedLanguage('de-AT')).toBe('de');
    expect(resolveSupportedLanguage('en-GB')).toBe('en');
    expect(resolveSupportedLanguage('fr-FR')).toBe('en');
    expect(resolveSupportedLanguage(undefined)).toBe('en');
  });

  it('detects Catalan, German, and English from device locales with English fallback', () => {
    const spy = jest.spyOn(Localization, 'getLocales');

    spy.mockReturnValue([{ languageCode: 'ca' } as Localization.Locale]);
    expect(detectDeviceLanguage()).toBe('ca');

    spy.mockReturnValue([
      { languageCode: 'fr' } as Localization.Locale,
      { languageCode: 'ca' } as Localization.Locale,
    ]);
    expect(detectDeviceLanguage()).toBe('ca');

    spy.mockReturnValue([{ languageCode: 'de' } as Localization.Locale]);
    expect(detectDeviceLanguage()).toBe('de');

    spy.mockReturnValue([{ languageCode: 'ja' } as Localization.Locale]);
    expect(detectDeviceLanguage()).toBe('en');
  });

  it('renders Catalan app translations including interpolation and plurals', async () => {
    await i18n.changeLanguage('ca');
    expect(i18n.t('tabs.settings')).toBe('Configuració');
    expect(i18n.t('vehicles.logbook')).toBe('Quadern de manteniment');
    expect(i18n.t('damageMap.openCount', { count: 1 })).toBe('1 marca oberta');
    expect(i18n.t('damageMap.openCount', { count: 3 })).toBe('3 marques obertes');
  });
});
