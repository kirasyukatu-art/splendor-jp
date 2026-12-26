/* 宝石の煌めき AI対戦 ― 画面（Vue 2）
   ゲームのルールは game.js、AIは ai.js（Lapidary AI）と strong.js（自己対戦で学習した新しいAI）です。 */

var GEM_NAME = {white: 'ダイヤモンド', blue: 'サファイア', green: 'エメラルド',
                red: 'ルビー', black: 'オニキス', gold: 'ゴールド'};
var GEM_SHORT = {white: 'ダイヤ', blue: 'サファイア', green: 'エメラルド',
                 red: 'ルビー', black: 'オニキス', gold: 'ゴールド'};

// game.js が使うシャッフル（Fisher-Yates）
function shuffle(array) {
    var n = array.length, t, i;
    while (n) {
        i = Math.random() * n-- | 0;
        t = array[n];
        array[n] = array[i];
        array[i] = t;
    }
    return array;
}

/* ---------- 宝石アイコン（SVG） ---------- */
function gemSvg(c, size) {
    var s = '';
    if (c === 'white') {
        s = '<polygon points="6,3 18,3 23,9 12,22 1,9" fill="url(#gg-white)" stroke="#7d93ad" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M1 9H23M6 3l3 6 3-6 3 6 3-6M9 9l3 13 3-13" fill="none" stroke="#7d93ad" stroke-width=".7" stroke-linejoin="round"/>';
    } else if (c === 'blue') {
        s = '<ellipse cx="12" cy="12" rx="8.2" ry="10.6" fill="url(#gg-blue)" stroke="#1a3a9c" stroke-width="1"/>' +
            '<ellipse cx="12" cy="12" rx="4.4" ry="6.4" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".8"/>' +
            '<path d="M8.4 6.6c1-1.2 2.2-1.8 3.6-1.8" stroke="#fff" stroke-opacity=".85" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    } else if (c === 'green') {
        s = '<polygon points="7.5,1.5 16.5,1.5 21.5,6.5 21.5,17.5 16.5,22.5 7.5,22.5 2.5,17.5 2.5,6.5" fill="url(#gg-green)" stroke="#0b6b3e" stroke-width="1" stroke-linejoin="round"/>' +
            '<polygon points="8.6,6 15.4,6 18,8.6 18,15.4 15.4,18 8.6,18 6,15.4 6,8.6" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".8"/>';
    } else if (c === 'red') {
        s = '<circle cx="12" cy="12" r="10.4" fill="url(#gg-red)" stroke="#8f0f2a" stroke-width="1"/>' +
            '<path d="M12 4.5L17.5 8.5V15.5L12 19.5L6.5 15.5V8.5Z" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".8" stroke-linejoin="round"/>' +
            '<path d="M12 4.5V19.5M6.5 8.5L17.5 15.5M17.5 8.5L6.5 15.5" stroke="#fff" stroke-opacity=".25" stroke-width=".7"/>';
    } else if (c === 'black') {
        s = '<polygon points="12,1.5 21.2,6.8 21.2,17.2 12,22.5 2.8,17.2 2.8,6.8" fill="url(#gg-black)" stroke="#000" stroke-width="1" stroke-linejoin="round"/>' +
            '<path d="M12 1.5V22.5M2.8 6.8L21.2 17.2M21.2 6.8L2.8 17.2" stroke="#fff" stroke-opacity=".2" stroke-width=".7"/>';
    } else {
        s = '<circle cx="12" cy="12" r="10.4" fill="url(#gg-gold)" stroke="#9a6a00" stroke-width="1"/>' +
            '<circle cx="12" cy="12" r="7.4" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".8"/>' +
            '<path d="M12 6.4l1.6 3.5 3.8.4-2.9 2.5.9 3.7-3.4-2-3.4 2 .9-3.7-2.9-2.5 3.8-.4Z" fill="#fff" fill-opacity=".9"/>';
    }
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true">' + s + '</svg>';
}

/* ---------- 行動の説明文（日本語） ---------- */
function gemsInline(g, signed) {
    var html = '';
    for (var i = 0; i < all_colours.length; i++) {
        var c = all_colours[i];
        var n = g[c];
        if (n) {
            html += '<span class="mv-g">' + gemSvg(c, 15) + '<b>' + (signed && n > 0 ? '+' : '') + n + '</b></span>';
        }
    }
    return html;
}

function cardBrief(card) {
    return '<span class="mv-card ' + card.colour + '">' + gemSvg(card.colour, 14) +
        '<b>' + card.points + '点</b></span>';
}

function describeMove(move) {
    var a = move.action;
    var g = move.gems || {};
    if (a === 'gems') {
        var got = {}, back = {}, anyGot = false, anyBack = false;
        for (var i = 0; i < all_colours.length; i++) {
            var c = all_colours[i];
            if (g[c] > 0) { got[c] = g[c]; anyGot = true; }
            if (g[c] < 0) { back[c] = -g[c]; anyBack = true; }
        }
        if (!anyGot && !anyBack) { return 'パスした'; }
        var t = '宝石を取った ' + gemsInline(got);
        if (anyBack) { t += ' ／ 返した ' + gemsInline(back); }
        return t;
    }
    if (a === 'reserve') {
        var from = move.index === -1 ? 'Lv' + move.tier + 'の山札から1枚予約した（非公開）'
                                     : 'Lv' + move.tier + 'の ' + cardBrief(move.card) + ' を予約した';
        if (g.gold > 0) { from += ' ／ ゴールドを1個もらった'; }
        return from;
    }
    // 購入
    var paid = gemsInline(g);
    return cardBrief(move.card) + ' を購入した ／ 支払い ' + (paid || 'なし（無料）');
}

/* AIのおすすめ（これから打つ手）の説明 */
function describeSuggest(move, state) {
    var g = move.gems || {}, me = state.players[state.current_player_index], card, back = {}, i, c;
    for (i = 0; i < all_colours.length; i++) { c = all_colours[i]; if (g[c] < 0) { back[c] = -g[c]; } }
    var tail = gemsInline(back) ? ' ／ 戻す ' + gemsInline(back) : '';
    if (move.action === 'gems') {
        var got = {};
        for (i = 0; i < all_colours.length; i++) { c = all_colours[i]; if (g[c] > 0) { got[c] = g[c]; } }
        return gemsInline(got) || tail ? '宝石を取る ' + gemsInline(got) + tail : 'パス';
    }
    if (move.action === 'reserve') {
        if (move.index === -1) { return 'Lv' + move.tier + 'の山札から予約' + tail; }
        card = state.cards_in_market[move.tier][move.index];
        return 'Lv' + move.tier + 'の ' + cardBrief(card) + ' を予約' + tail;
    }
    card = move.action === 'buy_reserved' ? me.cards_in_hand[move.index] : state.cards_in_market[move.tier][move.index];
    return (move.action === 'buy_reserved' ? '予約した ' : 'Lv' + move.tier + 'の ') + cardBrief(card) + ' を購入';
}

