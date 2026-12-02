/* 加盟或自己開店評估：計算引擎（瀏覽器 window.FOOS，node 可 require）
   純函式、不碰 DOM。改了這支檔案跑 node tools/test_engine.mjs
   規則：
   - 要回本的錢＝一次性支出扣掉「保證金」（期滿可退）與「開店週轉金」（是手上的現金，不是花掉的錢）。
   - 每月淨現金＝營業額 ×（1 − 進貨成本率 − 抽成%）− 固定支出（租金、人事、水電雜支、老闆薪水、系統費、固定權利金／行銷費）。
     不扣折舊，算的是現金回本；老闆自己的薪水算成本，才看得出是不是只是「買一份工作」。
   - 起步期：前 N 個月營業額從起步比例線性爬到 100%。
   - 週轉金夠不夠：從開幕起累計營運淨現金的最低點，低於週轉金就是「第幾個月現金不夠」。
   - 合約期滿累計＝比較年限內累計淨現金 − 要回本的錢 ＋ 保證金退回（假設全額退回）。
   - 付給總部＝加盟金＋教育訓練費＋權利金＋行銷分攤＋系統費＋進貨價差（進貨成本 × 價差 ÷（100＋價差））。
   所有數字都是使用者輸入的假設，範例是虛構示意值。 */
