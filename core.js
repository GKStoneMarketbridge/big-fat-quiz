/* ------------------------------------------------------------------
   Shared quiz logic: typed-answer matching + scoring.
   Used by the host screen (index.html). Pure functions, no DOM.
------------------------------------------------------------------- */
(function (root) {
  'use strict';

  /* ---------- text normalising ---------- */
  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')   // strip accents
      .replace(/&/g, ' and ')
      .replace(/['‘’`]/g, '')                    // o'brien -> obrien
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var STOP = { the: 1, a: 1, an: 1, of: 1, is: 1, was: 1, it: 1, its: 1, by: 1, to: 1, in: 1, on: 1, for: 1, their: 1, his: 1, her: 1, and: 1 };

  function tokens(s) {
    var all = norm(s).split(' ').filter(Boolean);
    var kept = all.filter(function (t) { return !STOP[t]; });
    return kept.length ? kept : all;
  }

  /* Optimal-string-alignment distance (an adjacent swap counts as ONE typo) */
  function lev(a, b) {
    if (a === b) return 0;
    var al = a.length, bl = b.length;
    if (!al) return bl;
    if (!bl) return al;
    var d = [], i, j;
    for (i = 0; i <= al; i++) { d[i] = [i]; }
    for (j = 0; j <= bl; j++) { d[0][j] = j; }
    for (i = 1; i <= al; i++) {
      for (j = 1; j <= bl; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) {
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
        }
      }
    }
    return d[al][bl];
  }

  /* how many typos we forgive for a word of this length */
  function tolerance(len) {
    if (len <= 3) return 0;
    if (len <= 6) return 1;
    if (len <= 10) return 2;
    return 3;
  }

  function hasDigit(s) { return /\d/.test(s); }

  function tokenEq(a, b) {
    if (a === b) return true;
    if (hasDigit(a) || hasDigit(b)) return false;          // numbers must be exact
    var t = tolerance(Math.max(a.length, b.length));
    return t > 0 && lev(a, b) <= t;
  }

  /* does the guess match ONE accepted answer? */
  function matchesAnswer(guess, answer) {
    var g = norm(guess), a = norm(answer);
    if (!g || !a) return false;
    if (g === a) return true;

    var gc = g.replace(/ /g, ''), ac = a.replace(/ /g, '');
    if (gc === ac) return true;                              // "iphoneduo" == "iphone duo"

    // whole answer typed with a couple of typos
    if (!hasDigit(ac) && ac.length > 3 && lev(gc, ac) <= Math.min(2, tolerance(ac.length))) return true;

    // every word of the answer appears (allowing typos) somewhere in the guess:
    // covers "it was arsenal", "the arsenal" or "Johannes" typed as "johanes radebe"
    var at = tokens(answer), gt = tokens(guess);
    if (gt.length > at.length + 4) return false;             // stops "list every possible answer" gaming
    return at.every(function (x) {
      return gt.some(function (y) { return tokenEq(x, y); });
    });
  }

  /* explicit near-misses that must NOT score, e.g. "Fernando Torres" */
  function isRejected(guess, rejectList) {
    if (!rejectList || !rejectList.length) return false;
    var gt = norm(guess).split(' ');
    return rejectList.some(function (r) {
      var rt = norm(r).split(' ');
      return rt.every(function (x) { return gt.indexOf(x) !== -1; });
    });
  }

  function isTypedCorrect(guess, q) {
    if (isRejected(guess, q.reject)) return false;
    var list = [q.answer].concat(q.accept || []);
    return list.some(function (a) { return matchesAnswer(guess, a); });
  }

  /* ---------- scoring ---------- */
  function pointsFor(ms, limitMs, cfg, multiplier) {
    var f = Math.max(0, Math.min(1, ms / limitMs));
    var base = cfg.maxPoints * (1 - (1 - cfg.minFraction) * f);
    return Math.round(base) * (multiplier || 1);
  }

  function qSeconds(q, cfg) {
    return q.seconds || (q.type === 'type' ? cfg.typeSeconds : cfg.mcSeconds);
  }

  /* Was this team's answer to this question right? (host overrides win) */
  function isCorrect(q, res, override) {
    if (override === true || override === false) return override;
    if (!res) return false;
    if (q.type === 'mc') return res.ans === q.correct;
    return isTypedCorrect(res.ans, q);
  }

  /* Totals for every team from the raw results.
     results[qid][teamN] = { ans, ms }     overrides[qid][teamN] = true | false */
  function computeStandings(teams, results, overrides, quiz) {
    var rows = {};
    teams.forEach(function (t) {
      rows[t.n] = { n: t.n, score: 0, correct: 0, totalMs: 0, rounds: quiz.rounds.map(function () { return 0; }) };
    });
    quiz.rounds.forEach(function (round, ri) {
      round.questions.forEach(function (q, qi) {
        var qid = 'r' + ri + 'q' + qi;
        var rs = results[qid] || {}, ov = overrides[qid] || {};
        var limitMs = qSeconds(q, quiz.settings) * 1000;
        teams.forEach(function (t) {
          var res = rs[t.n];
          if (!res) return;
          if (isCorrect(q, res, ov[t.n])) {
            var p = pointsFor(res.ms, limitMs, quiz.settings, round.multiplier);
            var row = rows[t.n];
            row.score += p; row.correct += 1; row.totalMs += res.ms; row.rounds[ri] += p;
          }
        });
      });
    });
    var arr = Object.keys(rows).map(function (k) { return rows[k]; });
    arr.sort(function (a, b) {
      return (b.score - a.score) || (a.totalMs - b.totalMs) || (b.correct - a.correct) || (a.n - b.n);
    });
    arr.forEach(function (r, i) { r.rank = i + 1; });
    return arr;
  }

  var api = {
    norm: norm, lev: lev, matchesAnswer: matchesAnswer, isTypedCorrect: isTypedCorrect,
    pointsFor: pointsFor, qSeconds: qSeconds, isCorrect: isCorrect, computeStandings: computeStandings
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; } else { root.BFQ_CORE = api; }
})(typeof window !== 'undefined' ? window : globalThis);
