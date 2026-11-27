/* ==================================================================
   THE BIG FAT QUIZ OF THE YEAR - host screen logic
   Runs on the laptop that is connected to the big screen.
   Phones connect straight to this page (peer-to-peer via PeerJS).
================================================================== */
(function () {
  'use strict';

  var Q = window.BFQ_QUIZ, TEAMS = window.BFQ_TEAMS, C = window.BFQ_CORE, CFG = Q.settings;
  var STORE = 'bfq26-host-v1';
  var RH = 56;                                   // scoreboard row height
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var stage = $('#stage'), view = $('#view');

  /* ------------------------------------------------------------ helpers */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function teamOf(n) { return TEAMS[n - 1]; }
  function tname(n) { var t = teamOf(n); return t.name || ('Team ' + n); }
  function badge(n) { return '<span class="tb" style="--tc:' + teamOf(n).color + '">' + n + '</span>'; }
  function fmt(n) { return Number(n).toLocaleString('en-GB'); }
  function firstNames(t) { return t.members.map(function (m) { return m.split(' ')[0]; }).join(' · '); }
  function namesLine(t) { return (t.name ? t.name + ' — ' : '') + firstNames(t); }
  function genId() {
    var ch = 'abcdefghjkmnpqrstuvwxyz23456789', s = '';
    for (var i = 0; i < 6; i++) { s += ch.charAt(Math.floor(Math.random() * ch.length)); }
    return 'bfq26' + s;
  }
  function letter(i) { return String.fromCharCode(65 + i); }
  var SHAPES = ['▲', '◆', '●', '■'];

  /* ------------------------------------------------------------ steps */
  var steps = [{ k: 'title' }, { k: 'rules' }];
  Q.rounds.forEach(function (r, ri) {
    steps.push({ k: 'intro', ri: ri });
    r.questions.forEach(function (q, qi) { steps.push({ k: 'q', ri: ri, qi: qi }); steps.push({ k: 'reveal', ri: ri, qi: qi }); });
    steps.push({ k: 'board', ri: ri });
  });
  steps.push({ k: 'finalIntro' }, { k: 'finalRest' }, { k: 'second' }, { k: 'winner' }, { k: 'finalBoard' });
  var LAST = Q.rounds.length - 1;

  var TITLE_THEME = { bg1: '#1b0a4a', bg2: '#5b1ea6', ac: '#ffd400', ac2: '#ff3d9a' };
  var FINAL_THEME = { bg1: '#0b0720', bg2: '#3a1280', ac: '#ffd700', ac2: '#ff3d9a' };

  /* ------------------------------------------------------------ state (saved so a refresh never loses the quiz) */
  var st = loadState();
  function loadState() {
    try { var s = JSON.parse(localStorage.getItem(STORE)); if (s && typeof s.step === 'number' && steps[s.step]) { s.results = s.results || {}; s.over = s.over || {}; return s; } } catch (e) {}
    return { step: 0, qStart: 0, qStep: -1, results: {}, over: {}, hostId: null };
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(st)); } catch (e) {} }
  if (!st.hostId) { st.hostId = genId(); }
  save();

  var cur = { skip: null, timers: [] };           // per-screen runtime
  function later(fn, ms) { var id = setTimeout(fn, ms); cur.timers.push(id); return id; }
  function every(fn, ms) { var id = setInterval(fn, ms); cur.timers.push(id); return id; }
  function clearCur() { cur.timers.forEach(function (id) { clearTimeout(id); clearInterval(id); }); cur = { skip: null, timers: [] }; }

  /* ------------------------------------------------------------ scoring views */
  function filtered(maxRound) {
    var res = {}, ov = {};
    Object.keys(st.results).forEach(function (id) { if (+id.slice(1, id.indexOf('q')) <= maxRound) { res[id] = st.results[id]; } });
    Object.keys(st.over).forEach(function (id) { if (+id.slice(1, id.indexOf('q')) <= maxRound) { ov[id] = st.over[id]; } });
    return { res: res, ov: ov };
  }
  function standingsUpTo(ri) {
    if (ri < 0) { return TEAMS.map(function (t, i) { return { n: t.n, rank: i + 1, score: 0, correct: 0, totalMs: 0, rounds: Q.rounds.map(function () { return 0; }) }; }); }
    var f = filtered(ri);
    return C.computeStandings(TEAMS, f.res, f.ov, Q);
  }
  function standingsAll() { return C.computeStandings(TEAMS, st.results, st.over, Q); }

  function ansLabel(q, a) {
    if (q.type === 'mc') { return (typeof a === 'number' && q.options[a] != null) ? letter(a) + ': ' + q.options[a] : '?'; }
    return String(a);
  }
  function judgeQ(ri, qi) {
    var round = Q.rounds[ri], q = round.questions[qi], id = 'r' + ri + 'q' + qi;
    var rs = st.results[id] || {}, ov = st.over[id] || {}, limit = C.qSeconds(q, CFG) * 1000;
    var out = { q: q, id: id, limit: limit, by: {}, fastest: null, right: 0, answered: 0 };
    TEAMS.forEach(function (t) {
      var r = rs[t.n], o = { has: !!r };
      if (r) {
        out.answered++;
        o.ans = r.ans; o.ms = r.ms;
        o.auto = q.type === 'mc' ? r.ans === q.correct : C.isTypedCorrect(r.ans, q);
        o.correct = C.isCorrect(q, r, ov[t.n]);
        o.overridden = (ov[t.n] === true || ov[t.n] === false) && ov[t.n] !== o.auto;
        o.pts = o.correct ? C.pointsFor(r.ms, limit, CFG, round.multiplier) : 0;
        if (o.correct) { out.right++; if (!out.fastest || r.ms < out.fastest.ms) { out.fastest = { n: t.n, ms: r.ms, pts: o.pts }; } }
      }
      out.by[t.n] = o;
    });
    return out;
  }
  function correctText(q) { return q.type === 'mc' ? q.options[q.correct] : q.answer; }

  /* ------------------------------------------------------------ sound */
  var ac = null, muted = false;
  function audio() {
    if (muted) { return null; }
    try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); } if (ac.state === 'suspended') { ac.resume(); } } catch (e) { return null; }
    return ac;
  }
  function tone(f, d, type, vol, delay) {
    var a = audio(); if (!a) { return; }
    var t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.03);
  }
  var snd = {
    start: function () { tone(440, 0.1, 'triangle', 0.15); tone(660, 0.2, 'triangle', 0.15, 0.1); },
    tick: function () { tone(1000, 0.05, 'square', 0.05); },
    ding: function () { tone(660, 0.14, 'triangle', 0.2); tone(990, 0.35, 'triangle', 0.2, 0.12); },
    buzz: function () { tone(150, 0.5, 'sawtooth', 0.14); },
    pop: function () { tone(520, 0.08, 'sine', 0.18); tone(780, 0.1, 'sine', 0.15, 0.06); },
    whoosh: function () { for (var i = 0; i < 8; i++) { tone(300 + i * 90, 0.09, 'sawtooth', 0.05, i * 0.04); } },
    drum: function (sec) { var n = Math.floor(sec * 14); for (var i = 0; i < n; i++) { tone(90 + Math.random() * 30, 0.07, 'square', 0.04 + (i / n) * 0.1, i * (sec / n)); } },
    fanfare: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.32, 'square', 0.1, i * 0.14); tone(f / 2, 0.32, 'triangle', 0.12, i * 0.14); }); }
  };

  /* ------------------------------------------------------------ confetti */
  var cv = $('#confetti'), cx = cv.getContext('2d'), parts = [], raf = null;
  function confetti(n, o) {
    o = o || {};
    var colors = ['#ff4fa3', '#ffd400', '#3dff8f', '#35d0ff', '#a259ff', '#ff7a00', '#ffffff'];
    for (var i = 0; i < n; i++) {
      parts.push({
        x: o.x != null ? o.x : Math.random() * 1920, y: o.y != null ? o.y : -20 - Math.random() * 200,
        vx: (Math.random() - 0.5) * (o.spread || 10), vy: o.up ? -(10 + Math.random() * 18) : 2 + Math.random() * 6,
        g: 0.3, w: 10 + Math.random() * 14, h: 6 + Math.random() * 10, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        c: colors[(Math.random() * colors.length) | 0], life: 0
      });
    }
    if (!raf) { raf = requestAnimationFrame(loop); }
  }
  function loop() {
    cx.clearRect(0, 0, 1920, 1080);
    parts = parts.filter(function (p) { return p.y < 1120 && p.life < 420; });
    parts.forEach(function (p) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life++;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore();
    });
    if (parts.length) { raf = requestAnimationFrame(loop); } else { raf = null; cx.clearRect(0, 0, 1920, 1080); }
  }
  function confettiStorm(sec) {
    var end = Date.now() + sec * 1000;
    every(function () { confetti(16); if (Date.now() > end) { /* interval cleared on next screen */ } }, 130);
  }
  function cannons() { confetti(90, { x: 0, y: 1080, up: true, spread: 26 }); confetti(90, { x: 1920, y: 1080, up: true, spread: -26 }); }

  /* ------------------------------------------------------------ networking */
  var peer = null, conns = {}, peerAttempts = 0, netState = 'wait';

  function teamsOnline() {
    var set = {};
    Object.keys(conns).forEach(function (k) { var c = conns[k]; if (c.team && c.conn.open !== false) { set[c.team] = (set[c.team] || 0) + 1; } });
    return set;
  }
  function phonesOnline() { return Object.keys(conns).filter(function (k) { return conns[k].team; }).length; }
  function send(rec, obj) { try { if (rec.conn.open !== false) { rec.conn.send(obj); } } catch (e) {} }
  function broadcast() { Object.keys(conns).forEach(function (k) { var r = conns[k]; if (r.team) { send(r, snapshotFor(r.team)); } }); }
  function toTeam(n, obj) { Object.keys(conns).forEach(function (k) { if (conns[k].team === n) { send(conns[k], obj); } }); }

  function attach(conn) {
    var key = conn.connectionId || (conn.peer + Math.random());
    var rec = { conn: conn, team: null, pid: null };
    conns[key] = rec;
    conn.on('data', function (m) { onMsg(rec, m); });
    var drop = function () { if (conns[key] === rec) { delete conns[key]; } presenceChanged(); };
    conn.on('close', drop); conn.on('error', drop);
  }
  function onMsg(rec, m) {
    if (!m || typeof m !== 'object') { return; }
    if (m.t === 'hello') {
      var n = +m.team;
      if (!teamOf(n)) { return; }
      var pid = String(m.pid || '');
      Object.keys(conns).forEach(function (k) {
        if (conns[k] !== rec && pid && conns[k].pid === pid) { try { conns[k].conn.close(); } catch (e) {} delete conns[k]; }
      });
      var wasOnline = !!teamsOnline()[n];
      rec.team = n; rec.pid = pid;
      send(rec, { t: 'joined', team: n, name: tname(n), color: teamOf(n).color, members: teamOf(n).members });
      send(rec, snapshotFor(n));
      presenceChanged(!wasOnline ? n : null);
    } else if (m.t === 'ans') { onAnswer(rec, m); }
    else if (m.t === 'ping') { send(rec, { t: 'pong' }); }
  }

  function setStatus(s) { netState = s; renderStatus(); }
  function renderStatus() {
    var on = teamsOnline(), nTeams = Object.keys(on).length;
    var label = netState === 'on' ? 'Online' : netState === 'wait' ? 'Connecting…' : 'Offline – check internet';
    $('#status').innerHTML = '<span class="chip ' + netState + '"><span class="dot"></span>' + label + '</span>' +
      '<span class="chip">📱 ' + phonesOnline() + ' · ' + nTeams + '/' + TEAMS.length + ' teams</span>';
  }
  function presenceChanged(newTeam) {
    renderStatus();
    var s = steps[st.step];
    if (s.k === 'title') {
      var on = teamsOnline();
      TEAMS.forEach(function (t) {
        var el = $('.team[data-n="' + t.n + '"]'); if (!el) { return; }
        var was = el.classList.contains('joined');
        el.classList.toggle('joined', !!on[t.n]);
        $('.live', el).textContent = on[t.n] ? '📱 ' + on[t.n] : '';
        if (on[t.n] && !was) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); snd.pop(); }
      });
      var jc = $('.joincount'); if (jc) { jc.textContent = Object.keys(on).length + ' of ' + TEAMS.length + ' teams in!'; }
    }
    if (s.k === 'q') { updateLockbar(); }
  }

  function startPeer(tries) {
    tries = tries || 0;
    if (!window.Peer) {
      if (tries > 80) { setStatus('off'); return; }
      setTimeout(function () { startPeer(tries + 1); }, 250); return;
    }
    openPeer();
  }
  function openPeer() {
    setStatus('wait');
    try { if (peer) { peer.destroy(); } } catch (e) {}
    peer = new window.Peer(st.hostId, { debug: 0 });
    peer.on('open', function () { peerAttempts = 0; setStatus('on'); });
    peer.on('connection', attach);
    peer.on('disconnected', function () { setStatus('wait'); try { peer.reconnect(); } catch (e) {} });
    peer.on('error', function (err) {
      var type = err && err.type;
      if (type === 'unavailable-id') {
        peerAttempts++;
        if (peerAttempts > 8) { st.hostId = genId(); save(); if (steps[st.step].k === 'title') { render(); } }
        setTimeout(openPeer, 3000); return;
      }
      if (['network', 'server-error', 'socket-error', 'socket-closed'].indexOf(type) >= 0) { setStatus('off'); setTimeout(openPeer, 5000); }
    });
  }
  setInterval(function () { Object.keys(conns).forEach(function (k) { send(conns[k], { t: 'hb' }); }); }, 5000);

  /* ------------------------------------------------------------ player answers */
  function onAnswer(rec, m) {
    var s = steps[st.step];
    if (s.k !== 'q' || !rec.team) { return; }
    var qid = 'r' + s.ri + 'q' + s.qi, q = Q.rounds[s.ri].questions[s.qi];
    if (m.q !== qid) { return; }
    var limit = C.qSeconds(q, CFG) * 1000, hostMs = Date.now() - st.qStart;
    if (hostMs > limit + 1500) { return; }                                   // too late
    var a = m.a;
    if (q.type === 'mc') { a = +a; if (!(a >= 0 && a < q.options.length)) { return; } }
    else { a = String(a == null ? '' : a).trim().slice(0, 80); if (!a) { return; } }
    st.results[qid] = st.results[qid] || {};
    var mine = st.results[qid][rec.team];
    if (!mine) {
      var ms = Math.min(Math.max(+m.ms || 0, hostMs - 2500), hostMs);
      ms = Math.max(0, Math.min(ms, limit));
      mine = st.results[qid][rec.team] = { ans: a, ms: Math.round(ms), pid: rec.pid };
      save();
    }
    toTeam(rec.team, { t: 'locked', q: qid, label: ansLabel(q, mine.ans), by: mine.pid, ms: mine.ms });
    updateLockbar();
    // everyone who is online has answered?  Wrap up early.
    var on = teamsOnline(), names = Object.keys(on);
    if (names.length && names.every(function (n) { return st.results[qid][n]; }) && !cur.early) {
      cur.early = true; later(function () { if (steps[st.step] === s) { endQuestion(); } }, 1300);
    }
  }

  /* ------------------------------------------------------------ what each phone should see right now */
  function snapshotFor(n) {
    var s = steps[st.step], r = s.ri != null ? Q.rounds[s.ri] : null;
    var base = { t: 'phase', team: n, theme: r ? r.theme : (s.k === 'title' || s.k === 'rules' ? TITLE_THEME : FINAL_THEME), round: r ? { i: s.ri, name: r.name, emoji: r.emoji, total: Q.rounds.length } : null };
    switch (s.k) {
      case 'title': base.p = 'lobby'; break;
      case 'rules': base.p = 'rules'; break;
      case 'intro': base.p = 'intro'; base.tagline = r.tagline; break;
      case 'q': {
        var q = r.questions[s.qi], id = 'r' + s.ri + 'q' + s.qi;
        base.p = 'q'; base.qid = id; base.qtype = q.type; base.text = q.q; base.options = q.type === 'mc' ? q.options : null;
        base.limit = C.qSeconds(q, CFG) * 1000; base.elapsed = Math.max(0, Date.now() - st.qStart); base.num = s.qi + 1; base.of = r.questions.length;
        var mine = (st.results[id] || {})[n]; if (mine) { base.locked = { label: ansLabel(q, mine.ans), by: mine.pid }; }
        break;
      }
      case 'reveal': {
        var j = judgeQ(s.ri, s.qi), me = j.by[n], stand = standingsUpTo(s.ri).filter(function (x) { return x.n === n; })[0];
        base.p = 'reveal'; base.text = j.q.q; base.answer = correctText(j.q); base.fact = j.q.fact;
        base.has = !!me.has; base.correct = me.has ? !!me.correct : null; base.pts = me.pts || 0; base.yours = me.has ? ansLabel(j.q, me.ans) : null;
        base.total = stand.score; base.rank = stand.rank; base.of = TEAMS.length; base.ms = me.ms || null;
        break;
      }
      case 'board': {
        var sb = standingsUpTo(s.ri).filter(function (x) { return x.n === n; })[0];
        base.p = 'board'; base.rank = sb.rank; base.total = sb.score; base.of = TEAMS.length; base.gained = sb.rounds[s.ri];
        break;
      }
      case 'finalBoard': {
        var fb = standingsAll().filter(function (x) { return x.n === n; })[0];
        base.p = 'done'; base.rank = fb.rank; base.total = fb.score; base.of = TEAMS.length;
        break;
      }
      default: base.p = 'final';
    }
    return base;
  }

  /* ------------------------------------------------------------ theme + decoration */
  function setTheme(s) {
    var th = TITLE_THEME, key = 'title', deco = ['🎉', '⭐', '🏆', '🎤', '🎬', '⚽', '🚀', '🤪'];
    if (s.ri != null) { var r = Q.rounds[s.ri]; th = r.theme; key = r.id; deco = r.deco || deco; }
    else if (['finalIntro', 'finalRest', 'second', 'winner', 'finalBoard'].indexOf(s.k) >= 0) { th = FINAL_THEME; key = 'final'; deco = ['🏆', '⭐', '👑', '🎉', '🥇']; }
    stage.style.setProperty('--bg1', th.bg1); stage.style.setProperty('--bg2', th.bg2);
    stage.style.setProperty('--ac', th.ac); stage.style.setProperty('--ac2', th.ac2);
    stage.dataset.theme = key;
    var f = '';
    for (var i = 0; i < 16; i++) {
      f += '<span style="left:' + Math.round(Math.random() * 96) + '%;font-size:' + (50 + Math.round(Math.random() * 70)) + 'px;animation-duration:' + (16 + Math.round(Math.random() * 22)) + 's;animation-delay:-' + Math.round(Math.random() * 30) + 's">' + deco[i % deco.length] + '</span>';
    }
    $('#floaters').innerHTML = f;
  }

  /* ------------------------------------------------------------ QR code */
  function playUrl() {
    var u;
    try { u = new URL('play.html', location.href); u.search = ''; u.hash = ''; u = u.href; } catch (e) { u = 'play.html'; }
    return u + '?h=' + st.hostId;
  }
  function qrSvg(text) {
    var qr = null, i;
    for (i = 1; i <= 20 && !qr; i++) { try { var t = new window.BFQQR.QRCode(i, window.BFQQR.ECL.M); t.addData(text); t.make(); qr = t; } catch (e) { qr = null; } }
    if (!qr) { return '<div style="padding:40px;color:#900">QR error</div>'; }
    var n = qr.getModuleCount(), q = 4, size = n + q * 2, d = '', r, c, start;
    for (r = 0; r < n; r++) {
      c = 0;
      while (c < n) {
        if (qr.isDark(r, c)) { start = c; while (c < n && qr.isDark(r, c)) { c++; } d += 'M' + (start + q) + ' ' + (r + q) + 'h' + (c - start) + 'v1h-' + (c - start) + 'z'; }
        else { c++; }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" shape-rendering="crispEdges"><rect width="' + size + '" height="' + size + '" fill="#fff"/><path d="' + d + '" fill="#120a2e"/></svg>';
  }

  /* ------------------------------------------------------------ screens */
  var views = {};
  function mount(html, still) { view.innerHTML = '<div class="screen' + (still ? ' still' : '') + '">' + html + '</div>'; }

  /* ---- title */
  views.title = function () {
    var url = playUrl(), code = st.hostId.slice(5).toUpperCase();
    var short = url.split('?')[0].replace(/^https?:\/\//, '');
    var teamsHtml = TEAMS.map(function (t) {
      return '<div class="team" data-n="' + t.n + '" style="--tc:' + t.color + '"><div class="th"><span>' + esc(tname(t.n)) + '</span><span class="live"></span></div><ul>' +
        t.members.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>';
    }).join('');
    mount(
      '<div class="title-head"><div class="kicker">★ The Office Edition ★</div>' +
      '<h1><span class="w1">The</span> <span class="w2">Big</span> <span class="w3">Fat</span> <span class="w4">Quiz</span></h1>' +
      '<div class="sub"><span>of the Year</span><span class="yr">' + Q.year + '</span></div></div>' +
      '<div class="join"><div class="qrwrap"><div class="qrcard">' + qrSvg(url) + '<div class="scan">Scan to join!<small>then tap your team</small></div></div></div>' +
      '<div class="joininfo">Can’t scan? Go to<br><span class="url">' + esc(short) + '</span><br>and enter code <span class="code">' + code + '</span></div>' +
      '<div class="joincount">0 of ' + TEAMS.length + ' teams in!</div></div>' +
      '<div class="teams">' + teamsHtml + '</div>' +
      (location.protocol === 'file:' ? '<div class="warn">⚠ This page is open from a file. Open it from your GitHub Pages web address, otherwise the QR code will not work on phones.</div>' : '')
    );
    presenceChanged();
  };

  /* ---- rules */
  views.rules = function () {
    var mx = fmt(CFG.maxPoints), mn = fmt(Math.round(CFG.maxPoints * CFG.minFraction));
    var rules = [
      ['📱', 'Scan & join', 'Scan the QR code, then tap your team. Every phone on a team can play along.'],
      ['🎯', '5 rounds, 25 questions', 'Five themed rounds of five questions, all about things that happened in ' + Q.year + '.'],
      ['👆', 'Tap it or type it', 'Multiple choice: ' + CFG.mcSeconds + ' seconds. Typed answers: ' + CFG.typeSeconds + ' seconds, and spelling mistakes are forgiven.'],
      ['⚡', 'Speed is points', 'Up to ' + mx + ' points per correct answer. Be instant for the lot, or bag ' + mn + ' at the buzzer.'],
      ['🔒', 'First answer locks', 'The first answer from any phone on your team is locked in. No take-backs, so talk fast!'],
      ['📊', 'Scoreboards', 'Scores after every round. Any ties are settled by who answered fastest overall.'],
      ['🚫', 'No Googling', 'Phones are for answering only. The host rules on typed answers, and the host is never wrong.'],
      ['🎉', 'Be loud, be silly', 'Heckling is encouraged and wrong answers will be read aloud. Winners get eternal glory.']
    ];
    mount('<div class="rules-head h">How it <span>works</span></div><div class="rules-grid">' +
      rules.map(function (r, i) { return '<div class="rule" style="animation-delay:' + (0.15 + i * 0.09) + 's"><div class="ic">' + r[0] + '</div><div><h3>' + r[1] + '</h3><p>' + r[2] + '</p></div></div>'; }).join('') + '</div>');
  };

  /* ---- round intro */
  views.intro = function (s) {
    var r = Q.rounds[s.ri];
    var nMc = r.questions.filter(function (q) { return q.type === 'mc'; }).length, nTy = r.questions.length - nMc;
    mount('<div class="intro"><div class="pill num h">Round ' + (s.ri + 1) + ' of ' + Q.rounds.length + '</div><div class="big">' + r.emoji + '</div>' +
      '<h2 class="h">' + esc(r.name) + '</h2><div class="tag">' + esc(r.tagline) + '</div>' +
      '<div class="chips"><span class="pill">' + r.questions.length + ' questions</span><span class="pill">' + nMc + ' tap · ' + nTy + ' type</span>' +
      (r.multiplier > 1 ? '<span class="pill">⚡ ' + r.multiplier + 'x points</span>' : '<span class="pill">⚡ faster = more points</span>') + '</div></div>');
    snd.whoosh();
  };

  /* ---- question (live) */
  var CIRC = 2 * Math.PI * 54;
  function topbarHtml(s) {
    var r = Q.rounds[s.ri], dots = '';
    for (var i = 0; i < r.questions.length; i++) { dots += '<i class="' + (i < s.qi ? 'done' : i === s.qi ? 'now' : '') + '"></i>'; }
    return '<div class="topbar"><div class="left"><span class="pill">' + r.emoji + ' ' + esc(r.name) + '</span><div class="qdots">' + dots + '</div>' +
      '<div class="qnum"><small>Q</small> ' + (s.qi + 1) + '<small> / ' + r.questions.length + '</small></div></div>';
  }
  function qClass(t) { return t.length > 120 ? 'xlong' : t.length > 80 ? 'long' : ''; }
  views.q = function (s) {
    var r = Q.rounds[s.ri], q = r.questions[s.qi], id = 'r' + s.ri + 'q' + s.qi, limit = C.qSeconds(q, CFG) * 1000;
    if (st.qStep !== st.step) { st.qStep = st.step; st.qStart = Date.now(); save(); }
    var body;
    if (q.type === 'mc') {
      body = '<div class="opts">' + q.options.map(function (o, i) {
        return '<div class="opt"><div class="shape">' + SHAPES[i] + '</div><div class="txt' + (o.length > 26 ? ' long' : '') + '">' + esc(o) + '</div></div>';
      }).join('') + '</div>';
    } else {
      body = '<div class="typebox"><div class="ph">⌨️</div><div class="big">Type your answer!</div><div class="small">on your phone • spelling mistakes forgiven • first to lock in scores most<span class="cursor"></span></div></div>';
    }
    mount(topbarHtml(s) + '<div class="timer" id="timer"><svg viewBox="0 0 132 132"><circle class="trk" cx="66" cy="66" r="54"/><circle class="arc" id="arc" cx="66" cy="66" r="54" stroke-dasharray="' + CIRC.toFixed(2) + '" stroke-dashoffset="0"/></svg><div class="n" id="tn">' + Math.ceil(limit / 1000) + '</div></div></div>' +
      '<div class="qtext ' + qClass(q.q) + '">' + esc(q.q) + '</div>' + body +
      '<div class="lockbar"><div class="count"><b id="lk">0</b> locked in<br><span id="lkof"></span></div><div class="lockchips" id="chips">' +
      TEAMS.map(function (t) { return '<div class="lc" data-n="' + t.n + '" style="--tc:' + t.color + '">' + t.n + '</div>'; }).join('') + '</div></div>');
    updateLockbar();
    var lastTick = -1;
    function tick() {
      var rem = limit - (Date.now() - st.qStart);
      if (rem <= 0) { setTimer(0, limit); snd.buzz(); endQuestion(); return; }
      setTimer(rem, limit);
      var sec = Math.ceil(rem / 1000);
      if (sec <= 5 && sec !== lastTick) { lastTick = sec; snd.tick(); }
    }
    snd.start();
    every(tick, 100); tick();
    cur.skip = function () { if (Date.now() - st.qStart > 1500) { endQuestion(); } else { cur.skip = steps[st.step].k === 'q' ? arguments.callee : null; } };
  };
  function setTimer(rem, limit) {
    var arc = $('#arc'), tn = $('#tn'), t = $('#timer'); if (!arc) { return; }
    arc.setAttribute('stroke-dashoffset', (CIRC * (1 - rem / limit)).toFixed(2));
    tn.textContent = Math.ceil(rem / 1000);
    t.classList.toggle('low', rem <= 5000);
  }
  function updateLockbar() {
    var s = steps[st.step]; if (s.k !== 'q') { return; }
    var id = 'r' + s.ri + 'q' + s.qi, rs = st.results[id] || {}, on = teamsOnline(), n = 0, online = 0;
    TEAMS.forEach(function (t) {
      var el = $('.lc[data-n="' + t.n + '"]'); if (!el) { return; }
      el.classList.toggle('in', !!on[t.n]);
      var locked = !!rs[t.n]; el.classList.toggle('locked', locked); if (locked) { n++; }
      if (on[t.n]) { online++; }
    });
    var lk = $('#lk'), of = $('#lkof'); if (lk) { lk.textContent = n; } if (of) { of.textContent = 'of ' + online + ' online'; }
  }
  function endQuestion() { if (steps[st.step].k === 'q') { go(st.step + 1); } }

  /* ---- reveal */
  views.reveal = function (s, still) {
    var j = judgeQ(s.ri, s.qi), q = j.q, round = Q.rounds[s.ri];
    var banner = '<span class="pill">✅ ' + j.right + ' of ' + j.answered + ' answered got it</span>';
    if (j.fastest) { banner += '<span class="pill">⚡ Fastest: ' + esc(tname(j.fastest.n)) + ' – ' + (j.fastest.ms / 1000).toFixed(1) + 's (+' + fmt(j.fastest.pts) + ')</span>'; }
    else { banner += '<span class="pill">😬 Nobody got it!</span>'; }
    var fact = q.fact ? '<div class="rv-fact"><b>Did you know?</b> ' + esc(q.fact) + '</div>' : '';
    var html = topbarHtml(s) + '</div><div class="rv-q">' + esc(q.q) + '</div>';
    if (q.type === 'mc') {
      html += '<div class="rv-opts">' + q.options.map(function (o, i) {
        var who = TEAMS.filter(function (t) { return j.by[t.n].has && j.by[t.n].ans === i; });
        return '<div class="ropt ' + (i === q.correct ? 'right' : 'wrong') + '"><div class="rt"><div class="shape">' + SHAPES[i] + '</div><div class="txt">' + esc(o) + '</div></div>' +
          '<div class="picked">' + (who.length ? who.map(function (t) { return badge(t.n); }).join('') : '<span class="none">no one picked this</span>') + '</div></div>';
      }).join('') + '</div><div class="rv-banner">' + banner + '</div>';
    } else {
      var long = q.answer.length > 20 ? ' long' : '';
      html += '<div class="rv-ans"><div class="lbl">The answer</div><div class="val' + long + '">' + esc(q.answer) + '</div></div><div class="rv-grid">' +
        TEAMS.map(function (t, i) {
          var o = j.by[t.n], cls, tx, res;
          if (!o.has) { cls = teamsOnline()[t.n] ? 'none' : 'absent'; tx = '<span style="opacity:.6">no answer</span>'; res = '—'; }
          else { cls = o.correct ? 'ok' : 'bad'; tx = esc(o.ans); res = o.correct ? '+' + fmt(o.pts) : '✗'; }
          return '<div class="acard ' + cls + (o && o.overridden ? ' ovr' : '') + '" data-n="' + t.n + '" style="animation-delay:' + (0.2 + i * 0.05) + 's">' + badge(t.n) + '<div class="tx">' + tx + '</div><div class="res">' + res + '</div></div>';
        }).join('') + '</div><div class="rv-hint">Click a team’s answer to overrule the computer (accept or reject it)</div>';
      html += '';
    }
    mount(html + (q.type === 'type' ? '<div class="rv-banner" style="top:880px">' + banner + '</div>' : '') + fact, still);
    if (q.type === 'type') {
      // the fact box would overlap the banner; move it under
      var f = $('.rv-fact'); if (f) { f.style.bottom = '20px'; f.style.fontSize = '28px'; f.style.padding = '12px 30px'; }
      $('.rv-grid').addEventListener('click', function (e) {
        var card = e.target.closest('.acard'); if (!card) { return; }
        var n = +card.dataset.n, jj = judgeQ(s.ri, s.qi); if (!jj.by[n].has) { return; }
        st.over[jj.id] = st.over[jj.id] || {}; st.over[jj.id][n] = !jj.by[n].correct; save();
        snd.pop(); views.reveal(s, true); broadcast();
      });
    }
    if (!still) {
      if (j.right > 0) { snd.ding(); confetti(Math.min(70, 14 + j.right * 6), { x: 960, y: 560, up: true, spread: 18 }); } else { snd.buzz(); }
    }
  };

  /* ---- scoreboards */
  function rowHtml(n, o) {
    var t = teamOf(n);
    return '<div class="row ' + (o.cls || '') + '" data-n="' + n + '" style="--tc:' + t.color + ';transform:translateY(' + ((o.rank - 1) * RH) + 'px)">' +
      '<div class="rk">' + o.rk + '</div>' + badge(n) + '<div class="nm">' + esc(namesLine(t)) + '</div>' +
      '<div class="track"><div class="bar" style="width:' + o.pct + '%"></div></div><div class="sc">' + fmt(o.score) + '</div>' +
      '<div class="dl">' + (o.delta ? '+' + fmt(o.delta) : '') + '</div><div class="mv"></div></div>';
  }
  function countUp(el, from, to, ms) {
    var t0 = performance.now();
    (function f(t) { var p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(Math.round(from + (to - from) * e)); if (p < 1) { requestAnimationFrame(f); } })(t0);
  }
  views.board = function (s) {
    var r = Q.rounds[s.ri], now = standingsUpTo(s.ri), prev = standingsUpTo(s.ri - 1), pBy = {}, nBy = {};
    prev.forEach(function (x) { pBy[x.n] = x; }); now.forEach(function (x) { nBy[x.n] = x; });
    var max = Math.max(1, now[0].score);
    mount('<div class="bhead"><h2 class="h">Scoreboard</h2><div class="sub">after round ' + (s.ri + 1) + ' · ' + r.emoji + ' ' + esc(r.name) + '</div></div><div class="rows" id="rows">' +
      TEAMS.map(function (t) { return rowHtml(t.n, { rank: pBy[t.n].rank, rk: pBy[t.n].rank, score: pBy[t.n].score, pct: pBy[t.n].score / max * 100, delta: nBy[t.n].rounds[s.ri] }); }).join('') + '</div>');
    later(function () {
      snd.whoosh();
      TEAMS.forEach(function (t) {
        var el = $('.row[data-n="' + t.n + '"]'), a = pBy[t.n], b = nBy[t.n];
        el.style.transform = 'translateY(' + ((b.rank - 1) * RH) + 'px)';
        $('.bar', el).style.width = (b.score / max * 100) + '%';
        $('.rk', el).textContent = b.rank;
        countUp($('.sc', el), a.score, b.score, 1400);
        el.classList.toggle('first', b.rank === 1);
        var dl = $('.dl', el); dl.style.opacity = 1;
        var mv = $('.mv', el), d = a.rank - b.rank;
        if (s.ri > 0 && d !== 0) { mv.textContent = (d > 0 ? '▲' : '▼') + Math.abs(d); mv.className = 'mv ' + (d > 0 ? 'up' : 'down'); }
      });
      var top = $('.row.first .rk'); if (top) { later(function () { top.textContent = '👑'; }, 1500); }
    }, 1100);
  };

  /* ---- final sequence */
  views.finalIntro = function () {
    mount('<div class="fin-intro"><div class="a h">That’s a wrap!</div><div class="b">' + (Q.rounds.length * Q.rounds[0].questions.length) + ' questions. ' + TEAMS.length + ' teams. One champion.</div>' +
      '<div class="trophy">🏆</div><div class="c">Time to find out who goes home with the glory…</div></div>');
    snd.fanfare();
  };

  views.finalRest = function () {
    var fin = standingsUpTo(LAST), max = Math.max(1, fin[0].score), html = '';
    fin.slice().reverse().forEach(function (r) {
      if (r.rank <= 2) {
        html += '<div class="row locked" data-rank="' + r.rank + '" style="transform:translateY(' + ((r.rank - 1) * RH) + 'px)">🔒 ' + (r.rank === 1 ? '1st' : '2nd') + ' place</div>';
      } else {
        html += rowHtml(r.n, { rank: r.rank, rk: r.rank, score: r.score, pct: r.score / max * 100, cls: 'hidden' }).replace('class="row hidden"', 'class="row hidden" data-rank="' + r.rank + '"');
      }
    });
    mount('<div class="bhead"><h2 class="h">Final scores</h2><div class="sub">the rest of the field… who’s on the podium?</div></div><div class="rows" id="rows">' + html + '</div><div class="hintbar" id="hb"></div>', true);
    var order = []; for (var r = TEAMS.length; r >= 3; r--) { order.push(r); }
    var idx = 0, done = false;
    function reveal(rank, quiet) {
      var el = $('.row[data-rank="' + rank + '"]'); if (!el) { return; }
      el.classList.remove('hidden'); el.classList.add('pop');
      var bar = $('.bar', el); var w = bar.style.width; bar.style.width = '0'; setTimeout(function () { bar.style.width = w; }, 60);
      if (!quiet) { snd.pop(); }
    }
    function finish() {
      done = true; $('#hb').textContent = 'Top two to go… press SPACE';
      cur.skip = null;
    }
    snd.drum(2);
    var iv = every(function () {
      if (idx >= order.length) { clearInterval(iv); finish(); return; }
      reveal(order[idx++]);
    }, 900);
    cur.skip = function () { clearInterval(iv); while (idx < order.length) { reveal(order[idx++], true); } finish(); };
  };

  function bigTeam(n, kind) {
    var t = teamOf(n);
    return '<div class="bigteam ' + kind + '">' + badge(n) + '<div class="t">' + esc(tname(n)) + '</div></div>' +
      '<div class="members ' + (kind === 'gold' ? 'gold-members' : '') + '">' + t.members.map(function (m, i) { return '<span style="animation-delay:' + (0.5 + i * 0.18) + 's">' + esc(m) + '</span>'; }).join('') + '</div>';
  }
  views.second = function () {
    var fin = standingsUpTo(LAST), t2 = fin[1];
    mount('<div class="spot"></div><div class="reveal-wrap" id="rw"><div class="drum">In second place<span class="dots-anim"></span></div></div>', true);
    snd.drum(3.4);
    function show() {
      cur.skip = null;
      $('#rw').innerHTML = '<div class="place silver">🥈 Second place 🥈</div>' + bigTeam(t2.n, 'silver') +
        '<div class="scoreline">' + fmt(t2.score) + ' points</div>';
      snd.ding(); confetti(120, { x: 960, y: 700, up: true, spread: 22 });
    }
    later(show, 3600);
    cur.skip = function () { show(); };
  };
  views.winner = function () {
    var fin = standingsUpTo(LAST), t1 = fin[0], t2 = fin[1];
    mount('<div class="spot"></div><div class="reveal-wrap" id="rw"><div class="drum small">And the winners of the<br>Big Fat Quiz of the Year ' + Q.year + '<br>are<span class="dots-anim"></span></div></div>', true);
    snd.drum(3);
    var n = 3;
    function cd() {
      if (n <= 0) { show(); return; }
      $('#rw').innerHTML = '<div class="countdown" id="cdn">' + n + '</div>'; tone(300 + n * 120, 0.25, 'square', 0.12); n--;
      later(cd, 1000);
    }
    later(function () { cd(); }, 3300);
    function show() {
      clearCur2();
      stage.insertAdjacentHTML('afterbegin', '');
      var sp = $('.spot'); if (sp) { sp.className = 'winner-bg'; }
      $('#rw').innerHTML = '<div class="crown">👑</div><div class="place gold">🏆 Champions 🏆</div>' + bigTeam(t1.n, 'gold') +
        '<div class="scoreline">' + fmt(t1.score) + ' points<small>won by ' + fmt(t1.score - t2.score) + ' point' + (t1.score - t2.score === 1 ? '' : 's') + '</small></div>';
      snd.fanfare(); cannons(); later(cannons, 700); confettiStorm(14);
    }
    function clearCur2() { var keep = cur; keep.timers.forEach(function (id) { clearTimeout(id); }); cur.timers = []; cur.skip = null; }
    cur.skip = function () { show(); };
  };
  views.finalBoard = function () {
    var fin = standingsAll(), max = Math.max(1, fin[0].score), medals = ['🥇', '🥈', '🥉'];
    mount('<div class="bhead"><h2 class="h">Final results</h2><div class="sub">' + esc(Q.title) + ' ' + Q.year + '</div></div><div class="rows" id="rows">' +
      fin.map(function (r) { return rowHtml(r.n, { rank: r.rank, rk: r.rank <= 3 ? medals[r.rank - 1] : r.rank, score: r.score, pct: r.score / max * 100, cls: r.rank === 1 ? 'first gold' : r.rank === 2 ? 'silver' : r.rank === 3 ? 'bronze' : '' }); }).join('') +
      '</div><div class="thanks">Thanks for playing!</div>');
    later(function () { $$('.bar').forEach(function () {}); }, 0);
    confetti(80, { x: 960, y: 200, spread: 30 });
  };
  function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

  /* ------------------------------------------------------------ navigation */
  var lastNext = 0;
  function go(i) {
    if (i < 0 || i >= steps.length) { return; }
    st.step = i; save(); render();
  }
  function render() {
    clearCur(); parts = []; cx.clearRect(0, 0, 1920, 1080);
    var s = steps[st.step];
    setTheme(s);
    // a refreshed host mid-question: carry on if there's time left, else go straight to the reveal
    if (s.k === 'q' && st.qStep === st.step) {
      var q = Q.rounds[s.ri].questions[s.qi];
      if (Date.now() - st.qStart > C.qSeconds(q, CFG) * 1000) { st.step++; save(); return render(); }
    }
    views[s.k](s);
    updateHud(s);
    renderStatus();
    broadcast();
  }
  function next() {
    var now = Date.now(); if (now - lastNext < 450) { return; } lastNext = now;
    audio();
    if (cur.skip) { var f = cur.skip; f(); if (steps[st.step].k !== 'q') { return; } return; }
    go(st.step + 1);
  }
  window.__bfq = { next: next, go: go, steps: steps, state: function () { return st; }, standings: standingsAll, snapshot: snapshotFor };

  /* ------------------------------------------------------------ HUD, keyboard, overlay */
  function updateHud(s) {
    var label = 'Next ▶';
    if (s.k === 'title') { label = 'Start ▶'; }
    if (s.k === 'q') { label = 'End question ⏭'; }
    if (s.k === 'finalRest') { label = 'Reveal ▶'; }
    if (s.k === 'finalBoard') { label = 'The End'; }
    $('#hud').innerHTML = '<button class="primary" id="b-next">' + label + '</button><button id="b-fs" title="Fullscreen (F)">⛶ Fullscreen</button><button id="b-mute" title="Sound (M)">' + (muted ? '🔇 Sound off' : '🔊 Sound on') + '</button><button id="b-help" title="Help (?)">? Help</button>';
    $('#b-next').onclick = function (e) { e.currentTarget.blur(); next(); };
    $('#b-fs').onclick = function (e) { e.currentTarget.blur(); toggleFs(); };
    $('#b-mute').onclick = function (e) { e.currentTarget.blur(); toggleMute(); };
    $('#b-help').onclick = function (e) { e.currentTarget.blur(); showHelp(); };
  }
  function toggleFs() { if (document.fullscreenElement) { document.exitFullscreen(); } else { document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); } }
  function toggleMute() { muted = !muted; updateHud(steps[st.step]); }
  function overlay(html) { var o = $('#overlay'); o.innerHTML = '<div class="card">' + html + '</div>'; o.classList.add('show'); }
  function closeOverlay() { $('#overlay').classList.remove('show'); }
  function showHelp() {
    overlay('<h2>Host controls</h2><div><kbd>Space</kbd> / <kbd>→</kbd> / <kbd>Enter</kbd> &nbsp;next screen (or end the question early)<br><kbd>F</kbd> &nbsp;fullscreen &nbsp; <kbd>M</kbd> &nbsp;sound on/off &nbsp; <kbd>R</kbd> &nbsp;restart quiz<br>' +
      'On a typed-answer reveal, <b>click a team’s answer</b> to overrule the computer.<br>Refreshing this page is safe – the quiz carries on where it was and phones reconnect.</div><div class="row"><button id="o-ok">Got it</button></div>');
    $('#o-ok').onclick = closeOverlay;
  }
  function showRestart() {
    overlay('<h2>Restart the quiz?</h2><div>This clears every score and answer and goes back to the front page. Phones stay connected.</div><div class="row"><button class="danger" id="o-yes">Yes, restart</button><button id="o-no">No, keep going</button></div>');
    $('#o-yes').onclick = function () { st.results = {}; st.over = {}; st.qStep = -1; st.qStart = 0; closeOverlay(); go(0); };
    $('#o-no').onclick = closeOverlay;
  }
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) { return; }
    var k = e.key;
    if ($('#overlay').classList.contains('show')) { if (k === 'Escape' || k === 'Enter') { closeOverlay(); } return; }
    if (k === ' ' || k === 'Enter' || k === 'ArrowRight' || k === 'PageDown') { e.preventDefault(); next(); }
    else if (k === 'f' || k === 'F') { toggleFs(); }
    else if (k === 'm' || k === 'M') { toggleMute(); }
    else if (k === 'r' || k === 'R') { showRestart(); }
    else if (k === '?' || k === '/' || k === 'h' || k === 'H') { showHelp(); }
  });
  var hudTimer = null;
  document.addEventListener('mousemove', function () {
    $('#hud').classList.add('show'); clearTimeout(hudTimer); hudTimer = setTimeout(function () { $('#hud').classList.remove('show'); }, 2600);
  });

  /* ------------------------------------------------------------ fit the 1920x1080 stage to the window */
  function fit() { var sc = Math.min(window.innerWidth / 1920, window.innerHeight / 1080); stage.style.transform = 'translate(-50%,-50%) scale(' + sc + ')'; }
  window.addEventListener('resize', fit); fit();

  /* ------------------------------------------------------------ go! */
  render();
  startPeer();
})();
