// Styles of Player & Map Stats, and the attributes that mark what it adds to the page.
export const MARK = 'data-deafcs-stats';
// On <html> while the details (matches and ELO, maps, roles) are shown; the four numbers alone otherwise.
export const DETAILS = 'data-deafcs-stats-details';
export const STYLE_ID = 'deafcs-match-stats';

// The pick card is a fixed-height row (avatar, name, ELO) with no room to spare: the stats go
// on a line of their own under it, inside the card's border. No max-width on the line: it caps
// the 100% basis, and then the line fits next to the name (which shrinks to nothing) and never wraps.
export const CSS = `
  .draft-player-card:has(> [${MARK}="player"]) {
    height: auto !important;
    min-height: 3.5rem;
    flex-wrap: wrap;
    row-gap: 0;
    padding-bottom: 6px;
  }
  /* A player's block: the four main numbers, then the details (matches counted and the ELO they
     brought, the most played maps, the role scores). The details show in place while they are on
     (a click on the numbers), else in a card while the pointer is on the block. */
  :is([${MARK}="player"], [${MARK}="row"]), [${MARK}] .details {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  :is([${MARK}="player"], [${MARK}="row"]), [${MARK}="pop"] {
    flex: 0 0 100%;
    margin-top: 5px;
    font: 500 12px/1.2 system-ui, -apple-system, "Segoe UI", sans-serif;
    font-variant-numeric: tabular-nums;
    color: hsl(var(--muted-foreground));
    white-space: nowrap;
  }
  [${MARK}] b { color: hsl(var(--foreground)); font-weight: 700; }
  [${MARK}] .good, [${MARK}] b.good { color: hsl(142 65% 55%); }
  [${MARK}] .bad, [${MARK}] b.bad { color: hsl(0 75% 65%); }
  html:not([${DETAILS}]) :is([${MARK}="player"], [${MARK}="row"]) > .details { display: none; }
  /* Shown in place: a card of its own under the numbers, like the one on hover. */
  [${MARK}="player"] > .details {
    padding: 6px;
    border: 1px solid hsl(var(--border));
    border-radius: 6px;
    background: hsl(var(--foreground) / 0.03);
  }
  [${MARK}] .stats { cursor: pointer; }
  /* The details card, on top of everything, under (or over) the hovered block. */
  [${MARK}="pop"] {
    position: fixed;
    z-index: 2147483000;
    box-sizing: border-box;
    margin: 0;
    padding: 8px;
    border: 1px solid hsl(var(--border));
    border-radius: 8px;
    background: hsl(var(--popover, var(--card)));
    box-shadow: 0 10px 30px -8px rgb(0 0 0 / 0.6);
    pointer-events: none;
  }
  [${MARK}] .meta {
    display: flex;
    justify-content: space-between;
    gap: 6px;
    padding: 0 2px;
    font-size: 11px;
  }
  [${MARK}] .meta .elo { font-weight: 700; }
  /* Four equal cells (value over label) on a quiet strip, so the numbers line up from card to
     card and row to row whatever their width. */
  [${MARK}] .stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    padding: 3px 0;
    border-radius: 6px;
    background: hsl(var(--foreground) / 0.05);
  }
  [${MARK}] .stats > span {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  [${MARK}] .stats > span + span { border-left: 1px solid hsl(var(--foreground) / 0.08); }
  [${MARK}] .stats > .empty { grid-column: 1 / -1; }
  [${MARK}] .stats b { font-size: 12.5px; line-height: 1.15; }
  [${MARK}] .l {
    font-size: 9px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    opacity: 0.8;
  }
  /* The details' width decides the role labels below (a container query can't
     style the container itself, so the container is the details, not the roles grid). */
  [${MARK}] .details { container-type: inline-size; }
  /* The maps, four to a row (the pool of eight on two), each a tile of its own like the role
     cells: short name and matches on top, K/D under them. A map's numbers stay together and
     apart from the next map's (on one line, "ANC 19 0.70 ANU 20 0.55" read as a jumble), and a
     tile needs ~40px, so four fit on every card. */
  [${MARK}] .maps {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 3px;
  }
  [${MARK}] .maps > span {
    display: grid;
    grid-template-columns: auto auto;
    justify-content: center;
    align-items: baseline;
    column-gap: 3px;
    padding: 2px 0 3px;
    border-radius: 4px;
    background: hsl(var(--foreground) / 0.05);
  }
  [${MARK}] .maps .n { color: hsl(var(--foreground)); font-size: 9.5px; font-weight: 700; letter-spacing: 0.03em; }
  [${MARK}] .maps .c { font-size: 9.5px; opacity: 0.6; }
  [${MARK}] .maps b { grid-column: 1 / -1; font-size: 12px; text-align: center; }
  [${MARK}] .maps .none { opacity: 0.45; }
  [${MARK}] .maps .none b { font-weight: 500; }
  /* Role scores, one cell each in the role's color; the player's roles (50 and up) stand out.
     Short names where the cells are narrow (the scoreboard). */
  [${MARK}] .roles {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(30px, 1fr));
    gap: 3px;
  }
  [${MARK}] .role {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 2px 0 3px;
    border-radius: 4px;
    color: var(--role);
    background: color-mix(in srgb, var(--role) 8%, transparent);
    opacity: 0.6;
  }
  [${MARK}] .role.on { background: color-mix(in srgb, var(--role) 20%, transparent); opacity: 1; }
  [${MARK}] .role .l { font-size: 8.5px; font-weight: 700; letter-spacing: 0.03em; opacity: 1; }
  [${MARK}] .role b { color: inherit; font-size: 12px; }
  [${MARK}] .role .short, [${MARK}="row"] .role .full { display: none; }
  [${MARK}="row"] .role .short { display: inline; }
  /* Full names ("CLUTCHER") need ~50px a cell: short ones below that (a free player's card), all
     five on one row. The hover card (282px inside) and the team panels keep the full names. */
  @container (max-width: 262px) {
    [${MARK}] .role .full { display: none; }
    [${MARK}] .role .short { display: inline; }
  }
  /* Scoreboard name cell (220px, 110px on phones): one thin line under the player, so the row
     barely grows, and the details only on hover. Past the report button's spacer (20px + 4px gap)
     so it starts at the avatar; the top margin clears the career level badge, which hangs 6px
     below the avatar. */
  [${MARK}="row"] { margin: 6px 0 0 24px; }
  [${MARK}="row"] > .details { display: none !important; }
  /* The four numbers on one thin line, on the pick cards and on the scoreboard alike (the details
     in the card on hover). On the scoreboard, one line whatever the cell's width (it is narrower
     on some matches): spread over it, tight; wrapped only on phones. */
  :is([${MARK}="player"], [${MARK}="row"]) .stats {
    display: flex;
    justify-content: space-between;
    column-gap: 4px;
    max-width: 190px;
    padding: 0;
    background: none;
  }
  [${MARK}="row"] .stats { cursor: default; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats > span { flex-direction: row; align-items: baseline; gap: 2px; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats > span + span { border-left: 0; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats b { font-size: 11.5px; }
  :is([${MARK}="player"], [${MARK}="row"]) .stats .l { font-size: 8.5px; letter-spacing: 0.03em; }
  @media (max-width: 767px) {
    [${MARK}="row"] { margin-left: 0; }
    [${MARK}="row"] .stats { flex-wrap: wrap; justify-content: flex-start; column-gap: 6px; }
  }
  /* Team averages under the panel header (name, average ELO), above the slot pips. */
  [${MARK}="team"] {
    display: flex;
    flex-wrap: wrap;
    column-gap: 8px;
    margin: -6px 0 10px;
    font: 500 12px/1.25 system-ui, -apple-system, "Segoe UI", sans-serif;
    font-variant-numeric: tabular-nums;
    color: hsl(var(--muted-foreground));
  }
  [${MARK}="team"] b { color: hsl(var(--foreground)); font-weight: 600; }
  /* One block per team, team 1 in the tile's top left corner and team 2 in the top right: the
     team tag in the team's color, then value and label rows (win rate with its matches, K/D,
     ADR). The better of the two teams' values is green. */
  [${MARK}^="map-"] {
    position: absolute;
    top: 6px;
    z-index: 2;
    display: grid;
    grid-template-columns: auto auto;
    align-items: baseline;
    column-gap: 4px;
    row-gap: 1px;
    padding: 4px 6px;
    border-radius: 6px;
    background: rgb(0 0 0 / 0.75);
    color: #fff;
    font: 600 11px/1.15 system-ui, -apple-system, "Segoe UI", sans-serif;
    font-variant-numeric: tabular-nums;
    pointer-events: auto;
  }
  [${MARK}="map-1"] { left: 6px; }
  [${MARK}="map-2"] { right: 6px; }
  [${MARK}^="map-"] .tag { grid-column: 1 / -1; font-weight: 700; color: var(--team, #fff); }
  [${MARK}^="map-"] .v { text-align: right; }
  [${MARK}^="map-"] .v.best { color: hsl(142 70% 60%); }
  [${MARK}^="map-"] .l { font-size: 10px; font-weight: 500; opacity: 0.65; }
  [${MARK}^="map-"] .hint {
    margin-left: 5px;
    padding: 0 4px;
    border-radius: 3px;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: #fff;
  }
  [${MARK}^="map-"] .hint.ban { background: hsl(0 70% 48%); }
  [${MARK}^="map-"] .hint.pick { background: hsl(142 60% 34%); }
`;
