const PARTS = {
  1: { name: 'Multiple-choice cloze', hint: 'Vocabulario: colocaciones, phrasal verbs y expresiones.', task: 'Elige la palabra que mejor encaja en cada hueco.', exam: 'For each question, choose the correct answer for each gap.' },
  2: { name: 'Open cloze', hint: 'Gramática: preposiciones, conectores, relativos y auxiliares.', task: 'Completa cada hueco con la palabra que falta.', writeTask: 'Escribe una sola palabra en cada hueco, sin contracciones.', exam: 'For each question, write the correct answer. Write <b>one</b> word for each gap.' },
  3: { name: 'Word formation', hint: 'Derivación: prefijos, sufijos y categoría de palabra.', task: 'Elige la forma correcta de la palabra en mayúsculas.', writeTask: 'Escribe la forma correcta de la palabra en mayúsculas.', exam: 'For each question, write the correct answer. Change the word in capitals so that it fits the gap.' },
  4: { name: 'Key word transformations', hint: 'Reformular una frase usando una palabra dada.', task: 'Completa la segunda frase para que signifique lo mismo que la primera, usando la palabra clave.', writeTask: 'Completa la segunda frase con 3 a 6 palabras, incluida la palabra clave sin cambiarla. Mejor sin contraer. Cada mitad correcta vale un punto.', exam: 'For each question, finish the second sentence so that it means the same as the first. Use <b>three to six</b> words, including the word given. Do not change that word.' },
}
const TYPES = {
  a: 'Pasiva y causativa', b: 'Adverbios', c: 'Colocaciones', d: 'Artículos y cuantificadores', e: 'Expresiones fijas', f: 'Phrasal verbs',
  g: 'Gerundio e infinitivo', i: 'Inversión y énfasis', j: 'Adjetivos', k: 'Comparaciones', m: 'Matices de significado', n: 'Conectores',
  o: 'Condicionales y deseos', p: 'Preposiciones', q: 'Estilo indirecto', r: 'Pronombres y relativos', s: 'Sustantivos', v: 'Verbos y auxiliares',
  w: 'Verbos derivados', x: 'Prefijos y sufijos negativos',
}
const INTERVALS = [0, 1, 3, 7, 16, 35]
const STORE_KEY = 'use-of-english-c1'

const view = document.getElementById('view')
const menu = document.getElementById('menu')
const exerciseById = new Map(EXERCISES.map(ex => [ex.id, ex]))
const syncedIds = new Set([...exerciseById.keys(), ...OFFICIAL.map(({ id }) => id)])
const gapById = new Map(EXERCISES.flatMap(ex => ex.gaps.map(gap => [gap.id, { ...gap, ex }])))

// ---------- Datos guardados ----------

const emptyStore = () => ({ results: {}, misses: {}, drafts: {}, at: {} })
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v)

function readStore(json) {
  const data = JSON.parse(json)
  if (!isObject(data) || !['results', 'misses', 'drafts'].every(k => isObject(data[k]))) throw new Error('Formato no válido')
  return { ...emptyStore(), ...data }
}

function loadStore() {
  try { return readStore(localStorage.getItem(STORE_KEY)) } catch { return emptyStore() }
}

let store = loadStore()

function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)) } catch { /* sin almacenamiento local no hay dónde guardar */ }
  renderNav()
}

function save(...exerciseIds) {
  for (const id of exerciseIds) store.at[id] = Math.max(Date.now(), (store.at[id] ?? 0) + 1)
  persist()
  pushChanges()
}

// Cada vista decide si se repinta cuando llegan cambios de otro dispositivo.
let refresh = null

function repaint(render) {
  const y = scrollY
  render()
  scrollTo(0, y)
}

// ---------- Utilidades ----------

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

function shuffle(list) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function dayFromNow(days) {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + days)
  return d.getTime()
}

// Texto que rodea al hueco, con los demás ya resueltos; `sentences` cuenta desde la suya hacia atrás.
function contextOf({ ex, id }, sentences = 1) {
  const pieces = ex.paragraphs.find(p => p.some(x => x.id === id))
  const at = pieces.findIndex(x => x.id === id)
  const text = list => list.map(x => x.answer ?? x).join('')
  const sentenceEnd = /(?<=[.!?])\s/
  return {
    before: text(pieces.slice(0, at)).split(sentenceEnd).slice(-sentences).join(' '),
    after: text(pieces.slice(at + 1)).split(sentenceEnd)[0],
  }
}

function sentenceHtml(gap, solved = true) {
  const { before, after } = contextOf(gap)
  return `${esc(before)}${solved ? `<mark>${esc(gap.answer)}</mark>` : '<i class="slot"></i>'}${esc(after)}`
}

const lookupHtml = gap => `<a class="lookup" href="https://www.wordreference.com/enes/${encodeURIComponent(gap.lookup)}" target="_blank" rel="noopener noreferrer"><span>WordReference: <span lang="en">${esc(gap.lookup)}</span></span></a>`

// Motivo por el que falla justo la opción elegida.
function trapHtml(gap, picked) {
  if (!picked) return ''
  const trap = gap.traps[gap.options.indexOf(picked) - 1] ?? 'fue lo que escribiste.'
  return `<p class="trap"><s lang="en">${esc(picked)}</s> ${esc(trap)}</p>`
}

function alsoHtml(gap, picked) {
  const others = gap.accepted.filter(valid => !picked || !sameAnswer(valid, picked)).slice(0, 3)
  return others.length ? `<p class="also">También vale: ${others.map(valid => `<b lang="en">${esc(valid)}</b>`).join(', ')}.</p>` : ''
}

const guideBody = type => {
  const { rule, examples, trap } = GUIDE[type]
  const exampleHtml = line => {
    const [, before, key, after, note] = line.match(/^(.*)\[(.+)\](.*) \| (.+)$/)
    return `<li><span lang="en">${esc(before)}<mark>${esc(key)}</mark>${esc(after)}</span> <span class="muted">${esc(note)}</span></li>`
  }
  return `<p>${esc(rule)}</p><ul>${examples.map(exampleHtml).join('')}</ul><p class="halves"><b>Ojo.</b> ${esc(trap)}</p>`
}
const guideHtml = type => `<details class="guide"><summary>Regla: ${TYPES[type]}</summary>${guideBody(type)}</details>`

// Arranque del ejercicio, con sus huecos vacíos.
function previewHtml(ex) {
  const pieces = ex.paragraphs[0]
  const { original } = pieces.find(x => x.id) ?? {}
  return original ? esc(original) : pieces.map(x => typeof x === 'string' ? esc(x) : '<i class="slot"></i>').join('')
}

const missRow = ({ miss, gap }, removable) => `<li class="${miss.solved ? 'solved' : ''}"><details>
  <summary><b lang="en">${esc(gap.term)}</b><span class="times">${!miss.times ? 'Guardada' : miss.solved ? 'Superado' : miss.times > 1 ? `${Number(miss.times)} veces` : ''}</span><span class="sense">${esc(gap.meaning)}</span></summary>
  <p class="quote" lang="en">${sentenceHtml(gap)}</p>
  <p>${esc(gap.why)}</p>
  ${miss.picked ? trapHtml(gap, miss.picked) : miss.times ? '<p class="muted">Lo dejaste en blanco.</p>' : ''}
  <p class="meta">${lookupHtml(gap)}<a href="#ejercicio-${gap.ex.id}">Repetir ejercicio</a>${removable ? `<button class="link" data-remove="${gap.id}">Quitar</button>` : ''}</p>
</details></li>`

const misses = () => Object.entries(store.misses)
  .filter(([id]) => gapById.has(id))
  .map(([id, miss]) => ({ miss, gap: gapById.get(id) }))
const dueCards = () => misses().filter(({ miss }) => miss.due <= Date.now())

// ---------- Navegación ----------

function renderNav() {
  const { page: here } = currentPage()
  const link = (path, label, count) => {
    const active = path === here || (path === 'fallos' && here === 'repaso') || (path === 'inicio' && !['fallos', 'repaso', 'tarjetas'].includes(here))
    return `<a href="#${path}" ${active ? 'aria-current="page"' : ''}>${label}${count ? `<span class="count">${count}</span>` : ''}</a>`
  }
  const pending = misses().filter(({ miss }) => !miss.solved).length
  document.getElementById('nav').innerHTML =
    link('inicio', 'Practicar') + link('fallos', 'Fallos', pending) + link('tarjetas', 'Tarjetas', dueCards().length)
}

// Direcciones: #inicio, #parte-2, #ejercicio-1-3, #fallos, #fallos-2, #fallos-f, #repaso, #repaso-2, #simulacro, #intento-<fecha>, #guia, #guia-f, #oficiales, #tarjetas, #sincronizar
function currentPage() {
  const [page, ...rest] = location.hash.slice(1).split('-')
  return { page, arg: rest.join('-') }
}