/* AIの強さ */
var EASY_T = 0.09, HARD_T = 0.025;   // 手の甘さ（大きいほど甘い）
var LEVELS = [
    {id: 'easy', name: '初級', note: 'ときどき甘い手を打ちます（中級に約17%勝つ）'},
    {id: 'mid', name: '中級', note: 'これまでと同じAIです'},
    {id: 'hard', name: '上級', note: '新しいAI・先読みなし（中級に約87%勝つ）'},
    {id: 'max', name: '最強', note: '新しいAIが数手先まで読みます（中級に99%以上勝つ）'}
];
function load_level() {
    try { var v = localStorage.getItem('splendor_level'); if (LEVELS.some(function (l) { return l.id === v; })) { return v; } } catch (e) {}
    return 'mid';
}

/* ---------- 戦歴（このブラウザの中に保存） ----------
   1局 = {t:日時, lv:難易度, f:先手なら1, r:1勝ち/0負け/2引き分け, me:自分の点, ai:AIの点, n:ラウンド数, h:最善手を見た回数} */
var REC_KEY = 'splendor_records', REC_MAX = 2000;
function load_records() {
    try {
        var a = JSON.parse(localStorage.getItem(REC_KEY) || '[]');
        return Array.isArray(a) ? a.filter(function (x) { return x && LEVELS.some(function (l) { return l.id === x.lv; }); }) : [];
    } catch (e) { return []; }
}
function save_records(a) {
    try { localStorage.setItem(REC_KEY, JSON.stringify(a)); return true; } catch (e) { return false; }
}
function tally(list) {      // 古い順の対局リスト → 成績
    var s = {games: list.length, w: 0, l: 0, d: 0, streak: 0, best: 0, fw: 0, fn: 0, sw: 0, sn: 0};
    list.forEach(function (x) {
        if (x.r === 1) { s.w++; s.streak++; s.best = Math.max(s.best, s.streak); } else { s.streak = 0; if (x.r === 2) { s.d++; } else { s.l++; } }
        if (x.f) { s.fn++; if (x.r === 1) { s.fw++; } } else { s.sn++; if (x.r === 1) { s.sw++; } }
    });
    return s;
}
function pct(w, n) { return n ? Math.round(100 * w / n) + '%' : '―'; }

/* ---------- 対局の記録（振り返り用。最近の20局をこのブラウザに保存） ---------- */
var KIFU_KEY = 'splendor_kifu', KIFU_MAX = 20;
function load_kifu() {
    try { var a = JSON.parse(localStorage.getItem(KIFU_KEY) || '[]'); return Array.isArray(a) ? a.filter(function (x) { return x && x.plies && x.plies.length; }) : []; } catch (e) { return []; }
}
function save_kifu(game) {
    var a = load_kifu().concat([game]).slice(-KIFU_MAX);
    while (a.length) { try { localStorage.setItem(KIFU_KEY, JSON.stringify(a)); return; } catch (e) { a.shift(); } }   // 容量が足りなければ古い順に減らす
}
var ALL_CARDS = tier_1.concat(tier_2, tier_3), ALL_NOBLES = nobles.slice();

/* 振り返りの手の説明（軽い形の盤面 s と手 m から） */
function describePly(s, m) {
    var got = {}, back = {}, i, id;
    for (i = 0; i < 6; i++) { if (m.g[i] > 0) { got[all_colours[i]] = m.g[i]; } else if (m.g[i] < 0) { back[all_colours[i]] = -m.g[i]; } }
    var b = gemsInline(back), tail = b ? ' ／ 戻す ' + b : '';
    if (m.a === 0) { return '宝石を取る ' + (gemsInline(got) || '（増減なし）') + tail; }
    if (m.a === 4) { return 'パス'; }
    id = m.a === 2 ? s.p[s.cur].h[m.i] : m.i < 0 ? -1 : s.mk[m.t * 4 + m.i];
    var name = id >= 0 ? 'Lv' + ALL_CARDS[id].tier + 'の ' + cardBrief(ALL_CARDS[id]) : '';
    if (m.a === 3) { return (id >= 0 ? name : 'Lv' + (m.t + 1) + 'の山札から') + ' を予約'.slice(id >= 0 ? 0 : 2) + tail; }
    return (m.a === 2 ? '予約した ' : '') + (name || 'カード') + ' を購入';
}
/* 勝率の損 → 評価 */
function grade(loss) {
    return loss >= 0.2 ? {id: 'worst', mark: '??', name: '大悪手'} : loss >= 0.1 ? {id: 'bad', mark: '?', name: '悪手'} : loss >= 0.05 ? {id: 'dub', mark: '?!', name: '疑問手'} : null;
}

/* ---------- 部品 ---------- */
Vue.component('review-side', {      // 振り返りの盤面に出す、1人分の持ち物
    props: {p: Object, name: String, turn: Boolean, played: {type: Number, default: -1}, best: {type: Number, default: -1}},
    computed: {
        cols: function () { return all_colours; },
        hand: function () { return this.p.h.map(function (id) { return id >= 0 ? {card: ALL_CARDS[id]} : {card: ALL_CARDS[0], back: true, lv: -1 - id}; }); }
    },
    template: '<div class="rs" :class="{turn: turn}"><div class="rs-name"><b>{{ name }}</b><span>{{ p.score }}<small>点</small></span></div>' +
        '<div class="rs-res"><div v-for="(c, i) in cols" :key="c" :class="{zero: !p.g[i] && !(p.b[i] > 0)}"><gem-icon :colour="c" :size="20"></gem-icon><b>{{ p.g[i] }}</b><span v-if="i < 5" class="chip sq" :class="c">{{ p.b[i] }}</span></div></div>' +
        '<div class="rs-hand"><div class="rv-cell" v-for="(x, i) in hand" :key="i" :class="{played: i === played, best: i === best}"><span v-if="x.back" class="rs-back">Lv{{ x.lv }}<small>非公開</small></span><card-view v-else :card="x.card" :interactive="false"></card-view></div></div></div>'
});

