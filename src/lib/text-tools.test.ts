import { describe, expect, it } from 'vitest';
import { guessLanguage } from './detect';
import { diffWords } from './diff';
import { LANGUAGES, plainName, searchLanguages } from './languages';
import { MODES, resolvePreset } from './modes';
import { ANTHROPIC_PROVIDER, providerForKey } from './providers';
import { buildTranslatePrompt, type TranslationOptions } from './translate';

const OPTIONS: TranslationOptions = {
  sourceLang: 'Spanish',
  targetLang: 'French',
  preserveFormatting: true,
  formality: '',
  notes: ''
};

describe('buildTranslatePrompt', () => {
  it('keeps the original wording when no options are set', () => {
    expect(buildTranslatePrompt('Hola', OPTIONS)).toBe(
      'Translate the following text from Spanish to French. Preserve the original formatting, line breaks, and structure. Only provide the translation without any explanations or additional text.\n\nText to translate:\nHola'
    );
  });

  it('names the regional variety of the target', () => {
    const prompt = (targetLang: string) => buildTranslatePrompt('x', { ...OPTIONS, targetLang });
    expect(prompt('English (UK)')).toContain('to British English.');
    expect(prompt('Portuguese (Brazil)')).toContain('to Brazilian Portuguese.');
  });

  it('adds formality and notes only when given', () => {
    const prompt = buildTranslatePrompt('Hola', {
      ...OPTIONS,
      formality: 'Use a formal register.',
      notes: '  Keep "Acme" as is. '
    });
    expect(prompt).toContain('Use a formal register.');
    expect(prompt).toContain('translation:\nKeep "Acme" as is.\n\nText to translate:\nHola');
  });
});

describe('guessLanguage', () => {
  it.each([
    ['The house on the hill is for sale and it has a garden.', 'English (US)'],
    ['La casa de la colina está en venta y tiene un jardín muy grande.', 'Spanish'],
    ['La maison sur la colline est à vendre avec un grand jardin pour nous.', 'French'],
    ['Das Haus auf dem Hügel ist zu verkaufen und es hat einen Garten.', 'German'],
    ['A casa na colina está à venda e não tem um jardim, mas é boa para nós.', 'Portuguese'],
    ['Huset på bakken er til salgs, og jeg vet ikke hva det koster.', 'Norwegian'],
    ['丘の上の家は売りに出ています。', 'Japanese'],
    ['언덕 위의 집은 매물로 나와 있습니다.', 'Korean'],
    ['山上的房子正在出售，这个花园对我们来说很大。', 'Chinese (Simplified)'],
    ['山上的房子正在出售，這個花園對我們來說很大。', 'Chinese (Traditional)'],
    ['Дом на холме продаётся вместе с садом.', 'Russian'],
    ['البيت على التل معروض للبيع.', 'Arabic']
  ])('recognises %s', (text, expected) => {
    expect(guessLanguage(text)).toBe(expected);
  });

  it.each([[''], ['12345 !?'], ['Hotel'], ['Будинок на пагорбі продається']])(
    'stays silent about %j',
    (text) => {
      expect(guessLanguage(text)).toBeNull();
    }
  );

  it('only ever names a language the app supports', () => {
    const names = LANGUAGES.map(({ name }) => name);
    for (const text of ['the and is', 'og det er ikke hvad', 'yang dan di boleh kerana']) {
      expect(names).toContain(guessLanguage(text));
    }
  });
});

describe('diffWords', () => {
  const side = (before: string, after: string, drop: 'added' | 'removed') =>
    diffWords(before, after)
      .filter((part) => part.kind !== drop)
      .map((part) => part.text)
      .join('');

  it.each([
    ['She go home.', 'She goes home.'],
    ['one two three four', 'one 2 3 four'],
    ['私は学生です。', '私は先生です。'],
    ['', 'new'],
    ['old', ''],
    ['a\n\nb c', 'a\nb  c d']
  ])('rebuilds both sides of %j and %j', (before, after) => {
    expect(side(before, after, 'added')).toBe(before);
    expect(side(before, after, 'removed')).toBe(after);
  });

  it('joins a reworded phrase into one removal and one addition', () => {
    expect(diffWords('we two three go', 'we 2 3 go').map((part) => part.kind)).toEqual([
      'same',
      'removed',
      'added',
      'same'
    ]);
  });

  it('reports identical texts as unchanged', () => {
    expect(diffWords('same', 'same')).toEqual([{ kind: 'same', text: 'same' }]);
  });

  it('handles two unrelated texts at the character limit', () => {
    const before = 'ab '.repeat(3334).slice(0, 10000);
    const after = 'cd '.repeat(3334).slice(0, 10000);
    expect(side(before, after, 'added')).toBe(before);
    expect(side(before, after, 'removed')).toBe(after);
  });
});

describe('languages and providers', () => {
  it('finds languages by English name, own name, and without accents', () => {
    const names = (query: string) => searchLanguages(query, LANGUAGES).map(({ name }) => name);
    expect(names('japan')).toEqual(['Japanese']);
    expect(names('日本')).toEqual(['Japanese']);
    expect(names('espanol')).toEqual(['Spanish']);
    expect(names('klingon')).toEqual([]);
  });

  it('drops the region from a name, but keeps the two forms of Chinese apart', () => {
    expect(plainName('Portuguese (Brazil)')).toBe('Portuguese');
    expect(plainName('Chinese (Traditional)')).toBe('Chinese (Traditional)');
  });

  it('gives every mode a default that is one of its options', () => {
    for (const { presets } of MODES) {
      const { label } = resolvePreset(presets, 'not a preset');
      expect(presets.options.map((option) => option.label)).toContain(label);
    }
  });

  it('recognises a Claude key and leaves other keys to the user', () => {
    expect(providerForKey(' sk-ant-abc')).toBe(ANTHROPIC_PROVIDER);
    expect(providerForKey('sk-abc')).toBeNull();
  });
});