function route() {
  closeMenu()
  dataPanel.hidePopover()
  onKey = null
  refresh = null
  const { page, arg } = currentPage()
  view.className = ['ejercicio', 'fallos', 'repaso', 'simulacro', 'intento', 'guia', 'oficiales', 'tarjetas', 'sincronizar'].includes(page) ? 'column' : ''
  if (page === 'ejercicio' && exerciseById.has(arg)) renderExercise(exerciseById.get(arg))
  else if (page === 'fallos') renderMisses(arg)
  else if (page === 'repaso') startReview(arg)
  else if (page === 'simulacro') { const exam = loadExam(); exam ? renderExam(exam) : renderExamIntro() }
  else if (page === 'intento' && attemptAt(Number(arg)).length) renderAttempt(Number(arg))
  else if (page === 'guia') renderGuide(arg)
  else if (page === 'oficiales') renderOfficial()
  else if (page === 'tarjetas') startCards(dueCards(), true)
  else if (page === 'sincronizar') renderSync()
  else renderHome(page === 'parte' && PARTS[arg] ? Number(arg) : lastPart())
  renderNav()
  scrollTo(0, 0)
}

function lastPart() {
  try { return Number(localStorage.getItem(`${STORE_KEY}-part`)) || 1 } catch { return 1 }
}

// ---------- Inicio ----------

const triesOf = ex => store.results[ex.id]?.tries ?? []

// Acierto de los últimos intentos; con menos de tres la cifra engañaría.
function recentAccuracy(exercises) {
  const recent = exercises.flatMap(ex => triesOf(ex).map(({ at, score }) => ({ at, score, of: maxPoints(ex) })))
    .sort((a, b) => a.at - b.at).slice(-5)
  const total = key => recent.reduce((sum, attempt) => sum + attempt[key], 0)
  return recent.length < 3 ? null : Math.round(100 * total('score') / total('of'))
}

function examScores() {
  const byExam = new Map()
  for (const ex of EXERCISES) for (const { at, score, exam } of triesOf(ex)) {
    if (!exam) continue
    const sums = byExam.get(at) ?? { total: 0, useOfEnglish: 0 }
    byExam.set(at, { total: sums.total + score, useOfEnglish: sums.useOfEnglish + (ex.part > 1 ? score : 0) })
  }
  return [...byExam].sort(([a], [b]) => a - b).map(([at, sums]) => ({ at, ...sums }))
}

// Tabla orientativa de Cambridge para las partes 2 a 4, sobre 28; la parte 1 cuenta en Reading.
const LEVELS = [
  { from: 23, name: 'C2', scale: '200 o más' },
  { from: 16, name: 'C1', scale: '180–199' },
  { from: 11, name: 'B2', scale: '160–179' },
  { from: 0, name: 'por debajo de B2', scale: 'menos de 160' },
]
const levelOf = score => LEVELS.find(({ from }) => score >= from)

function levelHtml(score) {
  const level = levelOf(score)
  const next = LEVELS[LEVELS.indexOf(level) - 1]
  return `<p><b>Nivel ${level.name}</b>: ${score} de 28 en las partes 2 a 4, ${level.scale} en la escala de Cambridge.${next ? ` Para ${next.name}, desde ${next.from}.` : ''} Es orientativo.</p>`
}

// La parte con peor acierto reciente; antes, las que tienen menos de tres intentos, empezando por la menos practicada.
function weakestPart() {
  const rank = n => {
    const list = EXERCISES.filter(ex => ex.part === n)
    return recentAccuracy(list) ?? list.flatMap(triesOf).length - 3
  }
  return Object.keys(PARTS).map(Number).sort((a, b) => rank(a) - rank(b))[0]
}

function todayHtml() {
  const tries = EXERCISES.flatMap(triesOf)
  if (!tries.length) return ''
  const cards = dueCards().length
  const failed = misses().filter(({ miss }) => !miss.solved).length
  const part = weakestPart()
  const practised = tries.some(({ at }) => at >= new Date().setHours(0, 0, 0, 0))
  const step = (href, text) => `<li><a href="${href}">${text}</a></li>`
  const steps = [
    cards && step('#tarjetas', `${cards} ${cards === 1 ? 'tarjeta' : 'tarjetas'}`),
    failed && step('#repaso', `Repasar ${failed === 1 ? '1 fallo' : `${Math.min(failed, 10)} fallos`}`),
    !practised && step(`#ejercicio-${nextExercise(part).id}`, `Un ejercicio de la parte ${part}`),
  ].filter(Boolean).join('')
  return `<section class="today"><h2>Para hoy</h2>${steps ? `<ol>${steps}</ol>` : '<p>Todo hecho. Si te apetece más, elige abajo.</p>'}</section>`
}

const LIST_FILTERS = { all: 'Todos', todo: 'Por hacer', improve: 'Por mejorar', full: 'Perfectos' }
let listFilter = 'all'

function listStateOf(ex) {
  if (store.drafts[ex.id] || !store.results[ex.id]) return 'todo'
  return bestPoints(ex) === maxPoints(ex) ? 'full' : 'improve'
}

function rowHtml(ex) {
  const state = listStateOf(ex)
  const share = store.results[ex.id] ? 100 * bestPoints(ex) / maxPoints(ex) : 0
  const status = store.drafts[ex.id] ? '<span class="tag">A medias</span>'
    : store.results[ex.id] ? `<span class="score">${bestPoints(ex)}/${maxPoints(ex)}</span>`
    : '<span class="sr">Sin hacer</span>'
  return `<li data-state="${state}"><a href="#ejercicio-${ex.id}"><i class="ring" style="--share: ${share}%" aria-hidden="true"></i><span lang="en">${ex.title}</span>${status}</a></li>`
}

function filterList(filter) {
  listFilter = filter
  view.querySelectorAll('.filters button').forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === filter))
  view.querySelectorAll('.exercises li').forEach(row => row.hidden = filter !== 'all' && row.dataset.state !== filter)
}

function renderHome(part) {
  try { localStorage.setItem(`${STORE_KEY}-part`, part) } catch { /* solo es comodidad */ }
  refresh = () => repaint(() => renderHome(part))
  const ofPart = n => EXERCISES.filter(ex => ex.part === n)
  const tabs = Object.entries(PARTS).map(([n, { name }]) => {
    const list = ofPart(Number(n))
    const done = list.filter(ex => store.results[ex.id]).length
    const accuracy = recentAccuracy(list)
    const ticks = list.map(ex => `<i class="${store.drafts[ex.id] ? 'half' : store.results[ex.id] ? 'done' : ''}"></i>`).join('')
    return `<a class="part" href="#parte-${n}" ${Number(n) === part ? 'aria-current="true"' : ''}>
      <span class="part-n"><span class="sr">Parte </span>${n}</span>
      <strong lang="en">${name}</strong>
      <span class="ticks" aria-hidden="true">${ticks}</span>
      <span class="part-done">${done} de ${list.length}${accuracy === null ? '' : ` · <b>${accuracy} %</b> de acierto`}</span>
    </a>`
  }).join('')

  const countIn = filter => ofPart(part).filter(ex => filter === 'all' || listStateOf(ex) === filter).length
  const filters = Object.entries(LIST_FILTERS).map(([filter, name]) =>
    `<button data-filter="${filter}" ${countIn(filter) ? '' : 'disabled'}>${name} <span>${countIn(filter)}</span></button>`).join('')

  const scores = examScores().slice(-4)
  const next = ofPart(part).find(ex => store.drafts[ex.id]) ?? nextExercise(part)
  view.innerHTML = `
    ${todayHtml()}
    <h1 class="ask">¿Qué parte practicas hoy?</h1>
    <div class="parts">${tabs}</div>
    <div class="home">
    <div class="start">
    <a class="next" href="#ejercicio-${next.id}">
      <strong lang="en">${next.title}</strong>
      <span class="preview" lang="en">${previewHtml(next)}</span>
      <span class="btn">${store.drafts[next.id] ? 'Continuar' : store.results[next.id] ? 'Repetir' : 'Empezar'}</span>
    </a>
    <a class="exam" href="#simulacro"><strong>${loadExam() ? 'Continuar el simulacro' : 'Simulacro de examen'}</strong><span>${scores.length ? `Tus notas sobre 36: ${scores.map(({ total }) => total).join(' · ')}. Último nivel: ${levelOf(scores.at(-1).useOfEnglish).name}` : 'Como el digital: por partes, con reloj y nota sobre 36'}</span></a>
    <a class="exam" href="#oficiales"><strong>Exámenes oficiales</strong><span>Los gratuitos de Cambridge, con su clave</span></a>
    <a class="exam" href="#guia"><strong>Guía rápida</strong><span>La regla y la trampa de cada tipo de hueco</span></a>
    </div>
    <section class="list">
      <h2>Elige ejercicio</h2>
      <p class="muted">${PARTS[part].hint}</p>
      <div class="filters" role="group" aria-label="Filtrar ejercicios">${filters}</div>
      <ol class="exercises ${part === 4 ? 'short' : ''}">${ofPart(part).map(rowHtml).join('')}</ol>
    </section>
    </div>`
  view.querySelectorAll('.filters button').forEach(button => button.onclick = () => filterList(button.dataset.filter))
  filterList(countIn(listFilter) ? listFilter : 'all')
}

// El siguiente sin hacer; si están todos hechos, el que sigue al actual.
function nextExercise(part, currentId) {
  const list = EXERCISES.filter(ex => ex.part === part)
  const at = list.findIndex(ex => ex.id === currentId)
  const rotated = [...list.slice(at + 1), ...list.slice(0, at + 1)]
  return rotated.find(ex => !store.results[ex.id]) ?? rotated[0]
}

