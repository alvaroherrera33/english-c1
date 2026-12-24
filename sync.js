// El progreso viaja en un gist secreto de GitHub, un registro por ejercicio. Gana la versión con `at` mayor.
const SYNC_TEXT = {
  local: 'Solo en este dispositivo',
  loading: 'Cargando progreso…',
  saving: 'Guardando…',
  saved: 'Sincronizado',
  offline: 'Sin conexión, guardado aquí',
  denied: 'La clave de GitHub no vale',
  failed: 'No se pudo sincronizar, guardado aquí',
}
const GIST_FILE = 'use-of-english-c1.json'
const TOKEN_KEY = 'use-of-english-c1-token'
const SAVE_DELAY_MS = 3000

let saveTimer, running = null, again = false

function setSync(state) {
  const button = document.getElementById('sync')
  button.dataset.state = state
  button.title = `Tus datos: ${SYNC_TEXT[state]}`
  button.setAttribute('aria-label', button.title)
  document.getElementById('sync-state').textContent = SYNC_TEXT[state]
  document.getElementById('data-sync').hidden = !syncToken()
  document.getElementById('sync-setup').textContent = syncToken() ? 'Conexión con GitHub' : 'Sincronizar dispositivos'
}

function syncToken() {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
}

function packExercise(id) {
  const own = Object.entries(store.misses).filter(([gapId]) => gapId.startsWith(`${id}-`))
  return { at: store.at[id], result: store.results[id] ?? null, draft: store.drafts[id] ?? null, misses: Object.fromEntries(own) }
}

function unpackExercise(id, { at, result, draft, misses }) {
  const put = (table, value) => { if (value) table[id] = value; else delete table[id] }
  put(store.results, result)
  put(store.drafts, draft)
  for (const gapId of Object.keys(store.misses)) if (gapId.startsWith(`${id}-`)) delete store.misses[gapId]
  Object.assign(store.misses, misses)
  store.at[id] = at
}

async function github(path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com/${path}`, {
    method,
    cache: 'no-store',
    headers: { Authorization: `Bearer ${syncToken()}`, Accept: 'application/vnd.github+json' },
    body: body && JSON.stringify(body),
  })
  if (!response.ok) throw Object.assign(new Error(`GitHub respondió ${response.status}`), { status: response.status })
  return response.json()
}

// Si dos dispositivos crearon el suyo a la vez, todos se quedan con el más antiguo.
async function findGist() {
  const found = []
  for (let page = 1, list; !list || list.length === 100; page++) {
    list = await github(`gists?per_page=100&page=${page}`)
    found.push(...list.filter(gist => gist.files[GIST_FILE]))
  }
  return found.sort((a, b) => a.created_at.localeCompare(b.created_at))[0]?.id
}

async function readGist(id) {
  const { files: { [GIST_FILE]: file } } = await github(`gists/${id}`)
  if (file.truncated) throw new Error('El fichero de progreso es demasiado grande')
  return JSON.parse(file.content)
}

function takeNewer(remote) {
  const changed = Object.keys(remote).filter(id => exerciseById.has(id) && remote[id].at > (store.at[id] ?? 0))
  if (!changed.length) return
  for (const id of changed) unpackExercise(id, remote[id])
  persist()
  refresh?.(changed)
}

async function exchange() {
  const gistId = await findGist()
  const remote = gistId ? await readGist(gistId) : {}
  takeNewer(remote)
  const mine = Object.keys(store.at).filter(id => store.at[id] > (remote[id]?.at ?? 0))
  if (gistId && !mine.length) return
  setSync('saving')
  for (const id of mine) remote[id] = packExercise(id)
  const files = { [GIST_FILE]: { content: JSON.stringify(remote) } }
  if (gistId) await github(`gists/${gistId}`, 'PATCH', { files })
  else await github('gists', 'POST', { description: 'Progreso de Use of English C1', public: false, files })
}

async function runSync() {
  setSync('loading')
  try {
    do { again = false; await exchange() } while (again)
    setSync('saved')
  } catch (error) {
    setSync(!syncToken() ? 'local' : error.status === 401 ? 'denied' : error instanceof TypeError ? 'offline' : 'failed')
  }
}

function syncNow() {
  clearTimeout(saveTimer)
  saveTimer = null
  if (!syncToken()) return setSync('local')
  if (running) again = true
  else running = runSync().finally(() => { running = null })
  return running
}

function pushChanges() {
  if (!syncToken()) return
  clearTimeout(saveTimer)
  saveTimer = setTimeout(syncNow, SAVE_DELAY_MS)
}

function startSync() {
  addEventListener('online', syncNow)
  document.addEventListener('visibilitychange', () => { if (!document.hidden || saveTimer) syncNow() })
  syncNow()
}

function renderSync() {
  const connected = syncToken()
  view.innerHTML = `<h1>Sincronizar dispositivos</h1>` + (connected
    ? `<p>Este dispositivo guarda el progreso en un gist secreto de tu cuenta de GitHub.</p>
      <div class="actions"><button class="btn primary" id="sync-now">Sincronizar ahora</button><button class="btn" id="disconnect">Desconectar este dispositivo</button></div>`
    : `<p>Es opcional y gratis. El progreso se guarda en un gist secreto de tu cuenta de GitHub. Repite estos pasos en cada dispositivo:</p>
      <ol class="steps">
        <li><a href="https://github.com/settings/tokens/new?scopes=gist&description=Use%20of%20English%20C1" target="_blank" rel="noopener noreferrer">Crea una clave en GitHub</a>. Deja marcado solo «gist» y elige cuándo caduca.</li>
        <li>Copia la clave y pégala aquí. Solo se guarda en este navegador.</li>
      </ol>
      <form class="connect"><label for="token">Clave de GitHub</label><input id="token" type="password" autocomplete="off" required><button class="btn primary">Conectar</button></form>`)
    + '<p role="alert" id="sync-note"></p>'
  const note = text => { const p = view.querySelector('#sync-note'); if (p) p.textContent = text }
  if (connected) {
    view.querySelector('#sync-now').onclick = async () => { await syncNow(); note(SYNC_TEXT[document.getElementById('sync').dataset.state]) }
    view.querySelector('#disconnect').onclick = () => { localStorage.removeItem(TOKEN_KEY); setSync('local'); renderSync() }
    return
  }
  view.querySelector('form').onsubmit = async event => {
    event.preventDefault()
    localStorage.setItem(TOKEN_KEY, view.querySelector('#token').value.trim())
    await syncNow()
    const { state } = document.getElementById('sync').dataset
    if (state === 'saved') return currentPage().page === 'sincronizar' && renderSync()
    if (state === 'offline') return note('No hay conexión. Se sincronizará al recuperarla.')
    localStorage.removeItem(TOKEN_KEY)
    setSync('local')
    note(state === 'denied' ? 'GitHub no reconoce esa clave. Cópiala entera y prueba otra vez.' : 'No se pudo guardar en GitHub. Comprueba que la clave tenga marcado «gist».')
  }
}
