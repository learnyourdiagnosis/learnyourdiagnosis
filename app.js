/* Learn Your Diagnosis
   Loads catalog.json, then each live lesson from <id>.json (all files sit at the top level).
   Lesson content lives only in those JSON files; this file does not need editing to add a lesson.
   A lesson with "language": "es" shows all buttons and labels in Spanish.
   Direct links: https://learnyourdiagnosis.com/#<lesson-id>
   Physician preview of a lesson not yet live: https://learnyourdiagnosis.com/?preview=<lesson-id>
   Survey: set in config.json. Answers go to the Google Sheet through the "endpoint" web address.
   Testing the survey before it is turned on: add ?surveytest=1 to the address (rows are marked as tests). */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var CONFIG = { survey: { enabled: false } };
  var CATALOG = { lessons: [], comingSoon: [] };
  var LESSONS = {};          // id -> lesson data
  var ORDER = [];            // ids in catalog order
  var PREVIEW = null;        // id of a draft opened with ?preview=
  var S = { id: null, screen: 0, results: [], answers: {}, sent: false };
  var SURVEY_TEST = false;
  var HOME_LANG = savedLang();  // language chosen with the English / Español switch   // ?surveytest=1 shows the survey before it is turned on; rows are marked as tests
  var canSpeak = 'speechSynthesis' in window;
  var speaking = false;
  var voices = [];

  /* ---------- Screen text in each language ---------- */
  var TEXT = {
    en: {
      speech: 'en-US', page: 'Page {n} of {total}', complete: 'Complete', listen: 'Listen', stop: 'Stop',
      minutes: 'About {n} minutes', howTitle: 'How it works:',
      how: 'Each page covers a few key points, followed by one question focused on an important learning point.',
      start: 'Start lesson', otherLesson: 'Choose a different lesson', next: 'Continue', back: 'Back',
      question: 'Question', correct: 'Correct.', answerIs: 'The correct answer is: ', reviewPage: 'Review this page again',
      summary: 'Summary', done: 'You have completed the lesson', of: 'of', answered: 'questions answered correctly',
      tagOk: '✓ Correct', tagMiss: 'Worth reviewing', keyPoints: 'Key points to remember',
      questionsTitle: 'Questions?', questionsText: 'Please ask your nurse or care team before you leave.',
      restart: 'Review the lesson again', another: 'Choose another lesson', improve: 'Help us improve',
      choice: 'Choice', draft: '<b>Draft preview.</b> This lesson is not yet approved and is not listed on the site.',
      home: 'Learn Your Diagnosis home',
      disclaimer: 'Learn Your Diagnosis provides general education about common emergency department diagnoses. It does not replace your discharge instructions or advice from your healthcare provider.',
      homeTitle: 'Learn about your diagnosis',
      homeIntro: 'Select the condition you or your child were seen for today. Each lesson takes about 3 minutes.',
      noLessons: 'No lessons are available yet.', comingSoon: 'Coming soon', englishOnly: 'Available in English only',
      specialties: {},
      surveyTitle: 'Help us improve this lesson', surveyCtaText: 'Answer a few quick, anonymous questions. You can skip any question.',
      surveyButton: 'Take the quick survey',
      surveyStep: 'Quick survey · about 1 minute',
      surveyIntroTitle: 'One quick step before your summary',
      surveyIntroText: 'Help us improve this lesson. You do not have to answer every question. Answer what you can; every answer helps.',
      q1: 'I understand my (my child\'s) diagnosis better after this lesson.',
      q2: 'I know what to do at home to help recovery.',
      q3: 'The lesson was easy to understand.',
      q4: 'I would use a lesson like this again for another diagnosis.',
      scale: ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree'],
      q5: 'Were you or your child diagnosed with {dx} during this visit?',
      q6: 'Who completed this lesson?', role: ['Patient', 'Parent or guardian', 'Other caregiver'],
      q7: 'Where did you complete this lesson?', setting: ['At the hospital', 'At home'],
      q8: 'I had additional questions for the provider after this lesson.',
      yes: 'Yes', no: 'No',
      q9: 'Any suggestions to improve this lesson?',
      q9note: 'Optional. Please do not include names or personal information.',
      consent: 'The Mercy Medical Center Merced Emergency Department is studying whether these lessons help patients and families understand their diagnosis. This survey is voluntary and anonymous. By submitting, you confirm that you are 18 or older, either as the patient or as the parent/guardian of a patient who is a minor.',
      submit: 'Submit and see my summary', sending: 'Sending…',
      skipQuestion: 'Skip question', skipSurvey: 'Skip survey and see my summary',
      sendError: 'Your answers could not be sent. Please check your internet connection and try again.',
      thanksTitle: 'Thank you!', thanksText: 'Your answers were received. They help us improve these lessons for other patients and families.',
      testBanner: '<b>Survey test mode.</b> Responses are saved as test entries.',
      previewBanner: '<b>Survey preview.</b> No answers are saved.'
    },
    es: {
      speech: 'es-US', page: 'Página {n} de {total}', complete: 'Completado', listen: 'Escuchar', stop: 'Detener',
      minutes: 'Aproximadamente {n} minutos', howTitle: 'Cómo funciona:',
      how: 'Cada página presenta algunos puntos clave, seguidos de una pregunta sobre un punto importante.',
      start: 'Comenzar la lección', otherLesson: 'Elegir otra lección', next: 'Continuar', back: 'Atrás',
      question: 'Pregunta', correct: 'Correcto.', answerIs: 'La respuesta correcta es: ', reviewPage: 'Volver a ver esta página',
      summary: 'Resumen', done: 'Ha completado la lección', of: 'de', answered: 'preguntas respondidas correctamente',
      tagOk: '✓ Correcto', tagMiss: 'Para repasar', keyPoints: 'Puntos clave para recordar',
      questionsTitle: '¿Tiene preguntas?', questionsText: 'Hable con su enfermera o con el equipo médico antes de irse.',
      restart: 'Repasar la lección', another: 'Elegir otra lección', improve: 'Ayúdenos a mejorar',
      choice: 'Opción', draft: '<b>Vista previa del borrador.</b> Esta lección aún no ha sido aprobada y no aparece en el sitio.',
      home: 'Inicio de Learn Your Diagnosis',
      disclaimer: 'Learn Your Diagnosis ofrece información general sobre diagnósticos comunes en la sala de emergencias. No reemplaza sus instrucciones de alta ni los consejos de su proveedor de salud.',
      homeTitle: 'Aprenda sobre su diagnóstico',
      homeIntro: 'Seleccione la condición por la que usted o su niño fueron atendidos hoy. Cada lección toma aproximadamente 3 minutos.',
      noLessons: 'Todavía no hay lecciones en español.', comingSoon: 'Próximamente', englishOnly: 'Disponibles solo en inglés',
      specialties: { Pediatrics: 'Pediatría', General: 'General', 'Internal Medicine': 'Medicina interna' },
      surveyTitle: 'Ayúdenos a mejorar esta lección', surveyCtaText: 'Responda unas preguntas rápidas y anónimas. Puede saltar cualquier pregunta.',
      surveyButton: 'Responder la encuesta rápida',
      surveyStep: 'Encuesta rápida · aproximadamente 1 minuto',
      surveyIntroTitle: 'Un paso rápido antes de su resumen',
      surveyIntroText: 'Ayúdenos a mejorar esta lección. No tiene que responder todas las preguntas. Responda lo que pueda; cada respuesta nos ayuda.',
      q1: 'Entiendo mejor mi diagnóstico (o el de mi niño) después de esta lección.',
      q2: 'Sé qué hacer en casa para ayudar con la recuperación.',
      q3: 'La lección fue fácil de entender.',
      q4: 'Usaría una lección como esta otra vez para otro diagnóstico.',
      scale: ['Totalmente en desacuerdo', 'En desacuerdo', 'Neutral', 'De acuerdo', 'Totalmente de acuerdo'],
      q5: '¿A usted o a su niño le diagnosticaron {dx} en esta visita?',
      q6: '¿Quién completó esta lección?', role: ['Paciente', 'Padre, madre o tutor', 'Otro cuidador'],
      q7: '¿Dónde completó esta lección?', setting: ['En el hospital', 'En casa'],
      q8: 'Tenía más preguntas para el proveedor después de esta lección.',
      yes: 'Sí', no: 'No',
      q9: '¿Tiene sugerencias para mejorar esta lección?',
      q9note: 'Opcional. Por favor no incluya nombres ni información personal.',
      consent: 'El Departamento de Emergencias de Mercy Medical Center Merced está estudiando si estas lecciones ayudan a los pacientes y a sus familias a entender su diagnóstico. Esta encuesta es voluntaria y anónima. Al enviarla, usted confirma que tiene 18 años o más, ya sea como paciente o como padre, madre o tutor de un paciente menor de edad.',
      submit: 'Enviar y ver mi resumen', sending: 'Enviando…',
      skipQuestion: 'Saltar pregunta', skipSurvey: 'Saltar la encuesta y ver mi resumen',
      sendError: 'No se pudieron enviar sus respuestas. Revise su conexión a internet e intente de nuevo.',
      thanksTitle: '¡Gracias!', thanksText: 'Recibimos sus respuestas. Nos ayudan a mejorar estas lecciones para otros pacientes y familias.',
      testBanner: '<b>Modo de prueba de la encuesta.</b> Las respuestas se guardan como pruebas.',
      previewBanner: '<b>Vista previa de la encuesta.</b> No se guarda ninguna respuesta.'
    }
  };
  function lang() {
    var t = S.id && LESSONS[S.id];
    if (t) return TEXT[t.language] ? t.language : 'en';
    return TEXT[HOME_LANG] ? HOME_LANG : 'en';
  }
  function savedLang() {
    try { var v = localStorage.getItem('lyd-lang'); if (v === 'en' || v === 'es') return v; } catch (e) {}
    return /^es\b/i.test(navigator.language || '') ? 'es' : 'en';
  }
  function lessonLang(t) { return t.language === 'es' ? 'es' : 'en'; }
  function counterpart(t) {           // the same lesson in the other language, if there is one
    var id = lessonLang(t) === 'es' ? t.id.replace(/-es$/, '') : t.id + '-es';
    return id !== t.id && LESSONS[id] ? id : null;
  }
  function hasBothLanguages() {
    var seen = {};
    ORDER.forEach(function (id) { seen[lessonLang(LESSONS[id])] = true; });
    return seen.en && seen.es;
  }
  function langToggle() {
    if (!hasBothLanguages()) return '';
    var cur = lang();
    return '<div class="lang-toggle" role="group" aria-label="Language / Idioma">' +
      [['en', 'English', 'EN'], ['es', 'Español', 'ES']].map(function (o) {
        return '<button lang="' + o[0] + '" data-setlang="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '" aria-label="' + o[1] + '">' +
          '<span class="long">' + o[1] + '</span><span class="short" aria-hidden="true">' + o[2] + '</span></button>';
      }).join('') + '</div>';
  }
  function T(key, vars) {
    var s = TEXT[lang()][key] || TEXT.en[key] || '';
    if (Array.isArray(s)) return s;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
    return s;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function getJSON(path) {
    return fetch(path, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(path + ' could not be loaded (' + r.status + ')');
      return r.json();
    });
  }
  function validId(id) { return /^[a-z0-9-]+$/.test(id || ''); }

  /* ---------- Loading ---------- */
  function boot() {
    var params = new URLSearchParams(location.search);
    var p = params.get('preview');
    if (validId(p)) PREVIEW = p;
    SURVEY_TEST = params.get('surveytest') === '1';

    Promise.all([
      getJSON('config.json').catch(function () { return { survey: { enabled: false } }; }),
      getJSON('catalog.json')
    ]).then(function (res) {
      CONFIG = res[0] || CONFIG;
      CATALOG = res[1] || CATALOG;
      var wanted = (CATALOG.lessons || []).filter(function (l) { return l.status === 'live' && validId(l.id); });
      if (PREVIEW && !wanted.some(function (l) { return l.id === PREVIEW; })) {
        wanted.push({ id: PREVIEW, specialty: 'Preview', status: 'preview' });
      }
      return Promise.all(wanted.map(function (meta) {
        return getJSON(meta.id + '.json').then(function (data) {
          if (!data || !Array.isArray(data.pages)) throw new Error(meta.id + '.json has no pages');
          data.id = meta.id; data.specialty = meta.specialty || 'General'; data.status = meta.status;
          return data;
        }).catch(function (err) { console.error('[Learn Your Diagnosis] Skipped lesson:', err.message); return null; });
      }));
    }).then(function (loaded) {
      loaded.forEach(function (d) { if (d) { LESSONS[d.id] = d; ORDER.push(d.id); } });
      window.addEventListener('hashchange', fromHash);
      if (PREVIEW && LESSONS[PREVIEW] && !location.hash) startLesson(PREVIEW, true);
      else fromHash();
    }).catch(function (err) {
      console.error('[Learn Your Diagnosis]', err);
      app.innerHTML = '<div class="card"><h1>Lessons are not available right now</h1>' +
        '<p>Please try again in a few minutes. Your discharge papers have the information you need.</p></div>';
    });
  }

  /* ---------- Navigation ---------- */
  function screens(t) {
    var a = ['intro'];
    t.pages.forEach(function (p, i) { a.push(['learn', i]); if (p.question) a.push(['check', i]); });
    if (surveyMode() && !S.sent) a.push('survey');   // survey comes right after the last question, before the summary
    a.push('summary');
    return a;
  }
  function startLesson(id, keepUrl) {
    var t = LESSONS[id];
    S = { id: id, screen: 0, results: t.pages.map(function (p) { return p.question ? { correct: null, picked: null, done: false } : null; }),
      answers: {}, sent: false };
    if (!keepUrl && location.hash !== '#' + id) {
      try { history.replaceState(null, '', location.pathname + location.search + '#' + id); } catch (e) { location.hash = id; }
    }
    render();
  }
  function goHome() {
    S = { id: null, screen: 0, results: [], answers: {}, sent: false };
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    render();
  }
  function fromHash() {
    var k = (location.hash || '').slice(1);
    if (LESSONS[k]) { if (S.id !== k) startLesson(k, true); }
    else if (S.id) goHome();
    else render();
  }

  /* ---------- Rendering helpers ---------- */
  function speakerIcon() {
    return '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/>' +
      '<path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  function brand() {
    return '<button class="brand" data-go="home" aria-label="' + esc(T('home')) + '"><img src="favicon.svg" alt="">Learn Your Diagnosis</button>';
  }
  function topBar(page, label) {
    var t = LESSONS[S.id], n = t.pages.length;
    var listen = canSpeak ? '<button class="listen" id="listen" aria-pressed="' + speaking + '">' + speakerIcon() + ' ' + esc(speaking ? T('stop') : T('listen')) + '</button>' : '';
    var prog = '';
    if (page !== null) {
      var bars = t.pages.map(function (_, i) { return '<span class="' + (i < page ? 'on' : '') + '"></span>'; }).join('');
      prog = '<div class="progress"><span class="label">' + esc(label || T('page', { n: page, total: n })) + '</span>' +
        '<div class="bar" style="grid-template-columns:repeat(' + n + ',minmax(0,1fr))" aria-hidden="true">' + bars + '</div></div>';
    }
    var draft = t.status === 'preview' ? '<p class="draft">' + T('draft') + '</p>' : '';
    var toggle = (page === null && screens(t)[S.screen] === 'intro' && counterpart(t)) ? langToggle() : '';
    return '<div class="top">' + brand() + '<div class="top-right">' + toggle + listen + '</div></div>' + draft + prog;
  }
  function picture(p) {
    if (!p.image) return '<h2>' + esc(p.title) + '</h2>';
    var img = '<img src="' + esc(p.image) + '" alt="' + esc(p.imageAlt || '') + '">';
    if (p.imageStyle === 'wide') return '<h2>' + esc(p.title) + '</h2><div class="wide-art">' + img + '</div>';
    return '<div class="head"><div class="art">' + img + '</div><h2>' + esc(p.title) + '</h2></div>';
  }
  function setPageLanguage() {
    var l = lang();
    document.documentElement.lang = l;
    var d = document.getElementById('disclaimer');
    if (d) d.textContent = T('disclaimer');
  }

  /* ---------- Screens ---------- */
  function render() {
    stopSpeech();
    setPageLanguage();
    if (!S.id) { renderHome(); }
    else {
      var t = LESSONS[S.id], sc = screens(t)[S.screen];
      if (sc === 'intro') renderIntro(t);
      else if (sc === 'survey') renderSurvey(t);
      else if (sc === 'summary') renderSummary(t);
      else if (sc[0] === 'learn') renderLearn(t, sc[1]);
      else renderCheck(t, sc[1]);
    }
    var h = app.querySelector('h1, h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }

  function renderHome() {
    var L = lang(), spec = T('specialties') || {};
    var groups = [], bySpec = {}, englishOnly = [];
    ORDER.forEach(function (id) {
      var t = LESSONS[id]; if (t.status !== 'live') return;
      if (lessonLang(t) !== L) {
        if (L === 'es' && !counterpart(t)) englishOnly.push(t);   // no Spanish version yet: list it separately
        return;
      }
      if (!bySpec[t.specialty]) { bySpec[t.specialty] = []; groups.push(t.specialty); }
      bySpec[t.specialty].push(t);
    });
    function card(t) {
      var mins = (TEXT[t.language] || TEXT.en).minutes.replace('{n}', t.minutes || 3);
      return '<button class="topic" data-lesson="' + esc(t.id) + '"' + (t.language ? ' lang="' + esc(t.language) + '"' : '') + '>' +
        '<span class="ic"><img src="' + esc(t.icon) + '" alt=""></span>' +
        '<span><b>' + esc(t.name) + '</b><small>' + esc(t.subtitle) + ' · ' + esc(mins.charAt(0).toLowerCase() + mins.slice(1)) + '</small></span></button>';
    }
    var list = groups.map(function (g) {
      return '<div class="group"><h3>' + esc(spec[g] || g) + '</h3>' + bySpec[g].map(card).join('') + '</div>';
    }).join('');
    var other = englishOnly.length ? '<div class="group"><h3>' + esc(T('englishOnly')) + '</h3>' + englishOnly.map(card).join('') + '</div>' : '';
    var soon = (L === 'en' && (CATALOG.comingSoon || []).length)
      ? '<div class="group"><h3>' + esc(T('comingSoon')) + '</h3>' + CATALOG.comingSoon.map(function (n) {
          return '<button class="topic" disabled><span class="ic" aria-hidden="true"></span><span><b>' + esc(n) + '</b><small>' + esc(T('comingSoon')) + '</small></span></button>';
        }).join('') + '</div>' : '';
    var previewLink = PREVIEW && LESSONS[PREVIEW] && LESSONS[PREVIEW].status === 'preview'
      ? '<p class="draft"><b>Draft preview:</b> <a href="#' + esc(PREVIEW) + '">open ' + esc(LESSONS[PREVIEW].name) + '</a></p>' : '';
    app.innerHTML =
      '<div class="top home-top">' + brand() + '<div class="top-right">' + langToggle() + '</div></div>' + previewLink +
      '<div class="card"><h1>' + esc(T('homeTitle')) + '</h1>' +
      '<p>' + esc(T('homeIntro')) + '</p>' +
      (list || '<p>' + esc(T('noLessons')) + '</p>') + other + soon + '</div>';
  }

  function renderIntro(t) {
    app.innerHTML = topBar(null) +
      '<div class="card"><span class="eyebrow">' + esc(T('minutes', { n: t.minutes || 3 })) + '</span>' +
      '<h2>' + esc(t.intro.title) + '</h2><p>' + esc(t.intro.text) + '</p>' +
      '<p><b>' + esc(T('howTitle')) + '</b> ' + esc(T('how')) + '</p>' +
      '<div class="actions"><button class="btn" data-go="next">' + esc(T('start')) + '</button></div></div>' +
      '<div class="actions"><button class="btn ghost" data-go="home">' + esc(T('otherLesson')) + '</button></div>';
  }

  function renderLearn(t, i) {
    var p = t.pages[i];
    app.innerHTML = topBar(i + 1) +
      '<div class="card">' + picture(p) +
      '<ul class="points">' + (p.points || []).map(function (x) { return '<li><span>' + esc(x) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="actions"><button class="btn" data-go="next">' + esc(T('next')) + '</button></div></div>' +
      '<div class="actions"><button class="btn ghost" data-go="back">' + esc(T('back')) + '</button></div>';
  }

  function renderCheck(t, i) {
    var Q = t.pages[i].question, R = S.results[i];
    var right = Q.choices.findIndex(function (c) { return c.correct; });
    var opts = Q.choices.map(function (c, k) {
      var cls = 'opt', mark = String.fromCharCode(65 + k);
      if (R.done) {
        if (k === right) { cls += ' right'; mark = '✓'; }
        else if (k === R.picked) { cls += ' wrong'; mark = '✕'; }
        else cls += ' faded';
      }
      return '<button class="' + cls + '" data-choice="' + k + '"' + (R.done ? ' aria-disabled="true"' : '') + '>' +
        '<span class="mark" aria-hidden="true">' + mark + '</span><span>' + esc(c.text) + '</span></button>';
    }).join('');
    var fb = '';
    if (R.done) {
      fb = R.picked === right
        ? '<div class="feedback ok" role="status"><strong>' + esc(T('correct')) + '</strong><p>' + esc(Q.choices[right].feedback) + '</p></div>'
        : '<div class="feedback no" role="status"><strong>' + esc(T('answerIs')) + esc(Q.choices[right].text) + '</strong><p>' + esc(Q.choices[R.picked].feedback) + '</p></div>';
    }
    app.innerHTML = topBar(i + 1) +
      '<div class="card"><span class="eyebrow">' + esc(T('question')) + '</span><h2>' + esc(Q.text) + '</h2>' +
      '<div class="opts">' + opts + '</div>' + fb +
      (R.done ? '<div class="actions"><button class="btn" data-go="next">' + esc(T('next')) + '</button></div>' : '') + '</div>' +
      '<div class="actions"><button class="btn ghost" data-go="back">' + esc(T('reviewPage')) + '</button></div>';
  }

  /* ---------- Survey (matches the IRB protocol) ----------
     Shown automatically after the last lesson question, one question per screen, before the summary.
     Recorded automatically: lesson and language. Lesson question answers are NOT sent.
     Nothing that identifies the person is collected. Every question can be skipped. */
  function surveyMode() {
    var sv = CONFIG.survey || {};
    if (SURVEY_TEST) return sv.endpoint ? 'test' : 'preview';
    return (sv.enabled && sv.endpoint) ? 'live' : null;
  }
  function surveyItems(t) {
    var yn = [T('yes'), T('no')], ynV = ['Yes', 'No'];
    return [
      { k: 'understand_dx', q: T('q1'), type: 'scale' },
      { k: 'home_care', q: T('q2'), type: 'scale' },
      { k: 'ease', q: T('q3'), type: 'scale' },
      { k: 'reuse', q: T('q4'), type: 'scale' },
      { k: 'diagnosed', q: T('q5', { dx: t.diagnosisName || (t.name || '').toLowerCase() }), labels: yn, values: ynV, cls: 'two' },
      { k: 'role', q: T('q6'), labels: T('role'), values: ['Patient', 'Parent or guardian', 'Other caregiver'], cls: 'three' },
      { k: 'setting', q: T('q7'), labels: T('setting'), values: ['In the ED', 'At home'], cls: 'two' },
      { k: 'more_questions', q: T('q8'), labels: yn, values: ynV, cls: 'two' }
    ];
  }
  function surveyBanner() {
    var m = surveyMode();
    return m === 'test' ? '<p class="draft">' + T('testBanner') + '</p>' : m === 'preview' ? '<p class="draft">' + T('previewBanner') + '</p>' : '';
  }
  function surveyCallout() {
    if (!surveyMode() || S.sent) return '';
    return '<div class="callout"><b>' + esc(T('surveyTitle')) + '</b><span>' + esc(T('surveyCtaText')) + '</span>' +
      '<button class="btn" data-go="survey-open">' + esc(T('surveyButton')) + '</button></div>';
  }
  function renderSurvey(t) {
    var scale = T('scale');
    var qs = surveyItems(t).map(function (it, n) {
      var cur = S.answers[it.k], body;
      if (it.type === 'scale') {
        body = '<div class="answers scale">' + [1, 2, 3, 4, 5].map(function (v) {
          var on = cur === String(v);
          return '<button class="pick' + (on ? ' on' : '') + '" data-k="' + it.k + '" data-v="' + v + '" aria-pressed="' + on + '" aria-label="' + v + ', ' + esc(scale[v - 1]) + '">' + v + '</button>';
        }).join('') + '</div><div class="ends" aria-hidden="true"><span>' + esc(scale[0]) + '</span><span>' + esc(scale[4]) + '</span></div>' +
          '<p class="chosen" data-chosen="' + it.k + '">' + (cur ? esc(scale[+cur - 1]) : '') + '</p>';
      } else {
        body = '<div class="answers ' + it.cls + '">' + it.labels.map(function (l, k) {
          var on = cur === it.values[k];
          return '<button class="pick' + (on ? ' on' : '') + '" data-k="' + it.k + '" data-v="' + esc(it.values[k]) + '" aria-pressed="' + on + '">' + esc(l) + '</button>';
        }).join('') + '</div>';
      }
      return '<div class="q" role="group" aria-labelledby="q-' + it.k + '"><p class="qt" id="q-' + it.k + '"><span class="qn">' + (n + 1) + '</span><span>' + esc(it.q) + '</span></p>' + body + '</div>';
    }).join('');
    app.innerHTML = topBar(null) + surveyBanner() +
      '<div class="card survey"><span class="eyebrow">' + esc(T('surveyStep')) + '</span>' +
      '<h2>' + esc(T('surveyIntroTitle')) + '</h2><p>' + esc(T('surveyIntroText')) + '</p>' + qs +
      '<div class="q"><p class="qt" id="q-suggestions"><span class="qn">9</span><span>' + esc(T('q9')) + '</span></p>' +
      '<p class="muted">' + esc(T('q9note')) + '</p>' +
      '<textarea id="suggestions" rows="3" maxlength="1000" aria-labelledby="q-suggestions">' + esc(S.answers.suggestions || '') + '</textarea></div>' +
      '<p class="consent">' + esc(T('consent')) + '</p>' +
      '<p class="error" id="survey-error" role="alert" hidden>' + esc(T('sendError')) + '</p>' +
      '<button class="btn" id="survey-submit" data-go="survey-submit">' + esc(T('submit')) + '</button></div>' +
      '<button class="link skip-all" data-go="survey-skip">' + esc(T('skipSurvey')) + '</button>';
  }
  function today() {
    var d = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function goSummary() { S.screen = screens(LESSONS[S.id]).length - 1; render(); }
  function submitSurvey() {
    var t = LESSONS[S.id], m = surveyMode(), btn = document.getElementById('survey-submit'), err = document.getElementById('survey-error');
    var a = S.answers, box = document.getElementById('suggestions');
    if (box) a.suggestions = box.value;
    var data = {
      date: today(), lesson: t.id, language: t.language === 'es' ? 'Spanish' : 'English',
      understand_dx: a.understand_dx || '', home_care: a.home_care || '', ease: a.ease || '', reuse: a.reuse || '',
      diagnosed: a.diagnosed || '', role: a.role || '', setting: a.setting || '', more_questions: a.more_questions || '',
      suggestions: (a.suggestions || '').trim().slice(0, 1000), test: m === 'live' ? '' : 'TEST'
    };
    function done() { S.sent = true; goSummary(); }
    if (m === 'preview') { done(); return; }
    btn.disabled = true; btn.textContent = T('sending'); err.hidden = true;
    fetch(CONFIG.survey.endpoint, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(data) })
      .then(done)
      .catch(function () { btn.disabled = false; btn.textContent = T('submit'); err.hidden = false; });
  }

  function renderSummary(t) {
    var checked = t.pages.map(function (p, i) { return { p: p, r: S.results[i] }; }).filter(function (x) { return x.p.question; });
    var n = checked.filter(function (x) { return x.r.correct; }).length;
    app.innerHTML = topBar(t.pages.length, T('complete')) +
      (S.sent && surveyMode() ? '<div class="feedback ok thanks" role="status"><strong>' + esc(T('thanksTitle')) + '</strong><p>' + esc(T('thanksText')) + '</p></div>' : '') +
      '<div class="card"><span class="eyebrow">' + esc(T('summary')) + '</span><h2>' + esc(T('done')) + '</h2>' +
      '<div class="score"><b>' + n + ' ' + esc(T('of')) + ' ' + checked.length + '</b><span>' + esc(T('answered')) + '</span></div>' +
      '<ul class="review">' + checked.map(function (x) {
        var label = x.p.question.reviewLabel || x.p.title;
        return '<li class="' + (x.r.correct ? 'ok' : 'miss') + '"><span>' + esc(label) + '</span><span class="tag">' + esc(x.r.correct ? T('tagOk') : T('tagMiss')) + '</span></li>';
      }).join('') + '</ul>' +
      '<h3>' + esc(T('keyPoints')) + '</h3><ul class="points">' + (t.keyPoints || []).map(function (k) { return '<li><span>' + esc(k) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="callout"><b>' + esc(T('questionsTitle')) + '</b><span>' + esc(T('questionsText')) + '</span></div>' +
      surveyCallout() +
      '<div class="actions"><button class="btn" data-go="restart">' + esc(T('restart')) + '</button><button class="btn ghost" data-go="home">' + esc(T('another')) + '</button></div></div>';
  }

  /* ---------- Read aloud ----------
     Uses the device's built-in voices. Picks the most natural one available
     (for example Apple "Enhanced"/"Premium", Google, or Microsoft "Natural" voices)
     and avoids robotic or novelty voices. */
  function loadVoices() { try { voices = speechSynthesis.getVoices() || []; } catch (e) { voices = []; } }
  if (canSpeak) {
    loadVoices();
    try { speechSynthesis.addEventListener('voiceschanged', loadVoices); } catch (e) { speechSynthesis.onvoiceschanged = loadVoices; }
  }
  function bestVoice(code) {
    if (!voices.length) loadVoices();
    var base = code.slice(0, 2).toLowerCase();
    var list = voices.filter(function (v) { return (v.lang || '').toLowerCase().replace('_', '-').indexOf(base) === 0; });
    if (!list.length) return null;
    function score(v) {
      var n = (v.name || '').toLowerCase(), l = (v.lang || '').toLowerCase().replace('_', '-'), s = 0;
      if (/natural|neural/.test(n)) s += 60;
      if (/premium/.test(n)) s += 55;
      if (/enhanced|siri/.test(n)) s += 45;
      if (/online/.test(n)) s += 20;
      if (/google/.test(n)) s += 30;
      if (/samantha|ava|allison|susan|zoe|evan|nathan|aria|jenny|guy|paulina|m[oó]nica|marisol|sabina|dalia|jorge|juan|francisca|elvira|alvaro|helena/.test(n)) s += 10;
      if (base === 'en' && l === 'en-us') s += 6;
      if (base === 'es' && (l === 'es-us' || l === 'es-mx')) s += 6;
      if (/compact|espeak|eloquence|novelty|zarvox|whisper|wobble|trinoids|bahh|bells|boing|bubbles|cellos|jester|organ|superstar|bad news|good news|albert|fred|junior|ralph|kathy|grandma|grandpa|rocko|shelley|reed|sandy|flo|eddy/.test(n)) s -= 100;
      return s;
    }
    return list.slice().sort(function (a, b) { return score(b) - score(a); })[0];
  }
  function screenText() {
    if (!S.id) return '';
    var t = LESSONS[S.id], sc = screens(t)[S.screen];
    if (sc === 'intro') return t.intro.title + '. ' + t.intro.text;
    if (sc === 'summary') return T('keyPoints') + '. ' + (t.keyPoints || []).join(' ');
    if (sc === 'survey') return T('surveyIntroTitle') + '. ' + T('surveyIntroText') + ' ' + surveyItems(t).map(function (it, n) { return (n + 1) + '. ' + it.q; }).join(' ');
    var p = t.pages[sc[1]];
    if (sc[0] === 'learn') return p.title + '. ' + (p.points || []).join(' ');
    return p.question.text + ' ' + p.question.choices.map(function (c, k) { return T('choice') + ' ' + String.fromCharCode(65 + k) + '. ' + c.text + '.'; }).join(' ');
  }
  function stopSpeech() { if (canSpeak) { try { speechSynthesis.cancel(); } catch (e) {} } speaking = false; }
  function syncListen() {
    var b = document.getElementById('listen');
    if (b) { b.setAttribute('aria-pressed', speaking); b.innerHTML = speakerIcon() + ' ' + esc(speaking ? T('stop') : T('listen')); }
  }
  function toggleSpeech() {
    if (!canSpeak) return;
    if (speaking) { stopSpeech(); syncListen(); return; }
    try {
      var code = T('speech');
      var u = new SpeechSynthesisUtterance(screenText());
      var v = bestVoice(code);
      if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = code; }
      u.rate = 0.95;
      u.onend = function () { speaking = false; syncListen(); };
      speechSynthesis.speak(u); speaking = true; syncListen();
    } catch (e) { speaking = false; syncListen(); }
  }

  /* ---------- Events ---------- */
  app.addEventListener('click', function (e) {
    var sl = e.target.closest('[data-setlang]');
    if (sl) {
      var v = sl.getAttribute('data-setlang');
      HOME_LANG = v;
      try { localStorage.setItem('lyd-lang', v); } catch (err) {}
      var cur = S.id && LESSONS[S.id];
      if (cur && lessonLang(cur) !== v && counterpart(cur)) startLesson(counterpart(cur));
      else render();
      return;
    }
    var el = e.target.closest('[data-lesson]');
    if (el) { startLesson(el.getAttribute('data-lesson')); return; }
    if (e.target.closest('#listen')) { toggleSpeech(); return; }
    var go = e.target.closest('[data-go]');
    if (go) {
      var g = go.getAttribute('data-go');
      if (g === 'home') { goHome(); return; }
      if (!S.id) return;
      if (g === 'survey-open') { S.screen = screens(LESSONS[S.id]).indexOf('survey'); render(); return; }
      if (g === 'survey-skip') { goSummary(); return; }
      if (g === 'survey-submit') { submitSurvey(); return; }
      var last = screens(LESSONS[S.id]).length - 1;
      if (g === 'restart') { var sent = S.sent; startLesson(S.id, true); S.sent = sent; render(); return; }
      if (g === 'next') S.screen = Math.min(S.screen + 1, last);
      if (g === 'back') S.screen = Math.max(S.screen - 1, 0);
      render();
      return;
    }
    var ans = e.target.closest('[data-k]');
    if (ans && S.id) {
      var key = ans.getAttribute('data-k'), val = ans.getAttribute('data-v');
      S.answers[key] = S.answers[key] === val ? '' : val;          // tap again to clear
      app.querySelectorAll('[data-k="' + key + '"]').forEach(function (b) {
        var on = S.answers[key] === b.getAttribute('data-v'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      });
      var lab = app.querySelector('[data-chosen="' + key + '"]');
      if (lab) lab.textContent = S.answers[key] ? T('scale')[+S.answers[key] - 1] : '';
      return;
    }
    var ch = e.target.closest('[data-choice]');
    if (ch && ch.getAttribute('aria-disabled') !== 'true' && S.id) {
      var t = LESSONS[S.id], i = screens(t)[S.screen][1], R = S.results[i], k = +ch.getAttribute('data-choice');
      if (!R.done) { R.picked = k; R.done = true; R.correct = !!t.pages[i].question.choices[k].correct; }
      stopSpeech(); renderCheck(t, i);
      var fb = app.querySelector('.feedback');
      if (fb) { fb.setAttribute('tabindex', '-1'); fb.focus(); }
    }
  });

  boot();
})();
