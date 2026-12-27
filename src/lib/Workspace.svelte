<script lang="ts">
  import {
    AlertCircle,
    ArrowLeftRight,
    Check,
    ClipboardPaste,
    Copy,
    CornerUpLeft,
    Diff,
    Download,
    FileUp,
    NotebookPen,
    RotateCcw,
    Square,
    Trash2,
    X
  } from '@lucide/svelte';
  import { tick } from 'svelte';
  import { slide } from 'svelte/transition';
  import BusyRule from './BusyRule.svelte';
  import ChangeList from './ChangeList.svelte';
  import ChangesView from './ChangesView.svelte';
  import ComposingLine from './ComposingLine.svelte';
  import { guessLanguage } from './detect';
  import { applyModeColor } from './display';
  import HistoryDrawer from './HistoryDrawer.svelte';
  import { addToHistory, type HistoryEntry } from './history';
  import {
    DEFAULT_TARGET_LANGUAGE,
    DETECT_LANGUAGE,
    findLanguage,
    isLanguageChoice,
    pickDifferentTarget,
    plainName
  } from './languages';
  import {
    formatApiError,
    getModel,
    getProvider,
    hasCredentials,
    requestCompletion,
    timeoutMessage,
    truncatedMessage
  } from './llm';
  import {
    CLARITY_PRESETS,
    DEFAULT_MODE_ID,
    getMode,
    isModeId,
    MODES,
    PROOFREAD_PRESETS,
    resolvePreset,
    TONE_PRESETS,
    type ModeId
  } from './modes';
  import ModeSelector from './ModeSelector.svelte';
  import { motionMs } from './motion';
  import OptionRow from './OptionRow.svelte';
  import { SHORTCUT_MODIFIER } from './platform';
  import SheetHead from './SheetHead.svelte';
  import SpeakButton from './SpeakButton.svelte';
  import { isRecord, readItem, readJson, writeItem } from './storage';
  import TextAreaPanel from './TextAreaPanel.svelte';
  import { showToast } from './toast';
  import { buildTranslatePrompt, FORMALITY_PRESETS, MAX_NOTES_CHARS } from './translate';
  import {
    buildClarityPrompt,
    buildProofreadPrompt,
    buildTonePrompt,
    parseProofreadResponse,
    PROOFREAD_MAX_OUTPUT_TOKENS,
    type ProofreadChange,
    type ProofreadResult
  } from './writing';

  /** What the text on the result sheet was made from. */
  interface ResultOrigin {
    mode: ModeId;
    source: string;
    sourceLang: string;
    targetLang: string;
    option: string;
    /** The translator notes sent with it; unknown for results reopened from history. */
    notes?: string;
  }

  const MAX_SOURCE_CHARS = 10000;
  /** How long the model may stay silent, before its first word or between two. */
  const REQUEST_TIMEOUT_MS = 120_000;
  // The result key predates the writing modes and keeps its name so saved drafts still load.
  const DRAFT_STORAGE_KEYS = {
    source: 'draftSource',
    result: 'draftTranslation',
    origin: 'draftOrigin'
  } as const;
  const LANGUAGE_STORAGE_KEYS = { source: 'sourceLang', target: 'targetLang' } as const;
  const MODE_STORAGE_KEY = 'mode';
  const NOTES_STORAGE_KEY = 'translationNotes';
  const RECENT_LANGUAGES_STORAGE_KEY = 'recentLanguages';
  /** One row of the language case. */
  const MAX_RECENT_LANGUAGES = 4;
  /** Far above the character limit in any encoding; larger files are not worth reading. */
  const MAX_FILE_BYTES = 1_000_000;
  const COPIED_MS = 1400;
  const MISSING_KEY_MESSAGE = 'Add an API key in Settings to get started.';

  let sourceLang = getStoredLanguage(LANGUAGE_STORAGE_KEYS.source, DETECT_LANGUAGE);
  let targetLang = getStoredLanguage(LANGUAGE_STORAGE_KEYS.target, DEFAULT_TARGET_LANGUAGE);
  let modeId: ModeId = getStoredMode();
  // The chosen preset label for each mode that has a selector, keyed by mode id.
  let presetChoices = getStoredPresetChoices();
  let sourceText = getStoredDraft(DRAFT_STORAGE_KEYS.source);
  let resultText = getStoredDraft(DRAFT_STORAGE_KEYS.result);
  let resultOrigin: ResultOrigin | null = getStoredOrigin();
  // Present only for a proofreading result; it belongs to the text now in the result panel.
  let proofreadChanges: ProofreadChange[] | null = null;
  let notes = (readItem(NOTES_STORAGE_KEY) ?? '').slice(0, MAX_NOTES_CHARS);
  let isNotesOpen = false;
  let recentLanguages = getStoredRecents();
  /** The text received so far, while a request is running. */
  let arrivingText = '';
  let isShowingChanges = false;
  let isDropTarget = false;
  let swapTurns = 0;
  let workspaceEl: HTMLElement | null = null;
  let fileInput: HTMLInputElement | null = null;
  let isRunning = false;
  let abortController: AbortController | null = null;
  let requestError: string | null = null;
  let copied = false;
  let copiedTimer: ReturnType<typeof setTimeout> | null = null;
  let autoDetect = getAutoDetect();
  let statusMessage = '';
  // The line under the sheets reports what the last request cost in time.
  let lastRunMs = 0;
  // Set by Stop, so that what already arrived stays; clearing discards it.
  let keepArrived = false;
  let providerLabel = getProvider();
  let modelLabel = getModel();
  export let settingsClosedAt: number = 0;
  // Lets the error banner's "Fix in Settings" action actually open the drawer
  // instead of just dismissing the message.
  export let onOpenSettings: () => void = () => {};
  export let isHistoryOpen: boolean;
  export let onCloseHistory: () => void;

  $: mode = getMode(modeId);
  $: applyModeColor(modeId);
  $: guess = guessLanguage(sourceText);
  // Falls back to the guess, so swap and read-aloud work while detecting.
  $: knownSourceLang =
    modeId === 'translate' && sourceLang !== DETECT_LANGUAGE ? sourceLang : guess;
  $: sourceHint = describeGuess(sourceLang, guess);
  $: shownResult = isRunning ? arrivingText : resultText;
  $: resultLang =
    resultOrigin?.mode === 'translate' ? resultOrigin.targetLang : guessLanguage(resultText);
  // Only an edit in the same language can be compared word by word.
  $: canCompare =
    Boolean(resultText) && !isRunning && resultOrigin !== null && resultOrigin.mode !== 'translate';
  $: if (!canCompare) isShowingChanges = false;
  $: staleNote = isRunning
    ? ''
    : describeStaleness(resultText, resultOrigin, modeId, sourceText, sourceLang, targetLang, {
        option: presetChoices[modeId],
        notes: notes.trim()
      });
  $: if (!autoDetect && sourceLang === DETECT_LANGUAGE) {
    sourceLang = DEFAULT_TARGET_LANGUAGE;
    if (targetLang === sourceLang) targetLang = pickDifferentTarget(sourceLang);
  }

  $: if (settingsClosedAt > 0) {
    autoDetect = getAutoDetect();
    providerLabel = getProvider();
    modelLabel = getModel();
  }

  // Remember the last language pair, mode, and tone so returning users pick up
  // where they left off.
  $: persistLanguages(sourceLang, targetLang);
  $: persistWritingChoices(modeId, presetChoices);
  $: writeItem(NOTES_STORAGE_KEY, notes.trim() ? notes : null);

  function describeGuess(chosen: string, guessed: string | null): string {
    if (!guessed) return '';
    const name = plainName(guessed);
    return plainName(chosen) === name ? '' : `looks like ${name}`;
  }

  function describeStaleness(
    result: string,
    origin: ResultOrigin | null,
    currentMode: ModeId,
    source: string,
    from: string,
    to: string,
    settings: { option: string; notes: string }
  ): string {
    if (!result || !origin) return '';
    if (origin.mode !== currentMode) return `Still showing ${getMode(origin.mode).label.toLowerCase()}`;
    if (source && origin.source !== source) return 'Your text changed since';
    if (currentMode === 'translate' && (origin.targetLang !== to || origin.sourceLang !== from)) {
      return 'Languages changed since';
    }
    if (origin.option && origin.option !== settings.option) {
      return `${getMode(currentMode).presets.label} changed since`;
    }
    if (currentMode === 'translate' && origin.notes !== undefined && origin.notes !== settings.notes) {
      return 'Notes changed since';
    }
    return '';
  }

  function handleKeydown(event: KeyboardEvent) {
    // An open drawer, dialog, or language case owns the keyboard.
    if (document.querySelector('dialog[open]')) return;
    const isMod = event.ctrlKey || event.metaKey;
    const isShift = event.shiftKey;

    // Ctrl/Cmd + Enter -> Run the current mode or Stop
    if (isMod && event.key === 'Enter') {
      event.preventDefault();
      if (isRunning) {
        handleStop();
      } else {
        handleRun();
      }
      return;
    }

    // Ctrl/Cmd + Shift + C -> Copy. Matched on physical key code so the shortcut
    // works on non-Latin keyboard layouts where event.key differs.
    if (isMod && isShift && event.code === 'KeyC') {
      event.preventDefault();
      if (resultText) handleCopy();
      return;
    }

    // Ctrl/Cmd + Shift + L -> Focus source textarea
    if (isMod && isShift && event.code === 'KeyL') {
      event.preventDefault();
      const el = document.getElementById('source-editor');
      if (el) {
        el.focus();
        const textarea = el as HTMLTextAreaElement;
        const len = textarea.value.length;
        textarea.setSelectionRange(len, len);
      }
      return;
    }

    // Ctrl/Cmd + Shift + Backspace -> Clear
    if (isMod && isShift && (event.code === 'Backspace' || event.code === 'Delete')) {
      event.preventDefault();
      handleClear();
      return;
    }

    // Escape -> Stop the request or dismiss the error
    if (event.key === 'Escape') {
      if (isRunning && abortController) {
        event.preventDefault();
        handleStop();
        return;
      }
      if (requestError) {
        requestError = null;
      }
    }
  }

  // Restore persisted state: the language pair, mode, and tone survive reloads,
  // and so does in-progress work. Stored values are validated so stale or
  // tampered data falls back to defaults instead of desyncing the controls.
  function getStoredLanguage(key: string, fallback: string): string {
    const stored = readItem(key);
    return isLanguageChoice(stored) ? stored : fallback;
  }

  function getStoredMode(): ModeId {
    const stored = readItem(MODE_STORAGE_KEY);
    return isModeId(stored) ? stored : DEFAULT_MODE_ID;
  }

  function getStoredRecents(): string[] {
    const stored = readJson(RECENT_LANGUAGES_STORAGE_KEY);
    if (!Array.isArray(stored)) return [];
    return stored.filter((name) => findLanguage(name)).slice(0, MAX_RECENT_LANGUAGES);
  }

  function getStoredOrigin(): ResultOrigin | null {
    const stored = readJson(DRAFT_STORAGE_KEYS.origin);
    if (!isRecord(stored)) return null;
    const { mode: storedMode, source, sourceLang: from, targetLang: to, option, notes: sent } = stored;
    if (typeof storedMode !== 'string' || !isModeId(storedMode)) return null;
    if (typeof source !== 'string' || !isLanguageChoice(from) || !isLanguageChoice(to)) return null;
    return {
      mode: storedMode,
      source,
      sourceLang: from,
      targetLang: to,
      option: typeof option === 'string' ? option : '',
      notes: typeof sent === 'string' ? sent : undefined
    };
  }

  function getStoredPresetChoices(): Record<ModeId, string> {
    const choose = (id: ModeId) => {
      const { presets } = getMode(id);
      return resolvePreset(presets, readItem(presets.storageKey)).label;
    };
    return {
      translate: choose('translate'),
      clarity: choose('clarity'),
      tone: choose('tone'),
      proofread: choose('proofread')
    };
  }

  function getStoredDraft(key: string): string {
    return readItem(key)?.slice(0, MAX_SOURCE_CHARS) ?? '';
  }

  function persistLanguages(source: string, target: string) {
    writeItem(LANGUAGE_STORAGE_KEYS.source, source);
    writeItem(LANGUAGE_STORAGE_KEYS.target, target);
  }

  function persistWritingChoices(nextMode: ModeId, choices: Record<ModeId, string>) {
    writeItem(MODE_STORAGE_KEY, nextMode);
    for (const { id, presets } of MODES) writeItem(presets.storageKey, choices[id]);
  }

  // Debounced draft persistence: a refresh or accidental tab close keeps the
  // text on both sides instead of silently losing it.
  let draftTimer: ReturnType<typeof setTimeout> | null = null;

  $: persistDrafts(sourceText, resultText, resultOrigin);

  function persistDrafts(source: string, result: string, origin: ResultOrigin | null) {
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      writeItem(DRAFT_STORAGE_KEYS.source, source);
      writeItem(DRAFT_STORAGE_KEYS.result, result);
      writeItem(DRAFT_STORAGE_KEYS.origin, origin ? JSON.stringify(origin) : null);
    }, 300);
  }

  function getPreserveFormatting(): boolean {
    return readItem('preserveFormatting') !== 'false';
  }

  function getAutoDetect(): boolean {
    return readItem('autoDetect') !== 'false';
  }

  function buildPrompt(id: ModeId): string {
    switch (id) {
      case 'translate':
        return buildTranslatePrompt(sourceText, {
          sourceLang,
          targetLang,
          preserveFormatting: getPreserveFormatting(),
          formality: resolvePreset(FORMALITY_PRESETS, presetChoices.translate).guidance,
          notes
        });
      case 'clarity':
        return buildClarityPrompt(sourceText, resolvePreset(CLARITY_PRESETS, presetChoices.clarity));
      case 'tone':
        return buildTonePrompt(sourceText, resolvePreset(TONE_PRESETS, presetChoices.tone));
      case 'proofread':
        return buildProofreadPrompt(
          sourceText,
          resolvePreset(PROOFREAD_PRESETS, presetChoices.proofread)
        );
    }
  }

  function formatDuration(ms: number): string {
    if (ms < 1000) {
      return `${ms.toLocaleString()} ms`;
    }
    return `${(ms / 1000).toLocaleString(undefined, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1
    })} s`;
  }

  function markCopied() {
    copied = true;
    statusMessage = 'Copied.';
    if (copiedTimer) clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      copied = false;
      copiedTimer = null;
    }, COPIED_MS);
  }

  /** Remembers the sheets as they are and offers the way back. */
  function offerUndo(message: string) {
    const before = {
      modeId,
      sourceLang,
      targetLang,
      presetChoices: { ...presetChoices },
      sourceText,
      resultText,
      resultOrigin,
      proofreadChanges
    };
    showToast(message, {
      label: 'Undo',
      run: () => {
        if (isRunning) handleStop();
        // A stopped run settles after this; it must not write over what comes back.
        keepArrived = false;
        ({
          modeId,
          sourceLang,
          targetLang,
          presetChoices,
          sourceText,
          resultText,
          resultOrigin,
          proofreadChanges
        } = before);
        requestError = null;
      }
    });
  }

  function findSort(side: 'source' | 'target'): HTMLElement | null {
    return workspaceEl?.querySelector<HTMLElement>(`[data-sort="${side}"]`) ?? null;
  }

  /** The result's block comes down like a press when the last word is in. */
  function stampResult() {
    findSort('target')?.animate(
      [
        { transform: 'translateY(-18px) rotate(-6deg)' },
        { transform: 'translateY(3px)', offset: 0.6 },
        { transform: 'none' }
      ],
      { duration: motionMs('--duration-slow'), easing: 'ease-in-out' }
    );
  }

  /** The two language blocks trade places by jumping over each other. */
  function crossSorts() {
    const source = findSort('source');
    const target = findSort('target');
    if (!source || !target) return;
    const from = source.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const dx = to.left - from.left;
    const dy = to.top - from.top;
    // Side by side they arc over and under; stacked, they pass left and right.
    const arc = Math.abs(dx) > Math.abs(dy) ? { x: 0, y: 34 } : { x: 34, y: 0 };
    const options = { duration: motionMs('--duration-slow'), easing: 'ease-in-out' };
    const jump = (x: number, y: number, side: 1 | -1) => [
      { transform: `translate(${x}px, ${y}px)` },
      { transform: `translate(${x / 2 + arc.x * side}px, ${y / 2 + arc.y * side}px)` },
      { transform: 'none' }
    ];
    source.animate(jump(dx, dy, -1), options);
    target.animate(jump(-dx, -dy, 1), options);
  }

  async function handleRun() {
    const activeMode = mode;

    if (!sourceText.trim()) {
      requestError = activeMode.emptyInputError;
      return;
    }

    if (!hasCredentials()) {
      requestError = MISSING_KEY_MESSAGE;
      return;
    }

    // Cancel any in-flight request before starting a new one
    if (abortController) {
      abortController.abort();
    }

    abortController = new AbortController();
    const { signal } = abortController;

    const startedAt = performance.now();
    let timedOut = false;
    let timeoutId: ReturnType<typeof setTimeout>;
    const waitForNextWord = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        timedOut = true;
        abortController?.abort();
      }, REQUEST_TIMEOUT_MS);
    };
    waitForNextWord();

    const origin: ResultOrigin = {
      mode: activeMode.id,
      source: sourceText,
      sourceLang,
      targetLang,
      option: presetChoices[activeMode.id],
      notes: activeMode.id === 'translate' ? notes.trim() : ''
    };
    // Proofreading answers in JSON, which means nothing until it is complete.
    const isStreamed = activeMode.id !== 'proofread' && readItem('streamResults') !== 'false';
    let received = '';
    let frame = 0;
    // Words can arrive faster than the screen refreshes; draw at most once per frame.
    const handleText = (textSoFar: string) => {
      received = textSoFar;
      waitForNextWord();
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        if (abortController?.signal === signal) arrivingText = received;
      });
    };

    isRunning = true;
    arrivingText = '';
    keepArrived = false;
    isShowingChanges = false;
    requestError = null;
    statusMessage = activeMode.busyMessage;

    try {
      const prompt = buildPrompt(activeMode.id);
      const { text, truncated } = await requestCompletion(
        prompt,
        signal,
        activeMode.id === 'proofread' ? PROOFREAD_MAX_OUTPUT_TOKENS : undefined,
        isStreamed ? handleText : null
      );

      if (activeMode.id === 'proofread') {
        let proofread: ProofreadResult;
        try {
          proofread = parseProofreadResponse(text);
        } catch (parseError) {
          // A reply cut off by the token limit cannot be valid JSON; name the real cause.
          if (truncated) throw new Error(truncatedMessage(activeMode.subject));
          throw parseError;
        }
        resultText = proofread.corrected;
        proofreadChanges = proofread.changes;
      } else {
        resultText = text;
        proofreadChanges = null;
      }
      resultOrigin = origin;
      addToHistory({ ...origin, result: resultText, changes: proofreadChanges });

      if (truncated) {
        requestError = truncatedMessage(activeMode.subject);
      }

      statusMessage = activeMode.readyMessage;
      stampResult();

      if (readItem('autoCopy') === 'true' && resultText && navigator.clipboard) {
        // Clipboard writes outside a user gesture can fail; keep copy available
        // manually and confirm visually whenever the automatic write succeeds.
        navigator.clipboard
          .writeText(resultText)
          .then(markCopied)
          .catch(() => {
            statusMessage = 'Could not copy automatically. Use the Copy button.';
          });
      }
    } catch (err) {
      const isCancelled = err instanceof DOMException && err.name === 'AbortError';
      if (isCancelled && timedOut) {
        requestError = timeoutMessage(activeMode.subject);
        statusMessage = '';
      } else if (!isCancelled) {
        requestError = formatApiError(err, activeMode.subject, getProvider());
        statusMessage = '';
      }
      // Keep the previous result on failure so the user never loses work. A
      // partial one replaces it only when the user pressed Stop on it, or when
      // there is nothing to lose.
      if (received.trim() && (keepArrived || (!isCancelled && !resultText))) {
        if (resultText) offerUndo('Stopped. The part that arrived is on the sheet.');
        else if (keepArrived) statusMessage = 'Stopped. The part that arrived is on the sheet.';
        resultText = received;
        resultOrigin = origin;
        proofreadChanges = null;
      }
    } finally {
      clearTimeout(timeoutId!);
      cancelAnimationFrame(frame);
      if (abortController?.signal === signal) {
        abortController = null;
      }
      lastRunMs = Math.round(performance.now() - startedAt);
      isRunning = false;
    }
  }

  function handleStop() {
    if (abortController) {
      keepArrived = true;
      abortController.abort();
      abortController = null;
      statusMessage = `${mode.subject} stopped.`;
    }
  }

  function handleModeSelect(next: ModeId) {
    if (isRunning || next === modeId) return;
    modeId = next;
    // The change list describes a proofreading result; it does not carry over.
    proofreadChanges = null;
    requestError = null;
    statusMessage = '';
  }

  function rememberLanguage(name: string) {
    if (name === DETECT_LANGUAGE) return;
    recentLanguages = [name, ...recentLanguages.filter((other) => other !== name)].slice(
      0,
      MAX_RECENT_LANGUAGES
    );
    writeItem(RECENT_LANGUAGES_STORAGE_KEY, JSON.stringify(recentLanguages));
  }

  // Picking the language already on the other side trades the two, because
  // translating a language into itself is never what was meant.
  function chooseSource(name: string) {
    if (name === targetLang) {
      targetLang = sourceLang === DETECT_LANGUAGE ? pickDifferentTarget(name) : sourceLang;
    }
    rememberLanguage(name);
    sourceLang = name;
  }

  function chooseTarget(name: string) {
    if (name === sourceLang) sourceLang = targetLang;
    rememberLanguage(name);
    targetLang = name;
  }

  async function handleSwap() {
    if (isRunning) return;
    if (resultText) offerUndo('Sheets swapped.');
    const newTarget = knownSourceLang ?? DEFAULT_TARGET_LANGUAGE;
    sourceLang = targetLang;
    targetLang = newTarget === sourceLang ? pickDifferentTarget(sourceLang) : newTarget;
    // With no result yet, only the languages trade; your text stays on your side.
    if (resultText) {
      const textTemp = sourceText;
      sourceText = resultText.slice(0, MAX_SOURCE_CHARS);
      resultText = textTemp;
      resultOrigin = null;
      proofreadChanges = null;
    }
    swapTurns += 1;
    await tick();
    crossSorts();
  }

  // Lets the user feed a result into the next pass, for example clarity then tone.
  function handleUseAsSource() {
    if (isRunning || !resultText) return;
    offerUndo('Result moved to your side, ready for another pass.');
    sourceText = resultText.slice(0, MAX_SOURCE_CHARS);
    resultText = '';
    resultOrigin = null;
    proofreadChanges = null;
    requestError = null;
    statusMessage = '';
  }

  function handleClear() {
    if (sourceText || resultText) offerUndo('Both sheets cleared.');
    if (isRunning) handleStop();
    keepArrived = false;
    sourceText = '';
    resultText = '';
    resultOrigin = null;
    proofreadChanges = null;
    requestError = null;
    statusMessage = '';
    // The button that was pressed is now disabled; keep the keyboard somewhere useful.
    document.getElementById('source-editor')?.focus();
  }

  function handleRestore(entry: HistoryEntry) {
    onCloseHistory();
    offerUndo('Reopened from history.');
    if (isRunning) handleStop();
    keepArrived = false;
    modeId = entry.mode;
    sourceLang = entry.sourceLang;
    targetLang = entry.targetLang;
    presetChoices = {
      ...presetChoices,
      [entry.mode]: resolvePreset(getMode(entry.mode).presets, entry.option).label
    };
    sourceText = entry.source;
    resultText = entry.result;
    resultOrigin = {
      mode: entry.mode,
      source: entry.source,
      sourceLang: entry.sourceLang,
      targetLang: entry.targetLang,
      option: entry.option
    };
    proofreadChanges = entry.changes;
    requestError = null;
    statusMessage = '';
  }

  function handleStartKeeping() {
    if (resultText && resultOrigin && !isRunning) {
      addToHistory({ ...resultOrigin, result: resultText, changes: proofreadChanges });
    }
  }

  function trimmedMessage(length: number): string {
    return `That was ${length.toLocaleString()} characters. The first ${MAX_SOURCE_CHARS.toLocaleString()} fit; the rest was left out.`;
  }

  // The browser cuts an over-long paste without a word; say so.
  function handlePaste(event: ClipboardEvent) {
    const field = event.target as HTMLTextAreaElement;
    const pasted = event.clipboardData?.getData('text/plain') ?? '';
    const total = field.value.length - (field.selectionEnd - field.selectionStart) + pasted.length;
    if (total > MAX_SOURCE_CHARS) showToast(trimmedMessage(total));
  }

  async function handlePasteButton() {
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      showToast(`Your browser keeps the clipboard private. Press ${SHORTCUT_MODIFIER}+V instead.`);
      document.getElementById('source-editor')?.focus();
      return;
    }
    if (!text) {
      showToast('Your clipboard has no text in it.');
      return;
    }
    if (text.length > MAX_SOURCE_CHARS) showToast(trimmedMessage(text.length));
    sourceText = text.slice(0, MAX_SOURCE_CHARS);
    document.getElementById('source-editor')?.focus();
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    const text = file.size > MAX_FILE_BYTES ? null : await file.text().catch(() => null);
    // A zero byte never occurs in plain text, and nearly always does in anything else.
    if (text === null || text.includes('\0')) {
      showToast(`“${file.name}” can’t be opened. Translatr reads plain text files up to 1 MB.`);
      return;
    }
    if (!text.trim()) {
      showToast(`“${file.name}” is empty.`);
      return;
    }
    const opened =
      text.length > MAX_SOURCE_CHARS ? trimmedMessage(text.length) : `Opened “${file.name}”.`;
    // Replacing what was there always comes with the way back, cut or not.
    if (sourceText) offerUndo(opened);
    else if (text.length > MAX_SOURCE_CHARS) showToast(opened);
    sourceText = text.slice(0, MAX_SOURCE_CHARS);
  }

  function handleFileInput(event: Event & { currentTarget: HTMLInputElement }) {
    openFile(event.currentTarget.files?.[0]);
    // Lets the same file be opened twice in a row.
    event.currentTarget.value = '';
  }

  function carriesFile(event: DragEvent): boolean {
    return event.dataTransfer?.types.includes('Files') ?? false;
  }

  function handleDragOver(event: DragEvent) {
    if (!carriesFile(event)) return;
    event.preventDefault();
    isDropTarget = true;
  }

  function handleDragLeave(event: DragEvent & { currentTarget: HTMLElement }) {
    const { relatedTarget } = event;
    if (relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget)) return;
    isDropTarget = false;
  }

  function handleDrop(event: DragEvent) {
    if (!carriesFile(event)) return;
    event.preventDefault();
    isDropTarget = false;
    openFile(event.dataTransfer?.files[0]);
  }

  function handleDownload() {
    const about =
      resultOrigin && resultOrigin.mode !== 'translate' ? resultOrigin.mode : (resultLang ?? 'result');
    const slug = about.toLowerCase().replace(/[^a-z]+/g, '-').replace(/-$/, '');
    const url = URL.createObjectURL(new Blob([resultText], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `translatr-${slug}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    statusMessage = `Saved as ${link.download}.`;
  }

  async function handleCopy() {
    if (!resultText) return;
    if (!navigator.clipboard) {
      statusMessage = 'Copy is unavailable in this browser. Select the text and copy it manually.';
      return;
    }
    try {
      await navigator.clipboard.writeText(resultText);
    } catch {
      statusMessage = 'Could not copy. Select the text and copy it manually.';
      return;
    }
    markCopied();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<section class="workspace" id="workspace" aria-label="Text workspace" bind:this={workspaceEl}>
  <div class="mode-row">
    <ModeSelector value={modeId} onSelect={handleModeSelect} busy={isRunning} />
    <p class="description">{mode.description}</p>
  </div>

  <div class="option-area">
    {#key modeId}
      <OptionRow
        name={modeId}
        group={mode.presets}
        bind:value={presetChoices[modeId]}
        busy={isRunning}
      />
    {/key}
    {#if modeId === 'translate'}
      <button
        class="block notes-toggle"
        class:has-notes={notes.trim()}
        type="button"
        aria-expanded={isNotesOpen}
        aria-controls="translation-notes-slip"
        on:click={() => (isNotesOpen = !isNotesOpen)}
      >
        <NotebookPen size={17} aria-hidden="true" />
        {notes.trim() ? 'Notes in use' : 'Add notes'}
      </button>
    {/if}
  </div>

  {#if modeId === 'translate' && isNotesOpen}
    <div
      id="translation-notes-slip"
      class="sheet notes"
      transition:slide={{ duration: motionMs('--duration-base') }}
    >
      <label class="field-label" for="translation-notes">Notes for the translator</label>
      <textarea
        id="translation-notes"
        class="input"
        rows="2"
        maxlength={MAX_NOTES_CHARS}
        bind:value={notes}
        disabled={isRunning}
        placeholder="Names to leave alone, terms to use, who will read it"
        aria-describedby="translation-notes-help"
      ></textarea>
      <p class="helper" id="translation-notes-help">
        Sent along with every translation until you empty this. {notes.length} of {MAX_NOTES_CHARS}.
      </p>
    </div>
  {/if}

  {#if requestError}
    <div class="notice" role="alert" transition:slide={{ duration: motionMs('--duration-base') }}>
      <span class="notice-icon" aria-hidden="true"><AlertCircle size={20} /></span>
      <p>{requestError}</p>
      <div class="notice-actions">
        {#if requestError.includes('API key') || requestError.includes('Endpoint') || requestError.includes('Settings')}
          <button
            class="notice-button"
            type="button"
            on:click={onOpenSettings}
            title={`Settings (${SHORTCUT_MODIFIER}+,)`}
          >
            Fix in Settings
          </button>
        {/if}
        <button class="notice-button" type="button" on:click={handleRun}>
          <RotateCcw size={15} aria-hidden="true" />
          Retry
        </button>
        <button
          class="notice-button"
          type="button"
          on:click={() => (requestError = null)}
          aria-label="Dismiss error"
          title="Dismiss error (Esc)"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>
    </div>
  {/if}

  <div class="spread">
    <!-- Dropping a file is a shortcut for the Open button beside the text. -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      class="side"
      class:is-drop-target={isDropTarget}
      on:dragover={handleDragOver}
      on:dragleave={handleDragLeave}
      on:drop={handleDrop}
    >
      <TextAreaPanel
        id="source-editor"
        label="Source"
        bind:value={sourceText}
        placeholder={mode.sourcePlaceholder}
        maxLength={MAX_SOURCE_CHARS}
        onPaste={handlePaste}
      >
        <svelte:fragment slot="head">
          {#if modeId === 'translate'}
            <SheetHead
              side="source"
              label="From"
              hint={sourceHint}
              title={sourceLang}
              glyph={sourceLang === DETECT_LANGUAGE ? (findLanguage(guess)?.glyph ?? '?') : null}
              allowDetect={autoDetect}
              recents={recentLanguages}
              disabled={isRunning}
              onSelect={chooseSource}
            />
          {:else}
            <SheetHead
              side="source"
              label="Your text"
              title={guess ? plainName(guess) : 'Any language'}
              glyph={findLanguage(guess)?.glyph ?? 'Aa'}
            />
          {/if}
        </svelte:fragment>

        <svelte:fragment slot="start">
          <button class="block" type="button" on:click={handlePasteButton}>
            <ClipboardPaste size={17} aria-hidden="true" />
            Paste
          </button>
          <button class="block" type="button" on:click={() => fileInput?.click()}>
            <FileUp size={17} aria-hidden="true" />
            Open a text file
          </button>
        </svelte:fragment>

        <svelte:fragment slot="tools">
          <button
            class="tool"
            type="button"
            on:click={handleClear}
            disabled={!sourceText && !resultText}
            aria-label="Clear text"
            title={`Clear both sheets (${SHORTCUT_MODIFIER}+Shift+Backspace)`}
          >
            <Trash2 size={18} aria-hidden="true" />
          </button>
          <button
            class="tool"
            type="button"
            on:click={() => fileInput?.click()}
            aria-label="Open a text file"
            title="Open a text file, or drop one on the sheet"
          >
            <FileUp size={18} aria-hidden="true" />
          </button>
          <SpeakButton panel="source" text={sourceText} language={knownSourceLang} />
        </svelte:fragment>

        <svelte:fragment slot="actions">
          <span class="shortcut" aria-hidden="true">
            <kbd>{SHORTCUT_MODIFIER}</kbd><kbd>Enter</kbd>
          </span>
          <button
            class="block is-ink has-keyline run"
            type="button"
            on:click={isRunning ? handleStop : handleRun}
            disabled={!isRunning && !sourceText.trim()}
            title={isRunning ? 'Stop (Esc)' : `${mode.actionLabel} (${SHORTCUT_MODIFIER}+Enter)`}
            aria-keyshortcuts="Control+Enter Meta+Enter"
          >
            {#if isRunning}
              <Square size={16} aria-hidden="true" />
              Stop
            {:else}
              <svelte:component this={mode.icon} size={20} aria-hidden="true" />
              {mode.actionLabel}
            {/if}
          </button>
        </svelte:fragment>
      </TextAreaPanel>
      <input
        bind:this={fileInput}
        type="file"
        accept="text/*,.txt,.md,.markdown,.srt,.vtt,.csv"
        hidden
        on:change={handleFileInput}
      />
    </div>

    {#if modeId === 'translate'}
      <button
        class="block is-icon swap"
        type="button"
        on:click={handleSwap}
        disabled={isRunning}
        aria-label="Swap source and target languages"
        title="Swap languages and text"
      >
        <span class="swap-icon" style:transform={`rotate(${swapTurns * 180}deg)`}>
          <ArrowLeftRight size={20} aria-hidden="true" />
        </span>
      </button>
    {/if}

    <div class="side">
      <TextAreaPanel
        id="result-text"
        label={mode.resultLabel}
        value={shownResult}
        placeholder={mode.resultPlaceholder}
        maxLength={MAX_SOURCE_CHARS}
        readonly
        tinted
        busy={isRunning}
        note={staleNote}
        isCovered={isShowingChanges || (isRunning && !arrivingText)}
      >
        <svelte:fragment slot="head">
          <div class="result-head">
            {#if modeId === 'translate'}
              <SheetHead
                side="target"
                label="To"
                title={targetLang}
                recents={recentLanguages}
                disabled={isRunning}
                onSelect={chooseTarget}
              />
            {:else}
              <SheetHead
                side="target"
                label={presetChoices[modeId]}
                title={mode.resultLabel}
                glyph={findLanguage(guess)?.glyph ?? 'Aa'}
              />
            {/if}
            {#if isRunning}
              <BusyRule label={mode.busyMessage} />
            {/if}
          </div>
        </svelte:fragment>

        <svelte:fragment slot="cover">
          {#if isRunning}
            <ComposingLine
              source={sourceText}
              letters={modeId === 'translate'
                ? (findLanguage(targetLang)?.endonym ?? targetLang)
                : sourceText.slice(sourceText.length / 2)}
              label={mode.busyMessage}
            />
          {:else if resultOrigin}
            <ChangesView before={resultOrigin.source} after={resultText} />
          {/if}
        </svelte:fragment>

        <svelte:fragment slot="tools">
          <SpeakButton panel="result" text={isRunning ? '' : resultText} language={resultLang} />
          <button
            class="tool"
            type="button"
            on:click={handleDownload}
            disabled={!resultText || isRunning}
            aria-label="Save as a text file"
            title="Save as a text file"
          >
            <Download size={18} aria-hidden="true" />
          </button>
          {#if modeId !== 'translate'}
            <button
              class="tool"
              class:is-on={isShowingChanges}
              type="button"
              on:click={() => (isShowingChanges = !isShowingChanges)}
              disabled={!canCompare}
              aria-pressed={isShowingChanges}
              aria-label="Show what changed"
              title="Show what changed from your text"
            >
              <Diff size={18} aria-hidden="true" />
            </button>
            <button
              class="tool"
              type="button"
              on:click={handleUseAsSource}
              disabled={!resultText || isRunning}
              aria-label="Use as source"
              title="Use as source: move this to your side for another pass"
            >
              <CornerUpLeft size={18} aria-hidden="true" />
            </button>
          {/if}
        </svelte:fragment>

        <svelte:fragment slot="actions">
          <button
            class="block copy"
            class:is-done={copied}
            type="button"
            on:click={handleCopy}
            disabled={!resultText || isRunning}
            aria-label={copied ? 'Copied to clipboard' : `Copy ${mode.resultLabel.toLowerCase()}`}
            title={`Copy (${SHORTCUT_MODIFIER}+Shift+C)`}
          >
            {#if copied}
              <Check size={18} aria-hidden="true" />
              Copied
            {:else}
              <Copy size={18} aria-hidden="true" />
              Copy
            {/if}
          </button>
        </svelte:fragment>
      </TextAreaPanel>
    </div>
  </div>

  {#if modeId === 'proofread' && proofreadChanges}
    <ChangeList changes={proofreadChanges} />
  {/if}

  <div class="imprint">
    <button class="connection" type="button" on:click={onOpenSettings} title="Change in Settings">
      {providerLabel}, {modelLabel}
    </button>
    <p class="last-run">
      {#if lastRunMs > 0 && !isRunning}
        <span>{formatDuration(lastRunMs)}</span>
      {/if}
      <span class="status" role="status">{statusMessage}</span>
    </p>
  </div>
</section>

<HistoryDrawer
  isOpen={isHistoryOpen}
  onClose={onCloseHistory}
  onRestore={handleRestore}
  onStartKeeping={handleStartKeeping}
/>

<style>
  .workspace {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  .mode-row {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-2) var(--space-6);
  }

  .description {
    font-size: var(--text-lg);
    line-height: 1.35;
  }

  .option-area {
    display: flex;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-5);
    margin-block: var(--space-3) var(--space-4);
  }

  .notes-toggle {
    --travel: 3px;

    min-height: 34px;
    padding-inline: var(--space-3);
  }

  .notes-toggle.has-notes {
    --face: var(--color-mode-strong);
    --on-face: var(--color-paper);
  }

  .notes {
    display: grid;
    flex-shrink: 0;
    gap: 6px;
    margin-bottom: var(--space-4);
    padding: var(--space-3) var(--sheet-pad) var(--space-3);
  }

  .notes textarea {
    resize: vertical;
  }

  .notice {
    display: flex;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-3);
    margin-bottom: var(--space-4);
    padding: var(--space-2) var(--space-2) var(--space-2) var(--sheet-pad);
    border-radius: var(--radius-paper);
    background: var(--color-danger);
    color: var(--color-on-danger);
    font-size: var(--text-lg);
    font-weight: 600;
    line-height: 1.4;
  }

  .notice-icon {
    display: flex;
  }

  .notice p {
    flex: 1 1 240px;
    padding-block: 6px;
  }

  .notice-actions {
    display: flex;
    gap: 2px;
    margin-inline-start: auto;
  }

  .notice-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: var(--control-height);
    min-height: var(--control-height);
    padding-inline: 10px;
    border-radius: var(--radius-paper);
    font-size: var(--text-md);
    font-weight: 750;
    white-space: nowrap;
    transition: background-color var(--duration-fast) var(--ease-out);
  }

  .notice-button:hover {
    background: var(--color-danger-hover);
  }

  .notice-button:focus-visible {
    outline-color: currentcolor;
    outline-offset: -4px;
  }

  /* Two sheets side by side on the bench, with the swap block bridging them. */
  .spread {
    position: relative;
    display: grid;
    flex: 1;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: var(--sheet-gap);
    min-height: 330px;
  }

  .side {
    display: flex;
    min-width: 0;
    min-height: 0;
  }

  .is-drop-target {
    border-radius: var(--radius-paper);
    outline: 4px dashed var(--color-ink);
    outline-offset: 4px;
  }

  .result-head {
    position: relative;
  }

  .swap {
    --edge: var(--color-mode-edge);

    position: absolute;
    /* Level with the language blocks in the sheet heads. */
    top: 18px;
    left: calc(50% - var(--swap-size) / 2);
    width: var(--swap-size);
    height: var(--swap-size);

    --swap-size: 46px;
  }

  .swap-icon {
    display: flex;
    transition: transform var(--duration-slow) var(--ease-spring);
  }

  .run {
    min-width: 168px;
    min-height: 48px;
    padding-inline: var(--space-5);
    font-size: var(--text-lg);
    font-stretch: 106%;
    font-weight: 750;
  }

  .copy {
    min-width: 108px;
    min-height: 48px;
    font-size: var(--text-lg);
  }

  .shortcut {
    display: flex;
    gap: var(--space-1);
  }

  .imprint {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-1) var(--space-4);
    min-height: 40px;
    margin-top: var(--space-3);
    font-variant-numeric: tabular-nums;
  }

  .connection {
    min-width: 0;
    min-height: 32px;
    border-radius: var(--radius-paper);
    text-align: start;
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 4px;
    transition: text-decoration-color var(--duration-fast) var(--ease-out);
    overflow-wrap: anywhere;
  }

  .connection:hover {
    text-decoration-color: currentcolor;
  }

  .last-run {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 0 var(--space-3);
  }

  .status {
    font-weight: 650;
  }

  /* Keyboard hints mean nothing on touch screens, and need room to spare. */
  @media (hover: none), (width <= 1080px) {
    .shortcut {
      display: none;
    }
  }

  @media (width <= 960px) {
    .run {
      min-width: 0;
      padding-inline: var(--space-4);
    }
  }

  @media (width <= 760px) {
    .workspace {
      flex: none;
    }

    .description {
      display: none;
    }

    .option-area {
      margin-block: var(--space-3);
    }

    .notes-toggle {
      min-height: 40px;
    }

    .spread {
      display: flex;
      flex-direction: column;
      min-height: 0;
    }

    /* Between the sheets, in the path of the thumb. */
    .swap {
      --swap-size: 48px;

      position: static;
      align-self: center;
      margin-block: calc(-1 * var(--space-1)) 0;
    }

    .swap-icon {
      rotate: 90deg;
    }

    .imprint {
      flex-wrap: wrap;
    }

    .connection {
      min-height: var(--control-height-touch);
    }
  }

  /* The action fills whatever the tools leave of the row. */
  @media (width <= 480px) {
    .run {
      flex: 1;
      min-width: 158px;
    }
  }

  @media (forced-colors: active) {
    .notice {
      border: var(--rule-heavy) solid CanvasText;
    }
  }
</style>
