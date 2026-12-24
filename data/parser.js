const EXERCISES = []

function parseGap(raw) {
  const [choices, key] = raw.split('#')
  const options = choices.split('|')
  return { answer: options[0], options, key, accepted: [] }
}

// Convierte "texto [[a|b]] texto" en ['texto ', hueco, ' texto'] y acumula los huecos en `gaps`.
function parseText(text, gaps) {
  return text.split(/\[\[(.+?)\]\]/).map((piece, i) => {
    if (i % 2 === 0) return piece
    const gap = parseGap(piece)
    gap.index = gaps.push(gap) - 1
    return gap
  })
}

function part(number, source) {
  const offset = EXERCISES.filter(ex => ex.part === number).length
  source.split(/^# /m).slice(1).forEach((block, position) => {
    const lines = block.trim().split('\n').filter(Boolean)
    const title = lines.shift()
    const notes = lines.filter(l => l.startsWith('- ')).map(l => l.slice(2).split(' | '))
    const body = lines.filter(l => !l.startsWith('- '))
    const gaps = []
    const paragraphs = body.map(line => {
      if (number !== 4) return parseText(line, gaps)
      const [original, key, gapped] = line.replace(/^> /, '').split(' // ')
      const pieces = parseText(gapped, gaps)
      Object.assign(gaps.at(-1), { original, key })
      return pieces
    })
    const id = `${number}-${offset + position + 1}`
    gaps.forEach((gap, i) => {
      const [term, meaning, why, lookup, ...traps] = notes[i] ?? []
      Object.assign(gap, { id: `${id}-${i + 1}`, term, meaning, why, lookup, traps })
    })
    EXERCISES.push({ id, part: number, title, paragraphs, gaps, notes: notes.length })
  })
}

// Qué hay que saber en cada hueco: una letra por hueco, `1-1 cfccpemn`.
function classify(source) {
  const exercises = new Map(EXERCISES.map(ex => [ex.id, ex]))
  for (const line of source.trim().split('\n')) {
    const [id, letters] = line.split(' ')
    exercises.get(id).gaps.forEach((gap, i) => { gap.type = letters[i] })
  }
}

// Respuestas que también valen al escribir. Una línea por hueco: `2-7-3 = una | otra`.
// En la parte 4 van todas, la principal primero, y « / » separa las dos mitades que puntúan.
function accept(source) {
  const gaps = new Map(EXERCISES.flatMap(ex => ex.gaps.map(gap => [gap.id, gap])))
  for (const line of source.trim().split('\n')) {
    const [id, list] = line.split(' = ')
    const gap = gaps.get(id)
    const answers = list.split(' | ')
    if (id.startsWith('4-')) gap.halves = answers.map(answer => answer.split(' / '))
    gap.accepted = gap.halves ? gap.halves.slice(1).map(halves => halves.join(' ')) : answers
  }
}