// ---------- Copias ----------

const dataPanel = document.getElementById('data')
const dataNote = document.getElementById('data-note')

function bindDataPanel() {
  document.getElementById('data-sync').onclick = syncNow
  document.getElementById('export').onclick = exportBackup
  document.getElementById('import').onchange = importBackup
  dataPanel.addEventListener('toggle', e => { if (e.newState === 'closed') dataNote.innerHTML = '' })
}

function exportBackup() {
  const filename = `use-of-english-${new Date().toLocaleDateString('sv')}.json`
  const data = JSON.stringify(store)
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: filename }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function importBackup({ target }) {
  try {
    const incoming = readStore(await target.files[0].text())
    dataNote.innerHTML = `<p>La copia sustituirá tu progreso en todos tus dispositivos.</p>
      <div><button class="btn primary" id="confirm-import">Sustituir</button><button class="btn" id="cancel-import">Cancelar</button></div>`
    dataNote.querySelector('#cancel-import').onclick = () => { dataNote.innerHTML = '' }
    dataNote.querySelector('#confirm-import').onclick = () => {
      store = { ...incoming, at: store.at }
      save(...syncedIds)
      route()
    }
  } catch {
    dataNote.innerHTML = '<p>Ese fichero no es una copia de esta aplicación. Elige uno creado con «Exportar copia».</p>'
  }
  target.value = ''
}

// ---------- Hojas de respuesta ----------

const WRITE_KEY = `${STORE_KEY}-write`
const inWriteMode = () => { try { return localStorage.getItem(WRITE_KEY) !== '0' } catch { return true } }

// 'd y 's son ambiguos: se prueban las dos lecturas.
const AMBIGUOUS = [{ d: ' had', s: ' is' }, { d: ' would', s: ' has' }]

function normalize(text, { d, s }) {
  return text.toLowerCase().replace(/[’‘´`]/g, "'").replace(/,/g, ' ').replace(/[.;:!?]+\s*$/, '').trim().replace(/\s+/g, ' ')
    .replace(/\bcan't\b|\bcan not\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/n't\b/g, ' not')
    .replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'re\b/g, ' are').replace(/'m\b/g, ' am')
    .replace(/'d\b/g, d).replace(/'s\b/g, s)
    .replace(/iz(e[drs]?|ing|ations?)\b/g, 'is$1').replace(/\bcanceled\b/g, 'cancelled').trim()
}

// El 's solo cuenta tras pronombre: tras un nombre es posesivo.
const CONTRACTION = /n['’‘´`]t\b|['’‘´`](d|ll|ve|re|m)\b|\b(it|he|she|that|there|what|who)['’‘´`]s\b/i

const sameAnswer = (a, b) => AMBIGUOUS.some(reading => normalize(a, reading) === normalize(b, reading))
const isRight = (gap, value) => [gap.answer, ...gap.accepted].some(valid => sameAnswer(valid, value))

// Normas del examen que dejan una respuesta sin puntos aunque el sentido sea bueno.
function brokenRule({ ex, key }, value) {
  const words = value.trim().split(/\s+/)
  if (ex.part !== 4) {
    if (words.length > 1) return 'Solo se admite una palabra.'
    return ex.part === 2 && /['’‘´`]/.test(value) ? 'Aquí no valen las contracciones.' : null
  }
  if (!words.some(word => word.replace(/[.,;:!?]/g, '').toUpperCase() === key)) {
    return new RegExp(`\\b${key}(n['’‘´\`]t|['’‘´\`][a-z]+)\\b`, 'i').test(value)
      ? `Escribe ${key} suelta, sin contraer: la palabra clave no se puede cambiar.`
      : `Falta la palabra clave ${key}, sin cambiarla.`
  }
  // 's puede ser posesivo: se cuentan las dos lecturas y basta con que una cumpla.
  const counts = [' is', "'s"].map(s => normalize(value, { d: ' had', s }).split(' ').length)
  return counts.some(n => n >= 3 && n <= 6) ? null : `Son ${counts[0]} palabras y el examen pide de 3 a 6. Una contracción cuenta como dos.`
}

function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    row = row.reduce((next, above, j) => [...next, j ? Math.min(above + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])) : i], [])
  }
  return row[b.length]
}

const isNearMiss = (gap, value) => [gap.answer, ...gap.accepted].some(valid =>
  editDistance(valid.toLowerCase(), value.trim().toLowerCase()) <= (valid.length > 6 ? 2 : valid.length > 4 ? 1 : 0))

function writtenHint(gap, value) {
  if (gap.ex.part === 3 && value.trim().toUpperCase() === gap.key) return 'Es la palabra dada: hay que transformarla.'
  return brokenRule(gap, value) ?? (isNearMiss(gap, value) ? 'Casi: compárala letra a letra. El examen no perdona ni una.' : null)
}

// Parte 4: la mitad correcta más larga de lo escrito y la que faltaba. Ni la palabra clave sola ni una gramatical suelta puntúan.
const FUNCTION_WORDS = new Set('a an the of in on at to for with from by about that is was did had my i'.split(' '))
function rightHalf(gap, value) {
  const matches = ([start, end]) => AMBIGUOUS.flatMap(reading => {
    const [whole, first, last] = [value, start, end].map(text => normalize(text, reading))
    return [
      ...`${whole} `.startsWith(`${first} `) ? [{ good: start, missing: end }] : [],
      ...` ${whole}`.endsWith(` ${last}`) ? [{ good: end, missing: start }] : [],
    ]
  })
  return gap.halves.flatMap(matches)
    .filter(({ good }) => good.toUpperCase() !== gap.key && !FUNCTION_WORDS.has(good.toLowerCase()))
    .sort((a, b) => b.good.length - a.good.length)[0]
}

const pointsOf = gap => gap.ex.part === 4 ? 2 : 1

function scoreOf(gap, value) {
  if (!value || brokenRule(gap, value)) return 0
  if (isRight(gap, value)) return pointsOf(gap)
  return gap.halves && rightHalf(gap, value) ? 1 : 0
}

const maxPoints = ex => ex.part === 4 ? 2 * ex.gaps.length : ex.gaps.length
// Las notas antiguas de la parte 4 no llevan `of` y contaban frases enteras.
function bestPoints(ex) {
  const { best = 0, of } = store.results[ex.id] ?? {}
  return Number(best) * (of ? 1 : maxPoints(ex) / ex.gaps.length)
}

function gapHtml(gap, write) {
  const field = write
    ? `<label class="gap write" data-gap="${gap.id}"><small></small><input lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="next"></label>`
    : `<button class="gap" data-gap="${gap.id}" aria-haspopup="listbox"></button>`
  return gap.ex.part === 3 ? `<span class="pair">${field}<span class="key">${gap.key}</span></span>` : field
}

const transformHtml = ({ original, key }, line) => `<li><p>${esc(original)}</p><p class="key">${key}</p><p>${line}</p></li>`

function bodyHtml(ex, write) {
  const line = pieces => pieces.map(x => typeof x === 'string' ? esc(x) : gapHtml(gapById.get(x.id), write)).join('')
  return ex.part === 4
    ? `<ol class="transforms" lang="en">${ex.paragraphs.map(p => transformHtml(p.find(x => x.id), line(p))).join('')}</ol>`
    : `<div class="text" lang="en">${ex.paragraphs.map(p => `<p>${line(p)}</p>`).join('')}</div>`
}

const taskHtml = (part, write) => write && PARTS[part].writeTask || PARTS[part].task

const modeHtml = () => `<div class="mode" role="group" aria-label="Forma de responder">
  <button aria-pressed="${!inWriteMode()}">Elegir</button><button aria-pressed="${inWriteMode()}">Escribir</button></div>`

function bindMode(render) {
  view.querySelectorAll('.mode button').forEach((button, i) => button.onclick = () => {
    try { localStorage.setItem(WRITE_KEY, i) } catch { /* sin almacenamiento local no se recuerda */ }
    closeMenu()
    repaint(render)
    view.querySelectorAll('.mode button')[i].focus({ preventScroll: true })
  })
}

const barHtml = gaps => `<div class="bar"><span id="left"></span><span class="ticks" aria-hidden="true">${gaps.map(() => '<i></i>').join('')}</span><button class="btn" id="check">Corregir</button></div>
  <section id="review"></section>`

