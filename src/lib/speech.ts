/**
 * Read-aloud with voices installed on this device. Some browsers also offer
 * network voices that send the text to the browser's maker; those are never
 * used, because Translatr promises the text goes only to the chosen provider.
 */

import { readable, writable } from 'svelte/store';
import { findLanguage } from './languages';

type SpeechPanel = 'source' | 'result';

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

/** Browsers load voices late, so the list is a store that fills in when they arrive. */
export const deviceVoices = readable<SpeechSynthesisVoice[]>([], (set) => {
  if (!synth) return;
  const update = () => set(synth.getVoices().filter((voice) => voice.localService));
  update();
  synth.addEventListener('voiceschanged', update);
  return () => synth.removeEventListener('voiceschanged', update);
});

/** Which panel is being read, so its button can offer to stop. */
export const speakingPanel = writable<SpeechPanel | null>(null);

function normalizeTag(tag: string): string {
  return tag.replace('_', '-').toLowerCase();
}

/** The voice for a language: the same region when there is one, otherwise any voice that speaks it. */
export function findVoice(
  voices: readonly SpeechSynthesisVoice[],
  languageName: string | null
): SpeechSynthesisVoice | null {
  const language = findLanguage(languageName);
  if (!language) return null;
  const tag = normalizeTag(language.tag);
  const base = tag.split('-')[0];
  return (
    voices.find((voice) => normalizeTag(voice.lang) === tag) ??
    voices.find((voice) => normalizeTag(voice.lang).split('-')[0] === base) ??
    null
  );
}

export function stopSpeaking(): void {
  synth?.cancel();
  speakingPanel.set(null);
}

export function speak(panel: SpeechPanel, text: string, voice: SpeechSynthesisVoice): void {
  if (!synth) return;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  // Cancelling an earlier reading ends it late, after this one has started, so
  // only the panel that finished may clear its own state.
  const finish = () => speakingPanel.update((current) => (current === panel ? null : current));
  utterance.onend = finish;
  utterance.onerror = finish;
  speakingPanel.set(panel);
  synth.speak(utterance);
}
