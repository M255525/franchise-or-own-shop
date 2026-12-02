/* 加盟或自己開店評估：畫面
   範本產生的骨架：跑馬燈、⚙ 常用設定（收合式）、首訪警語、手冊／創作者／加入主畫面／訪客數、
   備份還原、大字、列印浮水印都已接好。功能寫在「主功能」區塊（mainHTML／refresh）。 */
(function(){
'use strict';
var D = window.FOOS, PFX = 'foos.';
function lsGet(k){ try{ return localStorage.getItem(PFX + k); }catch(e){ return null; } }
function lsSet(k, v){ try{ localStorage.setItem(PFX + k, v); }catch(e){} }
function lsDel(k){ try{ localStorage.removeItem(PFX + k); }catch(e){} }
function lsJson(k, d){ try{ var v = JSON.parse(lsGet(k)); return v == null ? d : v; }catch(e){ return d; } }
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]; }); }
function today(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

var COUNTER = 'https://visitor-badge.laobi.icu/badge?page_id=m255525.franchiseorownshop';
var standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
var TABS = [['calc', '🧮 兩條路試算'], ['flags', '🚩 合約紅旗'], ['report', '📋 結論報告'], ['about', '說明']];
var V = {tab:lsGet('tab') || 'calc'};
if(!TABS.some(function(t){ return t[0] === V.tab; })) V.tab = 'calc';

/* ---------- 資料 ---------- */
function defaults(){ return {input:Object.assign({}, D.BASE), flags:{}, ai:{}}; }
function fix(s){ s = s || {}; return {input:D.normalize(s.input), flags:s.flags && typeof s.flags === 'object' ? s.flags : {}, ai:s.ai && typeof s.ai === 'object' ? s.ai : {}}; }
function load(){ var s = lsJson('state', null); return s && s.input ? fix(s) : defaults(); }
var S = load();
function save(){ lsSet('state', JSON.stringify(S)); }
var CONTRACT = '';   // 貼上的合約條文只放記憶體，不存瀏覽器

/* ---------- 畫面 ---------- */
function render(){
  var licTop = '';
  var h ='<div class="print-head"><h1>加盟或自己開店評估</h1><div class="small">列印日期 ' + today() + '・數字依輸入的假設試算，不代表實際獲利</div></div>' +
    '<div class="awning" aria-hidden="true"></div>' +
    '<div class="bar"><h1><span class="seal" aria-hidden="true"><svg viewBox="0 0 40 40" width="30" height="30"><path d="M19 38V6" stroke="currentColor" stroke-width="3"/><path d="M19 9h14l4 4-4 4H19z" fill="#9EC3E6"/><path d="M19 19H7l-4 4 4 4h12z" fill="#F2A679"/></svg></span>加盟或自己開店評估<small>加盟還是自己開？把加盟金、權利金、保證金、進貨價差攤開，比較兩條路的開辦資金、每月損益與回本期，再逐條檢查加盟合約紅旗</small></h1>' +
    licTop + '<a class="ibtn noprint" href="manual.html">📖 操作手冊</a><button class="ibtn" data-act="print">🖨 列印報告</button><button class="ibtn" data-act="settings" aria-label="常用設定">⚙</button></div>' +
    '<p class="warn-line">本工具為試算與學習用途，數字依你輸入的假設計算，不代表實際獲利；合約檢查清單不是法律意見，簽約前請詢問律師或會計師，加盟揭露規定以公平交易委員會公告為準。<button data-act="warn">⚠ 使用警語</button></p>' +
    '<nav class="tabs" role="tablist">' + TABS.map(function(t){ return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (V.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</nav>' +
    TABS.map(function(t){ return '<section class="panel" data-p="' + t[0] + '" id="panel-' + t[0] + '"' + (V.tab === t[0] ? '' : ' hidden') + '></section>'; }).join('') +
    '<footer class="foot">👤 創作者 Mark Tsai（蔡豐全）・<a href="manual.html">📖 操作手冊</a>・<a href="#" data-act="warn">⚠ 使用警語</a>' + (standalone ? '' : '・<a href="#" data-act="install">📲 加入主畫面</a>') +
    '<br><img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle;margin-top:.4rem"></footer>';
  $('app').innerHTML = h;
  $('panel-calc').innerHTML = calcHTML();
  $('panel-about').innerHTML = aboutHTML();
  renderFlags();
  refresh();
}
function fld(k, label, unit, hint){
  return '<label class="fld">' + label + (unit ? '<span class="unit">' + unit + '</span>' : '') + '<input type="number" inputmode="decimal" data-f="' + k + '" value="' + esc(S.input[k]) + '">' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
}
function modeSel(k){
  return '<select data-f="' + k + '" aria-label="計算方式"><option value="pct"' + (S.input[k] === 'pct' ? ' selected' : '') + '>占營業額 %</option><option value="fixed"' + (S.input[k] === 'fixed' ? ' selected' : '') + '>每月固定（元）</option></select>';
}
function fldMode(k, mk, label, hint){
  return '<label class="fld">' + label + '<span class="pair"><input type="number" inputmode="decimal" data-f="' + k + '" value="' + esc(S.input[k]) + '">' + modeSel(mk) + '</span>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>';
}

// ── 分頁一：兩條路試算 ──
function calcHTML(){
  var h = '<div class="card presets"><b>先套一個範例：</b>' + D.PRESETS.map(function(p){ return '<button class="chip" data-preset="' + p.id + '">' + esc(p.name) + '</button>'; }).join('') +
    '<button class="chip ghost" data-act="reset">恢復預設值</button><p class="small">範例數字都是虛構示意，不是任何真實品牌；請換成總部給你的資料和你自己估的數字。</p></div>';
  h += '<div class="card"><h3>兩條路一樣的條件</h3><div class="row">' +
    fld('years', '比較年限', '年', '通常填加盟合約年限') + fld('rent', '店面租金', '元／月') + fld('staff', '人事費（含勞健保）', '元／月', '可用「雇主人事成本試算」算') +
    fld('util', '水電瓦斯與雜支', '元／月') + fld('ownerPay', '老闆自己的薪水', '元／月', '算成成本，才知道是不是只是買一份工作') + fld('stress', '壓力測試：營業額只剩', '%', '生意比預期差時還撐不撐得住') +
    '</div></div>';
  h += '<div class="duo">' +
    '<div class="card side fr"><div class="sign">🏢 加盟</div>' +
      '<h4>一次付清</h4><div class="row">' + fld('fFee', '加盟金', '元', '通常不退') + fld('fDeposit', '保證金', '元', '期滿可退，不算進回本') + fld('fTraining', '教育訓練費', '元') +
      fld('fFitout', '裝潢與設備', '元', '常限定總部廠商') + fld('fStock', '首批進貨', '元') + fld('fCash', '開店週轉金', '元', '手上的現金，不算進回本') + '</div>' +
      '<h4>每月營運</h4><div class="row">' + fld('fRev', '預估月營業額', '元', '請用保守數字') + fld('fCogs', '進貨成本率', '%', '向總部或指定廠商進貨') +
      fld('fMarkup', '總部進貨比市價貴', '%', '自己估；去市場比價') + fldMode('fRoy', 'fRoyMode', '權利金') + fldMode('fAd', 'fAdMode', '行銷分攤') + fld('fSys', '系統與 POS 月費', '元／月') + '</div>' +
      '<h4>起步期</h4><div class="row">' + fld('fRamp', '幾個月爬到預估', '個月', '品牌有知名度通常較短') + fld('fRampStart', '第一個月營業額', '%', '占預估營業額') + '</div></div>' +
    '<div class="card side own"><div class="sign">🛠 自己開</div>' +
      '<h4>一次付清</h4><div class="row">' + fld('oBrand', '品牌設計與招牌', '元') + fld('oRnd', '研發試做與學技術', '元') + fld('oFitout', '裝潢與設備', '元', '可自己比價') +
      fld('oStock', '首批進貨', '元') + fld('oCash', '開店週轉金', '元', '起步期較長，建議多準備') + '</div>' +
      '<h4>每月營運</h4><div class="row">' + fld('oRev', '預估月營業額', '元', '沒有品牌加持，通常較低') + fld('oCogs', '進貨成本率', '%', '自己找供應商') +
      fld('oMkt', '自己做行銷', '元／月') + fld('oSys', '系統與 POS 月費', '元／月') + '</div>' +
      '<h4>起步期</h4><div class="row">' + fld('oRamp', '幾個月爬到預估', '個月') + fld('oRampStart', '第一個月營業額', '%', '占預估營業額') + '</div></div>' +
    '</div>';
  h += '<div id="result"></div>';
  return h;
}

function kpiRows(r){
  var fr = r.fr, own = r.own;
  function better(a, b, lowGood){ if(!isFinite(a) || !isFinite(b) || a === b) return ['', '']; var aw = lowGood ? a < b : a > b; return aw ? [' win', ''] : ['', ' win']; }
  function pb(x){ return x === null ? 1e9 : x; }
  var rows = [
    ['開辦要準備的錢', D.money(fr.startup), D.money(own.startup), better(fr.startup, own.startup, true)],
    ['要回本的錢', D.money(fr.invest), D.money(own.invest), better(fr.invest, own.invest, true), '扣掉保證金與週轉金'],
    ['穩定後月營業額', D.money(fr.stableRev), D.money(own.stableRev), better(fr.stableRev, own.stableRev)],
    ['穩定後每月淨現金', D.money(fr.stableNet), D.money(own.stableNet), better(fr.stableNet, own.stableNet), '已扣老闆薪水'],
    ['損益兩平月營業額', D.money(fr.breakeven), D.money(own.breakeven), better(fr.breakeven, own.breakeven, true), '越低越安全'],
    ['回本時間', D.ym(fr.payback), D.ym(own.payback), better(pb(fr.payback), pb(own.payback), true)],
    ['起步期最多燒掉', D.money(-fr.trough), D.money(-own.trough), better(-fr.trough, -own.trough, true)],
    [r.p.years + ' 年累計淨現金', D.money(fr.endCum), D.money(own.endCum), better(fr.endCum, own.endCum), '已扣投入、加盟含保證金退回'],
    ['營業額剩 ' + r.p.stress + '% 時每月', D.money(r.stress.fr.stableNet), D.money(r.stress.own.stableNet), better(r.stress.fr.stableNet, r.stress.own.stableNet), '壓力測試']
  ];
  return '<table class="cmp"><thead><tr><th></th><th class="cf">🏢 加盟</th><th class="co">🛠 自己開</th></tr></thead><tbody>' +
    rows.map(function(x){ return '<tr><th>' + x[0] + (x[4] ? '<small>' + x[4] + '</small>' : '') + '</th><td class="num' + x[3][0] + (/^−/.test(x[1]) ? ' neg' : '') + '">' + x[1] + '</td><td class="num' + x[3][1] + (/^−/.test(x[2]) ? ' neg' : '') + '">' + x[2] + '</td></tr>'; }).join('') + '</tbody></table>';
}

// 累計淨現金曲線（SVG，程式自繪）
function chart(r){
  var W = 720, H = 270, L = 64, R = 14, T = 18, B = 34, n = r.months;
  var all = r.fr.series.concat(r.own.series, [0]);
  var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all); if(hi === lo) hi = lo + 1;
  var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  function x(m){ return L + (W - L - R) * (m - 1) / Math.max(1, n - 1); }
  function y(v){ return T + (H - T - B) * (hi - v) / (hi - lo); }
  function line(s){ return s.map(function(v, i){ return (i ? 'L' : 'M') + x(i + 1).toFixed(1) + ' ' + y(v).toFixed(1); }).join(''); }
  var g = '';
  for(var k = 0; k <= 4; k++){ var v = lo + (hi - lo) * k / 4; g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y(v) + 4).toFixed(1) + '" text-anchor="end" class="ax">' + D.wan(v) + '</text>'; }
  for(var yr = 1; yr <= r.p.years; yr++){ g += '<text x="' + x(yr * 12).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" class="ax">第 ' + yr + ' 年</text>'; }
  g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" class="zero"/><text x="' + (W - R) + '" y="' + (y(0) - 5).toFixed(1) + '" text-anchor="end" class="ax">回本線</text>';
  g += '<path d="' + line(r.fr.series) + '" class="lf"/><path d="' + line(r.own.series) + '" class="lo"/>';
  [['fr', r.fr], ['own', r.own]].forEach(function(a){ var p = a[1].payback; if(p !== null && p <= n) g += '<circle cx="' + x(p).toFixed(1) + '" cy="' + y(a[1].series[p - 1]).toFixed(1) + '" r="5.5" class="d' + a[0] + '"><title>' + a[1].name + '回本：' + D.ym(p) + '</title></circle>'; });
  return '<figure class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="兩條路的累計淨現金曲線，加盟' + D.ym(r.fr.payback) + '回本、自己開' + D.ym(r.own.payback) + '回本">' + g + '</svg>' +
    '<figcaption><span class="key kf"></span>加盟　<span class="key ko"></span>自己開　・ 從「要回本的錢」的負數開始累計，穿過回本線的那一點就是回本的月份</figcaption></figure>';
}

function breakdownHTML(r){
  var tf = 0, to = 0;
  var rows = r.breakdown.map(function(b){ tf += b.fr; to += b.own; return '<tr><th>' + b.name + '</th><td class="num">' + D.money(b.fr) + '</td><td class="num">' + D.money(b.own) + '</td></tr>'; }).join('');
  return '<table class="cmp sm"><thead><tr><th>每月支出（穩定後）</th><th class="cf">🏢 加盟</th><th class="co">🛠 自己開</th></tr></thead><tbody>' + rows +
    '<tr class="tot"><th>合計</th><td class="num">' + D.money(tf) + '</td><td class="num">' + D.money(to) + '</td></tr></tbody></table>';
}
function hqHTML(r){
  var max = Math.max.apply(null, r.hq.items.map(function(i){ return i[1]; }).concat([1]));
  return '<div class="hq"><h4>' + r.p.years + ' 年付給總部約 <b class="num">' + D.wan(r.hq.total) + '</b><small>占加盟營業額 ' + (r.hq.share * 100).toFixed(1) + '%</small></h4>' +
    r.hq.items.map(function(i){ return '<div class="hbar' + (/隱藏/.test(i[0]) ? ' hide-cost' : '') + '"><span>' + i[0] + '</span><i style="width:' + (i[1] / max * 100).toFixed(1) + '%"></i><b class="num">' + D.wan(i[1]) + '</b></div>'; }).join('') +
    '<p class="small">系統費假設付給總部；進貨價差＝進貨成本 ×「比市價貴 %」÷（100＋貴 %），是你自己估的數字。</p></div>';
}
var LV = {good:'✅', warn:'⚠️', bad:'⛔', info:'💡'};
function verdictHTML(r){
  var v = r.verdict;
  return '<div class="verdict w-' + v.winner + '"><div class="vt">' + {fr:'🏢 數字上加盟較有利', own:'🛠 數字上自己開較有利', tie:'⚖️ 兩條路差不多', none:'⛔ 兩條路都還不划算'}[v.winner] + '</div><p class="vh">' + esc(v.head) + '</p><ul>' +
    v.points.map(function(p){ return '<li class="lv-' + p.lv + '">' + LV[p.lv] + ' ' + esc(p.t) + '</li>'; }).join('') + '</ul><p class="small">結論只由規則算出，好壞取決於你填的假設；合約條款請到「🚩 合約紅旗」逐條檢查。</p></div>';
}

// 輸入時只更新結果、不重繪表單，焦點才不會跑掉
function refresh(){
  var r = D.calc(S.input);
  var el = $('result');
  if(el) el.innerHTML = '<div class="card">' + verdictHTML(r) + '</div><div class="card"><h3>兩條路對照</h3>' + kpiRows(r) + '</div>' +
    '<div class="card"><h3>累計淨現金：什麼時候回本？</h3>' + chart(r) + '</div>' +
    '<div class="card two"><div><h3>每月錢花在哪</h3>' + breakdownHTML(r) + '</div><div><h3>加盟的錢流向總部</h3>' + hqHTML(r) + '</div></div>';
  renderReport(r);
}

// ── 分頁二：合約紅旗 ──
function renderFlags(){
  var el = $('panel-flags'); if(!el) return;
  var sm = D.flagSummary(S.flags), groups = [];
  D.FLAGS.forEach(function(f){ if(groups.indexOf(f.group) < 0) groups.push(f.group); });
  var h = '<div class="card flagsum lvl-' + sm.level + '" id="flagSum"><div class="fs-n"><span class="r">🚩 ' + sm.red.length + '</span><span class="y">⚠ ' + sm.yellow.length + '</span><span class="u">❓ ' + sm.unk.length + '</span><span class="g">✅ ' + sm.ok + '</span></div><p>' + esc(sm.text) + '</p>' +
    '<p class="small">每一條寫的都是「有問題的狀況」，合約或總部真的這樣就按「🚩 有這狀況」。標「公平會加盟處理原則」的依公平交易委員會〈對於加盟業主經營行為案件之處理原則〉整理，標「自訂檢查重點」的是本工具整理的常見爭議，不是法定要件。</p></div>';
  groups.forEach(function(g){
    h += '<div class="card"><h3>' + g + '</h3>' + D.FLAGS.filter(function(f){ return f.group === g; }).map(function(f){
      var a = S.flags[f.id] || 'unk', ai = S.ai[f.id];
      return '<div class="flag st-' + a + '" data-id="' + f.id + '"><div class="fq"><span class="tag ' + f.lv + '">' + (f.lv === 'red' ? '紅旗' : '注意') + '</span>' + esc(f.q) + '</div>' +
        '<div class="fw small">為什麼：' + esc(f.why) + '<br>依據：' + esc(f.basis) + '</div>' +
        (ai ? '<div class="aiq small">🤖 AI 建議「' + {flag:'有這狀況', ok:'沒問題', unk:'不確定'}[ai.status] + '」' + (ai.quote ? '：引用條文「' + esc(ai.quote) + '」' : '') + (ai.note ? '（' + esc(ai.note) + '）' : '') + '　<b>請自己對照合約確認</b></div>' : '') +
        '<div class="fb" role="group" aria-label="檢查結果">' + [['ok', '✅ 沒問題'], ['flag', '🚩 有這狀況'], ['unk', '❓ 不確定']].map(function(o){ return '<button data-flag="' + f.id + '" data-v="' + o[0] + '" aria-pressed="' + (a === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
    }).join('') + '</div>';
  });
  var asks = D.askList(S.flags);
  h += '<div class="card"><h3>📝 帶去問總部的問題（' + asks.length + '）</h3>' + (asks.length ? '<ol class="asks">' + asks.map(function(q){ return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' : '<p class="small">全部都確認沒問題了。</p>') +
    '<div class="btns"><button class="btn" data-act="copyAsks">📋 複製問題清單</button><button class="btn alt" data-act="flagReset">全部改回不確定</button></div></div>';
  h += '<div class="card"><h3>🤖 請 AI 幫忙讀合約（選用）</h3><p class="small">把合約條文貼在下面，AI 會對照上面 ' + D.FLAGS.length + ' 條找出可能的狀況並引用條文。<b>AI 只給建議，不會替你打勾</b>；貼上的合約只放在這個畫面，不存瀏覽器，用自己的金鑰時會直接傳給你選的 AI 服務。</p>' +
    '<label class="fld">合約條文<textarea id="contract" rows="6" placeholder="貼上加盟契約或總部給的資料">' + esc(CONTRACT) + '</textarea></label>' +
    '<div class="btns"><button class="btn" data-act="aiFlags">✨ 請 AI 讀合約</button><button class="btn alt" data-act="aiFlagsCopy">📋 複製提示詞</button><button class="btn alt" data-act="aiPasteOpen">貼回 AI 回覆</button>' + (Object.keys(S.ai).length ? '<button class="btn alt" data-act="aiFlagsClear">清除 AI 建議</button>' : '') + '</div><div id="aiFlagOut" class="small" style="white-space:pre-wrap;margin-top:.5rem"></div></div>';
  el.innerHTML = h;
}

// ── 分頁三：結論報告（列印只印這頁） ──
function renderReport(r){
  var el = $('panel-report'); if(!el) return;
  var keep = $('aiOut') ? $('aiOut').textContent : '';
  var sm = D.flagSummary(S.flags), asks = D.askList(S.flags);
  el.innerHTML = '<div class="card">' + verdictHTML(r) + '</div><div class="card"><h3>兩條路對照</h3>' + kpiRows(r) + '</div><div class="card"><h3>累計淨現金</h3>' + chart(r) + '</div>' +
    '<div class="card two"><div><h3>每月支出</h3>' + breakdownHTML(r) + '</div><div><h3>付給總部</h3>' + hqHTML(r) + '</div></div>' +
    '<div class="card"><h3>合約紅旗檢查</h3><p><b>🚩 紅旗 ' + sm.red.length + '・⚠ 注意 ' + sm.yellow.length + '・❓ 不確定 ' + sm.unk.length + '・✅ 沒問題 ' + sm.ok + '</b>　' + esc(sm.text) + '</p>' +
      (sm.red.length + sm.yellow.length ? '<ul>' + sm.red.concat(sm.yellow).map(function(f){ return '<li>' + (f.lv === 'red' ? '🚩 ' : '⚠ ') + esc(f.q) + '</li>'; }).join('') + '</ul>' : '') +
      (asks.length ? '<h4>要問總部的問題</h4><ol class="asks">' + asks.map(function(q){ return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' : '') + '</div>' +
    '<div class="card noprint"><h3>🤖 請 AI 用白話解說這份比較</h3><p class="small">AI 只解說規則算出來的結果，不改數字。回覆由 AI 產生，可能有錯，請自行查證。沒有金鑰也可以複製提示詞，貼到任何 AI。</p>' +
      '<div class="btns"><button class="btn" data-act="aiExplain">✨ 請 AI 解說</button><button class="btn alt" data-act="aiCopy">📋 複製提示詞</button><button class="btn alt" data-act="copyMd">📄 複製報告（Markdown）</button><button class="btn alt" data-act="print">🖨 列印／存 PDF</button></div><div id="aiOut" class="small" style="white-space:pre-wrap;margin-top:.5rem"></div></div>' +
    '<p class="small src">加盟揭露與審閱期規定：公平交易委員會〈對於加盟業主經營行為案件之處理原則〉（107.8.1 修正發布，2026-12 查證）。試算數字依使用者輸入的假設計算，不代表實際獲利；本報告不是法律或財務意見。</p>';
  if(keep) $('aiOut').textContent = keep;
}

// 報告的純文字版與 AI 提示詞共用的事實
function factsText(){
  var r = D.calc(S.input), p = r.p, sm = D.flagSummary(S.flags);
  var L = ['比較年限 ' + p.years + ' 年；共同條件：租金 ' + D.money(p.rent) + '／月、人事 ' + D.money(p.staff) + '／月、水電雜支 ' + D.money(p.util) + '／月、老闆薪水 ' + D.money(p.ownerPay) + '／月'];
  [['加盟', r.fr, r.stress.fr], ['自己開', r.own, r.stress.own]].forEach(function(a){
    var x = a[1];
    L.push('【' + a[0] + '】開辦要準備 ' + D.money(x.startup) + '、要回本的錢 ' + D.money(x.invest) + '、穩定月營業額 ' + D.money(x.stableRev) + '、每月淨現金 ' + D.money(x.stableNet) + '、損益兩平月營業額 ' + D.money(x.breakeven) + '、回本 ' + D.ym(x.payback) + '、' + p.years + ' 年累計 ' + D.money(x.endCum) + '、營業額剩 ' + p.stress + '% 時每月 ' + D.money(a[2].stableNet));
  });
  L.push('加盟 ' + p.years + ' 年付給總部約 ' + D.money(r.hq.total) + '（其中進貨價差約 ' + D.money(r.hq.markup) + '）');
  L.push('規則結論：' + r.verdict.head);
  r.verdict.points.forEach(function(x){ L.push('- ' + x.t); });
  L.push('合約紅旗：紅旗 ' + sm.red.length + '、注意 ' + sm.yellow.length + '、不確定 ' + sm.unk.length + (sm.red.length + sm.yellow.length ? '（' + sm.red.concat(sm.yellow).map(function(f){ return f.q; }).join('；') + '）' : ''));
  return L.join('\n');
}
function aiPrompt(){
  return '你是陪創業者做決定的顧問。請用親切的繁體中文（台灣用語），在 300 字內向想開店的人解說下面這份「加盟或自己開店」比較：哪條路數字較好、最大的風險在哪、簽約前還要確認什麼。\n' +
    '規則：不要更改或重新計算任何數字；不要提到或推薦任何真實的加盟品牌，也不要模仿真實人物或品牌的語氣；不要保證獲利；不確定的地方標示【請查證】；最後提醒這不是法律或財務意見。\n\n' + factsText();
}
function aiFlagsPrompt(){
  return '你是協助創業者閱讀加盟契約的助手（不是律師）。請閱讀下方合約條文，逐一對照下列檢查項目，判斷合約中是否出現該狀況。\n' +
    '只回傳 JSON：{"flags":[{"id":"項目id","status":"flag 或 ok 或 unk","quote":"引用合約原文（50 字內，找不到留空）","note":"一句話說明"}]}\n' +
    'status：flag＝合約有這個狀況；ok＝合約明確寫了、沒有這個問題；unk＝合約沒寫或看不出來。沒有原文依據就用 unk，不要猜。不要評論任何真實品牌，不要模仿真實人物的語氣。\n\n檢查項目：\n' +
    D.FLAGS.map(function(f){ return f.id + '：' + f.q; }).join('\n') + '\n\n合約條文：\n' + (CONTRACT.trim() || '（請在這裡貼上合約條文）');
}
function applyAiFlags(txt){
  var j = TOOL_AI.parseJson(txt), c = D.cleanAiFlags(j && j.flags);
  var n = Object.keys(c).length; if(!n) throw new Error('AI 回覆裡沒有認得的檢查項目');
  S.ai = c; save(); renderFlags(); renderReport(D.calc(S.input));
  var o = $('aiFlagOut'); if(o) o.textContent = '已把 AI 建議放在 ' + n + ' 條檢查項目下方，請逐條對照合約後自己按結果。';
}
function mdReport(){
  var asks = D.askList(S.flags);
  return '# 加盟或自己開店評估（' + today() + '）\n\n' + factsText().split('\n').map(function(l){ return /^- /.test(l) ? l : '\n' + l; }).join('\n') +
    '\n\n## 要問總部的問題\n' + (asks.length ? asks.map(function(q, i){ return (i + 1) + '. ' + q; }).join('\n') : '（全部確認沒問題）') +
    '\n\n> 試算依輸入的假設計算，不代表實際獲利；紅旗檢查不是法律意見。加盟揭露規定依公平交易委員會〈對於加盟業主經營行為案件之處理原則〉。\n';
}
function copyText(text, msg){
  function fb(){ var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); toast(msg); }catch(e){ toast('複製失敗，請手動選取'); } ta.remove(); }
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ toast(msg); }, fb); else fb();
}
function aboutHTML(){
  return '<div class="card"><h3>這是什麼</h3><p>想開店時，常卡在「要加盟，還是自己開？」這個工具把兩條路的錢攤在同一張表上：開辦要準備多少、每月賺多少、多久回本、付給總部多少（包括合約上看不到的進貨價差），再看起步期現金夠不夠、生意變差時撐不撐得住。</p>' +
    '<p>算完數字，到「🚩 合約紅旗」逐條檢查加盟合約，最後在「📋 結論報告」列印或複製，帶去和總部、家人或顧問討論。</p>' +
    '<h4>怎麼算</h4><ul><li>要回本的錢＝一次性支出，扣掉期滿可退的保證金與開店週轉金。</li><li>每月淨現金＝營業額扣掉進貨、抽成、租金、人事、水電雜支、系統費與<b>老闆自己的薪水</b>；不扣折舊，算的是現金。</li><li>起步期營業額從「第一個月 %」逐月爬到 100%。</li><li>累計營運現金的最低點比週轉金還深，就提醒「第幾個月現金不夠」。</li></ul>' +
    '<h4>資料來源</h4><p class="small">加盟資訊揭露（簽約前 10 日提供 7 類資訊）、契約審閱期（至少 5 日）與簽約後 30 日內交付契約：公平交易委員會〈對於加盟業主經營行為案件之處理原則〉，107 年 8 月 1 日修正發布（2026-12 查證）。其餘紅旗項目為本工具自訂的檢查重點，範例數字全部虛構示意。</p>' +
    '<p class="small">本工具與任何加盟品牌或總部無關，也不推薦任何品牌。詳細步驟請看 <a href="manual.html">📖 操作手冊</a>。</p></div>';
}

/* ---------- 彈窗、警語、設定 ---------- */
function openModal(h){ $('modalBox').innerHTML = h; $('modal').classList.add('show'); $('modalBox').scrollTop = 0; var f = $('modalBox').querySelector('button,a,input'); if(f) f.focus(); }
function closeModal(){ $('modal').classList.remove('show'); }
var toastT;
function toast(m){ var o = document.querySelector('.toast'); if(o) o.remove(); var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function(){ t.remove(); }, 3000); }
// 使用警語：頁面上看得到（warn-line、頁尾、⚙），首次造訪自動跳出一次
var WARN_HTML = '<h2>⚠ 使用警語</h2><ul>' +
  '<li>本工具為試算與學習用途，數字依你輸入的假設計算，不代表實際獲利；合約檢查清單不是法律意見，簽約前請詢問律師或會計師，加盟揭露規定以公平交易委員會公告為準。</li>' +
  '<li>資料只存在這台裝置的瀏覽器，不會上傳；換裝置前請先在 ⚙ 下載備份檔。</li>' +
  '<li>試算結論只由本工具的規則算出，好壞取決於你填的假設；請用保守的營業額，並向總部要書面資料核對每一個數字。</li>' +
  '<li>合約紅旗中標「公平會加盟處理原則」的，依公平交易委員會〈對於加盟業主經營行為案件之處理原則〉（107.8.1 修正發布）整理；其餘是自訂的檢查重點，不是法定要件；規定以公平會最新公告為準。</li>' +
  '<li>範例數字全部虛構示意，不代表任何真實品牌；本工具與任何加盟品牌或總部無關，也不推薦品牌。</li>' +
  '<li>AI 功能（選用）用你自己的金鑰，貼上的合約條文會直接傳給你選的 AI 服務；AI 只給建議，不替你判斷，也不改數字。</li></ul>';
function showWarn(){ openModal(WARN_HTML + '<div class="vstack"><button class="btn" data-act="close">我知道了</button></div>'); }
function sec(id, title, val, body){ return '<details class="set-sec" data-sec="' + id + '"><summary><span class="sst">' + title + '</span><span class="ssv">' + esc(val) + '</span></summary><div class="set-body">' + body + '</div></details>'; }
function openSettings(){
  var xl = lsGet('fsize') === 'xl';
  openModal('<div class="bar"><h2 style="flex:1 1 0">⚙ 常用設定</h2><button class="ibtn" data-act="foldall">全部展開／收合</button></div>' +
    sec('data', '資料', '只存在這台裝置', '<p class="small">換電腦或手機前先下載備份檔，再到新裝置還原。</p><div class="vstack"><button class="btn" data-act="backup">下載備份檔</button><button class="btn alt" data-act="restore">從備份檔還原</button><button class="btn red" data-act="wipe">清除全部資料</button></div><input type="file" id="restoreFile" accept=".json,application/json" hidden>') +
    sec('ai', '🤖 AI 設定', window.TOOL_AI ? TOOL_AI.status() : '', window.TOOL_AI ? TOOL_AI.settingsHTML() : '') +
    sec('view', '顯示', xl ? '大字' : '標準字', '<div class="vstack"><button class="btn' + (xl ? ' alt' : '') + '" data-fontsize="m">標準字</button><button class="btn' + (xl ? '' : ' alt') + '" data-fontsize="xl">大字</button></div>') +
    sec('about', '關於本工具', '', '<p>👤 創作者 Mark Tsai（蔡豐全）<br><a href="manual.html#creator">創作者資料與聯絡方式</a></p><div class="vstack"><a class="btn alt" href="manual.html">📖 操作手冊</a><button class="btn alt" data-act="warn">⚠ 使用警語</button>' +
      (standalone ? '' : '<button class="btn alt" data-act="install">📲 加入主畫面</button>') + '</div><p class="small" style="margin-top:.5rem">訪客數 <img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle"></p>') +
    '<div class="vstack"><button class="btn" data-act="close">關閉</button></div>');
  var open = lsJson('fold', []);
  document.querySelectorAll('.set-sec').forEach(function(d){ d.open = open.indexOf(d.dataset.sec) >= 0; d.addEventListener('toggle', saveFold); });
  $('restoreFile').addEventListener('change', restoreFile);
  if(window.TOOL_AI) TOOL_AI.bind(function(){ openSettings(); var d = document.querySelector('.set-sec[data-sec="ai"]'); if(d) d.open = true; });
}
function saveFold(){ var o = []; document.querySelectorAll('.set-sec').forEach(function(d){ if(d.open) o.push(d.dataset.sec); }); lsSet('fold', JSON.stringify(o)); }
function applyView(){ document.documentElement.dataset.fsize = lsGet('fsize') === 'xl' ? 'xl' : 'm'; }

/* ---------- 檔案 ---------- */
function download(name, text, type){ var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function restoreFile(ev){
  var f = ev.target.files[0]; if(!f) return;
  var rd = new FileReader();
  rd.onload = function(){
    try{ var j = JSON.parse(rd.result); if(j.app !== 'franchise-or-own-shop' || !j.state || !j.state.input) throw 0; S = fix(j.state); save(); closeModal(); render(); toast('已還原備份'); }
    catch(e){ toast('這不是加盟或自己開店評估的備份檔'); }
  };
  rd.readAsText(f);
}

/* ---------- 事件 ---------- */
var ACT = {
  settings:openSettings, close:closeModal, warn:showWarn, print:function(){ window.print(); },
  foldall:function(){ var d = document.querySelectorAll('.set-sec'), any = Array.prototype.some.call(d, function(x){ return !x.open; }); d.forEach(function(x){ x.open = any; }); saveFold(); },
  reset:function(){ S = defaults(); save(); render(); toast('已恢復預設值'); },
  aiCopy:function(){ copyText(aiPrompt(), '已複製提示詞，可以貼到任何 AI'); },
  copyMd:function(){ copyText(mdReport(), '已複製報告（Markdown）'); },
  copyAsks:function(){ var a = D.askList(S.flags); copyText(a.length ? a.map(function(q, i){ return (i + 1) + '. ' + q; }).join('\n') : '（全部確認沒問題）', '已複製問題清單'); },
  flagReset:function(){ S.flags = {}; save(); renderFlags(); renderReport(D.calc(S.input)); toast('已全部改回不確定'); },
  aiFlagsCopy:function(){ copyText(aiFlagsPrompt(), '已複製提示詞，貼到任何 AI 後把回覆貼回來'); },
  aiFlagsClear:function(){ S.ai = {}; save(); renderFlags(); renderReport(D.calc(S.input)); toast('已清除 AI 建議'); },
  aiPasteOpen:function(){ openModal('<h2>貼回 AI 回覆</h2><p class="small">把 AI 回的 JSON 整段貼進來。</p><label class="fld">AI 回覆<textarea id="aiPaste" rows="8"></textarea></label><div class="vstack"><button class="btn" data-act="aiPasteApply">套用</button><button class="btn alt" data-act="close">取消</button></div><p class="small" id="aiPasteMsg"></p>'); },
  aiPasteApply:function(){ try{ applyAiFlags($('aiPaste').value); closeModal(); toast('已套用 AI 建議'); }catch(e){ $('aiPasteMsg').textContent = '❌ ' + e.message; } },
  aiFlags:function(){
    var out = $('aiFlagOut');
    if(!CONTRACT.trim()){ out.textContent = '請先貼上合約條文。'; return; }
    if(!window.TOOL_AI || !TOOL_AI.ready()){ out.textContent = '還沒有設定 AI 金鑰：到 ⚙ 常用設定 →「🤖 AI 設定」填入，或按「📋 複製提示詞」貼到任何 AI，再按「貼回 AI 回覆」。'; return; }
    out.textContent = 'AI 讀合約中…';
    TOOL_AI.callLLM(aiFlagsPrompt(), null, true, function(m){ out.textContent = m; }).then(function(t){ try{ applyAiFlags(t); }catch(e){ $('aiFlagOut').textContent = '❌ ' + e.message; } }, function(e){ out.textContent = '❌ ' + e.message; });
  },
  aiExplain:function(){
    var out = $('aiOut');
    if(!window.TOOL_AI || !TOOL_AI.ready()){ out.textContent = '還沒有設定 AI 金鑰：到 ⚙ 常用設定 →「🤖 AI 設定」填入，或按「📋 複製提示詞」貼到任何 AI。'; return; }
    out.textContent = 'AI 思考中…';
    TOOL_AI.callLLM(aiPrompt(), null, false, function(m){ out.textContent = m; }).then(function(t){ out.textContent = t; }, function(e){ out.textContent = '❌ ' + e.message; });
  },
  backup:function(){ download('加盟或自己開店評估備份-' + today() + '.json', JSON.stringify({app:'franchise-or-own-shop', v:1, saved:new Date().toISOString(), state:S}, null, 1), 'application/json'); },
  restore:function(){ $('restoreFile').click(); },
  wipe:function(){ openModal('<h2>清除全部資料？</h2><p>這台裝置上的資料都會刪掉，無法復原。建議先下載備份檔。</p><div class="vstack"><button class="btn red" data-act="wipeYes">確定清除</button><button class="btn alt" data-act="close">取消</button></div>'); },
  wipeYes:function(){ lsDel('state'); S = defaults(); CONTRACT = ''; closeModal(); render(); toast('已清除'); },
  install:function(){
    var m = ios ? '請按 Safari 下方的「分享」圖示，選「加入主畫面」。' : '請按瀏覽器網址列右側的安裝圖示，或右上角選單的「安裝應用程式／加到主畫面」。';
    if(window._dp){ window._dp.prompt(); window._dp.userChoice.then(function(){ window._dp = null; }); }
    else openModal('<h2>📲 加入主畫面</h2><p>' + m + '</p><div class="vstack"><button class="btn" data-act="close">知道了</button></div>');
  }
};
document.addEventListener('click', function(ev){
  var el = ev.target.closest('[data-act],[data-tab],[data-fontsize],[data-flag],[data-preset]');
  if(!el){ if(ev.target.id === 'modal') closeModal(); return; }
  var ds = el.dataset;
  if(ds.act){ if(el.tagName === 'A') ev.preventDefault(); if(ACT[ds.act]) ACT[ds.act](); return; }
  if(ds.tab){ V.tab = ds.tab; lsSet('tab', V.tab); document.querySelectorAll('.tabs button').forEach(function(b){ b.setAttribute('aria-selected', b.dataset.tab === V.tab); }); document.querySelectorAll('.panel').forEach(function(s){ s.hidden = s.dataset.p !== V.tab; }); return; }
  if(ds.fontsize){ lsSet('fsize', ds.fontsize); applyView(); openSettings(); return; }
  if(ds.flag){ S.flags[ds.flag] = ds.v; save(); var y = window.scrollY; renderFlags(); renderReport(D.calc(S.input)); window.scrollTo(0, y); return; }
  if(ds.preset){ var pr = D.PRESETS.filter(function(x){ return x.id === ds.preset; })[0]; if(pr){ S.input = D.normalize(pr.v); save(); $('panel-calc').innerHTML = calcHTML(); refresh(); toast('已套用範例：' + pr.name); } return; }
});
document.addEventListener('input', function(ev){
  var t = ev.target, ds = t.dataset;
  if(t.id === 'contract'){ CONTRACT = t.value; return; }
  if(ds.f){ S.input[ds.f] = t.type === 'number' ? (t.value === '' ? '' : Number(t.value)) : t.value; save(); refresh(); }
});
// 離開欄位時把空白或超出範圍的數字整理回合法值（只有真的被修正才動，避免吃掉使用者的下一次點擊）
document.addEventListener('change', function(ev){
  var t = ev.target;
  if(t.dataset.f && t.type === 'number'){ var k = t.dataset.f, n = D.normalize(S.input); if(S.input[k] !== n[k]){ S.input[k] = n[k]; t.value = n[k]; save(); refresh(); } }
});
document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && $('modal').classList.contains('show')) closeModal(); });

/* ---------- 跑馬燈（工作區共用公告，不可關） ---------- */
function initMarquee(){
  var URL_ = "https://script.google.com/macros/s/AKfycbwKX0DNNbY8y4nf90BFTHtxgfqJcHHcZasRrgycl4QAe52_hkjMWSkYk4xOsqU-JPCROw/exec";
  var REFRESH = 20 * 60 * 1000, bar = $('marqueeBar'), track = $('marqueeTrack'), lastKey = null;
  function appendText(c, text){ var re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, li = 0, m; while((m = re.exec(text))){ if(m.index > li) c.appendChild(document.createTextNode(text.slice(li, m.index))); var a = document.createElement('a'); a.href = m[2]; a.textContent = m[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.color = 'inherit'; a.style.textDecoration = 'underline'; c.appendChild(a); li = re.lastIndex; } if(li < text.length) c.appendChild(document.createTextNode(text.slice(li))); }
  function renderM(items){
    if(!items || !items.length) return;
    var k = JSON.stringify(items); if(k === lastKey) return; lastKey = k; track.innerHTML = '';
    var fr = document.createDocumentFragment();
    function pass(){ items.forEach(function(it, i){ if(i > 0) fr.appendChild(document.createTextNode('　★　')); appendText(fr, String(it)); }); }
    pass(); fr.appendChild(document.createTextNode('　★　')); pass(); track.appendChild(fr);
    bar.classList.add('show'); document.body.classList.add('has-marquee');
    track.style.animationDuration = Math.max(track.scrollWidth / 2 / 60, 12) + 's';
  }
  function fetchM(){ fetch(URL_, {method:'POST', body:JSON.stringify({serial:''})}).then(function(r){ return r.json(); }).then(function(d){ if(d && Array.isArray(d.marquee) && d.marquee.length){ lsSet('marquee', JSON.stringify(d.marquee)); renderM(d.marquee); } }).catch(function(){}); }
  renderM(lsJson('marquee', [])); fetchM(); setInterval(fetchM, REFRESH);
}

/* ---------- 啟動 ---------- */
window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); window._dp = e; });
if('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('service-worker.js').catch(function(){});
(function(){ if(!window.TOOL_WATERMARK) return; var w = document.createElement('div'); w.id = 'pdfWatermark'; w.setAttribute('aria-hidden', 'true'); w.innerHTML = '<img alt="" src="' + window.TOOL_WATERMARK + '">'; document.body.appendChild(w); })();
applyView(); render(); initMarquee();
if(!lsGet('warnSeen')){ lsSet('warnSeen', '1'); showWarn(); }
// 測試掛鉤
window._tool = {render:render, get S(){ return S; }, get V(){ return V; }};
})();
