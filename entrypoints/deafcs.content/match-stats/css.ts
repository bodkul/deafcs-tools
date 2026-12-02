// The attributes that mark what Player & Map Stats adds to the page, and the CSS it needs for the
// site's own elements. Its own blocks are styled with tools: classes (render.ts, veto.ts).
export const MARK = 'data-deafcs-stats';
// On <html> while the details (matches and ELO, maps, roles) are shown; the four numbers alone
// otherwise. Written out in render.ts's classes too (tools:[[data-deafcs-stats-details]_&]:flex).
export const DETAILS = 'data-deafcs-stats-details';
export const STYLE_ID = 'deafcs-match-stats';

// The pick card is a fixed-height row (avatar, name, ELO) with no room to spare: the stats go
// on a line of their own under it, inside the card's border.
export const CSS = `
  .draft-player-card:has(> [${MARK}="player"]) {
    height: auto !important;
    min-height: 3.5rem;
    flex-wrap: wrap;
    row-gap: 0;
    padding-bottom: 6px;
  }
`;
