import { loadArt, loadBlood } from "./blood-abi"
import '@fontsource-variable/space-grotesk/wght.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'
import { chaosFromURL, hazards } from './chaos'
import { GRIP, sections, type Surface } from './course'
import { cards, dashboard, get, logo, rig, seconds } from './dashboard'
import { race, type Field } from './physics'
import { painter } from './render'
import { roster } from './roster'
import type { Trial } from './stats'

const FIRST_SEED = 314159
const seedField = get<HTMLInputElement>('seed'), surfaceField = get<HTMLSelectElement>('surface')
const speedField = get<HTMLSelectElement>('speed'), overviewField = get<HTMLInputElement>('overview'), hullsField = get<HTMLInputElement>('outline')
const play = get<HTMLButtonElement>('play'), stageMode = get('stage-mode'), clock = get('clock')
const fieldInput = get<HTMLSelectElement>('field'), fieldCount = get('field-count')
const chaosField = get<HTMLInputElement>('chaos'), hazardCallout = get('hazard-callout')
const canvas = get<HTMLCanvasElement>('track'), draw = painter(canvas)
const url = new URL(location.href)
const parseSeed = (value: string | null) => value && /^\d+$/.test(value) && Number(value) <= 0xffffffff ? Number(value) : FIRST_SEED
const parseSurface = (value: string | null): Surface => value && Object.hasOwn(GRIP, value) ? value as Surface : 'track'
seedField.value = String(parseSeed(url.searchParams.get('seed')))
surfaceField.value = parseSurface(url.searchParams.get('surface'))
chaosField.checked = chaosFromURL(url.searchParams)
fieldInput.value = url.searchParams.get('field') === '8' || (!url.searchParams.has('field') && url.searchParams.has('seed')) ? '8' : '10'
await loadBlood().then(() => loadArt()).catch(error => {
  stageMode.textContent = 'BLOOD WASM COULD NOT START'
  play.disabled = true; get<HTMLButtonElement>('run').disabled = true
  throw error
})
let seed = parseSeed(seedField.value), surface = parseSurface(surfaceField.value), chaos = chaosField.checked, field: Field = fieldInput.value === '8' ? 8 : 10
let sim = race(seed, surface, chaos, field), playing = false, lastFrame = 0, frame = 0, lastBoardAt = -1
const metricWorld = field === 10 ? sim : race(seed, surface, false, 10)
const roundness = roster.map((_, id) => metricWorld.roundness(id))
if (metricWorld !== sim) metricWorld.dispose()
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

get('sectors').innerHTML = sections.map(({ id, name, detail }) => `<div title="${detail}"><span>${id}</span><strong>${name}</strong><span class="sr-only">${detail}</span></div>`).join('')

function replaceURL() {
  const link = new URL(location.href)
  link.searchParams.set('seed', String(seed)); link.searchParams.set('surface', surface); link.searchParams.set('chaos', chaos ? '1' : '0'); link.searchParams.set('field', String(field))
  history.replaceState(null, '', link)
}

