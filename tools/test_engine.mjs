// node tools/test_engine.mjs
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../data.js');
let n = 0, bad = 0;
const near = (a, b, e = 1e-6) => a === b || Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
function eq(name, got, want){ n++; const ok = typeof want === 'number' ? near(got, want) : JSON.stringify(got) === JSON.stringify(want); if(!ok){ bad++; console.log('✗', name, '\n  得到', got, '\n  應為', want); } }
function ok(name, cond, extra){ n++; if(!cond){ bad++; console.log('✗', name, extra === undefined ? '' : extra); } }

// ── 手算：預設值 ──
let r = M.calc({});
// 加盟：變動率 38%+3%+2%=43%；固定 60000+90000+15000+40000+3000=208000
eq('加盟穩定月淨', r.fr.stableNet, 450000 * 0.57 - 208000);          // 48500
eq('加盟損益兩平', r.fr.breakeven, 208000 / 0.57);
eq('加盟開辦資金', r.fr.startup, 300000 + 100000 + 50000 + 900000 + 80000 + 200000);
eq('加盟要回本的錢（扣保證金、週轉金）', r.fr.invest, 1330000);
eq('加盟第 1 個月（起步 80%）', r.fr.series[0], -1330000 + 450000 * 0.8 * 0.57 - 208000);
eq('加盟第 2 個月（起步 90%）', r.fr.series[1] - r.fr.series[0], 450000 * 0.9 * 0.57 - 208000);
eq('加盟第 3 個月起 100%', r.fr.series[2] - r.fr.series[1], 48500);
// 自己開：變動 33%；固定 205000+1500+15000=221500
eq('自己開穩定月淨', r.own.stableNet, 380000 * 0.67 - 221500);       // 33100
eq('自己開要回本的錢', r.own.invest, 80000 + 60000 + 700000 + 60000);
eq('期滿累計含保證金退回', r.fr.endCum, r.fr.series[59] + 100000);
eq('自己開期滿累計', r.own.endCum, r.own.series[59]);
eq('比較 5 年＝60 個月', r.fr.series.length, 60);
// 回本：逐月手算
{ let c = -1330000, m = 0; const f = [0.8, 0.9]; while(c < 0){ m++; c += 450000 * (m <= 2 ? f[m - 1] : 1) * 0.57 - 208000; } eq('加盟回本月數', r.fr.payback, m); }
// 付給總部：60 個月營業額 = 450000×(0.8+0.9+58)
{ const rev = 450000 * (0.8 + 0.9 + 58); eq('總部營業額基礎', r.hq.rev, rev);
  eq('權利金 3%', r.hq.items[2][1], rev * 0.03);
  eq('進貨價差 38%×10/110', r.hq.markup, rev * 0.38 * 10 / 110);
  eq('付總部合計', r.hq.total, 300000 + 50000 + rev * 0.05 + 3000 * 60 + rev * 0.38 * 10 / 110); }

// 固定權利金
r = M.calc({fRoyMode:'fixed', fRoy:8000, fAdMode:'fixed', fAd:2000});
eq('固定權利金進固定成本', r.fr.stableNet, 450000 * 0.62 - (208000 + 10000));
eq('付總部權利金固定', r.hq.items[2][1], 8000 * 60);

// 週轉金不夠
r = M.calc({oRev:300000, oRamp:6, oRampStart:30, oCash:50000});
ok('週轉金不夠會抓到月份', r.own.shortM !== null && r.own.shortage > 0, r.own);
ok('結論有「週轉金就不夠」', r.verdict.points.some(p => p.who === 'own' && p.lv === 'bad' && p.t.includes('週轉金就不夠')));

// 兩條路都賺不到
r = M.calc({fRev:100000, oRev:100000});
eq('兩條路都虧 → none', r.verdict.winner, 'none');
eq('回不了本', r.fr.payback, null);
eq('ym(null)', M.ym(null), '超過 20 年');
eq('ym(30)', M.ym(30), '2 年 6 個月');
eq('ym(24)', M.ym(24), '2 年');
eq('ym(5)', M.ym(5), '5 個月');