Vue.component('review-view', {
    props: {game: Object},
    data: function () {
        return {pts: this.game.plies.map(function () { return null; }), cur: 0, done: false, ready: 0, only: true, picked: false, wide: window.innerWidth >= 900};
    },
    created: function () {
        var self = this, me = this.game.human, plies = this.game.plies;
        this.job = StrongAI.review(plies.map(function (x) { return {s: x.s, m: x.m}; }), this.wide ? 100 : 70, function (k, r) {
            var mine = plies[k].s.cur === me, conv = function (v) { return mine ? v : 1 - v; };
            var o = {win: conv(r.win), ready: r.ready, mine: mine};
            if (r.ready) {
                o.played = conv(r.played); o.loss = r.loss; o.hit = r.hit; o.g = grade(r.loss); o.best = r.best;
                o.best_html = describePly(plies[k].s, r.best);
                o.line = r.line.map(function (x) { return {who: x.s.cur === me ? 'あなた' : 'AI', html: describePly(x.s, x.m)}; });
                self.ready = k + 1;
            }
            self.$set(self.pts, k, Object.freeze(o));
        }, function () {
            self.done = true;
            if (!self.picked && self.turning >= 0) { self.cur = self.turning; }      // 解析が終わったら、一番損をした自分の手を開く
        });
        this.key = function (e) { if (e.key === 'ArrowLeft') { self.go(self.cur - 1); } else if (e.key === 'ArrowRight') { self.go(self.cur + 1); } else if (e.key === 'Escape') { self.$emit('close'); } };
        window.addEventListener('keydown', this.key);
    },
    beforeDestroy: function () { this.job.cancel(); window.removeEventListener('keydown', this.key); },
    computed: {
        n: function () { return this.game.plies.length; },
        W: function () { return this.wide ? 660 : 360; },
        H: function () { return this.wide ? 210 : 170; },
        final: function () { return this.game.r === 1 ? 1 : this.game.r === 0 ? 0 : 0.5; },
        line: function () {
            var self = this, a = [];
            this.pts.forEach(function (p, k) { if (p) { a.push([self.x(k), self.y(p.win)]); } });
            if (a.length === this.n) { a.push([this.x(this.n), this.y(this.final)]); }
            return a;
        },
        path: function () { return this.line.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(''); },
        area: function () { var l = this.line, m = this.y(0.5); return l.length ? this.path + 'L' + l[l.length - 1][0].toFixed(1) + ' ' + m + 'L' + l[0][0].toFixed(1) + ' ' + m + 'Z' : ''; },
        rounds: function () { var a = []; for (var r = 5; (r - 1) * 2 <= this.n; r += 5) { a.push({r: r, x: this.x((r - 1) * 2)}); } return a; },
        marks: function () { var self = this; return this.pts.map(function (p, k) { return p && p.g ? {k: k, x: self.x(k), y: self.y(p.win), g: p.g, mine: p.mine} : null; }).filter(Boolean); },
        turning: function () {
            var b = -1, self = this;
            this.pts.forEach(function (p, k) { if (p && p.g && p.mine && (b < 0 || p.loss > self.pts[b].loss)) { b = k; } });
            return b;
        },
        pt: function () { return this.pts[this.cur]; },
        ply: function () { return this.game.plies[this.cur]; },
        s: function () { return this.ply.v; },
        played_html: function () { return describePly(this.ply.s, this.ply.m); },
        market: function () {
            var s = this.s, m = this.ply.m, b = this.pt && this.pt.ready && !this.pt.hit ? this.pt.best : null, out = [];
            var on = function (q, t, i) { return !!q && (q.a === 1 || q.a === 3) && q.t === t && q.i === i; };
            for (var t = 2; t >= 0; t--) {
                var row = [];
                for (var i = 0; i < 4; i++) { var id = s.mk[t * 4 + i]; row.push({k: i, card: id >= 0 ? ALL_CARDS[id] : null, played: on(m, t, i), best: on(b, t, i)}); }
                out.push({t: t, deck: s.dn[t], played: on(m, t, -1), best: on(b, t, -1), cards: row});
            }
            return out;
        },
        hand_played: function () { var m = this.ply.m; return m.a === 2 ? m.i : -1; },
        hand_best: function () { var b = this.pt && this.pt.ready && !this.pt.hit ? this.pt.best : null; return b && b.a === 2 ? b.i : -1; },
        nobles: function () { return this.s.nob.map(function (i) { return ALL_NOBLES[i]; }); },
        my_bonus: function () { var o = {}, b = this.s.p[this.game.human].b; colours.forEach(function (c, i) { o[c] = b[i]; }); return o; },
        supply: function () { var s = this.s; return all_colours.map(function (c, i) { return {c: c, n: s.s[i]}; }); },
        list: function () {
            var self = this;
            return this.pts.map(function (p, k) { return {k: k, p: p, html: describePly(self.game.plies[k].s, self.game.plies[k].m)}; })
                .filter(function (x) { return x.p && x.p.ready && (!self.only || x.p.g); });
        },
        sums: function () {
            var self = this;
            return [true, false].map(function (mine) {
                var a = self.pts.filter(function (p) { return p && p.ready && p.mine === mine; }), cnt = function (id) { return a.filter(function (p) { return p.g && p.g.id === id; }).length; };
                var loss = a.reduce(function (t, p) { return t + p.loss; }, 0);
                return {name: mine ? 'あなた' : 'AI', bad: cnt('bad') + cnt('worst'), dub: cnt('dub'), hit: a.length ? Math.round(100 * a.filter(function (p) { return p.hit; }).length / a.length) : 0, avg: a.length ? (100 * loss / a.length).toFixed(1) : '0.0'};
            });
        }
    },
    methods: {
        x: function (k) { return 34 + (this.W - 46) * k / this.n; },
        y: function (v) { return 10 + (this.H - 32) * (1 - v); },
        pc: function (v) { return Math.round(v * 100) + '%'; },
        go: function (k) { this.picked = true; this.cur = Math.max(0, Math.min(this.n - 1, k)); },
        round_of: function (k) { return Math.floor(k / 2) + 1; },
        move: function (e) {
            if (e.type === 'pointermove' && !(e.buttons & 1) && e.pointerType !== 'mouse') { return; }
            if (e.type === 'pointermove' && e.pointerType === 'mouse' && !(e.buttons & 1)) { return; }
            var r = this.$refs.svg.getBoundingClientRect();
            this.go(Math.round(((e.clientX - r.left) / r.width * this.W - 34) / (this.W - 46) * this.n));
        }
    },
    template: '#review-tpl'
});
Vue.component('record-view', {
    props: {records: Array, saved: Boolean, kifu: Array},
    data: function () { return {tab: 'all', ask: false}; },
    computed: {
        rows: function () {
            var r = this.records;
            return LEVELS.map(function (l) { return {id: l.id, name: l.name, s: tally(r.filter(function (x) { return x.lv === l.id; }))}; })
                .concat([{id: 'all', name: '合計', s: tally(r)}]);
        },
        cur: function () { var t = this.tab; return this.rows.filter(function (r) { return r.id === t; })[0]; },
        recent: function () {
            var t = this.tab;
            return this.records.filter(function (x) { return t === 'all' || x.lv === t; }).slice(-30).reverse().map((x) => {
                var d = new Date(x.t), two = function (n) { return (n < 10 ? '0' : '') + n; };
                return {k: x.t, r: x.r, res: ['負', '勝', '分'][x.r], date: (d.getMonth() + 1) + '/' + d.getDate() + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()),
                        lv: LEVELS.filter(function (l) { return l.id === x.lv; })[0].name, seat: x.f ? '先手' : '後手', me: x.me, ai: x.ai, n: x.n, h: x.h, kifu: this.kifu.indexOf(x.t) >= 0};
            });
        }
    },
    methods: {
        pct: pct,
        clear: function () { if (!this.ask) { this.ask = true; return; } this.ask = false; this.$emit('clear'); }
    },
    template: '<div class="rec">' +
        '<table class="rec-table"><thead><tr><th scope="col">難易度</th><th scope="col">勝</th><th scope="col">負</th><th scope="col">分</th><th scope="col">勝率</th></tr></thead><tbody>' +
        '<tr v-for="r in rows" :key="r.id" :class="{on: tab === r.id, total: r.id === \'all\'}" @click="tab = r.id">' +
        '<th scope="row"><button type="button" :aria-pressed="String(tab === r.id)">{{ r.name }}</button></th><td>{{ r.s.w }}</td><td>{{ r.s.l }}</td><td>{{ r.s.d }}</td><td><b>{{ pct(r.s.w, r.s.games) }}</b></td></tr>' +
        '</tbody></table>' +
        '<div class="rec-sub"><div><small>先手の勝率</small><b>{{ pct(cur.s.fw, cur.s.fn) }}</b></div><div><small>後手の勝率</small><b>{{ pct(cur.s.sw, cur.s.sn) }}</b></div>' +
        '<div><small>今の連勝</small><b>{{ cur.s.streak }}</b></div><div><small>最多連勝</small><b>{{ cur.s.best }}</b></div></div>' +
        '<div class="rec-title">最近の対局（{{ cur.name }}）</div>' +
        '<ul class="rec-list" v-if="recent.length"><li v-for="g in recent" :key="g.k"><i :class="\'r\' + g.r">{{ g.res }}</i><b>{{ g.me }} - {{ g.ai }}</b>' +
        '<span>{{ g.lv }}・{{ g.seat }}・{{ g.n }}R<em v-if="g.h"> 最善手{{ g.h }}回</em></span><small>{{ g.date }}</small><button type="button" v-if="g.kifu" @click="$emit(\'review\', g.k)">振り返る</button></li></ul>' +
        '<p class="rec-empty" v-else>まだ記録がありません。最後まで対局すると、ここに残ります。</p>' +
        '<p class="rec-note">{{ saved ? \'記録はこのブラウザの中に保存されます。\' : \'このブラウザでは保存できないため、ページを閉じると消えます。\' }}' +
        '<button type="button" class="rec-clear" :class="{ask: ask}" v-if="records.length" @click="clear">{{ ask ? \'本当に全部消す\' : \'記録を消す\' }}</button></p>' +
        '</div>'
});
Vue.component('level-pick', {
    props: {value: String},
    computed: {
        levels: function () { return LEVELS; },
        note: function () { var v = this.value; return LEVELS.filter(function (l) { return l.id === v; })[0].note; }
    },
    template: '<div class="level"><div class="level-title">AIの強さ</div><div class="level-row" role="radiogroup" aria-label="AIの強さ">' +
        '<button type="button" v-for="l in levels" :key="l.id" class="level-btn" role="radio" :aria-checked="String(value === l.id)" :class="{on: value === l.id}" @click="$emit(\'input\', l.id)">{{ l.name }}</button>' +
        '</div><div class="level-note">{{ note }}</div></div>'
});
Vue.component('gem-icon', {
    props: {colour: String, size: {type: Number, default: 0}},
    computed: {
        svg: function () { return gemSvg(this.colour, '100%'); },
        style: function () {
            return this.size ? {width: this.size + 'px', height: this.size + 'px'} : {};
        }
    },
    template: '<span class="gi" :style="style" v-html="svg"></span>'
});