// Conecta los huecos pintados en la vista con `answers`. `keep` guarda lo contestado y `onCheck` corrige.
// En el simulacro `gaps` es una parte de `all`, que empieza en el número `first`.
function bindSheet({ gaps, all = gaps, first = 1, answers, keep, onCheck, onPaint, confirmBlanks }) {
  const fields = gaps.map(gap => view.querySelector(`[data-gap="${gap.id}"]`))
  const check = view.querySelector('#check')
  const paint = () => {
    gaps.forEach((gap, i) => {
      const value = answers[gap.id]
      fields[i].classList.toggle('filled', Boolean(value))
      if (fields[i].matches('button')) {
        fields[i].innerHTML = `<small>${first + i}</small>${value ? esc(value) : '<span class="blank"></span>'}`
        fields[i].setAttribute('aria-label', `Hueco ${first + i}: ${value ?? 'sin contestar'}`)
      }
    })
    const filled = all.filter(gap => answers[gap.id]).length
    view.querySelector('#left').textContent = `${filled} de ${all.length}`
    view.querySelectorAll('.bar .ticks i').forEach((tick, i) => tick.classList.toggle('done', Boolean(answers[gaps[i].id])))
    check.disabled = !filled
    check.classList.toggle('primary', filled === all.length)
    check.classList.remove('armed')
    check.textContent = 'Corregir'
    onPaint?.()
  }
  const answer = (gap, value) => {
    if (value) answers[gap.id] = value
    else delete answers[gap.id]
    keep?.()
    paint()
  }

  gaps.forEach((gap, i) => {
    const input = fields[i].querySelector('input')
    if (input) {
      fields[i].querySelector('small').textContent = first + i
      input.value = answers[gap.id] ?? ''
      input.setAttribute('aria-label', `Hueco ${first + i}`)
      input.oninput = () => answer(gap, input.value.trim())
      input.onkeydown = e => {
        if (e.key !== 'Enter' || e.isComposing) return
        e.preventDefault()
        const next = fields[i + 1]
        if (next) (next.querySelector('input') ?? next).focus()
        else input.blur()
      }
      return
    }
    const options = shuffle(gap.options)
    fields[i].onclick = () => openMenu(fields[i], options, answers[gap.id], value => answer(gap, value))
  })
  check.onclick = () => {
    const blanks = all.filter(gap => !answers[gap.id]).length
    if (!confirmBlanks || !blanks || check.classList.contains('armed')) return onCheck()
    check.classList.add('armed')
    check.textContent = `Faltan ${blanks}. ¿Corregir?`
  }
  paint()
}

const sumPoints = (gaps, points) => gaps.reduce((sum, gap) => sum + points(gap), 0)

// `at` identifica el intento: volver a guardarlo lo corrige en vez de duplicarlo.
function recordTry(ex, points, at, exam, answers) {
  const gaps = ex.gaps.map(gap => gapById.get(gap.id))
  const score = sumPoints(gaps, points)
  const given = answers && Object.fromEntries(gaps.filter(gap => answers[gap.id]).map(gap => [gap.id, answers[gap.id]]))
  const own = answers ? gaps.filter(gap => points(gap) > scoreOf(gap, answers[gap.id])).map(gap => gap.id) : []
  const others = triesOf(ex).filter(attempt => attempt.at !== at)
  store.results[ex.id] = { best: Math.max(score, bestPoints(ex)), of: maxPoints(ex), tries: [...others, { at, score, ...exam && { exam }, ...given && { answers: given }, ...own.length && { own } }] }
}

// ---------- Intentos anteriores ----------

const dateOf = at => new Date(at).toLocaleDateString('es', { day: 'numeric', month: 'long' })

// Los ejercicios corregidos juntos comparten fecha: uno suelto o los cuatro de un simulacro.
const attemptAt = at => EXERCISES.flatMap(ex => triesOf(ex).filter(attempt => attempt.at === at && attempt.answers).map(attempt => ({ ex, ...attempt })))

const examSummary = (list, points) => {
  const gapsOf = ex => ex.gaps.map(gap => gapById.get(gap.id))
  const byPart = list.map(ex => `<span>Parte ${ex.part}: <b>${sumPoints(gapsOf(ex), points)}/${maxPoints(ex)}</b></span>`).join('')
  return `<p class="by-part">${byPart}</p>${levelHtml(sumPoints(list.filter(ex => ex.part > 1).flatMap(gapsOf), points))}`
}

function renderAttempt(at) {
  const attempts = attemptAt(at)
  const list = attempts.map(({ ex }) => ex)
  const { exam } = attempts[0]
  const answers = Object.assign({}, ...attempts.map(attempt => attempt.answers))
  const own = new Set(attempts.flatMap(attempt => attempt.own ?? []))
  const all = list.flatMap(ex => ex.gaps.map(gap => gapById.get(gap.id)))
  const points = gap => own.has(gap.id) ? pointsOf(gap) : scoreOf(gap, answers[gap.id])
  view.innerHTML = `
    <a class="back" href="#${exam ? 'simulacro' : `ejercicio-${list[0].id}`}">${exam ? 'Simulacros' : 'Volver al ejercicio'}</a>
    <h1 ${exam ? '' : 'lang="en"'}>${exam ? 'Simulacro' : list[0].title}</h1>
    <p class="task">Tu intento del ${dateOf(at)}.</p>
    <div id="result"></div>
    ${exam ? list.map(ex => examPartHtml(ex, all)).join('') : bodyHtml(list[0])}
    <section id="review"></section>`
  showReview({
    gaps: all, answers, points,
    summary: exam && (() => examSummary(list, points)),
    actions: `<a class="btn primary" href="#${exam ? 'simulacro' : `ejercicio-${list[0].id}`}">${exam ? 'Otro simulacro' : 'Repetir'}</a>`,
  })
}

// ---------- Corrección ----------

// `points(gap)` son los puntos ganados; `record(points, at)` guarda la nota y `summary(points)` da el texto de la cabecera.
function correctSheet({ gaps, answers, record, summary, actions }) {
  const at = Date.now()
  const own = new Set()
  const before = new Map()
  const points = gap => own.has(gap.id) ? pointsOf(gap) : scoreOf(gap, answers[gap.id])
  const keep = () => { record?.(points, at); save(...new Set(gaps.map(gap => gap.ex.id))) }
  for (const gap of gaps) {
    const known = store.misses[gap.id]
    before.set(gap.id, known && { ...known })
    if (points(gap) < pointsOf(gap)) store.misses[gap.id] = { times: (known?.times ?? 0) + 1, picked: answers[gap.id] ?? null, solved: false, box: 0, due: Date.now() }
    else if (known) known.solved = true
  }
  keep()
  // Al escribir puede haber respuestas válidas que la clave no recoge.
  const acceptOwn = gap => {
    own.add(gap.id)
    const known = before.get(gap.id)
    if (known) store.misses[gap.id] = { ...known, solved: true }
    else delete store.misses[gap.id]
    keep()
    const origin = view.querySelector('#sheet:popover-open') ? `.gap[data-gap="${gap.id}"]` : `#why-${gap.id} summary`
    repaint(() => showReview({ gaps, answers, points, summary, actions, acceptOwn }))
    view.querySelector(origin).focus({ preventScroll: true })
  }
  closeMenu()
  refresh = null
  showReview({ gaps, answers, points, summary, actions, acceptOwn })
  scrollTo(0, 0)
}