function refreshBoard(view = sim.spectate(0, 1, false, false)) {
  const currentSector = sections[view.sector]
  const scores = Array.from(view.ids, (id, rank) => ({ id, ...sim.entrants[id], pct: view.progress[rank] }))
  const sectorLabel = get('sector-label')
  sectorLabel.textContent = `${currentSector.id} / ${currentSector.name}`
  get('completed').textContent = `${view.finished} / ${field} FINISHED`
  get('standings').innerHTML = scores.map(({ id, finish, lane, pct }, rank) => {
    return `<div class="standing"><span class="position">${String(rank + 1).padStart(2, '0')}</span>${logo(id)}<span class="standing-brand"><strong>${roster[id].name}</strong><small>GRID ${String(lane + 1).padStart(2, '0')}</small></span><span class="standing-value">${finish !== null ? seconds(finish) : sim.done() ? 'DNF' : sim.seconds === 0 ? '–' : `${pct}%`}</span></div>`
  }).join('')
  const messages = ['“The start order is randomized. The laws of motion declined to comment.”', '“Teams are reminded that their logos may not appeal a collision.”', '“We have added agentic behavior. The agents are the bats.”', '“Several logos are currently pivoting.”', '“All entrants must fit inside the context window.”', '“The timing beam is not an LLM judge.”']
  get('director').textContent = sim.done() ? (view.finished ? `“${roster[scores[0].id].name} wins in ${seconds(scores[0].finish)}. This does not constitute investment advice.”` : '“Nobody crossed the finish. The research remains inconclusive.”') : messages[Number(currentSector.id) - 1]
  const sectorNodes = get('sectors').children
  for (const [i, node] of Array.from(sectorNodes).entries()) node.classList.toggle('current-sector', i === Number(currentSector.id) - 1)
}
function refreshState() {
  const status = sim.done() ? 'COMPLETE' : playing ? 'LIVE' : sim.seconds ? 'PAUSED' : 'STAGED'
  play.innerHTML = playing ? '<span aria-hidden="true">Ⅱ</span> Pause' : sim.done() ? '<span aria-hidden="true">↺</span> Replay seed' : sim.seconds ? '<span aria-hidden="true">▶</span> Resume' : '<span aria-hidden="true">▶</span> Release the logos'
  stageMode.textContent = status === 'STAGED' ? 'READY FOR RELEASE' : status
  canvas.dataset.state = status.toLowerCase()
  get('live-indicator').dataset.live = String(playing)
  get('live-indicator').querySelector('b')!.textContent = status
  get('camera-indicator').textContent = overviewField.checked ? 'CAM 02 / WIDE' : 'CAM 01 / FOLLOW'
}
function render(at: number) {
  frame = 0
  const elapsed = lastFrame ? (at - lastFrame) * 0.001 : 0
  lastFrame = at
  const view = sim.spectate(elapsed, Number(speedField.value), playing, reducedMotion.matches)
  if (playing && view.complete) { playing = false; refreshState(); refreshBoard(view) }
  clock.textContent = view.time.toFixed(2)
  const hazard = hazards[view.event - 1]
  const label = hazard ? `INTERFERENCE / ${hazard.name}` : ''
  if (hazardCallout.textContent !== label) hazardCallout.textContent = label
  hazardCallout.hidden = !hazard
  if (view.time - lastBoardAt > 0.18) { refreshBoard(view); lastBoardAt = view.time }
  draw(sim, view.target, overviewField.checked, hullsField.checked)
  if (playing || view.settling) requestDraw()
}
function requestDraw() { if (!frame) frame = requestAnimationFrame(render) }
function reset(updateURL = true) {
  seed = parseSeed(seedField.value); surface = parseSurface(surfaceField.value); chaos = chaosField.checked
  seedField.value = String(seed)
  field = fieldInput.value === '8' ? 8 : 10
  fieldCount.textContent = String(field)
  sim.dispose()
  sim = race(seed, surface, chaos, field); playing = false; lastFrame = 0; lastBoardAt = -1
  if (updateURL) replaceURL()
  refreshState(); refreshBoard(); requestDraw()
}
new ResizeObserver(requestDraw).observe(canvas)
play.addEventListener('click', () => {
  if (sim.done()) reset()
  playing = !playing; lastFrame = 0; refreshState(); requestDraw()
})
seedField.addEventListener('change', () => reset())
surfaceField.addEventListener('change', () => reset())
chaosField.addEventListener('change', () => reset())
fieldInput.addEventListener('change', () => reset())
get('replay').addEventListener('click', () => reset())
get('new-seed').addEventListener('click', () => { seedField.value = String(crypto.getRandomValues(new Uint32Array(1))[0]); reset() })
for (const field of [overviewField, hullsField]) field.addEventListener('change', () => { refreshState(); requestDraw() })
if (reducedMotion.matches) overviewField.checked = true

async function copy(button: HTMLElement, text: string, fallback: string) {
  try {
    await navigator.clipboard.writeText(text)
    button.textContent = 'Copied ✓'
    setTimeout(() => { button.textContent = fallback }, 1800)
  } catch { window.prompt('Copy this text:', text) }
}
get('copy-race').addEventListener('click', e => {
  const link = new URL(location.href)
  link.searchParams.set('seed', String(seed)); link.searchParams.set('surface', surface); link.searchParams.set('chaos', chaos ? '1' : '0'); link.searchParams.set('field', String(field)); link.hash = 'arena'
  void copy(e.currentTarget as HTMLElement, link.href, 'Copy replay link ↗')
})
get('bibtex').addEventListener('click', e => {
  const home = new URL('./', location.href)
  void copy(e.currentTarget as HTMLElement, `@misc{logobench,\n  author = {{Institute for Applied Falling}},\n  title = {{LogoBench: A Large-Scale Evaluation of Things Falling Down}},\n  howpublished = {${home.href}},\n  note = {Independent parody; not peer reviewed}\n}`, 'Copy BibTeX')
})

