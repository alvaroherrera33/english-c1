const PARTS = {
  1: { name: 'Multiple-choice cloze', hint: 'Vocabulario: colocaciones, phrasal verbs y expresiones.', task: 'Elige la palabra que mejor encaja en cada hueco.' },
  2: { name: 'Open cloze', hint: 'Gramática: preposiciones, conectores, relativos y auxiliares.', task: 'Completa cada hueco con la palabra que falta.' },
  3: { name: 'Word formation', hint: 'Derivación: prefijos, sufijos y categoría de palabra.', task: 'Elige la forma correcta de la palabra en mayúsculas.' },
  4: { name: 'Key word transformations', hint: 'Reformular una frase usando una palabra dada.', task: 'Completa la segunda frase para que signifique lo mismo que la primera, usando la palabra clave.' },
}
const INTERVALS = [0, 1, 3, 7, 16, 35]
const STORE_KEY = 'use-of-english-c1'

const view = document.getElementById('view')
const menu = document.getElementById('menu')
const exerciseById = new Map(EXERCISES.map(ex => [ex.id, ex]))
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

// Frase del texto que rodea al hueco, con los demás huecos ya resueltos.
function contextOf({ ex, id }) {
  const pieces = ex.paragraphs.find(p => p.some(x => x.id === id))
  const at = pieces.findIndex(x => x.id === id)
  const text = list => list.map(x => x.answer ?? x).join('')
  const sentenceEnd = /(?<=[.!?])\s/
  return {
    before: text(pieces.slice(0, at)).split(sentenceEnd).at(-1),
    after: text(pieces.slice(at + 1)).split(sentenceEnd)[0],
  }
}

function sentenceHtml(gap) {
  const { before, after } = contextOf(gap)
  return `${esc(before)}<mark>${esc(gap.answer)}</mark>${esc(after)}`
}

const lookupHtml = gap => `<a class="lookup" href="https://www.wordreference.com/enes/${encodeURIComponent(gap.lookup)}" target="_blank" rel="noopener noreferrer"><span>WordReference: <span lang="en">${esc(gap.lookup)}</span></span></a>`

// Motivo por el que falla justo la opción elegida.
function trapHtml(gap, picked) {
  const trap = gap.traps[gap.options.indexOf(picked) - 1]
  return trap ? `<p class="trap"><s lang="en">${esc(picked)}</s> ${esc(trap)}</p>` : ''
}

// Arranque del ejercicio, con sus huecos vacíos.
function previewHtml(ex) {
  const pieces = ex.paragraphs[0]
  const { original } = pieces.find(x => x.id) ?? {}
  return original ? esc(original) : pieces.map(x => typeof x === 'string' ? esc(x) : '<i class="slot"></i>').join('')
}

