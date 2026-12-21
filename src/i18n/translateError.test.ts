import { ApiError } from '@/api/errors';

import i18n from './index';
import { translateError, translateErrorCode } from './translateError';

describe('translateError', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en');
  });

  it('translates known API error codes in English, German, and Catalan', async () => {
    const err = new ApiError({ status: 401, code: 'auth.invalid_credentials' });
    expect(translateError(err)).toBe('Wrong username or password.');

    await i18n.changeLanguage('de');
    expect(translateError(err)).toBe('Benutzername oder Passwort falsch.');

    await i18n.changeLanguage('ca');
    expect(translateError(err)).toBe('Nom d’usuari o contrasenya incorrectes.');
  });

  it('interpolates server params such as retry_after_s', () => {
    const err = new ApiError({
      status: 429,
      code: 'auth.throttled',
      params: { retry_after_s: 45 },
    });
    expect(translateError(err)).toBe('Too many attempts. Try again in 45 s.');
  });

  it('never leaks unknown raw error codes', () => {
    expect(translateErrorCode('some.future.unknown_code')).toBe(
      'Something went wrong. Please try again.',
    );
    expect(translateError(new Error('raw internal stack'))).toBe(
      'Something went wrong. Please try again.',
    );
  });
});
