/**
 * Canonical language list shared by the language case, the translation
 * workspace (persistence validation), prompts, read-aloud, and history.
 */

export const DETECT_LANGUAGE = 'Detect language';

export const DEFAULT_TARGET_LANGUAGE = 'English (US)';

/** Preferred targets when an automatic language change would collide with the source. */
const FALLBACK_TARGET_LANGUAGES = ['Spanish', 'French', 'German', 'Japanese'];

export function pickDifferentTarget(source: string): string {
  return FALLBACK_TARGET_LANGUAGES.find((language) => language !== source) ?? DEFAULT_TARGET_LANGUAGE;
}

export interface Language {
  name: string;
  /** The language's own name for itself, so speakers can search for it. */
  endonym: string;
  /** One characteristic letter, cut into the language's type block. */
  glyph: string;
  /** BCP 47 tag, used to pick a reading voice. */
  tag: string;
  /** How a prompt names the language as a target, when the plain name loses the variety. */
  variety?: string;
}

export const LANGUAGES: readonly Language[] = [
  { name: 'English (US)', endonym: 'English', glyph: 'Th', tag: 'en-US', variety: 'American English' },
  { name: 'English (UK)', endonym: 'English', glyph: 'Wh', tag: 'en-GB', variety: 'British English' },
  { name: 'Spanish', endonym: 'Español', glyph: 'ñ', tag: 'es-ES' },
  { name: 'French', endonym: 'Français', glyph: 'ê', tag: 'fr-FR' },
  { name: 'German', endonym: 'Deutsch', glyph: 'ß', tag: 'de-DE' },
  { name: 'Italian', endonym: 'Italiano', glyph: 'è', tag: 'it-IT' },
  { name: 'Portuguese', endonym: 'Português', glyph: 'õ', tag: 'pt-PT', variety: 'European Portuguese' },
  { name: 'Portuguese (Brazil)', endonym: 'Português', glyph: 'ã', tag: 'pt-BR', variety: 'Brazilian Portuguese' },
  { name: 'Russian', endonym: 'Русский', glyph: 'Ж', tag: 'ru-RU' },
  { name: 'Chinese (Simplified)', endonym: '简体中文', glyph: '汉', tag: 'zh-CN' },
  { name: 'Chinese (Traditional)', endonym: '繁體中文', glyph: '漢', tag: 'zh-TW' },
  { name: 'Japanese', endonym: '日本語', glyph: 'あ', tag: 'ja-JP' },
  { name: 'Korean', endonym: '한국어', glyph: '한', tag: 'ko-KR' },
  { name: 'Arabic', endonym: 'العربية', glyph: 'ض', tag: 'ar-SA' },
  { name: 'Hindi', endonym: 'हिन्दी', glyph: 'अ', tag: 'hi-IN' },
  { name: 'Turkish', endonym: 'Türkçe', glyph: 'ğ', tag: 'tr-TR' },
  { name: 'Dutch', endonym: 'Nederlands', glyph: 'ij', tag: 'nl-NL' },
  { name: 'Polish', endonym: 'Polski', glyph: 'ł', tag: 'pl-PL' },
  { name: 'Swedish', endonym: 'Svenska', glyph: 'å', tag: 'sv-SE' },
  { name: 'Norwegian', endonym: 'Norsk', glyph: 'ø', tag: 'nb-NO' },
  { name: 'Danish', endonym: 'Dansk', glyph: 'æ', tag: 'da-DK' },
  { name: 'Finnish', endonym: 'Suomi', glyph: 'ä', tag: 'fi-FI' },
  { name: 'Greek', endonym: 'Ελληνικά', glyph: 'λ', tag: 'el-GR' },
  { name: 'Czech', endonym: 'Čeština', glyph: 'ř', tag: 'cs-CZ' },
  { name: 'Hungarian', endonym: 'Magyar', glyph: 'ő', tag: 'hu-HU' },
  { name: 'Romanian', endonym: 'Română', glyph: 'ț', tag: 'ro-RO' },
  { name: 'Thai', endonym: 'ไทย', glyph: 'ก', tag: 'th-TH' },
  { name: 'Vietnamese', endonym: 'Tiếng Việt', glyph: 'ễ', tag: 'vi-VN' },
  { name: 'Indonesian', endonym: 'Bahasa Indonesia', glyph: 'ng', tag: 'id-ID' },
  { name: 'Malay', endonym: 'Bahasa Melayu', glyph: 'ny', tag: 'ms-MY' }
];

export function findLanguage(name: string | null): Language | undefined {
  return LANGUAGES.find((language) => language.name === name);
}

export function isLanguageChoice(value: unknown): value is string {
  return typeof value === 'string' && (value === DETECT_LANGUAGE || findLanguage(value) !== undefined);
}

/** The name without its regional variety: a guess can tell English, never whose. */
export function plainName(name: string): string {
  return name.startsWith('Chinese') ? name : name.replace(/ \(.*\)$/, '');
}

/** Lowercases and strips accents, so "espanol" and "turkce" find their languages. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function searchLanguages(query: string, languages: readonly Language[]): readonly Language[] {
  const wanted = fold(query.trim());
  if (!wanted) return languages;
  return languages.filter(
    ({ name, endonym }) => fold(name).includes(wanted) || fold(endonym).includes(wanted)
  );
}
