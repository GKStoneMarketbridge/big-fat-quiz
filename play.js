/* Player (phone) screen for the Big Fat Quiz */
(function () {
  'use strict';
  var TEAMS = window.BFQ_TEAMS, $ = function (s) { return document.querySelector(s); };
  var screen = $('#screen'), connBar = $('#conn');
  var SHAPES = ['▲', '◆', '●', '■'];
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Number(n).toLocaleString('en-GB'); }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function tname(t) { return t.name || ('Team ' + t.n); }

  var qs = new URLSearchParams(location.search);
  var hostId = qs.get('h') || localStorage.getItem('bfq26-lasthost') || '';
  var KEY = 'bfq26-player-';
  function get(k) { try { return localStorage.getItem(KEY + k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(KEY + k, v); } catch (e) {} }
  var pid = get('pid'); if (!pid) { pid = Math.random().toString(36).slice(2, 10); set('pid', pid); }
  var team = null, phase = null, localStart = 0, timerIv = null, locked = null, selected = null;
  var peer = null, conn = null, connected = false, retry = null;

  function theme(th) {
    if (!th) return;
    var r = document.documentElement.style;
    r.setProperty('--bg1', th.bg1); r.setProperty('--bg2', th.bg2); r.setProperty('--ac', th.ac); r.setProperty('--ac2', th.ac2);
  }
  function setTc() { if (team) document.documentElement.style.setProperty('--tc', team.color); }
  function show(html) { screen.style.animation = 'none'; void screen.offsetWidth; screen.style.animation = ''; screen.innerHTML = html; }
  function meBar() { return team ? '<div class="me"><div class="num">' + team.n + '</div><div class="nm">' + esc(tname(team)) + '<small>' + esc(team.members.map(function (m) { return m.split(' ')[0]; }).join(', ')) + '</small></div></div>' : ''; }

  /* ---------- picker ---------- */
  function picker() {
    clearInterval(timerIv);
    if (!hostId) { return manual(); }
    show('<div class="logo">THE BIG FAT QUIZ<small>OF THE YEAR ' + 2026 + '</small></div><div class="lead">Which team are you on?</div><div class="grid">' +
      TEAMS.map(function (t) {
        return '<button class="tbtn" data-n="' + t.n + '" style="--tc:' + t.color + '"><b>' + esc(tname(t)) + '</b><span>' + esc(t.members.map(function (m) { return m.split(' ')[0]; }).join(', ')) + '</span></button>';
      }).join('') + '</div><button class="link" id="chg">Wrong quiz? Enter a code</button>');
    Array.prototype.forEach.call(document.querySelectorAll('.tbtn'), function (b) {
      b.onclick = function () { team = TEAMS[+b.dataset.n - 1]; set('team-' + hostId, team.n); setTc(); connectNow(); lobby(); };
    });
    $('#chg').onclick = manual;
  }
  function manual() {
    show('<div class="logo">THE BIG FAT QUIZ<small>OF THE YEAR 2026</small></div><div class="lead">Enter the code shown on the big screen</div>' +
      '<input class="code" id="cd" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC123"><button class="go" id="gcd">Join</button>');
    $('#gcd').onclick = function () {
      var v = $('#cd').value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
      if (v.length < 4) return;
      hostId = 'bfq26' + v; picker();
    };
  }

  /* ---------- connection ---------- */
  function setConn(ok) {
    connected = ok; connBar.textContent = ok ? '' : 'Reconnecting…';
    connBar.classList.toggle('show', !ok && !!team);
  }
  function connectNow() {
    if (!hostId || !team) return;
    set('lasthost', hostId); try { localStorage.setItem('bfq26-lasthost', hostId); } catch (e) {}
    if (!window.Peer) { setTimeout(connectNow, 300); return; }
    if (conn && conn.open) { try { conn.send({ t: 'hello', team: team.n, pid: pid }); } catch (e) {} return; }
    openConn();
  }
  function openConn() {
    clearTimeout(retry);
    try { if (conn) conn.close(); } catch (e) {}
    try { if (peer) peer.destroy(); } catch (e) {}
    setConn(false);
    peer = new window.Peer({ debug: 0 });
    var scheduled = false;
    function again() { if (scheduled) return; scheduled = true; setConn(false); retry = setTimeout(openConn, 2500); }
    peer.on('open', function () {
      conn = peer.connect(hostId, { reliable: true });
      conn.on('open', function () { setConn(true); conn.send({ t: 'hello', team: team.n, pid: pid }); });
      conn.on('data', onData);
      conn.on('close', again); conn.on('error', again);
      setTimeout(function () { if (conn && !conn.open) again(); }, 9000);
    });
    peer.on('error', again); peer.on('disconnected', function () { try { peer.reconnect(); } catch (e) {} });
  }
  var lastBeat = 0;
  setInterval(function () {
    if (conn && conn.open) { try { conn.send({ t: 'ping' }); } catch (e) {} if (Date.now() - lastBeat > 16000 && lastBeat) { lastBeat = 0; openConn(); } }
  }, 5000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && team && (!conn || !conn.open)) openConn();
  });

  function onData(m) {
    if (!m) return;
    lastBeat = Date.now();
    if (m.t === 'phase') { phase = m; theme(m.theme); render(); }
    else if (m.t === 'locked') {
      if (phase && phase.p === 'q' && phase.qid === m.q) { phase.locked = { label: m.label, by: m.by }; render(); }
    }
  }

  /* ---------- screens by phase ---------- */
  function lobby() {
    show(meBar() + '<div class="center"><div class="emoji">🎉</div><div class="big">You’re in!</div><div class="mid">Eyes on the big screen…</div><div class="spin"></div><button class="link" id="sw">Not your team? Switch</button></div>');
    $('#sw').onclick = switchTeam;
  }
  function switchTeam() { team = null; setConn(true); try { if (conn) conn.close(); if (peer) peer.destroy(); } catch (e) {} conn = null; picker(); }

  function render() {
    clearInterval(timerIv);
    if (!phase || !team) return;
    var p = phase, r = p.round;
    switch (p.p) {
      case 'lobby': return lobby();
      case 'rules': return show(meBar() + '<div class="center"><div class="emoji">📖</div><div class="big">Rules time</div><div class="mid">Read along on the big screen</div></div>');
      case 'intro': return show(meBar() + '<div class="center"><div class="pill">Round ' + (r.i + 1) + ' of ' + r.total + '</div><div class="emoji">' + r.emoji + '</div><div class="big">' + esc(r.name) + '</div><div class="mid">' + esc(p.tagline || '') + '</div><div class="dim">Get ready…</div></div>');
      case 'q': return question(p);
      case 'reveal': return reveal(p);
      case 'board': return show(meBar() + '<div class="center"><div class="pill">After round ' + (r.i + 1) + '</div><div class="dim">You are</div><div class="rank">' + ord(p.rank) + '</div><div class="mid">of ' + p.of + ' teams</div><div class="big">' + fmt(p.total) + ' pts</div><div class="dim">+' + fmt(p.gained) + ' this round</div></div>');
      case 'done': return show(meBar() + '<div class="center"><div class="dim">Final result</div><div class="rank">' + ord(p.rank) + '</div><div class="mid">of ' + p.of + ' teams</div><div class="big">' + fmt(p.total) + ' pts</div><div class="mid">Thanks for playing! 🎉</div></div>');
      default: return show(meBar() + '<div class="center"><div class="emoji">🏆</div><div class="big">The big reveal…</div><div class="mid">Look up!</div></div>');
    }
  }

  function question(p) {
    localStart = performance.now() - (p.elapsed || 0);
    var head = '<div class="pill" style="align-self:center">' + p.round.emoji + ' ' + esc(p.round.name) + ' · Q' + p.num + '/' + p.of + '</div>';
    var bar = '<div class="bar"><i id="tb"></i></div><div class="tl"><span id="tt"></span><span>faster = more points</span></div>';
    if (p.locked) {
      show(meBar() + head + '<div class="center"><div class="emoji">🔒</div><div class="big">Locked in!</div><div class="mid">' + esc(p.locked.label) + '</div><div class="dim">Wait for the reveal…</div></div>' + bar);
      return startTimer(p);
    }
    if (p.qtype === 'mc') {
      show(meBar() + head + '<div class="q">' + esc(p.text) + '</div>' + bar + '<div class="opts" style="margin-top:8px">' +
        p.options.map(function (o, i) { return '<button class="opt o' + i + '" data-i="' + i + '"><span class="s">' + SHAPES[i] + '</span><span>' + esc(o) + '</span></button>'; }).join('') + '</div>');
      Array.prototype.forEach.call(document.querySelectorAll('.opt'), function (b) {
        b.onclick = function () {
          if (b.disabled) return;
          var ms = Math.round(performance.now() - localStart);
          Array.prototype.forEach.call(document.querySelectorAll('.opt'), function (x) { x.disabled = true; if (x !== b) x.classList.add('dim'); });
          b.classList.add('sel');
          sendAns(p.qid, +b.dataset.i, ms);
        };
      });
    } else {
      show(meBar() + head + '<div class="q">' + esc(p.text) + '</div>' + bar +
        '<input class="tin" id="ti" maxlength="80" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Type your answer">' +
        '<button class="go" id="sb">Lock it in!</button>');
      var sub = function () {
        var v = $('#ti').value.trim(); if (!v) return;
        var ms = Math.round(performance.now() - localStart);
        $('#sb').disabled = true; $('#ti').disabled = true;
        sendAns(p.qid, v, ms);
      };
      $('#sb').onclick = sub;
      $('#ti').onkeydown = function (e) { if (e.key === 'Enter') sub(); };
    }
    startTimer(p);
  }
  function sendAns(qid, a, ms) {
    var msg = { t: 'ans', q: qid, a: a, ms: ms };
    var tries = 0;
    (function go() {
      if (!phase || phase.p !== 'q' || phase.qid !== qid || phase.locked) return;
      if (conn && conn.open) { try { conn.send(msg); } catch (e) {} }
      if (++tries < 8) setTimeout(go, 1500);
    })();
  }
  function startTimer(p) {
    function tick() {
      var rem = Math.max(0, p.limit - (performance.now() - localStart));
      var tb = $('#tb'), tt = $('#tt'); if (!tb) return;
      tb.style.transform = 'scaleX(' + (rem / p.limit).toFixed(3) + ')';
      tt.textContent = Math.ceil(rem / 1000) + 's';
    }
    tick(); timerIv = setInterval(tick, 100);
  }
  function reveal(p) {
    var body;
    if (!p.has) body = '<div class="emoji">😴</div><div class="big">No answer</div>';
    else if (p.correct) body = '<div class="emoji">🎉</div><div class="big ok">Correct!</div><div class="pts">+' + fmt(p.pts) + '</div><div class="dim">' + (p.ms / 1000).toFixed(1) + 's</div>';
    else body = '<div class="emoji">😬</div><div class="big bad">Not quite</div><div class="dim">You said: ' + esc(p.yours || '') + '</div>';
    show(meBar() + '<div class="center">' + body + '<div class="res"><div class="dim">Answer</div><div class="mid">' + esc(p.answer) + '</div></div><div class="pill">' + fmt(p.total) + ' pts · ' + ord(p.rank) + ' of ' + p.of + '</div></div>');
  }

  /* ---------- start ---------- */
  var saved = hostId ? get('team-' + hostId) : null;
  if (saved && TEAMS[+saved - 1]) { team = TEAMS[+saved - 1]; setTc(); lobby(); connectNow(); }
  else { picker(); }
})();