Vue.component('card-view', {
    props: {
        card: Object, selected: Boolean, affordable: Boolean,
        missing: {type: Number, default: 0},
        back: Boolean, interactive: {type: Boolean, default: true}
    },
    computed: {
        costs: function () {
            var out = [];
            for (var i = 0; i < colours.length; i++) {
                var c = colours[i];
                if (this.card.gems[c] > 0) { out.push({colour: c, n: this.card.gems[c]}); }
            }
            return out;
        },
        label: function () {
            if (this.back) { return '非公開の予約カード'; }
            var cost = this.costs.map(function (x) { return GEM_SHORT[x.colour] + x.n; }).join('、');
            return GEM_NAME[this.card.colour] + 'のカード、' + this.card.points + '点、コスト ' + cost;
        }
    },
    template: '' +
    '<button type="button" class="card" :class="back ? \'back\' : [card.colour, {selected: selected, affordable: affordable, still: !interactive}]" ' +
    '        @click="interactive && $emit(\'pick\')" :aria-label="label" :tabindex="interactive ? 0 : -1">' +
    '  <template v-if="back">' +
    '    <span class="back-mark">予約</span><span class="back-sub">非公開</span><span class="back-lv">Lv{{ card.tier }}</span>' +
    '  </template>' +
    '  <template v-else>' +
    '    <span class="c-mark"><gem-icon :colour="card.colour"></gem-icon></span>' +
    '    <span class="c-top">' +
    '      <span class="c-points" v-if="card.points > 0">{{ card.points }}</span>' +
    '      <span class="c-bonus"><gem-icon :colour="card.colour"></gem-icon></span>' +
    '    </span>' +
    '    <span class="c-costs"><span v-for="x in costs" :key="x.colour" class="chip" :class="x.colour">{{ x.n }}</span></span>' +
    '    <span class="c-flag ok" v-if="affordable">買える</span>' +
    '    <span class="c-flag need" v-else-if="missing > 0">あと{{ missing }}</span>' +
    '  </template>' +
    '</button>'
});