(function(root){
'use strict';

function num(v, d){ if(v === '' || v == null) return d; v = Number(v); return isFinite(v) ? v : d; }
function clamp(v, lo, hi, d){ v = num(v, d); return Math.min(hi, Math.max(lo, v)); }

// 欄位定義：[key, 預設, 最小, 最大]
var FIELDS = [
  // 共同條件
  ['years', 5, 1, 10], ['rent', 60000, 0, 1e7], ['staff', 90000, 0, 1e8], ['util', 15000, 0, 1e7], ['ownerPay', 40000, 0, 1e7], ['stress', 80, 30, 100],
  // 加盟
  ['fFee', 300000, 0, 1e8], ['fDeposit', 100000, 0, 1e8], ['fTraining', 50000, 0, 1e8], ['fFitout', 900000, 0, 1e9], ['fStock', 80000, 0, 1e8], ['fCash', 200000, 0, 1e9],
  ['fRev', 450000, 0, 1e9], ['fCogs', 38, 0, 95], ['fMarkup', 10, 0, 200], ['fRoy', 3, 0, 1e7], ['fAd', 2, 0, 1e7], ['fSys', 3000, 0, 1e7],
  ['fRamp', 2, 0, 24], ['fRampStart', 80, 10, 100],
  // 自己開
  ['oBrand', 80000, 0, 1e8], ['oRnd', 60000, 0, 1e8], ['oFitout', 700000, 0, 1e9], ['oStock', 60000, 0, 1e8], ['oCash', 300000, 0, 1e9],
  ['oRev', 380000, 0, 1e9], ['oCogs', 33, 0, 95], ['oMkt', 15000, 0, 1e7], ['oSys', 1500, 0, 1e7],
  ['oRamp', 6, 0, 24], ['oRampStart', 50, 10, 100]
];
var MODES = {fRoyMode:['pct', 'fixed'], fAdMode:['pct', 'fixed']};
var BASE = {fRoyMode:'pct', fAdMode:'pct'};
FIELDS.forEach(function(f){ BASE[f[0]] = f[1]; });

// 把使用者輸入（可能是空字串、負數、亂打）整理成合法值
function normalize(x){
  x = x || {};
  var p = {};
  FIELDS.forEach(function(f){ p[f[0]] = clamp(x[f[0]], f[2], f[3], f[1]); });
  Object.keys(MODES).forEach(function(k){ p[k] = MODES[k].indexOf(x[k]) >= 0 ? x[k] : BASE[k]; });
  // 抽成用百分比時上限 50%
  if(p.fRoyMode === 'pct') p.fRoy = Math.min(p.fRoy, 50);
  if(p.fAdMode === 'pct') p.fAd = Math.min(p.fAd, 50);
  return p;
}

// 把一條路整理成共同格式
function paths(p){
  var common = p.rent + p.staff + p.util + p.ownerPay;
  var fr = {
    key:'fr', name:'加盟',
    once:[['加盟金', p.fFee], ['保證金（期滿可退）', p.fDeposit], ['教育訓練費', p.fTraining], ['裝潢與設備', p.fFitout], ['首批進貨', p.fStock], ['開店週轉金', p.fCash]],
    deposit:p.fDeposit, cash:p.fCash, rev:p.fRev,
    varRate:(p.fCogs + (p.fRoyMode === 'pct' ? p.fRoy : 0) + (p.fAdMode === 'pct' ? p.fAd : 0)) / 100,
    fixed:common + p.fSys + (p.fRoyMode === 'fixed' ? p.fRoy : 0) + (p.fAdMode === 'fixed' ? p.fAd : 0),
    ramp:p.fRamp, rampStart:p.fRampStart / 100
  };
  var own = {
    key:'own', name:'自己開',
    once:[['品牌設計與招牌', p.oBrand], ['研發試做與學技術', p.oRnd], ['裝潢與設備', p.oFitout], ['首批進貨', p.oStock], ['開店週轉金', p.oCash]],
    deposit:0, cash:p.oCash, rev:p.oRev,
    varRate:p.oCogs / 100,
    fixed:common + p.oSys + p.oMkt,
    ramp:p.oRamp, rampStart:p.oRampStart / 100
  };
  return [fr, own];
}

function revAt(path, m, factor){
  var r = path.rev * (factor == null ? 1 : factor);
  if(path.ramp > 0 && m <= path.ramp) r *= path.rampStart + (1 - path.rampStart) * (m - 1) / path.ramp;
  return r;
}

// 一條路的完整試算；factor＝營業額倍數（壓力測試用）
function runPath(path, months, factor){
  var startup = 0;
  path.once.forEach(function(o){ startup += o[1]; });
  var invest = startup - path.deposit - path.cash;
  var series = [], cum = -invest, op = 0, trough = 0, troughM = 0, payback = null, shortM = null;
  var LIMIT = Math.max(months, 240);
  for(var m = 1; m <= LIMIT; m++){
    var r = revAt(path, m, factor);
    var net = r * (1 - path.varRate) - path.fixed;
    cum += net; op += net;
    if(m <= months) series.push(cum);
    if(op < trough){ trough = op; troughM = m; }
    if(shortM === null && -op > path.cash) shortM = m;
    if(payback === null && cum >= 0) payback = m;
    if(m >= months && payback !== null) break;
  }
  var stableRev = path.rev * (factor == null ? 1 : factor);
  var stableNet = stableRev * (1 - path.varRate) - path.fixed;
  var be = path.varRate < 1 ? path.fixed / (1 - path.varRate) : Infinity;
  return {
    key:path.key, name:path.name, startup:startup, invest:invest,
    stableRev:stableRev, stableNet:stableNet, breakeven:be,
    payback:payback, series:series,
    endCum:series[series.length - 1] + path.deposit,
    trough:trough, troughM:troughM, shortage:Math.max(0, -trough - path.cash), shortM:shortM
  };
}

// 每月成本拆解（穩定營業額時）
function breakdown(p){
  var f = p.fRev, o = p.oRev;
  var common = [['租金', p.rent, p.rent], ['人事', p.staff, p.staff], ['水電雜支', p.util, p.util], ['老闆薪水', p.ownerPay, p.ownerPay]];
  var fCogs = f * p.fCogs / 100;
  var rows = [['進貨成本', fCogs, o * p.oCogs / 100]].concat(common).concat([
    ['權利金', p.fRoyMode === 'pct' ? f * p.fRoy / 100 : p.fRoy, 0],
    ['行銷費（加盟為總部分攤）', p.fAdMode === 'pct' ? f * p.fAd / 100 : p.fAd, p.oMkt],
    ['系統與 POS', p.fSys, p.oSys]
  ]);
  return rows.map(function(r){ return {name:r[0], fr:r[1], own:r[2]}; });
}

// 比較年限內付給總部的錢
function paidToHQ(p){
  var months = p.years * 12, pth = paths(p)[0], roy = 0, ad = 0, markup = 0, rev = 0;
  for(var m = 1; m <= months; m++){
    var r = revAt(pth, m);
    rev += r;
    roy += p.fRoyMode === 'pct' ? r * p.fRoy / 100 : p.fRoy;
    ad += p.fAdMode === 'pct' ? r * p.fAd / 100 : p.fAd;
    markup += r * p.fCogs / 100 * p.fMarkup / (100 + p.fMarkup);
  }
  var items = [['加盟金', p.fFee], ['教育訓練費', p.fTraining], ['權利金', roy], ['行銷分攤', ad], ['系統費', p.fSys * months], ['進貨價差（隱藏成本）', markup]];
  var total = 0; items.forEach(function(i){ total += i[1]; });
  return {items:items, total:total, markup:markup, rev:rev, share:rev > 0 ? total / rev : 0};
}

function calc(x){
  var p = normalize(x), months = p.years * 12, ps = paths(p);
  var fr = runPath(ps[0], months), own = runPath(ps[1], months);
  var sf = runPath(ps[0], months, p.stress / 100), so = runPath(ps[1], months, p.stress / 100);
  var hq = paidToHQ(p);
  return {p:p, months:months, fr:fr, own:own, stress:{fr:sf, own:so}, hq:hq, breakdown:breakdown(p), verdict:verdict(p, fr, own, sf, so, hq)};
}

function ym(m){ if(m == null) return '超過 20 年'; var y = Math.floor(m / 12), r = m % 12; return [y ? y + ' 年' : '', r || !y ? r + ' 個月' : ''].filter(Boolean).join(' '); }
function money(v){ return isFinite(v) ? (v < 0 ? '−' : '') + 'NT$ ' + Math.round(Math.abs(v)).toLocaleString('en-US') : '—'; }
function wan(v){ if(!isFinite(v)) return '—'; var a = Math.abs(v) / 10000; return (v < 0 ? '−' : '') + (a >= 100 ? Math.round(a).toLocaleString('en-US') : a.toFixed(1).replace(/\.0$/, '')) + ' 萬'; }

// 規則式結論：points 每點 {lv:'good'|'warn'|'bad'|'info', who:'fr'|'own'|'both', t:文字}
function verdict(p, fr, own, sf, so, hq){
  var pts = [], yrs = p.years + ' 年';
  var A = [fr, own];
  A.forEach(function(r){
    if(r.stableNet <= 0) pts.push({lv:'bad', who:r.key, t:r.name + '：營業額穩定後每月還是虧 ' + wan(-r.stableNet) + '，要到月營業額 ' + wan(r.breakeven) + ' 才打平。'});
    if(r.shortM !== null && r.shortage > 0) pts.push({lv:'bad', who:r.key, t:r.name + '：第 ' + r.shortM + ' 個月週轉金就不夠，最多缺 ' + wan(r.shortage) + '，要多準備現金或拉長起步期的預算。'});
    else if(r.trough < 0 && r.shortM === null) pts.push({lv:'good', who:r.key, t:r.name + '：起步期最多燒掉 ' + wan(-r.trough) + '，週轉金撐得住。'});
    if(r.payback !== null && r.payback > p.years * 12) pts.push({lv:'warn', who:r.key, t:r.name + '：回本要 ' + ym(r.payback) + '，比比較年限 ' + yrs + '還長。'});
    if(r.payback === null) pts.push({lv:'bad', who:r.key, t:r.name + '：20 年內都回不了本。'});
  });
  [sf, so].forEach(function(r){
    if(r.stableNet <= 0) pts.push({lv:'warn', who:r.key, t:r.name + '：營業額只有預估的 ' + p.stress + '% 時，每月會虧 ' + wan(-r.stableNet) + '（壓力測試）。'});
  });
  pts.push({lv:'info', who:'fr', t:'加盟 ' + yrs + '內付給總部約 ' + wan(hq.total) + '（約占營業額 ' + (hq.share * 100).toFixed(1) + '%），其中進貨價差約 ' + wan(hq.markup) + '，是合約上看不到、要自己去比價的。'});
  var diff = fr.endCum - own.endCum, scale = Math.max(Math.abs(fr.endCum), Math.abs(own.endCum), fr.invest, own.invest, 1);
  var winner;
  if(fr.endCum <= 0 && own.endCum <= 0) winner = 'none';
  else if(Math.abs(diff) < scale * 0.1) winner = 'tie';
  else winner = diff > 0 ? 'fr' : 'own';
  var head;
  if(winner === 'none') head = '在目前的假設下，兩條路 ' + yrs + '內都賺不回投入的錢。先回頭檢查營業額、租金和人事，不要急著簽約。';
  else if(winner === 'tie') head = yrs + '下來兩條路差距不到一成（加盟 ' + wan(fr.endCum) + '、自己開 ' + wan(own.endCum) + '），數字分不出高下，要看你比較在意「品牌和教學」還是「自主權和彈性」。';
  else head = yrs + '下來' + (winner === 'fr' ? '加盟' : '自己開') + '累計多賺約 ' + wan(Math.abs(diff)) + '（加盟 ' + wan(fr.endCum) + '、自己開 ' + wan(own.endCum) + '）。';
  if(fr.payback !== null && own.payback !== null && fr.payback !== own.payback)
    pts.push({lv:'info', who:fr.payback < own.payback ? 'fr' : 'own', t:(fr.payback < own.payback ? '加盟' : '自己開') + '回本比較快：加盟 ' + ym(fr.payback) + '、自己開 ' + ym(own.payback) + '。'});
  return {winner:winner, head:head, points:pts};
}

/* ---------- 加盟合約紅旗檢查 ----------
   第 1～4 項依公平交易委員會〈對於加盟業主經營行為案件之處理原則〉（107.8.1 修正發布）第三點、第四點整理；
   其餘是本工具自訂的檢查重點（一般常見爭議），不是法定要件。文字為自行改寫。
   每項：id, 分組, 狀況描述（打勾＝有這個狀況就是紅旗）, 嚴重度 red/yellow, 為什麼, 要問總部的問題, 依據 */
var FTC = '公平會加盟處理原則';
var FLAGS = [
  ['disclose', '簽約前資訊', '簽約（或付不退的訂金）前 10 天，總部沒有給書面資料說明：開店前費用、營運期間費用、商標與智財、協助與訓練、你商圈內的展店計畫、經營限制、契約終止條件', 'red', '這 7 類資訊是判斷值不值得加盟的基本資料，沒拿到就等於閉著眼睛簽。', '請在簽約前 10 天提供開店前與營運期間的費用明細、商標證明、訓練內容、商圈展店計畫、經營限制與解約條件的書面資料。', FTC + '第三點'],
  ['deposit1', '簽約前資訊', '還沒給完整資料，就要你先簽意向書、預約單並繳不退還的費用', 'red', '先收錢再給資料，你等於失去比較和反悔的機會。', '這筆預付款在什麼情況下可以全額退還？可以先看完整資料再付嗎？', FTC + '第三點'],
  ['review', '簽約前資訊', '契約審閱期不到 5 天，或要求當場簽約', 'red', '加盟契約條款多，時間太短沒辦法找人看。', '可以把契約帶回去給律師看至少 5 天嗎？', FTC + '第四點'],
  ['copy', '簽約前資訊', '簽約後 30 天內沒有拿到契約', 'yellow', '手上沒有契約，之後發生爭議沒有依據。', '簽約當天可以拿到雙方用印的契約正本嗎？', FTC + '第四點'],
  ['refund', '費用', '加盟金、保證金的退還條件沒寫清楚（何時退、會扣哪些費用）', 'yellow', '保證金常在解約時被大幅扣抵。', '保證金在什麼條件下全額退還？會扣抵哪些項目、多久內退？', '自訂檢查重點'],
  ['royalty', '費用', '權利金的計算基礎不明確（營業額含不含稅、外送平台和團購要不要算）', 'yellow', '基礎不同，每月要付的錢可能差很多。', '權利金用哪一個營業額計算？含稅嗎？外送與團購營業額怎麼算？', '自訂檢查重點'],
  ['supply', '費用', '規定向總部或指定廠商進貨，但沒有價格上限、調價通知或可自行採購的品項', 'yellow', '進貨價差是加盟最常見的隱藏成本。', '指定進貨的品項清單與價格表？調價前多久通知？哪些品項可以自己採購？', FTC + '第三點（經營限制）'],
  ['minimum', '費用', '有最低進貨量或業績要求，沒達到就罰款或解約', 'red', '生意不好時還要被罰，等於雪上加霜。', '最低進貨量或業績要求是多少？沒達到的處理方式？', '自訂檢查重點'],
  ['fitout', '費用', '裝潢、設備限定總部指定廠商施作，但不提供報價明細', 'yellow', '裝潢設備是開辦最大筆支出，沒有明細就無法比價。', '指定廠商的裝潢與設備報價明細？可以自己找廠商依規格施作嗎？', FTC + '第三點（經營限制）'],
  ['area', '商圈', '沒有寫明商圈保障範圍（多少公尺內不再開同品牌）', 'yellow', '旁邊再開一家，營業額可能直接被分走。', '商圈保障範圍是多少公尺？期間內總部或其他加盟店會不會在範圍內開店？', FTC + '第三點（商圈展店計畫）'],
  ['cannibal', '商圈', '總部保留在附近開直營店、副品牌或網路通路的權利', 'yellow', '總部自己的店也會搶你的客人。', '總部會不會在附近開直營店、副品牌，或用網路直接賣給同一群客人？', '自訂檢查重點'],
  ['unilateral', '經營', '總部可以單方面修改營運手冊、調漲費用，且修改後你就要遵守', 'red', '等於簽約後條件可以被隨時改掉。', '營運手冊或費用修改要經過什麼程序？加盟主可以不同意嗎？', '自訂檢查重點'],
  ['promise', '經營', '總部口頭或在文宣上保證獲利、保證幾個月回本', 'red', '沒有人能保證獲利；誇大的承諾常常是糾紛的開始。', '保證獲利的數字可以寫進契約嗎？計算依據是哪幾家店、多少期間？', '自訂檢查重點'],
  ['support', '經營', '開店前訓練、開店後輔導的內容與次數沒有寫清楚', 'yellow', '加盟費的價值就在教學與輔導，內容不清楚很難要求。', '訓練幾天、教哪些內容？開店後多久巡店一次、有問題找誰？', FTC + '第三點（協助與訓練）'],
  ['brand', '經營', '查不到總部的商標註冊（或商標不在總部名下），總部直營店很少、加盟店卻擴張很快', 'yellow', '商標沒註冊可能隨時被要求改招牌；只靠收加盟金成長的體系風險較高。', '品牌的商標註冊號碼與權利人？目前直營店與加盟店各幾家、近一年關了幾家？', FTC + '第三點（智財）'],
  ['penalty', '退出', '提前解約的違約金過高（例如數倍加盟金），或總部可以任意解約', 'red', '想停損時退不出來。', '提前解約要付多少違約金？總部在什麼情況下可以解約？', FTC + '第三點（終止解除）'],
  ['noncompete', '退出', '解約後的競業禁止期間很長、範圍很廣（例如全台多年不能做同業）', 'yellow', '退出後可能連原本會的手藝都不能用來謀生。', '競業禁止的期間、地區、業別範圍？有沒有補償？', '自訂檢查重點'],
  ['renew', '退出', '期滿續約要重新付加盟金，或續約條件沒寫', 'yellow', '續約費用會影響長期報酬。', '期滿續約的條件與費用？總部可以拒絕續約嗎？', '自訂檢查重點'],
  ['transfer', '退出', '店要頂讓或轉讓需要總部同意，且要收高額轉讓費', 'yellow', '想出場時賣不掉，或被大幅打折。', '轉讓給別人要哪些條件與費用？總部多久內回覆？', '自訂檢查重點']
].map(function(a){ return {id:a[0], group:a[1], q:a[2], lv:a[3], why:a[4], ask:a[5], basis:a[6]}; });
var FLAG_IDS = FLAGS.map(function(f){ return f.id; });

// answers: {id:'ok'|'flag'|'unk'}
function flagSummary(answers){
  answers = answers || {};
  var red = [], yellow = [], unk = [], okN = 0;
  FLAGS.forEach(function(f){
    var a = answers[f.id];
    if(a === 'flag') (f.lv === 'red' ? red : yellow).push(f);
    else if(a === 'ok') okN++;
    else unk.push(f);
  });
  var level, text;
  if(red.length){ level = 'red'; text = '有 ' + red.length + ' 個紅旗，建議先暫停簽約，把這些條款談清楚或找律師看過。'; }
  else if(yellow.length >= 3){ level = 'yellow'; text = '沒有紅旗，但有 ' + yellow.length + ' 個要注意的地方，簽約前請總部寫進契約。'; }
  else if(unk.length > FLAGS.length / 2){ level = 'unk'; text = '還有 ' + unk.length + ' 項不確定，資訊不夠判斷，先拿「問總部的問題」去問。'; }
  else { level = 'green'; text = (yellow.length ? '只有 ' + yellow.length + ' 個小提醒' : '目前沒有勾到紅旗') + (unk.length ? '，還有 ' + unk.length + ' 項不確定要問清楚' : '') + '。仍建議簽約前請專業人士看過契約。'; }
  return {red:red, yellow:yellow, unk:unk, ok:okN, level:level, text:text};
}

// 要帶去問總部的問題：紅旗、黃旗、不確定的都列
function askList(answers){
  var s = flagSummary(answers);
  return s.red.concat(s.yellow).concat(s.unk).map(function(f){ return f.ask; });
}

// AI 讀合約的回覆：只收認得的 id 與狀態，引用文字截短
function cleanAiFlags(arr){
  var out = {};
  (Array.isArray(arr) ? arr : []).forEach(function(x){
    if(!x || FLAG_IDS.indexOf(x.id) < 0) return;
    var st = x.status === 'flag' || x.status === 'ok' ? x.status : 'unk';
    out[x.id] = {status:st, quote:String(x.quote || '').slice(0, 200), note:String(x.note || '').slice(0, 200)};
  });
  return out;
}

// 虛構示意範例（數字不是任何真實品牌）
var PRESETS = [
  {id:'tea', name:'手搖飲（虛構示意）', v:{years:5, rent:55000, staff:110000, util:18000, ownerPay:40000, fFee:250000, fDeposit:100000, fTraining:30000, fFitout:850000, fStock:90000, fCash:200000, fRev:520000, fCogs:35, fMarkup:12, fRoyMode:'fixed', fRoy:8000, fAdMode:'pct', fAd:1, fSys:2500, fRamp:2, fRampStart:80, oBrand:120000, oRnd:80000, oFitout:650000, oStock:60000, oCash:300000, oRev:400000, oCogs:30, oMkt:20000, oSys:1500, oRamp:6, oRampStart:50}},
  {id:'brunch', name:'早午餐（虛構示意）', v:{years:5, rent:45000, staff:95000, util:15000, ownerPay:40000, fFee:200000, fDeposit:100000, fTraining:50000, fFitout:1000000, fStock:70000, fCash:250000, fRev:420000, fCogs:40, fMarkup:8, fRoyMode:'pct', fRoy:3, fAdMode:'pct', fAd:2, fSys:3000, fRamp:3, fRampStart:70, oBrand:80000, oRnd:60000, oFitout:750000, oStock:50000, oCash:300000, oRev:360000, oCogs:36, oMkt:12000, oSys:1500, oRamp:6, oRampStart:55}},
  {id:'bento', name:'便當外帶（虛構示意）', v:{years:5, rent:40000, staff:120000, util:20000, ownerPay:45000, fFee:150000, fDeposit:50000, fTraining:20000, fFitout:600000, fStock:60000, fCash:200000, fRev:480000, fCogs:45, fMarkup:6, fRoyMode:'fixed', fRoy:6000, fAdMode:'fixed', fAd:3000, fSys:2000, fRamp:2, fRampStart:75, oBrand:50000, oRnd:40000, oFitout:500000, oStock:50000, oCash:250000, oRev:440000, oCogs:42, oMkt:8000, oSys:1000, oRamp:4, oRampStart:60}}
];

var API = {FIELDS:FIELDS, BASE:BASE, normalize:normalize, calc:calc, runPath:runPath, paths:paths, revAt:revAt, paidToHQ:paidToHQ, breakdown:breakdown,
  FLAGS:FLAGS, flagSummary:flagSummary, askList:askList, cleanAiFlags:cleanAiFlags, PRESETS:PRESETS, money:money, wan:wan, ym:ym};
if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.FOOS = API;
})(this);
