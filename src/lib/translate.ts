/** The translation prompt and the options that shape it. */

import { DETECT_LANGUAGE, findLanguage, plainName } from './languages';
import type { PresetGroup } from './modes';

/** Room for a short brief and a handful of terms without crowding out the text. */
export const MAX_NOTES_CHARS = 600;

export interface TranslationOptions {
  sourceLang: string;
  targetLang: string;
  preserveFormatting: boolean;
  /** Extra sentence about register. Empty leaves the choice to the model. */
  formality: string;
  /** The user's own instructions: names to keep, terms to use, who it is for. */
  notes: string;
}

export const FORMALITY_PRESETS: PresetGroup = {
  label: 'Formality',
  storageKey: 'formality',
  options: [
    { label: 'Automatic', guidance: '' },
    {
      label: 'Formal',
      guidance:
        'Use a formal register throughout, including the polite form of address where the language has one.'
    },
    {
      label: 'Informal',
      guidance:
        'Use an informal register throughout, including the familiar form of address where the language has one.'
    }
  ],
  defaultOption: { label: 'Automatic', guidance: '' }
};

export function buildTranslatePrompt(text: string, options: TranslationOptions): string {
  const source =
    options.sourceLang === DETECT_LANGUAGE
      ? 'the source language (auto-detect)'
      : plainName(options.sourceLang);
  const target = findLanguage(options.targetLang)?.variety ?? options.targetLang;

  const formatting = options.preserveFormatting
    ? 'Preserve the original formatting, line breaks, and structure.'
    : 'Convert to plain text format - remove original formatting, line breaks, and structural elements. Translate only the core content.';

  const formality = options.formality ? ` ${options.formality}` : '';
  const notes = options.notes.trim()
    ? `\n\nFollow these notes from the person asking for the translation:\n${options.notes.trim()}`
    : '';

  return `Translate the following text from ${source} to ${target}. ${formatting}${formality} Only provide the translation without any explanations or additional text.${notes}\n\nText to translate:\n${text}`;
}
