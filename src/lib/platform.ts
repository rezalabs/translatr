const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform);

/** The key named in shortcut hints. Handlers accept both Ctrl and Cmd. */
export const SHORTCUT_MODIFIER = isMac ? 'Cmd' : 'Ctrl';
