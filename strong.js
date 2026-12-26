/* 上級・最強AI：自己対戦で学習した評価ネットワーク＋先読み（PUCT探索）
   山札の中身や、相手が山札から予約したカードの中身は使わない。
   学習・検証はC版で行い、この移植はC版と同じ値になることを確認済み。 */
var StrongAI = (function () {
    var COL = ['white', 'blue', 'green', 'red', 'black', 'gold'];
    var GF = 192, CF = 62, NF = 17, CH = 32, NH = 16, H1 = 96, H2 = 32, ZN = GF + 5 * CH + NH;
    var W = null, CARDS = [], NOB = [], cardId = new Map(), nobId = new Map();

    function init() {
        if (W) { return; }
        tier_1.concat(tier_2, tier_3).forEach(function (c, i) {
            cardId.set(c, i);
            CARDS.push([c.tier - 1, COL.indexOf(c.colour), c.points].concat(COL.slice(0, 5).map(function (k) { return c.gems[k] || 0; })));
        });
        nobles.forEach(function (n, i) {
            nobId.set(n, i);
            NOB.push(COL.slice(0, 5).map(function (k) { return n.cards[k] || 0; }));
        });
        var bin = atob(STRONG_WEIGHTS.data), n = bin.length, bytes = new Uint8Array(n);
        for (var i = 0; i < n; i++) { bytes[i] = bin.charCodeAt(i); }
        var q = new Int16Array(bytes.buffer), at = 0, w = {};
        [['cw', CF * CH], ['cb', CH], ['nw', NF * NH], ['nb', NH], ['w1', ZN * H1], ['b1', H1], ['w2', H1 * H2], ['b2', H2], ['w3', H2], ['b3', 1]].forEach(function (p, k) {
            var a = new Float32Array(p[1]), sc = STRONG_WEIGHTS.scale[k];
            for (var i = 0; i < p[1]; i++) { a[i] = q[at++] * sc; }
            w[p[0]] = a;
        });
        W = w;
    }

    /* 盤面（軽い形）。mk: カード番号 / -1 なし / -2 まだめくられていない。h: 自分に見えない予約は -2-段 */
    function clone(s) {
        return {s: s.s.slice(), mk: s.mk.slice(), dn: s.dn.slice(), nob: s.nob.slice(), cur: s.cur, ply: s.ply,
                p: [cp(s.p[0]), cp(s.p[1])]};
    }
    function cp(p) { return {g: p.g.slice(), b: p.b.slice(), score: p.score, np: p.np, h: p.h.slice(), blind: p.blind.slice()}; }

    function from_game(state, viewer) {
        var s = {s: COL.map(function (c) { return state.supply_gems[c]; }), mk: [], dn: [], nob: [], cur: state.current_player_index, p: []};
        s.ply = (state.round_number - 1) * 2 + s.cur;
        for (var t = 1; t <= 3; t++) {
            for (var i = 0; i < 4; i++) { var c = state.cards_in_market[t][i]; s.mk.push(c ? cardId.get(c) : -1); }
            s.dn.push(state.cards_in_deck[t].length);
        }
        s.nob = state.nobles.map(function (n) { return nobId.get(n); });
        s.p = state.players.map(function (p, pi) {
            return {g: COL.map(function (c) { return p.gems[c]; }), b: COL.slice(0, 5).map(function (c) { return p.card_colours[c]; }),
                    score: p.score, np: p.cards_played.length,
                    h: p.cards_in_hand.map(function (c) { return pi !== viewer && p.blind_reserved.indexOf(c) >= 0 ? -1 - c.tier : cardId.get(c); }),
                    blind: p.cards_in_hand.map(function (c) { return p.blind_reserved.indexOf(c) >= 0 ? 1 : 0; })};
        });
        return s;
    }
    function total(p) { var g = p.g; return g[0] + g[1] + g[2] + g[3] + g[4] + g[5]; }

    function afford(p, id) {
        var q = CARDS[id], miss = 0, g = [0, 0, 0, 0, 0, 0];
        for (var k = 0; k < 5; k++) {
            var need = q[3 + k] - p.b[k]; if (need < 0) { need = 0; }
            var pay = need < p.g[k] ? need : p.g[k]; g[k] = -pay; miss += need - pay;
        }
        g[5] = -miss; return miss <= p.g[5] ? g : null;
    }
    function gen(s) {   // a: 0=宝石 1=場から購入 2=予約から購入 3=予約 4=パス。 g=自分の増減
        var p = s.p[s.cur], tot = total(p), o = [], i, j, k, t, c, g;
        for (t = 0; t < 3; t++) { for (i = 0; i < 4; i++) { c = s.mk[t * 4 + i]; if (c >= 0 && (g = afford(p, c))) { o.push({a: 1, t: t, i: i, g: g}); } } }
        for (i = 0; i < p.h.length; i++) { if (p.h[i] >= 0 && (g = afford(p, p.h[i]))) { o.push({a: 2, t: 0, i: i, g: g}); } }
        if (p.h.length < 3) {
            var gd = s.s[5] > 0 ? 1 : 0;
            for (t = 0; t < 3; t++) { for (i = -1; i < 4; i++) {
                if (i < 0 ? s.dn[t] <= 0 : s.mk[t * 4 + i] < 0) { continue; }
                if (tot + gd <= 10) { o.push({a: 3, t: t, i: i, g: [0, 0, 0, 0, 0, gd]}); }
                else { for (c = 0; c < 6; c++) { if (p.g[c] > 0) { g = [0, 0, 0, 0, 0, gd]; g[c] -= 1; o.push({a: 3, t: t, i: i, g: g}); } } }
            } }
        }
        var takes = [], av = [];
        for (c = 0; c < 5; c++) { if (s.s[c] >= 4) { g = [0, 0, 0, 0, 0, 0]; g[c] = 2; takes.push(g); } if (s.s[c] > 0) { av.push(c); } }
        if (av.length >= 3) {
            for (i = 0; i < av.length; i++) { for (j = i + 1; j < av.length; j++) { for (k = j + 1; k < av.length; k++) {
                g = [0, 0, 0, 0, 0, 0]; g[av[i]] = g[av[j]] = g[av[k]] = 1; takes.push(g); } } }
        } else if (av.length) { g = [0, 0, 0, 0, 0, 0]; av.forEach(function (c) { g[c] = 1; }); takes.push(g); }
        var seen = {};
        takes.forEach(function (tk) {
            var n = tk[0] + tk[1] + tk[2] + tk[3] + tk[4], over = tot + n - 10;
            if (over <= 0) { o.push({a: 0, t: 0, i: 0, g: tk}); return; }
            (function rec(k, left, cur) {
                if (left === 0) { var key = cur.join(); if (!seen[key]) { seen[key] = 1; o.push({a: 0, t: 0, i: 0, g: cur}); } return; }
                if (k >= 5) { return; }
                for (var d = 0; d <= p.g[k] + tk[k] && d <= left; d++) { var n2 = cur.slice(); n2[k] = tk[k] - d; rec(k + 1, left - d, n2); }
            })(0, over, tk.slice());
        });
        if (!o.length) { o.push({a: 4, t: 0, i: 0, g: [0, 0, 0, 0, 0, 0]}); }
        return o;
    }
    function apply(s0, m) {
        var s = clone(s0), p = s.p[s.cur], c, card = -1;
        for (c = 0; c < 6; c++) { p.g[c] += m.g[c]; s.s[c] -= m.g[c]; }
        var at = m.t * 4 + m.i, empty = s.dn[m.t] > 0 ? -2 : -1;
        if (m.a === 1) { card = s.mk[at]; s.mk[at] = empty; }
        else if (m.a === 2) { card = p.h[m.i]; p.h.splice(m.i, 1); p.blind.splice(m.i, 1); }
        else if (m.a === 3) {
            if (m.i < 0) { p.h.push(-2 - m.t); p.blind.push(1); } else { p.h.push(s.mk[at]); p.blind.push(0); s.mk[at] = empty; }
        }
        if (card >= 0) {
            var q = CARDS[card]; p.np++; p.b[q[1]]++; p.score += q[2];
            for (var i = 0; i < s.nob.length; i++) {
                var r = NOB[s.nob[i]], ok = true;
                for (c = 0; c < 5; c++) { if (p.b[c] < r[c]) { ok = false; } }
                if (ok) { p.score += 3; s.nob.splice(i, 1); break; }
            }
        }
        s.cur ^= 1; s.ply++;
        return s;
    }
    function over(s) {
        if (s.cur !== 0 || s.ply === 0) { return -1; }
        var a = s.p[0], b = s.p[1];
        if (a.score < 15 && b.score < 15) { return -1; }
        if (a.score !== b.score) { return a.score > b.score ? 0 : 1; }
        return a.np !== b.np ? (a.np < b.np ? 0 : 1) : 2;
    }

    /* ---- 評価ネットワーク ---- */
    var z = new Float32Array(ZN), x = new Float32Array(CF), h = new Float32Array(CH), hn = new Float32Array(NH), a1 = new Float32Array(H1), a2 = new Float32Array(H2);
    function pos(v) { return v > 0 ? v : 0; }
    function encode(inp, n, wt, bias, out, m, base) {
        var j, k; out.set(bias);
        for (k = 0; k < n; k++) { var v = inp[k]; if (v !== 0) { var at = k * m; for (j = 0; j < m; j++) { out[j] += v * wt[at + j]; } } }
        for (j = 0; j < m; j++) { if (out[j] > 0) { z[base + j] += out[j]; } }
    }
    function net(s, me) {
        z.fill(0);
        var o = 0, pp = [s.p[me], s.p[me ^ 1]], q, c, k, t, i, p;
        for (q = 0; q < 2; q++) {
            p = pp[q];
            for (c = 0; c < 5; c++) { for (k = 1; k <= 4; k++) { z[o++] = p.g[c] >= k ? 1 : 0; } }
            for (k = 1; k <= 5; k++) { z[o++] = p.g[5] >= k ? 1 : 0; }
            t = total(p); z[o++] = t * 0.1; z[o++] = t >= 8 ? 1 : 0; z[o++] = t >= 9 ? 1 : 0; z[o++] = t >= 10 ? 1 : 0;
            for (c = 0; c < 5; c++) { for (k = 1; k <= 7; k++) { z[o++] = p.b[c] >= k ? 1 : 0; } }
            for (k = 1; k <= 15; k++) { z[o++] = p.score >= k ? 1 : 0; }
            z[o++] = p.score / 15; z[o++] = p.np * 0.05;
            for (k = 1; k <= 3; k++) { z[o++] = p.h.length >= k ? 1 : 0; }
        }
        for (c = 0; c < 5; c++) { z[o++] = s.s[c] === 0 ? 1 : 0; z[o++] = s.s[c] >= 4 ? 1 : 0; }
        z[o++] = s.s[5] > 0 ? 1 : 0;
        for (t = 0; t < 3; t++) { z[o++] = s.dn[t] * 0.025; }
        for (t = 0; t < 3; t++) { k = 0; for (i = 0; i < 4; i++) { if (s.mk[t * 4 + i] === -2) { k++; } } z[o++] = k; }
        z[o++] = me === 0 ? 1 : 0; z[o++] = me === 0 && pp[0].score >= 15 ? 1 : 0; z[o++] = s.ply / 60;
        for (i = 0; i < 12; i++) { if (s.mk[i] !== -1 && s.mk[i] !== -2) { card(s.mk[i], i >> 2, pp); } }
        for (q = 0; q < 2; q++) { for (i = 0; i < pp[q].h.length; i++) {
            c = pp[q].h[i];
            if (q === 1 && pp[q].blind[i] && c >= 0) { c = -2 - CARDS[c][0]; }
            card(c, 3 + q, pp);
        } }
        for (i = 0; i < s.nob.length; i++) {
            var r = NOB[s.nob[i]], a = 0, b = 0;
            for (c = 0; c < 5; c++) { var d = pos(r[c] - pp[0].b[c]), e = pos(r[c] - pp[1].b[c]); x[c] = r[c] * 0.25; x[5 + c] = d * 0.33; x[10 + c] = e * 0.33; a += d; b += e; }
            x[15] = a * 0.2; x[16] = b * 0.2;
            encode(x, NF, W.nw, W.nb, hn, NH, GF + 5 * CH);
        }
        var j, v, at, w1 = W.w1, w2 = W.w2;
        a1.set(W.b1);
        for (k = 0; k < ZN; k++) { v = z[k]; if (v !== 0) { at = k * H1; for (j = 0; j < H1; j++) { a1[j] += v * w1[at + j]; } } }
        a2.set(W.b2);
        for (k = 0; k < H1; k++) { v = a1[k]; if (v > 0) { at = k * H2; for (j = 0; j < H2; j++) { a2[j] += v * w2[at + j]; } } }
        var out = W.b3[0];
        for (j = 0; j < H2; j++) { if (a2[j] > 0) { out += a2[j] * W.w3[j]; } }
        return 1 / (1 + Math.exp(-out));
    }
    function card(c, gr, pp) {
        x.fill(0); x[gr] = 1;
        if (c < 0) { x[5 + (-2 - c)] = 1; encode(x, CF, W.cw, W.cb, h, CH, GF + gr * CH); return; }
        var q = CARDS[c], k = 8, v, w, sum = 0;
        x[k + q[0]] = 1; k += 3;
        for (v = 1; v <= 5; v++) { x[k++] = q[2] >= v ? 1 : 0; }
        x[k + q[1]] = 1; k += 5;
        for (v = 0; v < 5; v++) { x[k++] = q[3 + v] / 7; sum += q[3 + v]; }
        for (w = 0; w < 2; w++) {
            var p = pp[w], a = 0, b = 0;
            for (v = 0; v < 5; v++) { var n = pos(q[3 + v] - p.b[v]), d = pos(n - p.g[v]); x[k + v] = n / 5; x[k + 5 + v] = d / 3; a += n; b += d; }
            k += 10; b = pos(b - p.g[5]);
            x[k++] = a * 0.1; x[k++] = b * 0.2; x[k++] = b === 0 ? 1 : 0; x[k++] = b <= 1 ? 1 : 0; x[k++] = b <= 2 ? 1 : 0; x[k++] = b <= 3 ? 1 : 0;
            x[k++] = p.b[q[1]] * 0.2;
        }
        x[k] = q[2] / (sum * 0.5);
        encode(x, CF, W.cw, W.cb, h, CH, GF + gr * CH);
    }
    function value(s, me) { var o = over(s); return o >= 0 ? (o === 2 ? 0.5 : o === me ? 1 : 0) : net(s, me); }

    /* ---- 先読み ---- */
    var KEEP = 24, CP = 1, TAU = 0.03;
    function expand(s) {
        var res = over(s);
        if (res >= 0) { return {res: res, V: res === 2 ? 0.5 : res === s.cur ? 1 : 0}; }
        var k = gen(s).map(function (m) { return {m: m, v: value(apply(s, m), s.cur), W: 0, N: 0, ch: null, p: 0}; });
        k.sort(function (a, b) { return b.v - a.v; }); k = k.slice(0, KEEP);
        var tot = 0; k.forEach(function (e) { tot += e.p = Math.exp((e.v - k[0].v) / TAU); }); k.forEach(function (e) { e.p /= tot; });
        return {s: s, res: -1, n: 0, k: k, V: k[0].v};
    }
    function q_of(e) { return e.N ? (e.W + e.v) / (e.N + 1) : e.v; }
    function sim(d) {
        if (d.res >= 0) { return d.V; }
        var b = null, bs = -1e9, sq = Math.sqrt(d.n + 1), r;
        for (var j = 0; j < d.k.length; j++) { var e = d.k[j], u = q_of(e) + CP * e.p * sq / (1 + e.N); if (u > bs) { bs = u; b = e; } }
        if (!b.ch) { b.ch = expand(apply(d.s, b.m)); r = 1 - b.ch.V; } else { r = 1 - sim(b.ch); }
        d.n++; b.N++; b.W += r;
        return r;
    }
    function to_game(m) {
        var g = {}, i;
        for (i = 0; i < 6; i++) { if (m.a === 1 || m.a === 2) { g[COL[i]] = 0 - m.g[i]; } else if (m.g[i] !== 0) { g[COL[i]] = m.g[i]; } }
        if (m.a === 1) { return {action: 'buy_available', tier: m.t + 1, index: m.i, gems: g}; }
        if (m.a === 2) { return {action: 'buy_reserved', index: m.i, gems: g}; }
        if (m.a === 3) { if (!('gold' in g)) { g.gold = 0; } return {action: 'reserve', tier: m.t + 1, index: m.i, gems: g}; }
        return {action: 'gems', gems: g};
    }

    /* 読みを少しずつ進める（画面を固めないため）。done(順位付きの手) を呼ぶ。戻り値の cancel() で中止 */
    function think(state, opt, done) {
        init();
        var root = expand(from_game(state, state.current_player_index)), i = 0, stop = false, t0 = Date.now();
        function result() {
            var l = root.k.slice().sort(function (a, b) { return b.N - a.N || b.v - a.v; });
            return l.map(function (e) { return {move: to_game(e.m), win: q_of(e), visits: e.N}; });
        }
        (function step() {
            if (stop) { return; }
            var t = Date.now();
            while (i < opt.sims && Date.now() - t < 24) { sim(root); i++; }
            if (i < opt.sims && Date.now() - t0 < opt.ms && root.k.length > 1) { setTimeout(step, 0); } else { var r = result(); r.sims = i; done(r); }
        })();
        return {cancel: function () { stop = true; }};
    }
    /* 先読みなしで選ぶ。temp が大きいほど甘い手が混ざる */
    function quick(state, temp) {
        init();
        var k = expand(from_game(state, state.current_player_index)).k, tot = 0;
        k.forEach(function (e) { tot += e.w = Math.exp((e.v - k[0].v) / temp); });
        var u = Math.random() * tot;
        for (var i = 0; i < k.length; i++) { if ((u -= k[i].w) < 0) { return to_game(k[i].m); } }
        return to_game(k[0].m);
    }
    /* ---- 対局後の振り返り ---- */
    function top(d) { return d.k.reduce(function (x, y) { return y.N > x.N || (y.N === x.N && y.v > x.v) ? y : x; }); }
    function deepen(d, e, n) {      // その手を打ったあとを n 回ぶん読む。読み足りないうちは true
        if (!e.ch) { e.ch = expand(apply(d.s, e.m)); }
        if (e.ch.res >= 0 || e.ch.k.length < 2 || e.ch.n >= n) { return false; }
        sim(e.ch); return true;
    }
    function after(e) { return 1 - (e.ch.res >= 0 ? e.ch.V : q_of(top(e.ch))); }   // 相手が最善で応じたときの勝率
    function same(a, b) {
        if (a.a !== b.a) { return false; }
        if (a.a === 1 || a.a === 2) { return a.t === b.t && a.i === b.i; }
        return a.t === b.t && a.i === b.i && a.g.join() === b.g.join();
    }
    /* game.js の手と、その手番での宝石の増減 → 軽い形の手 */
    function from_move(mv, diff) {
        var pass = mv.action === 'gems' && diff.every(function (x) { return x === 0; }) && !Object.keys(mv.gems).length;
        return {a: pass ? 4 : {gems: 0, buy_available: 1, buy_reserved: 2, reserve: 3}[mv.action],
                t: mv.action === 'buy_available' || mv.action === 'reserve' ? mv.tier - 1 : 0, i: mv.action === 'gems' ? 0 : mv.index, g: diff};
    }
    /* kifu = [{s: 手番側から見えていた盤面, m: 打った手}]。
       まず全体をざっと評価し、次に1手ずつ読む。on(番号, 結果) を順に呼ぶ */
    function review(kifu, sims, on, done) {
        init();
        var k = 0, pass = 0, root = null, i = 0, stop = false;
        function played_of(d, m) {
            for (var j = 0; j < d.k.length; j++) { if (same(d.k[j].m, m)) { return d.k[j]; } }
            var e = {m: m, v: value(apply(d.s, m), d.s.cur), W: 0, N: 0, ch: null, p: 0};
            d.k.push(e); return e;
        }
        function line(d) {      // 読み筋（最善とみた進行）を3手まで
            var out = [];
            while (d && d.k && d.k.length && out.length < 3) {
                var b = top(d);
                if (out.length && !b.N) { break; }
                out.push({s: d.s, m: b.m}); d = b.ch;
            }
            return out;
        }
        (function step() {
            if (stop) { return; }
            var t = Date.now();
            while (Date.now() - t < 24) {
                if (k >= kifu.length) { if (pass === 1) { done(); return; } pass = 1; k = 0; }
                if (pass === 0) { on(k, {win: expand(kifu[k].s).V, ready: false}); k++; continue; }
                if (!root) { root = expand(kifu[k].s); root.me = played_of(root, kifu[k].m); i = 0; }
                if (i < sims) { sim(root); i++; continue; }
                if (!root.best) { root.best = top(root); }
                if (deepen(root, root.best, sims) || deepen(root, root.me, sims)) { continue; }     // 同じ深さで読み比べる
                var best = root.best, qb = after(best), qp = after(root.me), ln = line(root);
                if (qp > qb) { best = root.me; qb = qp; ln = [{s: root.s, m: best.m}].concat(line(best.ch)).slice(0, 3); }
                on(k, {win: qb, played: qp, loss: best === root.me ? 0 : qb - qp, hit: best === root.me, best: best.m, line: ln, ready: true});
                root = null; k++;
            }
            setTimeout(step, 0);
        })();
        return {cancel: function () { stop = true; }};
    }
    return {init: init, think: think, review: review, from_move: from_move, quick: quick, _: {from_game: from_game, value: value, gen: gen, expand: expand, sim: sim, apply: apply, over: over, to_game: to_game, net: net}};
})();
