import { type PlayerForm, QUEUE_NAMES, type Queue } from './api';
import { MARK } from './css';
import { mapOf, teamLabels, VETO_MAP } from './page';
import { h, pct, put, type T } from './render';

// Matches both teams need on a map before the veto suggests banning or keeping it.
const HINT_MIN_MATCHES = 3;

// A team's matches and wins on a map, added up over its players.
interface MapScore {
  matches: number;
  wins: number;
}

// For each team, the map to ban (where the other team's win rate is furthest above its own) and
// the one to keep (the reverse), among the maps both teams played enough. Nothing when fewer than
// two maps qualify, so the decider gets no hint.
export function vetoHints(tiles: { map: string; records: MapScore[] }[]) {
  const rate = (r: MapScore) => r.wins / r.matches;
  const fair = tiles.filter((tile) => tile.records.every((r) => r.matches >= HINT_MIN_MATCHES));
  return [0, 1].map((i) => {
    const hints = new Map<string, 'ban' | 'pick'>();
    if (fair.length < 2) return hints;
    const edges = fair
      .map((tile) => ({ map: tile.map, edge: rate(tile.records[i]!) - rate(tile.records[1 - i]!) }))
      .sort((a, b) => a.edge - b.edge);
    const worst = edges[0]!;
    const best = edges[edges.length - 1]!;
    if (worst.edge < 0) hints.set(worst.map, 'ban');
    if (best.edge > 0) hints.set(best.map, 'pick');
    return hints;
  });
}

// Map record of a team: its players' matches on the map, added up. known: players whose form is in.
export function teamRecord(forms: (PlayerForm | undefined)[], map: string) {
  const sum = { matches: 0, wins: 0, kills: 0, deaths: 0, damage: 0, rounds: 0 };
  let known = 0;
  let detailed = true;
  for (const form of forms) {
    if (!form) continue;
    known++;
    const record = form.maps.find((m) => m.map === map);
    if (!record) continue;
    if (record.kills == null) detailed = false;
    for (const key of Object.keys(sum) as (keyof typeof sum)[]) sum[key] += record[key] ?? 0;
  }
  return { ...sum, known, detailed };
}

// One block per team, team 1 in the tile's top left corner and team 2 in the top right: the team
// tag in the team's color, then value and label rows (win rate with its matches, K/D, ADR). The
// better of the two teams' values is green.
const TILE =
  'tools:absolute tools:top-6 tools:z-2 tools:grid tools:grid-cols-[auto_auto] tools:items-baseline tools:gap-x-4 tools:gap-y-1 tools:px-6 tools:py-4 tools:rounded-[6px] tools:bg-black/75 tools:text-white tools:font-ui tools:text-[11px]/[1.15] tools:font-semibold tools:tabular-nums tools:pointer-events-auto';
const SIDE = ['tools:left-6', 'tools:right-6'];
const HINT =
  'tools:ml-5 tools:px-4 tools:rounded-[3px] tools:text-[9px] tools:font-extrabold tools:tracking-[0.06em] tools:uppercase tools:text-white';
const HINT_COLOR = { ban: 'tools:bg-[hsl(0_70%_48%)]', pick: 'tools:bg-[hsl(142_60%_34%)]' };

export function createVeto(t: T) {
  // Win rate, K/D and ADR of a team on a map, as numbers (null when there is nothing to count)
  // and as text.
  function teamStats(r: ReturnType<typeof teamRecord>) {
    const played = r.matches > 0;
    const full = played && r.detailed;
    const wr = played ? pct(r.wins, r.matches) : null;
    const kd = full ? (r.deaths ? r.kills / r.deaths : r.kills) : null;
    const adr = full && r.rounds ? r.damage / r.rounds : null;
    return [
      { value: wr, text: wr == null ? '—' : `${wr}%`, label: t('statsOfMatches', { n: r.matches }) },
      ...(r.detailed
        ? [
            { value: kd, text: kd == null ? '—' : kd.toFixed(2), label: 'K/D' },
            { value: adr, text: adr == null ? '—' : String(Math.round(adr)), label: 'ADR' },
          ]
        : []),
    ];
  }

  // The veto's map tiles: each team's record there, and the map each team should ban or keep.
  // teams: each team's players' forms.
  function renderVeto(queue: Queue, teams: (PlayerForm | undefined)[][]) {
    const labels = teamLabels();
    const tiles: { tile: HTMLElement; map: string; records: ReturnType<typeof teamRecord>[] }[] = [];
    for (const tile of document.querySelectorAll<HTMLElement>(VETO_MAP)) {
      const map = mapOf(tile);
      if (!map || tile.dataset.state === 'banned') {
        for (const el of tile.querySelectorAll(`:scope > [${MARK}]`)) el.remove();
        continue;
      }
      const records = teams.map((forms) => teamRecord(forms, map));
      if (records.some((r) => !r.known)) continue;
      tiles.push({ tile, map, records });
    }
    const hints = vetoHints(tiles);
    const hintText = (hint: 'ban' | 'pick') => t(hint === 'ban' ? 'statsBan' : 'statsPick');
    const hintTitle = (hint: 'ban' | 'pick') => t(hint === 'ban' ? 'statsBanHint' : 'statsPickHint');

    for (const { tile, map, records } of tiles) {
      // Older API on one side only (a cached answer): show the win rate alone on both.
      const detailed = records.every((r) => r.detailed);
      const stats = records.map((r) => teamStats({ ...r, detailed }));
      const title =
        t('statsMapTitle', { queue: QUEUE_NAMES[queue] }) +
        records
          .map((r, i) => {
            const rows = stats[i]!;
            const line =
              rows[0]!.value == null
                ? t('statsNoMapMatches')
                : [t('statsMapLine', { rate: rows[0]!.value, wins: r.wins, matches: r.matches })]
                    .concat(rows.slice(1).map((row) => `${row.label} ${row.text}`))
                    .join(', ');
            const hint = hints[i]!.get(map);
            return `\n${labels[i]!.name}: ${line}${hint ? ` (${hintTitle(hint)})` : ''}`;
          })
          .join('');
      if (getComputedStyle(tile).position === 'static') tile.style.position = 'relative';
      stats.forEach((rows, i) => {
        const other = stats[1 - i]!;
        const { tag, color } = labels[i]!;
        const hint = hints[i]!.get(map);
        const content = [
          h(
            'span',
            { class: 'tools:col-span-full tools:font-bold tools:text-[var(--team,#fff)]', style: `--team:${color}` },
            tag,
            ...(hint ? [h('span', { class: `${HINT} ${HINT_COLOR[hint]}` }, hintText(hint))] : []),
          ),
          ...rows.flatMap((row, k) => {
            const vs = other[k]?.value;
            const best = row.value != null && vs != null && row.value > vs;
            return [
              h('span', { class: `tools:text-right ${best ? 'tools:text-[hsl(142_70%_60%)]' : ''}` }, row.text),
              h('span', { class: 'tools:text-[10px] tools:font-medium tools:opacity-65' }, row.label),
            ];
          }),
        ];
        const key = `${queue}:${map}:${tag}:${color}:${hint}:${rows.map((row) => row.text + row.label)}:${other.map((row) => row.text)}`;
        put(tile, `map-${i + 1}`, `${TILE} ${SIDE[i]}`, key, content, title);
      });
    }
  }

  return { renderVeto };
}
