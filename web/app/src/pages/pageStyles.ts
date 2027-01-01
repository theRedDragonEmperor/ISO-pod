/** Styles shared across pages for consistent gutters, cards, controls, and pills. */

/** Album and playlist footer (report §3): 13px/18px secondary, release line, counts, label. */
export const detailFooter = 'mx-(--body-gutter) mt-[34px] px-3 pb-10 type-body-tall text-secondary';

/**
 * See All grids: the shelf's column counts, wrapping instead of scrolling
 * (report §2). `data-wide` for video lockups.
 */
export const seeAllGrid =
  'mx-(--body-gutter) mt-5 mb-10 grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-x-5 gap-y-6 data-wide:grid-cols-[repeat(auto-fill,minmax(240px,1fr))] min-[1260px]:grid-cols-5 min-[1260px]:data-wide:grid-cols-4 min-[1580px]:grid-cols-6';

/** A track list under a See All grid. */
export const seeAllTracks = 'pt-7';

/** Shared card surface for section panels across Home, Replay, Spotify, and Library. */
export const pageCard = 'rounded-card border border-divider/70 bg-quinary/70 p-4 sm:p-5';
export const pageStatCard = 'rounded-card-sm border border-divider/70 bg-quinary/70 p-4';

/** Shared control primitives for consistent heights, radii, and focus rings across pages. */
export const primaryButton =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control bg-key-bg px-4 type-callout-emphasized text-white transition-[filter,transform,opacity] hover:brightness-110 active:scale-95 disabled:opacity-50';
export const secondaryButton =
  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-control border border-divider bg-quinary px-3.5 type-callout-emphasized text-secondary transition-colors hover:bg-quaternary hover:text-primary active:scale-95 disabled:opacity-50';
export const compactButton =
  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-quinary px-3 type-callout-emphasized text-secondary transition-colors hover:bg-quaternary hover:text-primary active:scale-95 disabled:opacity-50';
export const pageInput =
  'h-9 min-w-0 flex-1 rounded-control border border-divider bg-quaternary px-3 type-body text-primary placeholder:text-tertiary focus:outline-none focus:ring-2 focus:ring-key/50 transition-[border-color,box-shadow,background-color]';
export const pillTag =
  'inline-flex items-center gap-1.5 rounded-pill border border-divider bg-quinary/75 px-3 py-1.5 type-caption font-semibold text-primary';
