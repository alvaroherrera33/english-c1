// La regla de cada tipo de hueco (las letras de `TYPES`, en app.js). Ejemplo: `frase con [lo importante] | nota`.
const GUIDE = {
  a: {
    rule: 'Pasiva: be + participio. Para contar lo que opina la gente, sujeto + be + said / thought / believed + to. Si otro te hace algo: have o get + objeto + participio.',
    examples: [
      'The bridge [is being repaired] this week. | pasiva en curso',
      'She [is said to have written] it in a month. | «have + participio» porque ocurrió antes',
      'We [had the roof mended] last year. | lo hizo otra persona por encargo',
    ],
    trap: 'Tras «be made» el infinitivo lleva to: «He was made to apologise».',
  },
  b: {
    rule: 'El adverbio modifica a un verbo, a un adjetivo o a la frase entera. Si el hueco se puede quitar y no acompaña a un sustantivo, suele ser un adverbio.',
    examples: [
      'The results were [surprisingly] good. | delante de un adjetivo',
      '[Unfortunately], the shop had closed. | opina sobre toda la frase',
      'He [hardly] spoke. | casi no habló; «hard» sería «con esfuerzo»',
    ],
    trap: 'Los adjetivos en -ic hacen el adverbio en -ically (basically); la excepción es publicly. Mira también si hace falta sentido negativo.',
  },
  c: {
    rule: 'Palabras que van juntas por costumbre. No se deducen del significado: apréndelas en pareja, verbo + sustantivo o adjetivo + sustantivo.',
    examples: [
      'The plan [posed a threat] to local wildlife. | «pose» con threat, risk, problem',
      'They [reached a compromise] at last. | «reach» con agreement, decision, conclusion',
      'There was [heavy traffic] all morning. | no «strong traffic»',
    ],
    trap: 'Cuando dos opciones significan lo mismo, la palabra de al lado dice cuál es: mira el sustantivo o la preposición.',
  },
  d: {
    rule: 'Mira si el sustantivo es contable. Con incontables: much, little, a great deal of. Con plurales: many, few, a number of. «Another» va con singular y «other», con plural o incontable.',
    examples: [
      'There is [little] hope of rain. | casi ninguna',
      'There is [a little] milk left. | algo queda',
      '[Each] of the rooms has a view. | each of + plural, verbo en singular',
    ],
    trap: '«Few» y «little» sin artículo son negativos. Con «a» pasan a ser positivos.',
  },
  e: {
    rule: 'Frases hechas: no admiten cambios. En la parte 2 suele faltar la palabra pequeña; en la 4, hay que recordar la expresión entera.',
    examples: [
      'I did it [on the spur of the moment]. | sin pensarlo',
      'It [goes without saying] that you are invited. | ni que decir tiene',
      'As [far] as I know, they still live there. | que yo sepa',
    ],
    trap: 'No la traduzcas palabra por palabra. Si no la reconoces, prueba qué preposición o artículo te suena natural ahí.',
  },
  f: {
    rule: 'Verbo + partícula con significado propio. La partícula cambia el sentido, así que lee el contexto antes de decidir.',
    examples: [
      'They [turned down] the offer. | rechazar',
      'The meeting was [put off] until May. | aplazar',
      'I can\'t [put up with] the noise. | soportar; lleva dos partículas',
    ],
    trap: 'Si el verbo es separable, el pronombre va en medio: «turn it down», nunca «turn down it».',
  },
  g: {
    rule: 'Tras preposición, siempre -ing. Tras verbo, depende: avoid, deny, risk, admit piden -ing; refuse, manage, afford, tend piden to.',
    examples: [
      'She is used to [working] at night. | este «to» es preposición',
      'He denied [taking] the money. | deny + -ing',
      'It\'s no use [complaining]. | también «there\'s no point in» + -ing',
    ],
    trap: 'Tras «look forward to», «object to» y «be used to» va -ing, no infinitivo.',
  },
  i: {
    rule: 'Si la frase empieza por una expresión negativa o restrictiva, el auxiliar pasa delante del sujeto, como en una pregunta. Para destacar un dato: It was… that, o What… is.',
    examples: [
      'Never [have I seen] such a mess. | auxiliar + sujeto + verbo',
      'No sooner [had we sat down] than the lights went out. | «no sooner» va con «than»',
      '[It was] Ana who found the keys. | destaca quién fue',
    ],
    trap: 'Con «Not until» y «Only when» se invierte la segunda parte: «Not until he left did I relax». Con «hardly» va «when».',
  },
  j: {
    rule: 'Va delante de un sustantivo o detrás de be, seem, become, feel. Primero decide que hace falta un adjetivo; después, el sufijo y si es negativo.',
    examples: [
      'It was a [memorable] evening. | -able: que se puede o merece',
      'The task was [exhausting]. | -ing: lo que causa',
      'We were [exhausted]. | -ed: lo que se siente',
    ],
    trap: 'Parejas que engañan: economic (de la economía) y economical (que gasta poco); historic (importante) e historical (del pasado).',
  },
  k: {
    rule: 'Igualdad: as… as. Diferencia: comparativo + than. Dos cambios a la vez: the + comparativo, the + comparativo.',
    examples: [
      'It is [nowhere near as] cheap as it was. | muchísimo menos',
      'The [more] you read, the easier it gets. | cuanto más…, más…',
      'This is [by far] the best option. | refuerza un superlativo',
    ],
    trap: 'Los comparativos se refuerzan con much, far o a lot, nunca con very.',
  },
  m: {
    rule: 'Las cuatro opciones se parecen. Decide el matiz, el registro o la construcción que admite cada una, no la traducción.',
    examples: [
      'He [claimed] to be a doctor. | lo dijo él, quizá sin ser cierto',
      'She [glanced] at the clock. | miró un momento',
      'The noise [prevented] us from sleeping. | prevent + objeto + from + -ing',
    ],
    trap: 'Lee lo que sigue al hueco: una preposición, «to» o «that» suele descartar alguna opción.',
  },
  n: {
    rule: 'Lee las dos ideas y nombra su relación: contraste, causa, condición o fin. Luego mira qué sigue: frase completa, sustantivo o -ing.',
    examples: [
      '[Although] it rained, we went out. | + frase completa',
      '[Despite] the rain, we went out. | + sustantivo o -ing',
      'Take a map [in case] you get lost. | por si acaso; no es «if»',
    ],
    trap: '«Despite» nunca lleva «of»; «in spite», siempre. «Unless» ya significa «if not»: no le añadas otra negación.',
  },
  o: {
    rule: 'Hipótesis de ahora: pasado + would. Del pasado: had + participio + would have. Con wish e if only, el verbo va un paso atrás en el tiempo.',
    examples: [
      'I wish I [had listened] to you. | lamenta algo pasado',
      '[Had] I known, I would have called. | igual que «If I had known»',
      'It\'s time we [left]. | pasado con sentido presente',
    ],
    trap: 'Tras «if» no va would en estas condicionales. Con «I\'d rather you…» se usa el pasado: «I\'d rather you didn\'t smoke».',
  },
  p: {
    rule: 'La preposición la pide la palabra anterior o la siguiente. Memorízala junto a su verbo, adjetivo o sustantivo.',
    examples: [
      'He is [capable of] anything. | adjetivo + preposición',
      'It resulted [in] a delay. | acabó en; «result from» es venir de',
      'She did it [on] purpose. | preposición + sustantivo',
    ],
    trap: 'No copies la del español: depend on, consist of, married to, insist on.',
  },
  q: {
    rule: 'Al contar lo que alguien dijo, el verbo suele ir un paso atrás en el tiempo. En las preguntas indirectas, el orden es el de una afirmación.',
    examples: [
      'She asked me where I [had been]. | sin inversión y sin «did»',
      'He [accused me of lying]. | accuse + persona + of + -ing',
      'They [suggested that we wait]. | o «suggested waiting»',
    ],
    trap: '«Suggest» no admite persona + to. Sí lo hacen advise, warn, urge y remind: «She advised me to rest».',
  },
  r: {
    rule: 'El relativo depende de a qué se refiere: who (persona), which (cosa o frase entera), whose (posesión), where (lugar), what (lo que).',
    examples: [
      'He was late, [which] annoyed her. | se refiere a toda la frase anterior',
      'She is a writer [whose] books sell well. | cuyos libros',
      '[What] matters is the result. | lo que; no tiene antecedente',
    ],
    trap: 'Tras coma o preposición no va «that». Si detrás del hueco hay un verbo, el relativo es sujeto y no se puede omitir.',
  },
  s: {
    rule: 'Tras artículo, posesivo, adjetivo o preposición suele ir un sustantivo. Comprueba después si es singular o plural y si nombra a una persona o una idea.',
    examples: [
      'Her [persistence] paid off. | -ence / -ance: cualidad',
      'The [likelihood] of rain is low. | de «likely», con -hood',
      'All the [applicants] were interviewed. | persona; el plural lo pide «were»',
    ],
    trap: 'El plural olvidado cuesta el punto: mira el verbo y palabras como many, these o several.',
  },
  v: {
    rule: 'Busca el verbo de la frase. Si ya hay un -ing o un participio, falta be o have. «Do» sirve para preguntar, negar, dar énfasis o no repetir el verbo.',
    examples: [
      'He must [have] left early. | deducción sobre el pasado',
      'She sings better than I [do]. | evita repetir el verbo',
      'You [needn\'t] have bothered. | lo hiciste sin hacer falta',
    ],
    trap: 'Sobre el pasado: must have (seguro que sí), can\'t have (seguro que no), should have (debía y no pasó).',
  },
  w: {
    rule: 'Verbos formados con prefijos o sufijos: en-, under-, over-, -en, -ify, -ise. Una vez formado, ponlo en el tiempo que pide la frase.',
    examples: [
      'The course [broadened] my outlook. | adjetivo + -en',
      'New laws [enable] people to vote online. | en- + adjetivo',
      'They [underestimated] the cost. | under-: de menos',
    ],
    trap: 'No basta con formar el verbo: revisa la -s, el pasado, el -ing y si va en pasiva.',
  },
  x: {
    rule: 'Lee la frase entera: si el sentido es contrario, falta un prefijo (un-, in-, dis-, mis-) o el sufijo -less.',
    examples: [
      'The path was [impassable] after the storm. | in- pasa a im- ante p y m',
      'He was fired for [misconduct]. | mis-: mal hecho',
      'Her advice proved [invaluable]. | valiosísimo; no es «sin valor»',
    ],
    trap: 'Es el error más caro de la parte 3: la palabra existe sin prefijo y suena bien, pero dice lo contrario. Fíjate en but, however o without.',
  },
}