// 壓力測試
r = M.calc({stress:80});
eq('壓力測試營業額 80%', r.stress.fr.stableRev, 360000);

// 正規化
let p = M.normalize({years:'', fCogs:150, fRoyMode:'xx', fRoy:90, rent:-5});
eq('空白年限用預設', p.years, 5);
eq('進貨率上限 95', p.fCogs, 95);
eq('模式亂打回預設', p.fRoyMode, 'pct');
eq('百分比權利金上限 50', p.fRoy, 50);
eq('負租金變 0', p.rent, 0);

// 紅旗
eq('紅旗 19 項', M.FLAGS.length, 19);
ok('id 不重複', new Set(M.FLAGS.map(f => f.id)).size === M.FLAGS.length);
let s = M.flagSummary({});
eq('全不確定 → unk', s.level, 'unk');
const allOk = Object.fromEntries(M.FLAGS.map(f => [f.id, 'ok']));
eq('全沒問題 → green', M.flagSummary(allOk).level, 'green');
eq('勾一個紅旗 → red', M.flagSummary({...allOk, review:'flag'}).level, 'red');
eq('三個黃旗 → yellow', M.flagSummary({...allOk, refund:'flag', royalty:'flag', area:'flag'}).level, 'yellow');
eq('問題清單＝紅黃不確定', M.askList({...allOk, review:'flag', area:'flag'}).length, 2);
let c = M.cleanAiFlags([{id:'review', status:'flag', quote:'x'.repeat(500)}, {id:'hack', status:'flag'}, {id:'area', status:'maybe'}, null]);
eq('AI 只收認得的 id', Object.keys(c).sort(), ['area', 'review']);
eq('AI 狀態亂寫變 unk', c.area.status, 'unk');
eq('AI 引用截 200 字', c.review.quote.length, 200);
eq('AI 回傳非陣列', M.cleanAiFlags('oops'), {});

// 範例
M.PRESETS.forEach(pr => { const y = M.calc(pr.v); ok('範例 ' + pr.name + ' 算得出', isFinite(y.fr.endCum) && isFinite(y.own.endCum)); const nv = M.normalize(pr.v); ok('範例 ' + pr.name + ' 欄位都合法', Object.keys(pr.v).every(k => nv[k] === pr.v[k]), Object.keys(pr.v).filter(k => nv[k] !== pr.v[k])); });

// 亂數
for(let i = 0; i < 2000; i++){
  const x = {};
  M.FIELDS.forEach(f => { x[f[0]] = Math.random() < 0.05 ? '' : Math.random() * f[3] * (Math.random() < 0.5 ? 1e-3 : 1e-5) * (Math.random() < 0.1 ? -1 : 1); });
  x.years = Math.ceil(Math.random() * 10); x.fCogs = Math.random() * 100; x.oCogs = Math.random() * 100;
  x.fRoyMode = Math.random() < 0.5 ? 'pct' : 'fixed'; x.fAdMode = Math.random() < 0.5 ? 'pct' : 'fixed';
  const y = M.calc(x);
  ok('亂數 #' + i + ' 數值有限', [y.fr.endCum, y.own.endCum, y.hq.total, y.fr.stableNet, y.own.stableNet].every(isFinite), x);
  ok('亂數 #' + i + ' 序列長度', y.fr.series.length === y.p.years * 12 && y.own.series.length === y.p.years * 12);
  ok('亂數 #' + i + ' 回本月數合理', (y.fr.payback === null || y.fr.payback >= 1) && (y.own.payback === null || y.own.payback >= 1));
  ok('亂數 #' + i + ' 結論', ['fr', 'own', 'tie', 'none'].includes(y.verdict.winner) && y.verdict.head.length > 0);
}

console.log((bad ? '✗ ' : '✓ ') + (n - bad) + '/' + n + ' 通過');
process.exit(bad ? 1 : 0);
