// Pruebas oficiales de Cambridge: solo enlaces, su texto tiene derechos de autor. El id guarda las notas: no cambiarlo.
const HANDBOOK = 'https://www.cambridgeenglish.org/images/167804-c1-advanced-handbook.pdf'
const OFFICIAL = [
  {
    id: 'oficial-digital',
    name: 'Prueba digital',
    note: 'La pantalla real del examen, sin registro. No corrige: compara con la clave antes de terminar, porque después no podrás ver tus respuestas.',
    links: [
      ['Abrir la prueba', 'https://ceq.inspera.com/player/?assessmentRunId=539247015&context=exam'],
      ['Clave', 'https://www.cambridgeenglish.org/Images/697501-c1-advanced-reading-use-of-english-test-sample-1-answer-key.pdf'],
    ],
  },
  {
    id: 'oficial-handbook',
    name: 'Prueba del Handbook',
    note: 'En papel y con otros textos. Empieza en la página 21 del PDF y la clave está en la 28. Las páginas salen giradas. Pesa 16 MB.',
    links: [['Abrir la prueba', `${HANDBOOK}#page=21`], ['Clave', `${HANDBOOK}#page=28`]],
  },
  {
    id: 'oficial-papel-1',
    name: 'Sample paper 1',
    note: 'ZIP de 37 MB con el examen completo, los audios y las claves. Abre el PDF «RUE» y el de «answer-keys». Puede repetir textos de las anteriores.',
    links: [['Descargar', 'https://www.cambridgeenglish.org/Images/174025-advanced-2015-sample-papers-1.zip']],
  },
  {
    id: 'oficial-papel-2',
    name: 'Sample paper 2',
    note: 'ZIP de 37 MB, como el anterior. Abre el PDF «Reading and use of English» y el de «answer-keys».',
    links: [['Descargar', 'https://www.cambridgeenglish.org/Images/178484-advanced-2015-sample-papers-2.zip']],
  },
]