const missRow = ({ miss, gap }, removable) => `<li class="${miss.solved ? 'solved' : ''}"><details>
  <summary><b lang="en">${esc(gap.term)}</b><span class="times">${miss.solved ? 'Superado' : miss.times > 1 ? `${Number(miss.times)} veces` : ''}</span><span class="sense">${esc(gap.meaning)}</span></summary>
  <p class="quote" lang="en">${sentenceHtml(gap)}</p>
  <p>${esc(gap.why)}</p>
  ${miss.picked ? trapHtml(gap, miss.picked) : '<p class="muted">Lo dejaste en blanco.</p>'}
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
    const active = path === here || (path === 'inicio' && !['fallos', 'tarjetas'].includes(here))
    return `<a href="#${path}" ${active ? 'aria-current="page"' : ''}>${label}${count ? `<span class="count">${count}</span>` : ''}</a>`
  }
  const pending = misses().filter(({ miss }) => !miss.solved).length
  document.getElementById('nav').innerHTML =
    link('inicio', 'Practicar') + link('fallos', 'Fallos', pending) + link('tarjetas', 'Tarjetas', dueCards().length)
}

// Direcciones: #inicio, #parte-2, #ejercicio-1-3, #fallos, #fallos-2, #tarjetas, #sincronizar
function currentPage() {
  const [page, ...rest] = location.hash.slice(1).split('-')
  return { page, arg: rest.join('-') }
}

function route() {
  closeMenu()
  onKey = null
  refresh = null
  const { page, arg } = currentPage()
  view.className = ['ejercicio', 'fallos', 'tarjetas', 'sincronizar'].includes(page) ? 'column' : ''
  if (page === 'ejercicio' && exerciseById.has(arg)) renderExercise(exerciseById.get(arg))
  else if (page === 'fallos') renderMisses(Number(arg) || 0)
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

function renderHome(part) {
  try { localStorage.setItem(`${STORE_KEY}-part`, part) } catch { /* solo es comodidad */ }
  refresh = () => { if (!view.querySelector('#confirm-import')) repaint(() => renderHome(part)) }
  const ofPart = n => EXERCISES.filter(ex => ex.part === n)
  const tabs = Object.entries(PARTS).map(([n, { name, hint }]) => {
    const list = ofPart(Number(n))
    const done = list.filter(ex => store.results[ex.id]).length
    const ticks = list.map(ex => `<i class="${store.drafts[ex.id] ? 'half' : store.results[ex.id] ? 'done' : ''}"></i>`).join('')
    return `<a class="part" href="#parte-${n}" ${Number(n) === part ? 'aria-current="true"' : ''}>
      <span class="part-n"><span class="sr">Parte </span>${n}</span>
      <strong lang="en">${name}</strong>
      <span class="part-hint">${hint}</span>
      <span class="ticks" aria-hidden="true">${ticks}</span>
      <span class="part-done">${done} de ${list.length}</span>
    </a>`
  }).join('')

  const rows = ofPart(part).map(ex => {
    const result = store.results[ex.id]
    const status = store.drafts[ex.id] ? '<span class="tag">A medias</span>'
      : result ? `<span class="score ${result.best === ex.gaps.length ? 'full' : ''}">${Number(result.best)}/${ex.gaps.length}</span>`
      : '<span class="sr">Sin hacer</span>'
    return `<li><a href="#ejercicio-${ex.id}"><span lang="en">${ex.title}</span>${status}</a></li>`
  }).join('')

  const next = ofPart(part).find(ex => store.drafts[ex.id]) ?? nextExercise(part)
  view.innerHTML = `
    <h1 class="ask">¿Qué parte practicas hoy?</h1>
    <div class="parts">${tabs}</div>
    <a class="next" href="#ejercicio-${next.id}">
      <strong lang="en">${next.title}</strong>
      <span class="preview" lang="en">${previewHtml(next)}</span>
      <span class="btn">${store.drafts[next.id] ? 'Continuar' : store.results[next.id] ? 'Repetir' : 'Empezar'}</span>
    </a>
    <h2>Todos los de la parte ${part}</h2>
    <ol class="exercises">${rows}</ol>
    <footer class="backup">
      <a class="link" href="#sincronizar">Sincronizar dispositivos</a>
      <button class="link" id="export">Exportar copia</button>
      <label class="link">Importar copia<input type="file" id="import" accept="application/json,.json"></label>
    </footer>`
  view.querySelector('#export').onclick = exportBackup
  view.querySelector('#import').onchange = importBackup
}

// El siguiente sin hacer; si están todos hechos, el que sigue al actual.
function nextExercise(part, currentId) {
  const list = EXERCISES.filter(ex => ex.part === part)
  const at = list.findIndex(ex => ex.id === currentId)
  const rotated = [...list.slice(at + 1), ...list.slice(0, at + 1)]
  return rotated.find(ex => !store.results[ex.id]) ?? rotated[0]
}

function backupNote(text) {
  const footer = view.querySelector('.backup')
  footer?.querySelector('p')?.remove()
  footer?.insertAdjacentHTML('afterbegin', `<p role="alert">${text}</p>`)
}

function exportBackup() {
  const filename = `use-of-english-${new Date().toLocaleDateString('sv')}.json`
  const data = JSON.stringify(store)
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  Object.assign(document.createElement('a'), { href: url, download: filename }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function importBackup({ target }) {
  const footer = view.querySelector('.backup')
  try {
    const incoming = readStore(await target.files[0].text())
    footer.innerHTML = `<p>La copia sustituirá tu progreso en todos tus dispositivos.</p>
      <button class="link" id="confirm-import">Sustituir</button><button class="link" id="cancel-import">Cancelar</button>`
    footer.querySelector('#cancel-import').onclick = route
    footer.querySelector('#confirm-import').onclick = () => {
      store = { ...incoming, at: store.at }
      save(...exerciseById.keys())
      route()
    }
  } catch {
    target.value = ''
    backupNote('Ese fichero no es una copia de esta aplicación. Elige uno creado con «Exportar copia».')
  }
}

// ---------- Ejercicio ----------

function renderExercise(ex) {
  const answers = { ...store.drafts[ex.id] }
  const choices = new Map(ex.gaps.map(gap => [gap.id, shuffle(gap.options)]))
  const total = ex.gaps.length
  refresh = changed => { if (changed.includes(ex.id) && !menuOwner && !Object.keys(answers).length) repaint(() => renderExercise(ex)) }

  const gapHtml = gap => {
    const button = `<button class="gap" data-gap="${gap.id}" aria-haspopup="listbox"></button>`
    return ex.part === 3 ? `<span class="pair">${button}<span class="key">${gap.key}</span></span>` : button
  }
  const lineHtml = pieces => pieces.map(x => typeof x === 'string' ? esc(x) : gapHtml(x)).join('')
  const body = ex.part === 4
    ? `<ol class="transforms" lang="en">${ex.paragraphs.map(pieces => {
        const { original, key } = pieces.find(x => x.id)
        return `<li><p>${esc(original)}</p><p class="key">${key}</p><p>${lineHtml(pieces)}</p></li>`
      }).join('')}</ol>`
    : `<div class="text" lang="en">${ex.paragraphs.map(p => `<p>${lineHtml(p)}</p>`).join('')}</div>`

  view.innerHTML = `
    <a class="back" href="#parte-${ex.part}">Parte ${ex.part}: <span lang="en">${PARTS[ex.part].name}</span></a>
    <h1 lang="en">${ex.title}</h1>
    <p class="task">${PARTS[ex.part].task} En blanco cuenta como fallo.</p>
    <div id="result" aria-live="polite"></div>
    ${body}
    <div class="bar"><span id="left"></span><span class="ticks" aria-hidden="true">${ex.gaps.map(() => '<i></i>').join('')}</span><button class="btn" id="check">Corregir</button></div>
    <section id="review"></section>`

  const paint = () => {
    for (const gap of ex.gaps) {
      const button = view.querySelector(`[data-gap="${gap.id}"]`)
      const value = answers[gap.id]
      button.innerHTML = `<small>${gap.index + 1}</small>${value ? esc(value) : '<span class="blank"></span>'}`
      button.classList.toggle('filled', Boolean(value))
      button.setAttribute('aria-label', `Hueco ${gap.index + 1}: ${value ?? 'sin contestar'}`)
    }
    const filled = ex.gaps.filter(gap => answers[gap.id]).length
    view.querySelector('#left').textContent = `${filled} de ${total}`
    view.querySelectorAll('.bar .ticks i').forEach((tick, i) => tick.classList.toggle('done', Boolean(answers[ex.gaps[i].id])))
    view.querySelector('#check').disabled = !filled
    view.querySelector('#check').classList.toggle('primary', filled === total)
  }

  for (const gap of ex.gaps) {
    const button = view.querySelector(`[data-gap="${gap.id}"]`)
    button.onclick = () => openMenu(button, choices.get(gap.id), answers[gap.id], value => {
      answers[gap.id] = value
      store.drafts[ex.id] = answers
      save(ex.id)
      paint()
    })
  }
  view.querySelector('#check').onclick = () => {
    const score = grade(ex, answers)
    showReview(ex, answers, score)
  }
  paint()
}

function grade(ex, answers) {
  let score = 0
  for (const gap of ex.gaps) {
    const known = store.misses[gap.id]
    if (answers[gap.id] === gap.answer) {
      score++
      if (known) known.solved = true
    } else {
      store.misses[gap.id] = { times: (known?.times ?? 0) + 1, picked: answers[gap.id] ?? null, solved: false, box: 0, due: Date.now() }
    }
  }
  store.results[ex.id] = { best: Math.max(score, store.results[ex.id]?.best ?? 0) }
  delete store.drafts[ex.id]
  save(ex.id)
  return score
}

function showReview(ex, answers, score) {
  closeMenu()
  refresh = null
  const total = ex.gaps.length
  const failed = total - score
  const showWhy = gap => {
    const note = document.getElementById(`why-${gap.id}`)
    note.querySelector('details').open = true
    note.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    note.focus({ preventScroll: true })
  }
  const verdict = gap => {
    const picked = answers[gap.id]
    return `${picked === gap.answer || !picked ? '' : `<s>${esc(picked)}</s> `}<b>${esc(gap.answer)}</b>${picked ? '' : ' <em lang="es">sin contestar</em>'}`
  }
  for (const gap of ex.gaps) {
    const ok = answers[gap.id] === gap.answer
    const button = view.querySelector(`[data-gap="${gap.id}"]`)
    button.classList.add(ok ? 'right' : 'wrong')
    button.removeAttribute('aria-haspopup')
    button.setAttribute('aria-label', `Hueco ${gap.index + 1}: ${ok ? 'correcto' : 'incorrecto'}, ${gap.answer}. Ver explicación`)
    button.innerHTML = `<small>${gap.index + 1}</small>${verdict(gap)}`
    button.onclick = () => showWhy(gap)
  }
  view.querySelector('.bar').remove()
  view.querySelector('#result').innerHTML = `<div class="result">
    <strong>${score}<span>/${total}</span></strong>
    <p>${failed === 0 ? 'Todo correcto.' : `${plural(failed, 'fallo guardado', 'fallos guardados')} en tus tarjetas.`} Toca un número para ver su explicación.</p>
    <div class="marks">${ex.gaps.map(gap => {
      const ok = answers[gap.id] === gap.answer
      return `<button class="${ok ? 'right' : 'wrong'}" aria-label="Hueco ${gap.index + 1}: ${ok ? 'correcto' : 'incorrecto'}">${gap.index + 1}</button>`
    }).join('')}</div></div>`
  view.querySelectorAll('.marks button').forEach((button, i) => button.onclick = () => showWhy(ex.gaps[i]))
  view.querySelector('#review').innerHTML = `
    <h2>Por qué</h2>
    <ol class="why">${ex.gaps.map(gap => {
      const ok = answers[gap.id] === gap.answer
      return `<li id="why-${gap.id}" tabindex="-1" class="${ok ? 'right' : 'wrong'}"><details ${ok ? '' : 'open'}>
        <summary><small>${gap.index + 1}</small><span class="verdict" lang="en">${verdict(gap)}</span></summary>
        <p class="meaning"><b lang="en">${esc(gap.term)}</b>: ${esc(gap.meaning)}</p>
        <p class="quote" lang="en">${sentenceHtml(gapById.get(gap.id))}</p>
        <p>${esc(gap.why)}</p>
        ${ok ? '' : trapHtml(gap, answers[gap.id])}
        <p class="meta">${lookupHtml(gap)}</p></details>
      </li>`
    }).join('')}</ol>
    <div class="actions">
      <a class="btn primary" href="#ejercicio-${nextExercise(ex.part, ex.id).id}">Siguiente ejercicio</a>
      <button class="btn" id="again">Repetir</button>
      ${failed ? '<a class="btn" href="#tarjetas">Repasar tarjetas</a>' : ''}
    </div>`
  view.querySelector('#again').onclick = route
  scrollTo(0, 0)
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

function renderMisses(part) {
  refresh = () => { if (!view.querySelector('details[open], .armed')) repaint(() => renderMisses(part)) }
  const all = misses()
  if (!all.length) {
    view.innerHTML = `<h1>Fallos</h1><div class="empty"><p>Aún no hay fallos. Cuando corrijas un ejercicio, lo que falles aparecerá aquí con su explicación.</p><a class="btn primary" href="#inicio">Elegir ejercicio</a></div>`
    return
  }
  const shown = all.filter(({ gap }) => !part || gap.ex.part === part)
    .sort((a, b) => a.miss.solved - b.miss.solved || b.miss.times - a.miss.times)
  const chips = [0, 1, 2, 3, 4].map(n =>
    `<a class="chip" href="#fallos${n ? `-${n}` : ''}" ${n ? `aria-label="Parte ${n}"` : ''} ${n === part ? 'aria-current="true"' : ''}>${n ? `<span>Parte </span>${n}` : 'Todos'}</a>`).join('')
  view.innerHTML = `
    <h1>Fallos</h1>
    <p class="task">Un fallo queda superado cuando aciertas ese hueco al repetir el ejercicio.</p>
    <div class="chips">${chips}</div>
    ${shown.length ? '' : '<p class="empty">Sin fallos en esta parte.</p>'}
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
    repaint(() => renderMisses(part))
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
        <p class="card-term" lang="en">${esc(gap.term)}</p>
        <p class="quote" lang="en">${sentenceHtml(gap)}</p>
        ${flipped ? `<div class="card-back"><p class="card-meaning">${esc(gap.meaning)}</p>
          <p>${esc(gap.why)}</p>${trapHtml(gap, miss.picked)}<p class="meta">${lookupHtml(gap)}</p></div>` : ''}
      </article>
      <div class="rate">${flipped
        ? RATINGS.map((r, i) => `<button class="btn" data-rate="${i}">${r.label}<kbd>${i + 1}</kbd></button>`).join('')
        : '<button class="btn primary" id="flip">Ver significado<kbd>Espacio</kbd></button>'}</div>`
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
route()
startSync()
if (location.protocol !== 'file:') navigator.serviceWorker?.register('sw.js')
