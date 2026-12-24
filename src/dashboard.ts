import { GRIP, sections, type Surface } from './course'
import { asset } from './render'
import { roster } from './roster'
import { rollTest } from './rig'
import { CHAOS_EFFECTS, N } from './physics'
import { interval, quantile, summarize, circularity, type Trial } from './stats'

export const get = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T
export const percent = (x: number, digits = 1) => `${(x * 100).toFixed(digits)}%`
export const seconds = (t: number | null) => t === null ? '–' : `${t.toFixed(2)} s`
export const logo = (id: number) => `<img class="logo" data-brand="${roster[id].id}" width="23" height="23" src="${asset(roster[id].asset)}" alt="" decoding="async">`
const tableNames = (ids: number[]) => `<tr><th scope="col"><span class="sr-only">Logo</span></th>${ids.map(id => `<th scope="col" title="${roster[id].name}">${logo(id)}<span class="sr-only">${roster[id].name}</span></th>`).join('')}</tr>`

export function rig() {
  const cols = ['ice', 'track', 'glue'] as const
  const table = [undefined, 7].map((id, i) => `<tr><th scope="row">${i === 0 ? 'Control disc' : 'OpenAI'}</th>${cols.map(mode => {
    const { slip } = rollTest(mode, id)
    return `<td class="${mode === 'track' ? 'selected' : ''}">${slip === null ? '–' : percent(slip)}</td>`
  }).join('')}</tr>`).join('')
  get('rig').innerHTML = `<table class="matrix rig"><thead><tr><th scope="col">Slip</th><th scope="col">Ice</th><th scope="col">Track</th><th scope="col">Glue</th></tr></thead><tbody>${table}</tbody></table>`
}

const footnotes = [
  'Four corners in a trench coat.', 'Designed to reason. Tested for falling.', 'Technically an edge device.', 'Aquatic brand; terrestrial test conditions.',
  'Pixels fell exactly as specified.', 'An X without an x-axis advantage.', 'Constitutional; still subject to gravity.', 'Near-round. No longer stuck in slide mode.',
  'A single letter still has to clear the hairpin.', 'The eye is round. The course is not.',
]

export function cards(report?: ReturnType<typeof summarize>, field = N) {
  get('model-cards').innerHTML = roster.slice(0, field).map(({ name, org }, id) => {
    const rotation = report ? quantile(report.turns[id]) : null
    return `<article class="model-card">${logo(id)}<strong>${name}</strong><span>${org}</span><div class="index-meter" aria-hidden="true"><span style="--fill:${percent(circularity[id])}"></span></div><div class="card-metric"><span>Rollability</span><strong>${(100 * circularity[id]).toFixed(1)}</strong></div><div class="card-metric"><span>Spin rate</span><strong>${rotation === null ? '–' : `${rotation.toFixed(2)} rev/s`}</strong></div><p>${footnotes[id]}</p></article>`
  }).join('')
}

