import { describe, expect, it } from 'vitest';
import { botText, miniAppUrl } from './messages';

describe('botText', () => {
  it('выбирает язык по language_code, по умолчанию английский', () => {
    expect(botText('ru').open).toBe('Открыть LIFE');
    expect(botText('uk-UA').open).toBe('Відкрити LIFE');
    expect(botText('de').start('Anna')).toContain('Anna');
    expect(botText('fr').open).toBe('Open LIFE');
    expect(botText(undefined).open).toBe('Open LIFE');
  });
});
describe('miniAppUrl', () => {
  it('требует https', () => { expect(() => miniAppUrl('http://x.io')).toThrow(); });
  it('добавляет только безопасный start_param', () => {
    expect(miniAppUrl('https://life.example.com/', 'ref_abc-1')).toBe('https://life.example.com/?startapp=ref_abc-1');
    expect(miniAppUrl('https://life.example.com/', 'a b&c=d')).toBe('https://life.example.com/');
  });
});