Vue.component('deck-view', {
    props: {tier: Number, count: Number, selected: Boolean},
    template: '' +
    '<button type="button" class="card deckcard" :class="{selected: selected, empty: count === 0}" :disabled="count === 0" ' +
    '        @click="$emit(\'pick\')" :aria-label="\'レベル\' + tier + \'の山札、残り\' + count + \'枚。タップして山札から予約\'">' +
    '  <span class="d-lv">Lv{{ tier }}</span>' +
    '  <span class="d-dots"><i v-for="n in tier" :key="n"></i></span>' +
    '  <span class="d-count">残り{{ count }}枚</span>' +
    '  <span class="d-hint">山札から予約</span>' +
    '</button>'
});

Vue.component('noble-tile', {
    props: {noble: Object, mine: Object},
    computed: {
        reqs: function () {
            var out = [];
            for (var i = 0; i < colours.length; i++) {
                var c = colours[i];
                if (this.noble.cards[c] > 0) {
                    out.push({colour: c, need: this.noble.cards[c],
                              have: Math.min(this.mine[c], this.noble.cards[c])});
                }
            }
            return out;
        }
    },
    template: '' +
    '<div class="noble">' +
    '  <span class="n-pts">{{ noble.points }}<small>点</small></span>' +
    '  <span class="n-req">' +
    '    <span v-for="r in reqs" :key="r.colour" class="chip sq" :class="[r.colour, {done: r.have >= r.need}]">' +
    '      <i>{{ r.have }}</i><em>/{{ r.need }}</em>' +
    '    </span>' +
    '  </span>' +
    '</div>'
});

Vue.component('res-strip', {
    props: {player: Object, is_me: Boolean, discarding: Boolean},
    computed: {
        total: function () { return this.player.total_num_gems(); },
        all_colours: function () { return all_colours; },
        colours: function () { return colours; }
    },
    methods: {
        name: function (c) { return GEM_NAME[c]; }
    },
    template: '' +
    '<div class="res" :class="{me: is_me}">' +
    '  <div class="res-label">宝石<em :class="{over: total > 10}">{{ total }}/10</em></div>' +
    '  <button type="button" v-for="c in all_colours" :key="\'g\' + c" class="res-gem" ' +
    '          :class="[c, {zero: player.gems[c] === 0, tap: discarding && is_me && player.gems[c] > 0}]" ' +
    '          :disabled="!(discarding && is_me && player.gems[c] > 0)" @click="$emit(\'gem\', c)" ' +
    '          :aria-label="name(c) + \'を\' + player.gems[c] + \'個持っている\'">' +
    '    <gem-icon :colour="c"></gem-icon><b>{{ player.gems[c] }}</b>' +
    '  </button>' +
    '  <div class="res-label">カード<em>{{ player.cards_played.length }}枚</em></div>' +
    '  <div v-for="c in colours" :key="\'b\' + c" class="res-bonus" :class="[c, {zero: player.card_colours[c] === 0}]" ' +
    '       :aria-label="name(c) + \'のボーナス \' + player.card_colours[c]">' +
    '    <b>{{ player.card_colours[c] }}</b>' +
    '  </div>' +
    '  <div class="res-note">ボーナス</div>' +
    '  <template v-if="is_me">' +
    '    <div class="res-label">使える数<em>合計</em></div>' +
    '    <div v-for="c in colours" :key="\'t\' + c" class="res-sum" :class="{zero: player.gems[c] + player.card_colours[c] === 0}">' +
    '      {{ player.gems[c] + player.card_colours[c] }}' +
    '    </div>' +
    '    <div class="res-note">+金{{ player.gems.gold }}</div>' +
    '  </template>' +
    '</div>'
});

Vue.component('player-panel', {
    props: {
        player: Object, is_me: Boolean, name: String, order_label: String,
        active: Boolean, discarding: Boolean,
        selected_hand: {type: Number, default: -1}, mine_for_afford: Object
    },
    computed: {
        pct: function () { return Math.min(100, Math.round(this.player.score / 15 * 100)); },
        slots: function () { return [0, 1, 2]; }
    },
    methods: {
        card_at: function (i) { return this.player.cards_in_hand[i]; },
        is_blind: function (card) {
            return !this.is_me && this.player.blind_reserved.indexOf(card) >= 0;
        },
        can_buy: function (card) {
            return !!this.mine_for_afford && this.mine_for_afford.can_afford(card)[0];
        },
        missing: function (card) {
            if (!this.mine_for_afford) { return 0; }
            var r = this.mine_for_afford.can_afford(card);
            return r[0] ? 0 : r[1];
        }
    },
    template: '' +
    '<section class="panel" :class="[is_me ? \'me\' : \'opp\', {active: active}]">' +
    '  <div class="p-head">' +
    '    <span class="avatar">{{ is_me ? \'あ\' : \'AI\' }}</span>' +
    '    <span class="p-name">{{ name }}<small>{{ order_label }}</small></span>' +
    '    <span class="noble-badge" v-if="player.nobles.length">貴族 {{ player.nobles.length }}人</span>' +
    '    <span class="p-score"><b>{{ player.score }}</b><small>/ 15点</small></span>' +
    '  </div>' +
    '  <div class="p-bar" role="img" :aria-label="\'得点 \' + player.score + \'点\'"><i :style="{width: pct + \'%\'}"></i></div>' +
    '  <div class="p-body">' +
    '  <res-strip :player="player" :is_me="is_me" :discarding="discarding" @gem="$emit(\'gem\', $event)"></res-strip>' +
    '  <div class="p-side">' +
    '  <div class="p-sub">予約したカード<em>{{ player.cards_in_hand.length }}/3</em></div>' +
    '  <div class="hand-grid" :class="{none: player.cards_in_hand.length === 0}">' +
    '    <template v-for="i in slots">' +
    '      <card-view v-if="card_at(i)" :key="\'h\' + i" :card="card_at(i)" :back="is_blind(card_at(i))" ' +
    '                 :interactive="is_me" :selected="is_me && selected_hand === i" ' +
    '                 :affordable="is_me && can_buy(card_at(i))" :missing="is_me ? missing(card_at(i)) : 0" ' +
    '                 @pick="$emit(\'hand_pick\', i)"></card-view>' +
    '      <div v-else :key="\'h\' + i" class="slot-empty">空き</div>' +
    '    </template>' +
    '  </div>' +
    '  <template v-if="player.nobles.length">' +
    '    <div class="p-sub p-nobles">来た貴族<em>{{ player.nobles.length }}人</em></div>' +
    '    <div class="nobles small p-nobles"><noble-tile v-for="(n, i) in player.nobles" :key="\'pn\' + i" :noble="n" :mine="player.card_colours"></noble-tile></div>' +
    '  </template>' +
    '  </div>' +
    '  </div>' +
    '</section>'
});