export function dashboard(trials: Trial[], base: number, surface: Surface, requested: number, chaos: boolean) {
  const report = summarize(trials)
  const { count, wins, times, pairs, decisions, splits, lanes, record, noWinner, interference, interferenceTotals } = report
  if (!count) return
  const ids = Array.from({ length: report.wins.length }, (_, id) => id)
  const field = ids.length
  get('dashboard').hidden = false
  get('batch-placeholder').hidden = true
  get('report-meta').innerHTML = `<span>${count.toLocaleString()} / ${requested.toLocaleString()} TRIALS</span><span>SEED ${base}</span><span>GRIP μ ${GRIP[surface]}</span><span>${chaos ? 'CHAOS ON' : 'CLASSIC'}</span><span>${field} ENTRANTS</span><span>${noWinner} NO WINNER</span>${record ? `<button class="record" type="button" data-replay="${record.seed}">Replay record · ${roster[record.id].name} ${seconds(record.seconds)} ↗</button>` : ''}`
  const sorted = ids.toSorted((i, j) => wins[j] - wins[i] || (quantile(times[i]) ?? Infinity) - (quantile(times[j]) ?? Infinity))
  const domain = Math.max(0.2, ...wins.map(n => interval(n, count)[1]))
  get('leaderboard').innerHTML = `<div class="leader-head micro"><span>MODEL</span><span>WIN SHARE</span><span>P50</span><span>DNF</span></div>${sorted.map((id, rank) => {
    const { name, ink } = roster[id], [lo, hi] = interval(wins[id], count), share = wins[id] / count
    const info = `${wins[id]} / ${count}, ${percent(share)}; 95% Wilson CI ${percent(lo)} to ${percent(hi)}`
    return `<div class="leader-row"><div class="leader-brand" title="Rank ${rank + 1}">${logo(id)}<strong>${name}</strong></div><div class="win-cell"><div class="win-track" title="${info}" role="img" aria-label="${info}"><i style="--fill:${percent(share / domain)};--ink:${ink}"></i><b style="--lo:${percent(lo / domain)};--hi:${percent((hi - lo) / domain)}"></b></div><span>${percent(share)}</span></div><span>${seconds(quantile(times[id]))}</span><span>${count - times[id].length}</span></div>`
  }).join('')}`
  get('matrix').innerHTML = `<table class="matrix" aria-label="Pairwise win probabilities"><thead>${tableNames(ids)}</thead><tbody>${ids.map(id => `<tr><th scope="row" title="${roster[id].name}">${logo(id)}<span class="sr-only">${roster[id].name}</span></th>${ids.map(opp => {
    const count = decisions[id][opp], won = pairs[id][opp], p = count ? won / count : 0.5
    const background = p > 0.5 ? `color-mix(in srgb, #b5d75c ${percent((p - 0.5) * 1.8)}, #f0f1e7)` : `color-mix(in srgb, #e69977 ${percent((0.5 - p) * 1.8)}, #f0f1e7)`
    return `<td style="--heat:${background}" title="${id === opp || !count ? 'No matchup' : `${roster[id].name} over ${roster[opp].name}: ${won}/${count}`}">${id === opp || !count ? '·' : percent(p, 0)}</td>`
  }).join('')}</tr>`).join('')}</tbody></table>`
  get('splits').innerHTML = `<table class="matrix split-table" aria-label="Median duration by sector"><thead>${tableNames(ids)}</thead><tbody>${sections.map((sector, j) => {
    const values = ids.map(id => quantile(splits[id][j]))
    const min = Math.min(...values.filter(x => x !== null))
    return `<tr><th scope="row" title="${sector.name}">${sector.id}<span class="sr-only"> ${sector.name}</span></th>${values.map((v, i) => `<td class="${v === min ? 'selected' : ''}" title="${sector.name}, ${roster[i].name}: ${splits[i][j].length} completed">${v === null ? '–' : v.toFixed(2)}</td>`).join('')}</tr>`
  }).join('')}</tbody></table>`
  const totals = interferenceTotals.map(({ hits, dnfsAfterTouch }) => `${hits} touches · ${dnfsAfterTouch} DNFs after touch`)
  get('interference').innerHTML = `<div class="scroll-table"><table class="interference-table"><thead><tr><th scope="col">LOGO</th>${CHAOS_EFFECTS.map(({ name }) => `<th scope="col">${name}</th>`).join('')}</tr></thead><tbody>${ids.map(id => `<tr><th scope="row">${logo(id)}${roster[id].name}</th>${interference[id].map(({ hits, dnfsAfterTouch }, effectIndex) => `<td title="${hits} touches; ${dnfsAfterTouch} were followed by a DNF. This is descriptive, not causal.">${hits} / ${dnfsAfterTouch}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="micro chart-foot">TOUCHES / DNFs AFTER TOUCH: ${totals.join(' · ')}. A DNF after a touch is not evidence the effect caused it.</p>`
  get('lanes').innerHTML = `<div class="lane-caption micro"><span>LEFT EDGE</span><span>RIGHT EDGE</span></div><div class="lane-chart" style="--slots:${lanes.length}">${lanes.map((wins, i) => `<div class="lane-item"><span>${percent(wins / count)}</span><span class="lane-stem"><i style="--fill:${percent(wins / Math.max(1, ...lanes))}"></i></span><strong>${i + 1}</strong></div>`).join('')}</div><p class="micro chart-foot">WIN RATE USES ALL TRIALS, INCLUDING NO-WINNER RUNS.</p>`
  cards(report, field)
}
