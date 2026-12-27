/**
 * The workspace modes and their presets: everything the interface needs to
 * label a mode, and the validated values persisted between visits.
 */

import { Languages, MessageSquareQuote, Sparkles, SpellCheck } from '@lucide/svelte';
import { FORMALITY_PRESETS } from './translate';

export type ModeId = 'translate' | 'clarity' | 'tone' | 'proofread';

/** One choice in a mode's selector: its name and how the prompt describes it to the model. */
export interface Preset {
  label: string;
  guidance: string;
  /** Sets the label in a cut of type that shows what the choice does. */
  specimen?: { weight: number; stretch: number; serif?: boolean };
}

/** The option row a mode offers. */
export interface PresetGroup {
  /** Names the row. */
  label: string;
  /** localStorage key holding the chosen preset's label. */
  storageKey: string;
  options: readonly Preset[];
  defaultOption: Preset;
}

const CLARITY_OPTIONS: readonly Preset[] = [
  {
    label: 'Light touch',
    specimen: { weight: 380, stretch: 100 },
    guidance:
      'Change as little as possible: rewrite only the sentences that are confusing or ambiguous, and leave everything else exactly as written.'
  },
  {
    label: 'Standard',
    specimen: { weight: 560, stretch: 100 },
    guidance:
      'Make it easier to understand by simplifying convoluted sentences, removing ambiguity and redundancy, and choosing precise words.'
  },
  {
    label: 'Thorough',
    specimen: { weight: 820, stretch: 100 },
    guidance:
      'Make it as clear as possible: simplify wording, split long sentences, and reorder ideas where that helps the reader follow them.'
  }
];

const TONE_OPTIONS: readonly Preset[] = [
  {
    label: 'Professional',
    specimen: { weight: 600, stretch: 100 },
    guidance: 'polished, courteous, and businesslike'
  },
  {
    label: 'Formal',
    specimen: { weight: 560, stretch: 100, serif: true },
    guidance: 'respectful and ceremonious, with no contractions or slang'
  },
  {
    label: 'Casual',
    specimen: { weight: 440, stretch: 88 },
    guidance: 'relaxed and conversational, with contractions and everyday wording'
  },
  {
    label: 'Friendly',
    specimen: { weight: 700, stretch: 112 },
    guidance: 'warm, approachable, and positive'
  },
  {
    label: 'Confident',
    specimen: { weight: 900, stretch: 122 },
    guidance: 'direct and assured, without hedging or apologetic phrasing'
  },
  {
    label: 'Concise',
    specimen: { weight: 700, stretch: 66 },
    guidance: 'brief and to the point, cutting every unnecessary word while keeping the meaning'
  }
];

const PROOFREAD_OPTIONS: readonly Preset[] = [
  {
    label: 'Everything',
    guidance:
      'Fix grammar, spelling, punctuation, and capitalization. Improve clarity where a sentence is confusing or wordy. Fix structure problems such as run-on sentences, awkward sentence order, and broken paragraph flow.'
  },
  {
    label: 'Grammar only',
    guidance:
      'Fix only grammar, spelling, punctuation, and capitalization. Do not reword for clarity and do not reorganize sentences or paragraphs.'
  },
  {
    label: 'Clarity only',
    guidance:
      'Fix only wording that is confusing, ambiguous, or wordy. Leave grammar, spelling, punctuation, and structure as written unless a fix is needed to make the wording clear.'
  },
  {
    label: 'Structure only',
    guidance:
      'Fix only structure problems such as run-on sentences, awkward sentence order, and broken paragraph flow. Leave grammar, spelling, punctuation, and wording as written unless a fix is needed to reorganize the text.'
  }
];

export const CLARITY_PRESETS: PresetGroup = {
  label: 'Strength',
  storageKey: 'clarityStrength',
  options: CLARITY_OPTIONS,
  defaultOption: CLARITY_OPTIONS[1]
};

export const TONE_PRESETS: PresetGroup = {
  label: 'Tone',
  storageKey: 'tone',
  options: TONE_OPTIONS,
  defaultOption: TONE_OPTIONS[0]
};

