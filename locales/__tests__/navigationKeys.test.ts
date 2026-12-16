import { readFileSync } from 'fs';
import { join } from 'path';

const LOCALES = ['en', 'pl', 'de', 'fr'];

const loadLocale = (code: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(__dirname, '..', `${code}.json`), 'utf8'));

describe('locale files', () => {
  it.each(LOCALES)('%s.json defines a non-empty "back" key', (code) => {
    const translations = loadLocale(code);

    expect(translations).toHaveProperty('back');
    expect(typeof translations.back).toBe('string');
    expect((translations.back as string).trim().length).toBeGreaterThan(0);
  });
});
