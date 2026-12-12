/** Height of one pitch row, in px. */
export const ROW = 14;
/** Px near a note's right edge that resizes instead of moving. */
export const EDGE = 7;
/** Width of the piano keys column plus a little slack, in px. */
export const KEYS_WIDTH = 56;

/** Zoom levels, in px per beat. */
export const DEFAULT_ZOOM = 56;
export const MIN_ZOOM = 20;
export const MAX_ZOOM = 160;
/** The narrowest zoom used when fitting the whole song to the width. */
export const MIN_FIT_ZOOM = 32;
export const ZOOM_STEP = 12;

/** Length in beats of a new note before the user has drawn or resized one. */
export const DEFAULT_NOTE_LENGTH = 1;