export const PROOFREAD_PRESETS: PresetGroup = {
  label: 'Check',
  storageKey: 'proofreadFocus',
  options: PROOFREAD_OPTIONS,
  defaultOption: PROOFREAD_OPTIONS[0]
};

/** Returns the stored choice when it is still a valid option, otherwise the group's default. */
export function resolvePreset(group: PresetGroup, label: string | null): Preset {
  return group.options.find((option) => option.label === label) ?? group.defaultOption;
}

export interface ModeDefinition {
  id: ModeId;
  /** Short name on the mode switcher. */
  label: string;
  icon: typeof Languages;
  /** Text of the primary action button. */
  actionLabel: string;
  /** Announced while the request is in flight. */
  busyMessage: string;
  /** Announced when the result arrives. */
  readyMessage: string;
  /** Names the work in generic error messages, for example "Proofreading timed out." */
  subject: string;
  /** Name of the result panel. */
  resultLabel: string;
  sourcePlaceholder: string;
  resultPlaceholder: string;
  emptyInputError: string;
  /** One line explaining what the mode does to the text. */
  description: string;
  /** The mode's option row. */
  presets: PresetGroup;
}

export const MODES: readonly ModeDefinition[] = [
  {
    id: 'translate',
    label: 'Translate',
    icon: Languages,
    actionLabel: 'Translate',
    busyMessage: 'Translating…',
    readyMessage: 'Translation ready.',
    subject: 'Translation',
    resultLabel: 'Translation',
    sourcePlaceholder: 'Type or paste something to translate.',
    resultPlaceholder: 'Your translation lands here.',
    emptyInputError: 'Nothing to translate yet. Add some text first.',
    description: 'Say it in another language.',
    presets: FORMALITY_PRESETS
  },
  {
    id: 'clarity',
    label: 'Clarity',
    icon: Sparkles,
    actionLabel: 'Improve clarity',
    busyMessage: 'Improving clarity…',
    readyMessage: 'Clearer version ready.',
    subject: 'Rewrite',
    resultLabel: 'Clearer version',
    sourcePlaceholder: 'Type or paste something that needs untangling.',
    resultPlaceholder: 'The clearer version lands here.',
    emptyInputError: 'Nothing to clarify yet. Add some text first.',
    description: 'Easier to follow. Same meaning, same language.',
    presets: CLARITY_PRESETS
  },
  {
    id: 'tone',
    label: 'Tone',
    icon: MessageSquareQuote,
    actionLabel: 'Change tone',
    busyMessage: 'Changing tone…',
    readyMessage: 'Rewritten text ready.',
    subject: 'Rewrite',
    resultLabel: 'Rewritten text',
    sourcePlaceholder: 'Type or paste something to say differently.',
    resultPlaceholder: 'The new take lands here.',
    emptyInputError: 'Nothing to rewrite yet. Add some text first.',
    description: 'A different voice. Same meaning, same language.',
    presets: TONE_PRESETS
  },
  {
    id: 'proofread',
    label: 'Proofread',
    icon: SpellCheck,
    actionLabel: 'Proofread',
    busyMessage: 'Proofreading…',
    readyMessage: 'Proofreading finished.',
    subject: 'Proofreading',
    resultLabel: 'Corrected text',
    sourcePlaceholder: 'Type or paste something to check.',
    resultPlaceholder: 'The corrected text lands here, with every change listed below.',
    emptyInputError: 'Nothing to proofread yet. Add some text first.',
    description: 'Catch the slips, and see every change.',
    presets: PROOFREAD_PRESETS
  }
];

export const DEFAULT_MODE_ID: ModeId = 'translate';

export function getMode(id: ModeId): ModeDefinition {
  const mode = MODES.find((candidate) => candidate.id === id);
  if (!mode) {
    throw new Error(`Unknown mode: ${id}`);
  }
  return mode;
}

export function isModeId(value: string | null): value is ModeId {
  return MODES.some((mode) => mode.id === value);
}