function showReview({ gaps, answers, points, summary, actions, acceptOwn }) {
  const ok = gap => points(gap) === pointsOf(gap)
  const failed = gaps.filter(gap => !ok(gap)).length
  const tone = gap => ok(gap) ? 'right' : points(gap) ? 'half' : 'wrong'
  const label = (gap, i) => `Hueco ${i + 1}: ${{ right: 'correcto', half: 'a medias', wrong: 'incorrecto' }[tone(gap)]}`
  const verdict = gap => {
    const picked = answers[gap.id]
    if (ok(gap)) return `<b>${esc(sameAnswer(picked, gap.answer) ? gap.answer : picked)}</b>`
    return `${picked ? `<s>${esc(picked)}</s> ` : ''}<b>${esc(gap.answer)}</b>${picked ? '' : ' <em lang="es">sin contestar</em>'}`
  }
  const contracted = gap => gap.ex.part === 4 && points(gap) > 0 && CONTRACTION.test(answers[gap.id])
  // Por qué lo escrito no puntúa entero: norma incumplida o mitad que falla.
  const markHtml = gap => {
    const picked = answers[gap.id]
    if (!picked) return ''
    const fullForms = contracted(gap)
      ? '<p class="halves">Puntúa, pero en el examen escribe la forma completa: el manual de Cambridge pide no contraer.</p>' : ''
    if (ok(gap)) return fullForms
    if (points(gap)) {
      const { good, missing } = rightHalf(gap, picked)
      return `<p class="halves"><b>1 de 2 puntos.</b> Bien: <b lang="en">${esc(good)}</b>. La otra mitad era <b lang="en">${esc(missing)}</b>.</p>${fullForms}`
    }
    const hint = !gap.options.includes(picked) && writtenHint(gap, picked)
    return hint ? `<p class="trap">${esc(hint)}</p>` : ''
  }
  const whyHtml = gap => {
    const picked = answers[gap.id]
    const written = picked && !gap.options.includes(picked)
    return `${markHtml(gap)}
      <p class="meaning"><b lang="en">${esc(gap.term)}</b>: ${esc(gap.meaning)}</p>
      <p class="quote" lang="en">${sentenceHtml(gap)}</p>
      <p>${esc(gap.why)}</p>
      ${alsoHtml(gap, picked)}
      ${ok(gap) || written ? '' : trapHtml(gap, picked)}
      <p class="meta">${lookupHtml(gap)}${!ok(gap) && written && acceptOwn ? `<button class="link" data-own="${gap.id}">Mi respuesta también vale</button>` : ''}${store.misses[gap.id] ? '' : `<button class="link" data-keep="${gap.id}">Guardar tarjeta</button>`}</p>
      ${guideHtml(gap.type)}`
  }
  const bindOwn = root => {
    root.querySelectorAll('[data-own]').forEach(button => button.onclick = () => acceptOwn(gapById.get(button.dataset.own)))
    root.querySelectorAll('[data-keep]').forEach(button => button.onclick = () => {
      const { id, ex } = gapById.get(button.dataset.keep)
      // Sin fallos: solo entra en el mazo.
      store.misses[id] ??= { times: 0, picked: null, solved: true, box: 0, due: Date.now() }
      save(ex.id)
      view.querySelectorAll(`[data-keep="${id}"]`).forEach(twin => { twin.textContent = 'Tarjeta guardada'; twin.disabled = true })
    })
  }
  // Hoja inferior con la explicación de un hueco, que sigue a la vista en el texto.
  const showWhy = i => {
    const gap = gaps[i]
    const sheet = view.querySelector('#sheet')
    const field = view.querySelector(`.gap[data-gap="${gap.id}"]`)
    const body = sheet.querySelector('.sheet-body')
    body.className = `sheet-body ${tone(gap)}`
    body.innerHTML = `<p class="verdict" lang="en">${verdict(gap)}</p>${whyHtml(gap)}`
    body.scrollTop = 0
    bindOwn(body)
    sheet.querySelector('#sheet-at').textContent = `${i + 1} de ${gaps.length}`
    const step = (selector, to) => Object.assign(sheet.querySelector(selector), { disabled: !gaps[to], onclick: () => showWhy(to) })
    step('#sheet-prev', i - 1)
    step('#sheet-next', i + 1)
    view.querySelector('.gap.current')?.classList.remove('current')
    field.classList.add('current')
    if (!sheet.matches(':popover-open')) sheet.showPopover()
    field.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  gaps.forEach((gap, i) => {
    const button = document.createElement('button')
    button.className = `gap ${tone(gap)}`
    button.dataset.gap = gap.id
    button.setAttribute('aria-label', `${label(gap, i)}, ${gap.answer}. Ver explicación`)
    button.innerHTML = `<small>${i + 1}</small>${verdict(gap)}`
    button.onclick = () => showWhy(i)
    view.querySelector(`[data-gap="${gap.id}"]`).replaceWith(button)
  })
  view.querySelectorAll('.bar, .mode, #last').forEach(x => x.remove())
  const text = summary?.(points)
  view.querySelector('#result').innerHTML = `<div class="result">
    <strong>${sumPoints(gaps, points)}<span>/${sumPoints(gaps, pointsOf)}</span></strong>
    <div>${text ?? ''}<p>${failed === 0 ? 'Todo correcto.' : `${acceptOwn ? `${plural(failed, 'fallo guardado', 'fallos guardados')} en tus tarjetas` : plural(failed, 'fallo', 'fallos')}.`} Toca un hueco o un número para ver su explicación.</p></div>
    <div class="marks ${gaps.length > 10 ? 'many' : ''}">${gaps.map((gap, i) => `<button class="${tone(gap)}" aria-label="${label(gap, i)}">${i + 1}</button>`).join('')}</div></div>`
  view.querySelectorAll('.marks button').forEach((button, i) => button.onclick = () => showWhy(i))
  view.querySelector('#review').innerHTML = `
    <h2>Por qué</h2>
    <ol class="why">${gaps.map((gap, i) => `<li id="why-${gap.id}" class="${tone(gap)}"><details ${ok(gap) && !contracted(gap) ? '' : 'open'}>
        <summary><small>${i + 1}</small><span class="verdict" lang="en">${verdict(gap)}</span></summary>
        ${whyHtml(gap)}</details>
      </li>`).join('')}</ol>
    <div class="actions">${actions}${failed ? '<a class="btn" href="#tarjetas">Repasar tarjetas</a>' : ''}</div>
    <div id="sheet" popover role="dialog" aria-label="Explicación">
      <div class="sheet-head"><button id="sheet-prev" aria-label="Anterior">‹</button><span id="sheet-at"></span><button id="sheet-next" aria-label="Siguiente">›</button><button id="sheet-close" popovertarget="sheet" popovertargetaction="hide" aria-label="Cerrar">×</button></div>
      <div class="sheet-body" aria-live="polite"></div>
    </div>`
  bindOwn(view.querySelector('.why'))
  const sheet = view.querySelector('#sheet')
  sheet.addEventListener('toggle', e => { if (e.newState === 'closed') view.querySelector('.gap.current')?.classList.remove('current') })
  onKey = e => {
    const target = { ArrowLeft: '#sheet-prev', ArrowRight: '#sheet-next' }[e.key]
    if (target && sheet.matches(':popover-open')) sheet.querySelector(target).click()
  }
  const again = view.querySelector('#again')
  if (again) again.onclick = route
}

// ---------- Ejercicio ----------

function renderExercise(ex) {
  const answers = { ...store.drafts[ex.id] }
  const gaps = ex.gaps.map(gap => gapById.get(gap.id))
  const write = ex.part > 1 && inWriteMode()
  const last = triesOf(ex).findLast(attempt => attempt.answers)
  refresh = changed => {
    const draft = store.drafts[ex.id] ?? {}
    if (!changed.includes(ex.id) || gaps.every(gap => answers[gap.id] === draft[gap.id])) return
    closeMenu()
    repaint(() => renderExercise(ex))
  }
  view.innerHTML = `
    <a class="back" href="#parte-${ex.part}">Parte ${ex.part}: <span lang="en">${PARTS[ex.part].name}</span></a>
    <h1 lang="en">${ex.title}</h1>
    <p class="task">${taskHtml(ex.part, write)} En blanco cuenta como fallo.</p>
    ${last ? `<a class="back" id="last" href="#intento-${last.at}">Ver tu último intento: ${last.score}/${maxPoints(ex)}</a>` : ''}
    ${ex.part > 1 ? modeHtml() : ''}
    <div id="result" aria-live="polite"></div>
    ${bodyHtml(ex, write)}
    ${barHtml(gaps)}`
  bindMode(() => renderExercise(ex))
  bindSheet({
    gaps, answers,
    keep: () => {
      if (Object.keys(answers).length) store.drafts[ex.id] = answers
      else delete store.drafts[ex.id]
      save(ex.id)
    },
    onCheck: () => correctSheet({
      gaps, answers,
      record: (points, at) => { recordTry(ex, points, at, false, answers); delete store.drafts[ex.id] },
      actions: `<a class="btn primary" href="#ejercicio-${nextExercise(ex.part, ex.id).id}">Siguiente ejercicio</a><button class="btn" id="again">Repetir</button>`,
    }),
  })
}

// ---------- Repaso de fallos ----------

const REVIEW_SIZE = 10
// `scope` es una parte ('2'), un tipo de hueco ('f') o nada.
const inScope = scope => ({ gap }) => !scope || gap.type === scope || gap.ex.part === Number(scope)
const pendingMisses = scope => misses().filter(({ miss }) => !miss.solved).filter(inScope(scope))

function startReview(scope) {
  const gaps = shuffle(pendingMisses(scope)).slice(0, REVIEW_SIZE).map(({ gap }) => gap)
  if (gaps.length) return renderReview(gaps, {})
  view.innerHTML = `<h1>Repasar fallos</h1><div class="empty"><p>No te queda ningún fallo pendiente aquí.</p><a class="btn primary" href="#inicio">Elegir ejercicio</a></div>`
}

function renderReview(gaps, answers) {
  const itemHtml = gap => {
    const { before, after } = contextOf(gap, 2)
    const line = `${esc(before)}${gapHtml(gap, gap.ex.part > 1 && inWriteMode())}${esc(after)}`
    return gap.ex.part === 4 ? transformHtml(gap, line) : `<li><p>${line}</p></li>`
  }
  view.innerHTML = `
    <a class="back" href="#fallos">Fallos</a>
    <h1>Repasar fallos</h1>
    <p class="task">Lo que aciertes queda superado.</p>
    ${gaps.some(gap => gap.ex.part > 1) ? modeHtml() : ''}
    <div id="result" aria-live="polite"></div>
    <ol class="transforms" lang="en">${gaps.map(itemHtml).join('')}</ol>
    ${barHtml(gaps)}`
  bindMode(() => renderReview(gaps, answers))
  bindSheet({
    gaps, answers,
    onCheck: () => correctSheet({
      gaps, answers,
      actions: '<button class="btn primary" id="again">Repasar más</button>',
    }),
  })
}

// ---------- Simulacro ----------

const EXAM_KEY = `${STORE_KEY}-exam`
const EXAM_MINUTES = 40

function loadExam() {
  try {
    const exam = JSON.parse(localStorage.getItem(EXAM_KEY))
    return exam?.exercises.every(id => exerciseById.has(id)) ? exam : null
  } catch { return null }
}

function saveExam(exam) {
  try { exam ? localStorage.setItem(EXAM_KEY, JSON.stringify(exam)) : localStorage.removeItem(EXAM_KEY) } catch { /* sin almacenamiento local no se puede retomar */ }
}

function startExam() {
  const exercises = Object.keys(PARTS).map(n => {
    const idle = EXERCISES.filter(ex => ex.part === Number(n) && !store.drafts[ex.id])
    const fresh = idle.filter(ex => !store.results[ex.id])
    return shuffle(fresh.length ? fresh : idle.length ? idle : EXERCISES.filter(ex => ex.part === Number(n)))[0].id
  })
  const exam = { exercises, answers: {}, flags: [], current: 0, startedAt: Date.now() }
  saveExam(exam)
  renderExam(exam)
  scrollTo(0, 0)
}

function renderExamIntro() {
  refresh = () => repaint(renderExamIntro)
  const past = examScores().reverse()
  const pastHtml = ({ at, total, useOfEnglish }) => {
    const text = `<b>${total}/36</b><span>${dateOf(at)}</span><span>Nivel ${levelOf(useOfEnglish).name}</span>`
    return `<li>${attemptAt(at).length ? `<a href="#intento-${at}">${text}</a>` : `<div>${text}</div>`}</li>`
  }
  view.innerHTML = `
    <h1>Simulacro</h1>
    <p>Un ejercicio de cada parte, ${EXAM_MINUTES} minutos y sin corrección hasta el final. Cuando se acaba el tiempo se corrige solo, como en el examen.</p>
    <p class="task">Abajo saltas entre partes y preguntas, en el orden que quieras, y puedes marcar las dudosas para volver. Si seleccionas texto, el botón de arriba lo resalta. La nota va sobre 36: un punto por hueco y dos por frase en la parte 4, uno por cada mitad.</p>
    <div class="actions"><button class="btn primary" id="start">Empezar</button></div>
    ${past.length ? `<h2>Los que has hecho</h2><ol class="past">${past.map(pastHtml).join('')}</ol>` : ''}`
  view.querySelector('#start').onclick = startExam
}

function examPartHtml(ex, all) {
  const at = all.findIndex(gap => gap.ex === ex)
  return `<section class="exam-part">
    <h2 lang="en">Part ${ex.part}</h2>
    <p class="task" lang="en"><b>Questions ${at + 1}–${at + ex.gaps.length}.</b> ${PARTS[ex.part].exam}</p>
    ${ex.part === 4 ? '' : `<h3 lang="en">${ex.title}</h3>`}
    ${bodyHtml(ex, ex.part > 1)}</section>`
}

// Resalta el texto seleccionado. `marks` son tramos [inicio, fin] contados sobre el texto fijo, sin los huecos.
function bindMarks(marks, keep) {
  const button = view.querySelector('#mark')
  const walker = document.createTreeWalker(view.querySelector('.exam-part'), NodeFilter.SHOW_ALL,
    node => node.matches?.('.gap') ? NodeFilter.FILTER_REJECT : node.nodeType === Node.TEXT_NODE ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP)
  const pieces = []
  for (let at = 0; walker.nextNode(); at += walker.currentNode.length) pieces.push({ node: walker.currentNode, at })
  let target = null
  let tapped = false

  const paint = () => CSS.highlights.set('exam', new Highlight(...marks.flatMap(([start, end]) => pieces
    .filter(({ node, at }) => at < end && at + node.length > start)
    .map(({ node, at }) => new StaticRange({ startContainer: node, startOffset: Math.max(0, start - at), endContainer: node, endOffset: Math.min(node.length, end - at) })))))
  const aim = span => {
    target = span
    button.disabled = !span
    const marked = span && marks.some(([start, end]) => start <= span[0] && end >= span[1])
    button.classList.toggle('primary', Boolean(span))
    button.lastChild.textContent = marked ? 'Quitar' : 'Resaltar'
    button.setAttribute('aria-label', marked ? 'Quitar el resaltado' : 'Resaltar el texto seleccionado')
  }
  const spanOf = range => {
    const inside = pieces.filter(({ node }) => range.intersectsNode(node)).map(({ node, at }) => [
      at + (node === range.startContainer ? range.startOffset : 0),
      at + (node === range.endContainer ? range.endOffset : node.length),
    ]).filter(([start, end]) => start < end)
    return inside.length ? [inside[0][0], inside.at(-1)[1]] : null
  }
  const apply = () => {
    if (!target) return
    const [from, to] = target
    tapped = false
    const touched = marks.filter(([start, end]) => start < to && end > from)
    const apart = marks.filter(mark => !touched.includes(mark))
    const covered = touched.some(([start, end]) => start <= from && end >= to)
    const result = covered
      ? touched.flatMap(([start, end]) => [[start, from], [to, end]]).filter(([start, end]) => start < end)
      : [[Math.min(from, ...touched.map(([start]) => start)), Math.max(to, ...touched.map(([, end]) => end))]]
    marks.splice(0, marks.length, ...apart, ...result)
    keep()
    paint()
    getSelection().removeAllRanges()
    aim(null)
  }
  // Al tocar el botón, Android quita la selección antes del clic: se actúa al apoyar el dedo.
  button.onpointerdown = e => { e.preventDefault(); apply() }
  button.onclick = e => { if (!e.detail) apply() }
  const onSelection = () => {
    if (!button.isConnected) return document.removeEventListener('selectionchange', onSelection)
    const selection = getSelection()
    // El toque que elige un tramo también mueve el cursor, y ese aviso llega después.
    if (selection.isCollapsed && tapped) return
    tapped = false
    aim(selection.isCollapsed || !selection.rangeCount ? null : spanOf(selection.getRangeAt(0)))
  }
  document.addEventListener('selectionchange', onSelection)
  // Tocar un tramo resaltado lo elige entero, para quitarlo.
  view.querySelector('.exam-part').addEventListener('click', e => {
    if (e.target.closest('.gap') || !getSelection().isCollapsed) return
    const caret = document.caretPositionFromPoint?.(e.clientX, e.clientY)
    const piece = caret && pieces.find(({ node }) => node === caret.offsetNode)
    aim(piece && marks.find(([start, end]) => start <= piece.at + caret.offset && end >= piece.at + caret.offset) || null)
    tapped = Boolean(target)
  })
  aim(null)
  paint()
}

function renderExam(exam) {
  const { answers, startedAt } = exam
  exam.flags ??= []
  exam.current ??= 0
  const list = exam.exercises.map(id => exerciseById.get(id))
  const all = list.flatMap(ex => ex.gaps.map(gap => gapById.get(gap.id)))
  const { ex } = all[exam.current]
  const gaps = all.filter(gap => gap.ex === ex)
  const first = all.indexOf(gaps[0])
  view.innerHTML = `
    <div class="exam-top"><span id="clock" role="timer"></span><span id="left"></span>${window.CSS?.highlights ? `<button class="btn" id="mark" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 15-3 .5L5 19h4l1.5-2.5M9 15l8-10 3.5 3-8.5 9.5zM12 20h8"/></svg><span>Resaltar</span></button>` : ''}<button class="btn" id="check">Corregir</button></div>
    ${examPartHtml(ex, all)}
    <button class="link" id="quit">Abandonar sin guardar</button>
    <nav class="bar exam-bar" aria-label="Preguntas del simulacro">
      <div class="questions"><button id="prev" aria-label="Pregunta anterior">‹</button>${gaps.map((_, i) => `<button data-question="${first + i}">${first + i + 1}</button>`).join('')}<button id="next" aria-label="Pregunta siguiente">›</button></div>
      <div class="exam-parts">${list.map(({ part }) => `<button data-part="${part}" ${part === ex.part ? 'aria-current="true"' : ''}>Parte ${part}<small></small></button>`).join('')}<button id="flag"></button></div>
    </nav>`

  const paintNav = () => {
    view.querySelectorAll('[data-question]').forEach((button, i) => {
      const index = first + i
      const states = { filled: Boolean(answers[all[index].id]), flagged: exam.flags.includes(index) }
      Object.entries(states).forEach(([name, on]) => button.classList.toggle(name, on))
      button.ariaCurrent = index === exam.current ? 'true' : null
      button.setAttribute('aria-label', `Pregunta ${index + 1}, ${states.filled ? 'contestada' : 'sin contestar'}${states.flagged ? ', marcada' : ''}`)
    })
    view.querySelectorAll('[data-part]').forEach((button, i) => {
      const own = all.filter(gap => gap.ex === list[i])
      button.querySelector('small').textContent = `${own.filter(gap => answers[gap.id]).length} de ${own.length}`
      button.classList.toggle('flagged', own.some(gap => exam.flags.includes(all.indexOf(gap))))
    })
    const flag = view.querySelector('#flag')
    flag.innerHTML = `Marcar<small>la ${exam.current + 1}</small>`
    flag.setAttribute('aria-pressed', exam.flags.includes(exam.current))
    view.querySelector('#prev').disabled = exam.current === 0
    view.querySelector('#next').disabled = exam.current === all.length - 1
  }
  const setCurrent = index => {
    exam.current = index
    saveExam(exam)
    paintNav()
  }
  const goTo = index => {
    exam.current = index
    saveExam(exam)
    if (all[index].ex !== ex) { closeMenu(); renderExam(exam); scrollTo(0, 0) }
    const field = view.querySelector(`[data-gap="${all[index].id}"]`);
    (field.querySelector('input') ?? field).focus({ preventScroll: true })
    field.scrollIntoView({ block: 'center' })
  }
  view.querySelectorAll('[data-question]').forEach(button => button.onclick = () => goTo(Number(button.dataset.question)))
  view.querySelector('#prev').onclick = () => goTo(exam.current - 1)
  view.querySelector('#next').onclick = () => goTo(exam.current + 1)
  view.querySelectorAll('[data-part]').forEach((button, i) => button.onclick = () => {
    exam.current = all.findIndex(gap => gap.ex === list[i])
    saveExam(exam)
    renderExam(exam)
    scrollTo(0, 0)
  })
  view.querySelector('#flag').onclick = () => {
    exam.flags = exam.flags.includes(exam.current) ? exam.flags.filter(index => index !== exam.current) : [...exam.flags, exam.current]
    setCurrent(exam.current)
  }
  gaps.forEach((gap, i) => view.querySelector(`[data-gap="${gap.id}"]`).addEventListener('focusin', () => setCurrent(first + i)))

  const quit = view.querySelector('#quit')
  quit.onclick = () => {
    if (quit.classList.contains('armed')) { saveExam(null); return route() }
    quit.classList.add('armed')
    quit.textContent = 'Perder las respuestas y salir'
    quit.onblur = () => { quit.classList.remove('armed'); quit.textContent = 'Abandonar sin guardar' }
  }

  const minutesUsed = () => (Date.now() - startedAt) / 60000
  const finish = () => {
    const pace = minutesUsed() >= EXAM_MINUTES ? 'Se acabó el tiempo.' : `Has tardado ${plural(Math.ceil(minutesUsed()), 'minuto', 'minutos')}.`
    saveExam(null)
    closeMenu()
    window.CSS?.highlights?.clear()
    if (!Object.keys(answers).length) return renderExamIntro()
    view.innerHTML = `<h1>Simulacro</h1><div id="result" aria-live="polite"></div>${list.map(ex => examPartHtml(ex, all)).join('')}<section id="review"></section>`
    correctSheet({
      gaps: all, answers,
      record: (points, at) => list.forEach(ex => recordTry(ex, points, at, true, answers)),
      summary: points => `${examSummary(list, points)}<p>${pace}</p>`,
      actions: '<button class="btn primary" id="again">Otro simulacro</button>',
    })
  }
  exam.marks ??= {}
  if (window.CSS?.highlights) bindMarks(exam.marks[ex.id] ??= [], () => saveExam(exam))
  bindSheet({ gaps, all, first: first + 1, answers, confirmBlanks: true, keep: () => saveExam(exam), onPaint: paintNav, onCheck: finish })

  const clock = view.querySelector('#clock')
  const tick = () => {
    if (!clock.isConnected) return clearInterval(timer)
    const left = Math.max(0, Math.ceil((startedAt + EXAM_MINUTES * 60000 - Date.now()) / 1000))
    clock.textContent = left > 300 ? `${Math.ceil(left / 60)} min` : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
    clock.closest('.exam-top').classList.toggle('late', left <= 300)
    if (!left) { clearInterval(timer); finish() }
  }
  const timer = setInterval(tick, 1000)
  tick()
}

// ---------- Desplegable ----------

let menuOwner = null
let backWatcher = null

function openMenu(button, options, current, onPick) {
  if (menuOwner === button) return closeMenu()
  closeMenu()
  menuOwner = button
  // En Android, «atrás» cierra el desplegable en vez de salir del ejercicio.
  if (window.CloseWatcher) {
    backWatcher = new CloseWatcher()
    backWatcher.onclose = closeMenu
  }
  button.setAttribute('aria-expanded', 'true')
  menu.innerHTML = options.map((o, i) =>
    `<button role="option" lang="en" aria-selected="${o === current}"><kbd>${i + 1}</kbd>${esc(o)}</button>`).join('')
  menu.hidden = false
  const items = [...menu.children]
  items.forEach((item, i) => item.onclick = () => {
    closeMenu()
    onPick(options[i])
    button.focus({ preventScroll: true })
  })

  const box = button.getBoundingClientRect()
  const margin = 12
  const left = Math.min(box.left, document.documentElement.clientWidth - menu.offsetWidth - margin)
  const bar = view.querySelector('.bar')?.offsetHeight ?? 0
  const fitsBelow = box.bottom + 6 + menu.offsetHeight < innerHeight - bar
  const top = fitsBelow || box.top < menu.offsetHeight + 6 ? box.bottom + 6 : box.top - menu.offsetHeight - 6
  menu.style.left = `${Math.max(margin, left) + scrollX}px`
  menu.style.top = `${top + scrollY}px`
  items[Math.max(0, options.indexOf(current))].focus({ preventScroll: true })
}

function closeMenu() {
  if (!menuOwner) return
  menuOwner.setAttribute('aria-expanded', 'false')
  menuOwner = null
  menu.hidden = true
  backWatcher?.destroy()
}

function menuKey(e) {
  const items = [...menu.children]
  const at = items.indexOf(document.activeElement)
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
  if (step) items[(at + step + items.length) % items.length].focus()
  else if (e.key === 'Escape') { const owner = menuOwner; closeMenu(); owner.focus() }
  else if (items[e.key - 1]) items[e.key - 1].click()
  else if (e.key === 'Tab') { const owner = menuOwner; closeMenu(); return owner.focus() }
  else return
  e.preventDefault()
}

// ---------- Fallos ----------

// Tipos con más fallos entre los huecos ya corregidos. Con menos de 4 vistos o 2 fallados no dice nada.
function weakTypes() {
  const seen = EXERCISES.filter(ex => store.results[ex.id]).flatMap(ex => ex.gaps)
  return Object.keys(TYPES).map(type => {
    const own = seen.filter(gap => gap.type === type)
    return { type, seen: own.length, failed: own.filter(gap => store.misses[gap.id]?.times).length }
  }).filter(({ seen, failed }) => seen >= 4 && failed >= 2)
    .sort((a, b) => b.failed / b.seen - a.failed / a.seen).slice(0, 3)
}

// El ejercicio sin hacer con más huecos de un tipo.
function freshFor(type) {
  const count = ex => ex.gaps.filter(gap => gap.type === type).length
  const best = EXERCISES.filter(ex => !store.results[ex.id] && count(ex)).sort((a, b) => count(b) - count(a))[0]
  return best && { id: best.id, count: count(best) }
}

function renderMisses(scope) {
  if (scope && !PARTS[scope] && !TYPES[scope]) scope = ''
  refresh = () => { if (!view.querySelector('details[open], .armed')) repaint(() => renderMisses(scope)) }
  const all = misses()
  if (!all.length) {
    view.innerHTML = `<h1>Fallos</h1><div class="empty"><p>Aún no hay fallos. Cuando corrijas un ejercicio, lo que falles aparecerá aquí con su explicación.</p><a class="btn primary" href="#inicio">Elegir ejercicio</a></div>`
    return
  }
  const shown = all.filter(inScope(scope))
    .sort((a, b) => a.miss.solved - b.miss.solved || b.miss.times - a.miss.times)
  const pending = pendingMisses(scope).length
  const fresh = TYPES[scope] && freshFor(scope)
  const chips = [0, 1, 2, 3, 4].map(n =>
    `<a class="chip" href="#fallos${n ? `-${n}` : ''}" ${n ? `aria-label="Parte ${n}"` : ''} ${String(n || '') === scope ? 'aria-current="true"' : ''}>${n ? `<span>Parte </span>${n}` : 'Todos'}</a>`).join('')
  const weak = weakTypes().map(({ type, seen, failed }) =>
    `<li><a href="#fallos-${type}" ${type === scope ? 'aria-current="true"' : ''}><b>${TYPES[type]}</b><span>${failed} de ${seen} fallados</span><meter max="${seen}" value="${failed}"></meter></a></li>`).join('')
  view.innerHTML = `
    <h1>Fallos</h1>
    <p class="task">Un fallo queda superado cuando aciertas ese hueco al repasarlo o al repetir el ejercicio.</p>
    ${weak ? `<h2>Lo que más te cuesta</h2><ul class="weak">${weak}</ul>` : ''}
    <div class="chips">${chips}</div>
    ${TYPES[scope] ? `<h2>${TYPES[scope]}</h2>${guideHtml(scope)}` : ''}
    ${pending ? `<a class="btn primary" href="#repaso${scope && `-${scope}`}">Repasar ${plural(Math.min(pending, REVIEW_SIZE), 'fallo', 'fallos')}</a>` : ''}
    ${fresh ? `<a class="btn" href="#ejercicio-${fresh.id}">Ejercicio nuevo con ${fresh.count} de este tipo</a>` : ''}
    ${shown.length ? '' : '<p class="empty">Sin fallos aquí.</p>'}
    <ul class="misses">${shown.map(card => missRow(card, true)).join('')}</ul>`
  view.querySelectorAll('[data-remove]').forEach(button => button.onclick = () => {
    if (!button.classList.contains('armed')) {
      button.classList.add('armed')
      button.textContent = 'Quitar también su tarjeta'
      button.onblur = () => { button.classList.remove('armed'); button.textContent = 'Quitar' }
      return
    }
    button.onblur = null
    const gapId = button.dataset.remove
    delete store.misses[gapId]
    save(gapById.get(gapId).ex.id)
    repaint(() => renderMisses(scope))
  })
}

// ---------- Guía ----------

// Por la parte donde más aparece cada tipo.
const guideGroups = () => {
  const count = (type, part) => EXERCISES.filter(ex => ex.part === part).flatMap(ex => ex.gaps).filter(gap => gap.type === type).length
  return Object.groupBy(Object.keys(TYPES), type => [1, 2, 3, 4].reduce((a, b) => count(type, b) > count(type, a) ? b : a))
}

function renderGuide(open) {
  const itemHtml = type => {
    const fresh = freshFor(type)
    return `<li id="guia-${type}"><details ${type === open ? 'open' : ''}><summary>${TYPES[type]}</summary>${guideBody(type)}
      ${fresh ? `<a class="btn" href="#ejercicio-${fresh.id}">Ejercicio nuevo con ${fresh.count} de este tipo</a>` : ''}</details></li>`
  }
  view.innerHTML = `
    <h1>Guía rápida</h1>
    <p class="task">Qué mirar en cada tipo de hueco. La misma regla sale al corregir, dentro de cada explicación.</p>
    ${Object.entries(guideGroups()).map(([part, types]) => `<h2>Sobre todo en la parte ${part}</h2><ul class="guides">${types.map(itemHtml).join('')}</ul>`).join('')}`
}

// ---------- Exámenes oficiales ----------

const OFFICIAL_MAX = [8, 8, 8, 12]
const sum = list => list.reduce((a, b) => a + b, 0)

function renderOfficial() {
  refresh = () => { if (!view.querySelector('.scores[open]')) repaint(renderOfficial) }
  const scoresOf = id => store.results[id]?.tries ?? []
  const keepScores = (id, tries) => {
    if (tries.length) store.results[id] = { tries }
    else delete store.results[id]
    save(id)
    repaint(renderOfficial)
  }
  const scoreHtml = (id, { at, parts }) => `<li><div><b>${sum(parts)}/36</b><span>${dateOf(at)}</span><span>Partes: ${parts.join(' · ')}</span><span>Nivel ${levelOf(sum(parts.slice(1))).name}</span>
    <button class="link" data-test="${id}" data-at="${at}">Quitar</button></div></li>`
  const testHtml = ({ id, name, note, links }) => `<section class="official">
    <h2>${name}</h2>
    <p class="muted">${note}</p>
    <div class="actions">${links.map(([label, url], i) => `<a class="btn ${i ? '' : 'primary'}" href="${url}" target="_blank" rel="noopener">${label}</a>`).join('')}</div>
    <details class="scores"><summary>Apuntar mi nota</summary><form data-test="${id}">
      ${OFFICIAL_MAX.map((max, i) => `<label>Parte ${i + 1}<input type="number" inputmode="numeric" min="0" max="${max}" required><span>de ${max}</span></label>`).join('')}
      <button class="btn">Guardar</button></form></details>
    ${scoresOf(id).length ? `<ol class="past">${scoresOf(id).map(score => scoreHtml(id, score)).join('')}</ol>` : ''}
  </section>`
  view.innerHTML = `
    <h1>Exámenes oficiales</h1>
    <p class="task">Se abren en la web de Cambridge. Haz las partes 1 a 4 en unos ${EXAM_MINUTES} minutos, corrige con la clave y apunta aquí tu nota. En la parte 4, cada mitad correcta vale un punto.</p>
    ${OFFICIAL.map(testHtml).join('')}`
  view.querySelectorAll('.scores form').forEach(form => form.onsubmit = event => {
    event.preventDefault()
    const { test } = form.dataset
    const parts = [...form.querySelectorAll('input')].map(input => input.valueAsNumber)
    keepScores(test, [{ at: Date.now(), parts }, ...scoresOf(test)])
  })
  view.querySelectorAll('[data-at]').forEach(button => button.onclick = () => {
    const { test, at } = button.dataset
    keepScores(test, scoresOf(test).filter(score => score.at !== Number(at)))
  })
}

// ---------- Tarjetas ----------

const RATINGS = [
  { label: 'No la sé', apply: miss => ({ box: 0, due: Date.now() }) },
  { label: 'Dudo', apply: miss => ({ box: Math.max(1, miss.box), due: dayFromNow(1) }) },
  { label: 'La sé', apply: miss => { const box = Math.min(miss.box + 1, INTERVALS.length - 1); return { box, due: dayFromNow(INTERVALS[box]) } } },
]

// `scheduled` es falso al repasar por adelantado: entonces solo «No la sé» cambia el calendario.
function startCards(cards, scheduled) {
  const queue = shuffle(cards)
  const total = queue.length
  let known = 0
  const hard = new Set()
  refresh = null
  if (!total) return renderNoCards()

  const show = flipped => {
    const { gap, miss } = queue[0]
    view.innerHTML = `
      <div class="deck-head"><h1>Tarjetas</h1><p class="task">${known} de ${total}</p></div>
      <span class="meter wide"><i style="width:${100 * known / total}%"></i></span>
      <article class="card ${queue.length > 1 ? 'more' : ''}">
        <p class="card-meaning">${esc(gap.meaning)}</p>
        ${gap.ex.part === 4 ? `<p class="quote" lang="en">${esc(gap.original)}</p>` : ''}
        ${gap.key ? `<p class="key" lang="en">${gap.key}</p>` : ''}
        <p class="card-sentence" lang="en">${sentenceHtml(gap, flipped)}</p>
        ${flipped ? `<div class="card-back">${gap.term === gap.answer ? '' : `<p class="card-term" lang="en">${esc(gap.term)}</p>`}
          <p>${esc(gap.why)}</p>${trapHtml(gap, miss.picked)}<p class="meta">${lookupHtml(gap)}</p></div>` : ''}
      </article>
      <div class="rate">${flipped
        ? RATINGS.map((r, i) => `<button class="btn" data-rate="${i}">${r.label}<kbd>${i + 1}</kbd></button>`).join('')
        : '<button class="btn primary" id="flip">Ver respuesta<kbd>Espacio</kbd></button>'}</div>`
    if (!flipped) view.querySelector('#flip').onclick = () => show(true)
    view.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => rate(Number(b.dataset.rate)))
    onKey = e => {
      if (!flipped && [' ', 'Enter'].includes(e.key)) show(true)
      else if (flipped && RATINGS[e.key - 1]) rate(e.key - 1)
      else return
      e.preventDefault()
    }
  }

  const rate = i => {
    const card = queue.shift()
    const miss = store.misses[card.gap.id]
    if (miss && (scheduled || i === 0)) {
      Object.assign(miss, RATINGS[i].apply(miss))
      save(card.gap.ex.id)
    }
    if (i === 0) { queue.push(card); hard.add(card) }
    else known++
    if (queue.length) return show(false)
    onKey = null
    renderNoCards(total, [...hard])
  }
  show(false)
}

function renderNoCards(reviewed = 0, hard = []) {
  refresh = reviewed ? null : () => startCards(dueCards(), true)
  const all = misses()
  if (!all.length) {
    view.innerHTML = `<h1>Tarjetas</h1><div class="empty"><p>Las tarjetas se crean solas con cada fallo. Haz un ejercicio y vuelve aquí para memorizar lo que se te resista.</p><a class="btn primary" href="#inicio">Elegir ejercicio</a></div>`
    return
  }
  const next = new Date(Math.min(...all.map(({ miss }) => miss.due)))
  const when = next.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })
  view.innerHTML = `<h1>${reviewed ? 'Repaso terminado' : 'Nada pendiente hoy'}</h1>
    <div class="result"><strong>${reviewed || all.length}</strong><p>${reviewed ? reviewed === 1 ? 'tarjeta repasada' : 'tarjetas repasadas' : 'en tu mazo'}. Próximo repaso: ${when}.</p></div>
    ${hard.length ? `<h2>Se te resisten</h2><ul class="misses">${hard.map(card => missRow(card, false)).join('')}</ul>` : ''}
    <div class="actions"><a class="btn primary" href="#inicio">Elegir ejercicio</a><button class="btn" id="all">Repasar todas ahora</button></div>`
  view.querySelector('#all').onclick = () => startCards(misses(), false)
}

// ---------- Arranque ----------

let onKey = null
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (menuOwner) menuKey(e)
  else if (!e.target.closest('header')) onKey?.(e)
})
addEventListener('click', e => { if (menuOwner && !menu.contains(e.target) && !menuOwner.contains(e.target)) closeMenu() })
// En Android la altura cambia al ocultarse la barra del navegador: solo un cambio de ancho descoloca el desplegable.
let viewWidth = innerWidth
addEventListener('resize', () => { if (innerWidth !== viewWidth) closeMenu(); viewWidth = innerWidth })
addEventListener('hashchange', route)
// Otra pestaña ha guardado: sin releer, la siguiente respuesta de esta pisaría lo suyo.
addEventListener('storage', e => {
  if (e.key !== STORE_KEY) return
  store = loadStore()
  renderNav()
  refresh?.([...exerciseById.keys()])
})
bindDataPanel()
route()
startSync()
if (location.protocol !== 'file:') navigator.serviceWorker?.register('sw.js')
