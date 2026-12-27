<script lang="ts">
  import { Square, Volume2 } from '@lucide/svelte';
  import { onDestroy } from 'svelte';
  import { plainName } from './languages';
  import { deviceVoices, findVoice, speak, speakingPanel, stopSpeaking } from './speech';
  import { showToast } from './toast';

  export let panel: 'source' | 'result';
  export let text: string;
  /** The language of the text, or null when it could not be told. */
  export let language: string | null;

  $: isSpeaking = $speakingPanel === panel;
  $: voice = findVoice($deviceVoices, language);
  $: obstacle = !language
    ? 'Translatr could not tell which language this is, so it cannot pick a voice.'
    : voice
      ? ''
      : `This device has no ${plainName(language)} voice installed. Add one in your system’s speech settings.`;
  $: name = panel === 'source' ? 'your text' : 'the result';

  // Edited or replaced text no longer matches what is being read.
  let spokenText = '';
  $: if (isSpeaking && text !== spokenText) stopSpeaking();

  function handleClick() {
    if (isSpeaking) {
      stopSpeaking();
    } else if (!voice) {
      showToast(obstacle);
    } else {
      spokenText = text;
      speak(panel, text, voice);
    }
  }

  onDestroy(() => {
    if (isSpeaking) stopSpeaking();
  });
</script>

<!-- Without a voice the button stays reachable and explains why. -->
<button
  class="tool"
  class:is-on={isSpeaking}
  type="button"
  on:click={handleClick}
  disabled={!text.trim()}
  aria-disabled={Boolean(text.trim() && obstacle)}
  aria-label={isSpeaking ? 'Stop reading aloud' : `Read ${name} aloud`}
  title={isSpeaking ? 'Stop reading' : obstacle || 'Read aloud with a voice on this device'}
>
  {#if isSpeaking}
    <Square size={16} aria-hidden="true" />
  {:else}
    <Volume2 size={19} aria-hidden="true" />
  {/if}
</button>
