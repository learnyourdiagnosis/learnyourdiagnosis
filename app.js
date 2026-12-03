/* Learn Your Diagnosis
   Loads lessons/catalog.json, then each live lesson from lessons/<id>.json.
   Lesson content lives only in those JSON files; this file does not need editing to add a lesson.
   Direct links: https://learnyourdiagnosis.com/#<lesson-id>
   Physician preview of a lesson not yet live: https://learnyourdiagnosis.com/?preview=<lesson-id> */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var CONFIG = { survey: { enabled: false } };
  var CATALOG = { lessons: [], comingSoon: [] };
  var LESSONS = {};          // id -> lesson data
  var ORDER = [];            // ids in catalog order
  var PREVIEW = null;        // id of a draft opened with ?preview=
  var S = { id: null, screen: 0, results: [] };
  var canSpeak = 'speechSynthesis' in window;
  var speaking = false;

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

    Promise.all([
      getJSON('config.json').catch(function () { return { survey: { enabled: false } }; }),
      getJSON('lessons/catalog.json')
    ]).then(function (res) {
      CONFIG = res[0] || CONFIG;
      CATALOG = res[1] || CATALOG;
      var wanted = (CATALOG.lessons || []).filter(function (l) { return l.status === 'live' && validId(l.id); });
      if (PREVIEW && !wanted.some(function (l) { return l.id === PREVIEW; })) {
        wanted.push({ id: PREVIEW, specialty: 'Preview', status: 'preview' });
      }
      return Promise.all(wanted.map(function (meta) {
        return getJSON('lessons/' + meta.id + '.json').then(function (data) {
          if (!data || !Array.isArray(data.pages)) throw new Error('lessons/' + meta.id + '.json has no pages');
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
    a.push('summary');
    return a;
  }
  function startLesson(id, keepUrl) {
    var t = LESSONS[id];
    S = { id: id, screen: 0, results: t.pages.map(function (p) { return p.question ? { correct: null, picked: null, done: false } : null; }) };
    if (!keepUrl && location.hash !== '#' + id) {
      try { history.replaceState(null, '', location.pathname + location.search + '#' + id); } catch (e) { location.hash = id; }
    }
    render();
  }
  function goHome() {
    S = { id: null, screen: 0, results: [] };
    try { history.replaceState(null, '', location.pathname + (PREVIEW ? location.search : '')); } catch (e) {}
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
    return '<button class="brand" data-go="home" aria-label="Learn Your Diagnosis home"><img src="images/favicon.svg" alt="">Learn Your Diagnosis</button>';
  }
  function topBar(page, label) {
    var t = LESSONS[S.id], n = t.pages.length;
    var listen = canSpeak ? '<button class="listen" id="listen" aria-pressed="' + speaking + '">' + speakerIcon() + ' ' + (speaking ? 'Stop' : 'Listen') + '</button>' : '';
    var prog = '';
    if (page !== null) {
      var bars = t.pages.map(function (_, i) { return '<span class="' + (i < page ? 'on' : '') + '"></span>'; }).join('');
      prog = '<div class="progress"><span class="label">' + esc(label || ('Page ' + page + ' of ' + n)) + '</span>' +
        '<div class="bar" style="grid-template-columns:repeat(' + n + ',minmax(0,1fr))" aria-hidden="true">' + bars + '</div></div>';
    }
    var draft = t.status === 'preview' ? '<p class="draft"><b>Draft preview.</b> This lesson is not yet approved and is not listed on the site.</p>' : '';
    return '<div class="top">' + brand() + listen + '</div>' + draft + prog;
  }
  function picture(p) {
    if (!p.image) return '<h2>' + esc(p.title) + '</h2>';
    var img = '<img src="' + esc(p.image) + '" alt="' + esc(p.imageAlt || '') + '">';
    if (p.imageStyle === 'wide') return '<h2>' + esc(p.title) + '</h2><div class="wide-art">' + img + '</div>';
    return '<div class="head"><div class="art">' + img + '</div><h2>' + esc(p.title) + '</h2></div>';
  }

  /* ---------- Screens ---------- */
  function render() {
    stopSpeech();
    if (!S.id) { renderHome(); }
    else {
      var t = LESSONS[S.id], sc = screens(t)[S.screen];
      if (sc === 'intro') renderIntro(t);
      else if (sc === 'summary') renderSummary(t);
      else if (sc[0] === 'learn') renderLearn(t, sc[1]);
      else renderCheck(t, sc[1]);
    }
    var h = app.querySelector('h1, h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    window.scrollTo(0, 0);
  }

  function renderHome() {
    var groups = [], bySpec = {};
    ORDER.forEach(function (id) {
      var t = LESSONS[id]; if (t.status !== 'live') return;
      if (!bySpec[t.specialty]) { bySpec[t.specialty] = []; groups.push(t.specialty); }
      bySpec[t.specialty].push(t);
    });
    var list = groups.map(function (g) {
      return '<div class="group"><h3>' + esc(g) + '</h3>' + bySpec[g].map(function (t) {
        return '<button class="topic" data-lesson="' + esc(t.id) + '"><span class="ic"><img src="' + esc(t.icon) + '" alt=""></span>' +
          '<span><b>' + esc(t.name) + '</b><small>' + esc(t.subtitle) + ' · about ' + esc(t.minutes || 3) + ' minutes</small></span></button>';
      }).join('') + '</div>';
    }).join('');
    var soon = (CATALOG.comingSoon || []).length
      ? '<div class="group"><h3>Coming soon</h3>' + CATALOG.comingSoon.map(function (n) {
          return '<button class="topic" disabled><span class="ic" aria-hidden="true"></span><span><b>' + esc(n) + '</b><small>Coming soon</small></span></button>';
        }).join('') + '</div>' : '';
    var previewLink = PREVIEW && LESSONS[PREVIEW] && LESSONS[PREVIEW].status === 'preview'
      ? '<p class="draft"><b>Draft preview:</b> <a href="#' + esc(PREVIEW) + '">open ' + esc(LESSONS[PREVIEW].name) + '</a></p>' : '';
    app.innerHTML =
      '<div class="top">' + brand() + '</div>' + previewLink +
      '<div class="card"><h1>Learn about your diagnosis</h1>' +
      '<p>Select the condition you or your child were seen for today. Each lesson takes about 3 minutes.</p>' +
      (list || '<p>No lessons are available yet.</p>') + soon + '</div>';
  }

  function renderIntro(t) {
    app.innerHTML = topBar(null) +
      '<div class="card"><span class="eyebrow">About ' + esc(t.minutes || 3) + ' minutes</span>' +
      '<h2>' + esc(t.intro.title) + '</h2><p>' + esc(t.intro.text) + '</p>' +
      '<p><b>How it works:</b> Each page covers a few key points, followed by one question focused on an important learning point.</p>' +
      '<div class="actions"><button class="btn" data-go="next">Start lesson</button></div></div>' +
      '<div class="actions"><button class="btn ghost" data-go="home">Choose a different lesson</button></div>';
  }

  function renderLearn(t, i) {
    var p = t.pages[i];
    app.innerHTML = topBar(i + 1) +
      '<div class="card">' + picture(p) +
      '<ul class="points">' + (p.points || []).map(function (x) { return '<li><span>' + esc(x) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="actions"><button class="btn" data-go="next">Continue</button></div></div>' +
      '<div class="actions"><button class="btn ghost" data-go="back">Back</button></div>';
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
        ? '<div class="feedback ok" role="status"><strong>Correct.</strong><p>' + esc(Q.choices[right].feedback) + '</p></div>'
        : '<div class="feedback no" role="status"><strong>The correct answer is: ' + esc(Q.choices[right].text) + '</strong><p>' + esc(Q.choices[R.picked].feedback) + '</p></div>';
    }
    app.innerHTML = topBar(i + 1) +
      '<div class="card"><span class="eyebrow">Question</span><h2>' + esc(Q.text) + '</h2>' +
      '<div class="opts">' + opts + '</div>' + fb +
      (R.done ? '<div class="actions"><button class="btn" data-go="next">Continue</button></div>' : '') + '</div>' +
      '<div class="actions"><button class="btn ghost" data-go="back">Review this page again</button></div>';
  }

  function surveyLink(t, checked) {
    var sv = CONFIG.survey || {};
    if (!sv.enabled || !sv.url) return '';
    var url;
    try { url = new URL(sv.url); } catch (e) { console.error('[Learn Your Diagnosis] Survey URL in config.json is not valid'); return ''; }
    var f = sv.fields || {};
    var score = checked.filter(function (x) { return x.r.correct; }).length;
    if (f.lesson) url.searchParams.set(f.lesson, t.id);
    if (f.score) url.searchParams.set(f.score, String(score));
    if (f.total) url.searchParams.set(f.total, String(checked.length));
    if (f.detail) url.searchParams.set(f.detail, checked.map(function (x) { return x.r.correct ? 1 : 0; }).join(''));
    return '<div class="callout"><b>Help us improve</b><span>' + esc(sv.description || '') + '</span>' +
      '<a class="btn" href="' + esc(url.toString()) + '" target="_blank" rel="noopener">' + esc(sv.buttonText || 'Take the survey') + '</a></div>';
  }

  function renderSummary(t) {
    var checked = t.pages.map(function (p, i) { return { p: p, r: S.results[i] }; }).filter(function (x) { return x.p.question; });
    var n = checked.filter(function (x) { return x.r.correct; }).length;
    app.innerHTML = topBar(t.pages.length, 'Complete') +
      '<div class="card"><span class="eyebrow">Summary</span><h2>You have completed the lesson</h2>' +
      '<div class="score"><b>' + n + ' of ' + checked.length + '</b><span>questions answered correctly</span></div>' +
      '<ul class="review">' + checked.map(function (x) {
        var label = x.p.question.reviewLabel || x.p.title;
        return '<li class="' + (x.r.correct ? 'ok' : 'miss') + '"><span>' + esc(label) + '</span><span class="tag">' + (x.r.correct ? '✓ Correct' : 'Worth reviewing') + '</span></li>';
      }).join('') + '</ul>' +
      '<h3>Key points to remember</h3><ul class="points">' + (t.keyPoints || []).map(function (k) { return '<li><span>' + esc(k) + '</span></li>'; }).join('') + '</ul>' +
      '<div class="callout"><b>Questions?</b><span>Please ask your nurse or care team before you leave.</span></div>' +
      surveyLink(t, checked) +
      '<div class="actions"><button class="btn" data-go="restart">Review the lesson again</button><button class="btn ghost" data-go="home">Choose another lesson</button></div></div>';
  }

  /* ---------- Read aloud ---------- */
  function screenText() {
    if (!S.id) return '';
    var t = LESSONS[S.id], sc = screens(t)[S.screen];
    if (sc === 'intro') return t.intro.title + '. ' + t.intro.text;
    if (sc === 'summary') return 'Key points to remember. ' + (t.keyPoints || []).join(' ');
    var p = t.pages[sc[1]];
    if (sc[0] === 'learn') return p.title + '. ' + (p.points || []).join(' ');
    return p.question.text + ' ' + p.question.choices.map(function (c, k) { return 'Choice ' + String.fromCharCode(65 + k) + '. ' + c.text + '.'; }).join(' ');
  }
  function stopSpeech() { if (canSpeak) { try { speechSynthesis.cancel(); } catch (e) {} } speaking = false; }
  function syncListen() {
    var b = document.getElementById('listen');
    if (b) { b.setAttribute('aria-pressed', speaking); b.innerHTML = speakerIcon() + ' ' + (speaking ? 'Stop' : 'Listen'); }
  }
  function toggleSpeech() {
    if (!canSpeak) return;
    if (speaking) { stopSpeech(); syncListen(); return; }
    try {
      var u = new SpeechSynthesisUtterance(screenText());
      u.lang = 'en-US'; u.rate = 0.92;
      u.onend = function () { speaking = false; syncListen(); };
      speechSynthesis.speak(u); speaking = true; syncListen();
    } catch (e) { speaking = false; syncListen(); }
  }

  /* ---------- Events ---------- */
  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-lesson]');
    if (el) { startLesson(el.getAttribute('data-lesson')); return; }
    if (e.target.closest('#listen')) { toggleSpeech(); return; }
    var go = e.target.closest('[data-go]');
    if (go) {
      var g = go.getAttribute('data-go');
      if (g === 'home') { goHome(); return; }
      if (!S.id) return;
      var last = screens(LESSONS[S.id]).length - 1;
      if (g === 'restart') { startLesson(S.id, true); return; }
      if (g === 'next') S.screen = Math.min(S.screen + 1, last);
      if (g === 'back') S.screen = Math.max(S.screen - 1, 0);
      render();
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