const run = get<HTMLButtonElement>('run'), stop = get<HTMLButtonElement>('stop'), csv = get<HTMLButtonElement>('csv')
const progress = get<HTMLProgressElement>('progress'), batchStatus = get('batch-status')
let jobs: Worker[] = [], trials: Trial[] = [], batchSurface: Surface, batchSeed: number, batchChaos: boolean, batchField: Field, target: number, generation = 0
let lastDashboard = 0
function endBatch(message: string) {
  generation++
  jobs.forEach(worker => worker.terminate()); jobs = []
  run.disabled = false; stop.hidden = true; csv.hidden = !trials.length
  if (trials.length) dashboard(trials, batchSeed, batchSurface, target, roundness, batchChaos, batchField)
  batchStatus.textContent = `${message} · ${trials.length.toLocaleString()} / ${target.toLocaleString()}`
}
function launch() {
  if (jobs.length) return
  const runId = ++generation
  target = Number(get<HTMLSelectElement>('trials').value)
  batchSeed = seed; batchSurface = surface; batchChaos = chaos; batchField = field; trials = []; lastDashboard = 0
  let active = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1))
  progress.max = target; progress.value = 0
  get('progress-area').hidden = false
  get('dashboard').hidden = true; get('batch-placeholder').hidden = true
  run.disabled = true; stop.hidden = false; csv.hidden = true
  batchStatus.textContent = `Running · 0 / ${target.toLocaleString()}`
  try {
    for (let i = 0, stride = active; i < stride; i++) {
      const worker = new Worker(new URL('./batch.worker.ts', import.meta.url), { type: 'module' })
      jobs.push(worker)
      worker.onmessage = ({ data }: MessageEvent<{ trials: Trial[]; done: boolean } | { error: string }>) => {
        if (runId !== generation) return
        if ('error' in data) { endBatch(data.error); return }
        trials.push(...data.trials)
        progress.value = trials.length
        batchStatus.textContent = `Running · ${trials.length.toLocaleString()} / ${target.toLocaleString()}`
        if (performance.now() - lastDashboard > 450) { dashboard(trials, batchSeed, batchSurface, target, roundness, batchChaos, batchField); lastDashboard = performance.now() }
        if (data.done && --active === 0) endBatch('Complete')
      }
      worker.onerror = () => { if (runId === generation) endBatch('Worker failed; batch incomplete') }
      worker.postMessage({ base: batchSeed, first: i, end: target, stride, surface: batchSurface, chaos: batchChaos, field: batchField })
    }
  } catch { endBatch('Workers unavailable in this browser') }
}
run.addEventListener('click', launch)
stop.addEventListener('click', () => endBatch('Stopped'))
get('report-meta').addEventListener('click', e => {
  const record = (e.target as Element).closest<HTMLButtonElement>('[data-replay]')
  if (!record?.dataset.replay) return
  seedField.value = record.dataset.replay; surfaceField.value = batchSurface; chaosField.checked = batchChaos; fieldInput.value = String(batchField)
  reset(); get('arena').scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' }); play.focus({ preventScroll: true })
})
csv.addEventListener('click', () => {
  const columns = ['race_seed', 'surface', 'logo', 'slot', 'field', 'finish_seconds', 'absolute_revolutions', 'peak_speed_units_per_second', 'chaos', 'interference', ...sections.map(s => `sector_${s.id}_elapsed_seconds`)]
  const rows = trials.toSorted((a, b) => a.seed - b.seed).flatMap(({ seed, results }) => results.map((entry, id) =>
    [seed, batchSurface, roster[id].id, entry.lane + 1, batchField, entry.finish?.toFixed(6) ?? '', entry.turns.toFixed(4), entry.peakSpeed.toFixed(4), Number(batchChaos), hazards.filter((_, i) => entry.impacts & (1 << i)).map(h => h.key).join('|'), ...sections.map((_, i) => entry.splits[i]?.toFixed(6) ?? '')].join(',')))
  const blobURL = URL.createObjectURL(new Blob([[columns.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a'); a.href = blobURL; a.download = `logobench-${batchSurface}-${batchSeed}-${trials.length}${batchChaos ? '-chaos' : ''}.csv`; a.click()
  setTimeout(() => URL.revokeObjectURL(blobURL), 1000)
})

reset(false)
rig()
cards(roundness)