/* ---------- 本体 ---------- */
var app = new Vue({
    el: '#app',
    data: function () {
        return {
            state: new GameState(),
            started: false,
            human_index: 0,
            sel: null,                       // {type:'market'|'hand'|'deck', tier, index}
            gem_pick: {white: 0, blue: 0, green: 0, red: 0, black: 0},
            discarding: false,
            winner_index: null,
            ai_thinking: false,
            last_ai_html: '',
            show_menu: false,
            show_record: false,
            review: null,                    // 振り返り中の対局
            last_game: null,                 // 今終わった対局
            kifu_ids: load_kifu().map(function (x) { return x.t; }),
            records: load_records(), records_saved: true,
            hint_used: 0,
            level: load_level(),             // 次のゲームの強さ
            game_level: 'mid',               // 今のゲームの強さ
            hint: null, hint_busy: false,
            show_result: false,
            show_log: false
        };
    },
    watch: {
        level: function (v) { try { localStorage.setItem('splendor_level', v); } catch (e) {} }
    },
    computed: {
        level_tally: function () {                      // 結果画面に出す、今の難易度の通算
            var v = this.game_level, s = tally(this.records.filter(function (x) { return x.lv === v; }));
            return this.level_name + 'の通算 ' + s.w + '勝' + s.l + '敗' + (s.d ? s.d + '分' : '') + '（勝率' + pct(s.w, s.games) + '）' + (s.streak > 1 ? '・' + s.streak + '連勝中' : '');
        },
        level_name: function () { var v = this.game_level; return LEVELS.filter(function (l) { return l.id === v; })[0].name; },
        result_text: function () { return this.winner_index === -1 ? '引き分け' : this.winner_index === this.human_index ? 'あなたの勝ち！' : 'AIの勝ち'; },
        colours: function () { return colours; },
        all_colours: function () { return all_colours; },
        me: function () { return this.state.players[this.human_index]; },
        opp: function () { return this.state.players[1 - this.human_index]; },
        my_turn: function () {
            return this.started && this.winner_index === null && !this.ai_thinking &&
                this.state.current_player_index === this.human_index;
        },
        pick_total: function () {
            var t = 0;
            for (var i = 0; i < colours.length; i++) { t += this.gem_pick[colours[i]]; }
            return t;
        },
        avail_colours: function () {
            var n = 0;
            for (var i = 0; i < colours.length; i++) {
                if (this.state.supply_gems[colours[i]] > 0) { n += 1; }
            }
            return n;
        },
        can_confirm: function () {
            var kinds = 0;
            for (var i = 0; i < colours.length; i++) {
                if (this.gem_pick[colours[i]] > 0) { kinds += 1; }
            }
            if (this.pick_total === 2 && kinds === 1) { return true; }          // 同じ色を2個
            return kinds === this.pick_total && this.pick_total > 0 &&
                this.pick_total === Math.min(3, this.avail_colours);             // 違う色を3個
        },
        pick_hint: function () {
            var need = Math.min(3, this.avail_colours);
            if (this.pick_total === 1) {
                return '違う色をあと' + (need - 1) + '種類、または同じ色をもう1個';
            }
            if (this.pick_total === 2) {
                return '違う色をあと' + (need - 2) + '種類選んでください';
            }
            return '';
        },
        sel_card: function () {
            if (!this.sel) { return null; }
            if (this.sel.type === 'market') { return this.state.cards_in_market[this.sel.tier][this.sel.index]; }
            if (this.sel.type === 'hand') { return this.me.cards_in_hand[this.sel.index]; }
            return null;
        },
        sel_afford: function () {
            return this.sel_card ? this.me.can_afford(this.sel_card) : [false, 0];
        },
        sel_can_buy: function () { return !!this.sel_card && this.sel_afford[0]; },
        sel_can_reserve: function () {
            if (!this.sel || this.sel.type === 'hand') { return false; }
            return this.me.cards_in_hand.length < 3;
        },
        sel_title: function () {
            if (!this.sel) { return ''; }
            if (this.sel.type === 'deck') {
                return 'Lv' + this.sel.tier + 'の山札（残り' + this.state.cards_in_deck[this.sel.tier].length + '枚）';
            }
            var c = this.sel_card;
            if (!c) { return ''; }
            return 'Lv' + c.tier + ' ・ ' + c.points + '点 ・ ' + gemSvg(c.colour, 16) + ' ' + GEM_NAME[c.colour] + 'のボーナス';
        },
        sel_sub: function () {
            if (!this.sel) { return ''; }
            var parts = [];
            if (this.sel.type === 'deck') {
                parts.push('どのカードが来るかは見えません（相手にも非公開）');
            } else if (this.sel_afford[0]) {
                var cost = this.sel_afford[1], paid = {};
                for (var i = 0; i < all_colours.length; i++) { paid[all_colours[i]] = cost[all_colours[i]]; }
                var html = gemsInline(paid);
                parts.push('支払い：' + (html || 'なし（無料）'));
            } else {
                parts.push('宝石があと' + this.sel_afford[1] + '個足りません');
            }
            if (this.sel.type !== 'hand') {
                if (this.me.cards_in_hand.length >= 3) {
                    parts.push('予約は3枚までです');
                } else if (this.state.supply_gems.gold > 0) {
                    parts.push('予約するとゴールドを1個もらえます');
                } else {
                    parts.push('ゴールドは残っていません');
                }
            }
            return parts.join(' ／ ');
        },
        any_buy: function () {
            var t, i, cards;
            for (t = 1; t <= 3; t++) {
                cards = this.state.cards_in_market[t];
                for (i = 0; i < cards.length; i++) { if (this.me.can_afford(cards[i])[0]) { return true; } }
            }
            for (i = 0; i < this.me.cards_in_hand.length; i++) {
                if (this.me.can_afford(this.me.cards_in_hand[i])[0]) { return true; }
            }
            return false;
        },
        can_pass: function () {
            return this.my_turn && !this.discarding && this.avail_colours === 0 &&
                this.me.cards_in_hand.length >= 3 && !this.any_buy;
        },
        log_items: function () {
            var items = [];
            var moves = this.state.moves;
            for (var i = moves.length - 1; i >= 0; i--) {
                var mine = (i % 2) === this.human_index;
                items.push({i: i, round: Math.floor(i / 2) + 1, mine: mine,
                            who: mine ? 'あなた' : 'AI', html: describeMove(moves[i])});
            }
            return items;
        }
    },
    methods: {
        gem_label: function (c) { return GEM_NAME[c]; },
        gem_short: function (c) { return GEM_SHORT[c]; },

        /* --- ゲームの開始 --- */
        start_game: function (choice) {
            if (this.timer) { clearTimeout(this.timer); this.timer = null; }
            this.stop_think();
            this.game_level = this.level;
            this.review = null; this.last_game = null;
            this.plies = []; this.turn_start = null;
            this.hint_used = 0;
            var idx = choice === 'first' ? 0 : choice === 'second' ? 1 : (Math.random() < 0.5 ? 0 : 1);
            this.state = new GameState();
            this.human_index = idx;
            this.sel = null;
            this.clear_pick();
            this.discarding = false;
            this.winner_index = null;
            this.ai_thinking = false;
            this.last_ai_html = '';
            this.show_menu = false;
            this.show_result = false;
            this.show_log = false;
            this.started = true;
            window.scrollTo(0, 0);
            this.begin_turn();
        },

        /* --- 手番の進行 --- */
        note_turn: function (over) {                    // 1手ごとに、打つ前の盤面と打った手を控える
            var st = this.state, t = this.turn_start;
            if (t) {
                var g = st.players[t.cur].gems;
                this.plies.push({s: t.s, v: t.v, m: StrongAI.from_move(st.moves[st.moves.length - 1], all_colours.map(function (c, i) { return g[c] - t.g[i]; }))});
            }
            StrongAI.init();
            var cur = st.current_player_index, pl = st.players[cur];
            this.turn_start = over ? null : {cur: cur, g: all_colours.map(function (c) { return pl.gems[c]; }),
                s: StrongAI._.from_game(st, cur),                   // s: 打つ人から見えていた盤面（採点用）
                v: StrongAI._.from_game(st, this.human_index)};     // v: 自分から見えていた盤面（表示用）
        },
        begin_turn: function () {
            var w = this.state.has_winner();
            if (this.state.current_player_index === 0 && w !== null) {   // ラウンド終了時に判定
                var a = this.state.players[0], b = this.state.players[1];   // 点数もカード枚数も同じなら引き分け
                this.winner_index = a.score === b.score && a.cards_played.length === b.cards_played.length ? -1 : w;
                this.note_turn(true);
                this.show_result = true;
                this.ai_thinking = false;
                this.add_record();
                return;
            }
            this.note_turn(false);
            if (this.state.current_player_index !== this.human_index) {
                this.schedule_ai();
            }
        },
        end_turn: function () {
            this.sel = null;
            this.clear_pick();
            this.state.increment_player();
            this.begin_turn();
        },
        schedule_ai: function () {
            var self = this;
            this.ai_thinking = true;
            this.timer = setTimeout(function () { self.do_ai(); }, 700);
        },
        /* AIに渡す盤面。山札の並びと、あなたが山札から予約したカードは、
           まだ見えていないカードの中からランダムに入れ替える（AIも中身を知らない） */
        hidden_copy: function () {
            var c = this.state.copy(), you = c.players[this.human_index];
            for (var t = 1; t <= 3; t++) {
                var blind = you.blind_reserved.filter(function (x) { return x.tier === t; });
                var pool = shuffle(c.cards_in_deck[t].concat(blind));
                blind.map(function (x) { return [you.cards_in_hand.indexOf(x), you.blind_reserved.indexOf(x)]; }).forEach(function (at) {
                    var n = pool.pop();
                    you.cards_in_hand[at[0]] = n;
                    you.blind_reserved[at[1]] = n;
                });
                c.cards_in_deck[t] = pool;
            }
            return c;
        },
        do_ai: function () {
            this.timer = null;
            var self = this, move;
            try {
                if (this.game_level === 'max') {
                    this.thinker = StrongAI.think(this.state, {sims: 800, ms: 1800}, function (r) { self.thinker = null; self.ai_play(r[0].move); });
                    return;
                }
                move = this.game_level === 'mid' ? ai.make_move(this.hidden_copy()) : StrongAI.quick(this.state, this.game_level === 'easy' ? EASY_T : HARD_T);
            } catch (e) {                               // 万一AIが失敗しても止まらないように
                var moves = this.state.get_valid_moves();
                move = moves[Math.floor(Math.random() * moves.length)];
            }
            this.ai_play(move);
        },
        add_record: function () {                       // 決着したときに1回だけ呼ばれる
            var list = this.records_saved ? load_records() : this.records.slice();   // 別のタブで増えた分も残す
            list.push({t: Date.now(), lv: this.game_level, f: this.human_index === 0 ? 1 : 0,
                       r: this.winner_index === -1 ? 2 : this.winner_index === this.human_index ? 1 : 0,
                       me: this.me.score, ai: this.opp.score, n: this.state.round_number - 1, h: this.hint_used});
            list = list.slice(-REC_MAX);
            this.records_saved = save_records(list);
            this.records = list;
            var x = list[list.length - 1];
            this.last_game = Object.freeze({t: x.t, human: this.human_index, r: x.r, lv: this.level_name, me: x.me, ai: x.ai, plies: this.plies});
            save_kifu(this.last_game);
            this.kifu_ids = load_kifu().map(function (k) { return k.t; });
        },
        open_review: function (t) {                     // t なし: 今の対局 / t あり: 戦歴から
            var g = t ? load_kifu().filter(function (x) { return x.t === t; })[0] : this.last_game;
            if (g) { this.review = Object.freeze(g); }
        },
        open_record: function () {
            if (this.records_saved) { this.records = load_records(); }
            this.show_menu = false; this.show_record = true;
        },
        clear_records: function () {
            this.records = []; this.records_saved = save_records([]); this.kifu_ids = [];
            try { localStorage.removeItem(KIFU_KEY); } catch (e) {}
        },
        stop_think: function () {
            if (this.thinker) { this.thinker.cancel(); this.thinker = null; }
            this.hint = null; this.hint_busy = false;
        },
        ask_hint: function () {                         // 自分の番で、AIの考える最善手を見る
            if (!this.my_turn || this.hint_busy) { return; }
            var self = this, state = this.state;
            this.hint = null; this.hint_busy = true;
            this.thinker = StrongAI.think(state, {sims: 1600, ms: 3000}, function (r) {
                self.thinker = null; self.hint_busy = false; self.hint_used++;
                self.hint = r.filter(function (x) { return x.visits >= r[0].visits * 0.1; }).sort(function (a, b) { return b.win - a.win; }).slice(0, 3).map(function (x) {
                    return {html: describeSuggest(x.move, state), win: Math.round(x.win * 100)};
                });
            });
        },
        ai_play: function (move) {
            this.state.make_move(move);                 // 手番は make_move の中で進む
            this.last_ai_html = describeMove(move);
            this.ai_thinking = false;
            this.begin_turn();
        },

        /* --- 自分の行動 --- */
        after_my_move: function () {
            this.stop_think();
            this.sel = null;
            this.clear_pick();
            if (this.me.total_num_gems() > 10) {
                this.discarding = true;
            // スマホ：戻す宝石をすぐ選べるように、自分の欄まで動かす
            this.$nextTick(function () {
                var el = document.querySelector('.area-me');
                if (el && window.innerWidth < 900) { el.scrollIntoView({block: 'start'}); }
            });
            } else {
                this.discarding = false;
                this.end_turn();
            }
        },
        discard_gem: function (c) {
            if (!this.discarding || this.me.gems[c] <= 0) { return; }
            this.me.gems[c] -= 1;
            this.state.supply_gems[c] += 1;
            if (this.me.total_num_gems() <= 10) {
                this.discarding = false;
                this.end_turn();
            }
        },
        pass_turn: function () {
            this.stop_think();
            this.state.make_move({action: 'gems', gems: {}}, false);
            this.end_turn();
        },

        /* 宝石 */
        tap_supply: function (c) {
            if (!this.my_turn || this.discarding) { return; }
            this.sel = null;
            var sel = this.gem_pick, supply = this.state.supply_gems;
            var twos = false, total = this.pick_total;
            for (var i = 0; i < colours.length; i++) { if (sel[colours[i]] === 2) { twos = true; } }
            if (supply[c] <= 0 || twos) { return; }
            if (sel[c] === 0 && total < 3) { sel[c] = 1; }
            else if (sel[c] === 1 && total === 1 && supply[c] >= 4) { sel[c] = 2; }
            else if (sel[c] >= 1) { this.unpick(c); }       // 取れないときは1個戻す
        },
        unpick: function (c) { if (this.gem_pick[c] > 0) { this.gem_pick[c] -= 1; } },
        clear_pick: function () {
            for (var i = 0; i < colours.length; i++) { this.gem_pick[colours[i]] = 0; }
        },
        confirm_gems: function () {
            if (!this.can_confirm) { return; }
            var gems = {};
            for (var i = 0; i < colours.length; i++) {
                if (this.gem_pick[colours[i]] > 0) { gems[colours[i]] = this.gem_pick[colours[i]]; }
            }
            this.state.make_move({action: 'gems', gems: gems}, false);
            this.after_my_move();
        },

        /* カード */
        is_sel: function (type, tier, index) {
            var s = this.sel;
            if (!s || s.type !== type) { return false; }
            if (type === 'deck') { return s.tier === tier; }
            return s.tier === tier && s.index === index;
        },
        choose: function (s) {
            if (!this.my_turn || this.discarding) { return; }
            this.clear_pick();
            var same = this.sel && this.sel.type === s.type && this.sel.tier === s.tier && this.sel.index === s.index;
            this.sel = same ? null : s;
        },
        pick_market: function (tier, index) { this.choose({type: 'market', tier: tier, index: index}); },
        pick_deck: function (tier) { this.choose({type: 'deck', tier: tier, index: -1}); },
        pick_hand: function (index) { this.choose({type: 'hand', tier: 0, index: index}); },

        buy_selected: function () {
            if (!this.sel_can_buy) { return; }
            var s = this.sel, cost = this.sel_afford[1];
            var gems = {};
            for (var i = 0; i < all_colours.length; i++) { gems[all_colours[i]] = cost[all_colours[i]]; }
            if (s.type === 'hand') {
                this.state.make_move({action: 'buy_reserved', index: s.index, gems: gems}, false);
            } else {
                this.state.make_move({action: 'buy_available', tier: s.tier, index: s.index, gems: gems}, false);
            }
            this.after_my_move();
        },
        reserve_selected: function () {
            if (!this.sel_can_reserve) { return; }
            var s = this.sel;
            var gold = this.state.supply_gems.gold > 0 ? 1 : 0;
            this.state.make_move({action: 'reserve', tier: s.tier, index: s.type === 'deck' ? -1 : s.index,
                                  gems: {gold: gold}}, false);
            this.after_my_move();
        }
    }
});

// PC：画面の大きさに合わせて全体を拡大・縮小し、1画面に収める
(function () {
    function fitScreen() {
        var el = document.getElementById('app');
        if (!el) { return; }
        var h = window.innerHeight, w = window.innerWidth;
        if (w < 900 || h < 480) {
            el.style.zoom = '';
            document.documentElement.style.removeProperty('--appH');
            return;
        }
        // 高さ800×幅1400を基準に、どの画面でも同じ比率で表示する
        var z = Math.max(0.6, Math.min(1.8, h / 800, w / 1400));
        el.style.zoom = String(z);
        document.documentElement.style.setProperty('--appW', (w / z) + 'px');
        document.documentElement.style.setProperty('--appH', Math.min(h / z, 1e4) + 'px');
    }
    window.addEventListener('resize', fitScreen);
    fitScreen();
})();
