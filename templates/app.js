const DATA = JSON.parse(document.getElementById('data').textContent);
/* 日本新字体 → 台灣繁體 折疊表：搜尋時把兩邊都正規化，讓「沖繩」也能找到「沖縄」。
   來源 OpenCC JPShinjitaiCharacters（jp2t）。純搜尋用，不影響顯示。 */
const JP2T = (() => {
  const P =
    '万萬与與両兩並竝乗乘乱亂亀龜予豫争爭亘亙亜亞仏佛仮假会會伝傳体體余餘併倂価價倹儉偽僞児兒党黨円圓写寫凜凛処處剣劍剤劑剰剩励勵労勞効效勅敕勧勸勲勳区區医醫単單即卽厳嚴参參双雙収收叙敍台臺号號唖啞営營嘱囑噛嚙団團囲圍図圖国國圏圈圧壓堕墮塁壘塩鹽増增壊壞壌壤壮壯声聲壱壹売賣変變奥奧奨奬嬢孃学學宝寶実實寛寬寝寢対對寿壽専專将將尭堯尽盡届屆属屬岳嶽峡峽巌巖巣巢巻卷帯帶帰歸庁廳広廣廃廢弁辨弐貳弥彌弯彎弾彈当當径徑従從徳德徴徵応應恋戀恒恆恵惠悩惱悪惡惨慘慎愼懐懷戦戰戯戲戻戾払拂抜拔択擇担擔拝拜拠據拡擴挙擧挟挾挿插捜搜掲揭掻搔揺搖摂攝撃擊撹攪数數斉齊斎齋断斷旧舊昼晝晃晄晩晚暁曉暦曆曽曾条條来來枢樞栄榮桜櫻桝枡桟棧桧檜検檢楼樓楽樂概槪様樣槙槇権權横橫欠缺欧歐歓歡歩步歯齒歳歲歴歷残殘殴毆殻殼毎每気氣沢澤沪濾浄淨浅淺浜濱涙淚渇渴済濟渉涉渋澁渓溪温溫湾灣湿濕満滿滝瀧滞滯潜潛瀬瀨灯燈炉爐点點為爲焼燒犠犧状狀独獨狭狹猟獵献獻獣獸瓶甁画畫畳疊痩瘦痴癡発發盗盜県縣真眞研硏砕碎礼禮祢禰祷禱禄祿禅禪秘祕称稱稲稻穂穗穏穩穣穰窃竊竜龍粋粹粛肅糸絲経經絵繪継繼続續総總緑綠緒緖縁緣縄繩縦縱繊纖繍繡缶罐翻飜聴聽胆膽脚腳脱脫脳腦臓臟艶艷芦蘆芸藝茎莖萌萠蒋蔣蔵藏薫薰薬藥虚虛虫蟲蚕蠶蛍螢蛮蠻蝋蠟衛衞装裝褒襃覇霸覚覺覧覽観觀触觸訳譯証證誉譽説說読讀謡謠譲讓豊豐賛贊践踐転轉軽輕辞辭辺邊逓遞遅遲遥遙郎郞郷鄕酔醉醤醬醸釀釈釋鉄鐵鉱鑛銭錢鋳鑄錬鍊録錄鎮鎭関關閲閱闘鬥陥陷険險随隨隠隱雑雜霊靈静靜頴穎頼賴顔顏顕顯餅餠駅驛駆驅騒騷験驗髄髓髪髮鴎鷗鶏鷄鹸鹼麦麥麹麴麺麵黄黃黒黑黙默齢齡荘莊侠俠値值倶俱内內刹剎匀勻却卻厠廁呉吳呪咒嘘噓塡填姉姊姫姬庄莊彦彥悦悅戸戶掴摑晋晉曁暨査查楡榆氷冰汚污没沒涛濤溌潑猫貓産產畵畫痺痹皐皋砺礪税稅稜棱竃竈粧妝粽糉絶絕繋繫聡聰舎舍舗鋪舖鋪茘荔莱萊葱蔥蝉蟬贋贗醗醱鋭銳隣鄰駈驅鬪鬥鼈鱉';
  const m = {};
  for (let i = 0; i < P.length; i += 2) m[P[i]] = P[i + 1];
  return m;
})();
const foldCJK = s => {
  let o = '';
  for (const c of s) o += JP2T[c] || c;
  return o;
};
DATA.forEach((d, i) => {
  d._idx = i;
  d._s = foldCJK(
    (d.n + ' ' + d.a + ' ' + d.p + ' ' + (d.z || d.zg || '') + ' ' + (d.c || '')).toLowerCase(),
  );
});
const byId = {};
DATA.forEach(d => (byId[d.i] = d));
const CONFIG = JSON.parse(document.getElementById('config').textContent);
const { rhythm: RHYTHM, others: OTHERS } = CONFIG;
const MAX_ROUTE = 9;
const LS = {
  get: (k, d) => {
    try {
      const v = localStorage.getItem('maimai:' + k);
      return v ? JSON.parse(v) : d;
    } catch (_) {
      return d;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem('maimai:' + k, JSON.stringify(v));
    } catch (_) {}
  },
};
/* ⚙️ 功能開關：用不到的分頁可以關掉，只存在這個瀏覽器。
   存「關掉的」那些，之後新加的功能預設是開的。maimai 子分頁用 'mai:<tab>' */
const featOff = new Set(LS.get('featOff', []));
const isOn = id => !featOff.has(id);
const PAGES = [
  ['list', '📋', '清單'],
  ['map', '🗺️', '地圖'],
  ['conquest', '🏆', '制霸'],
  ['stats', '📊', '統計'],
  ['b50', '🎵', 'maimai'],
];
const SHORT = {
  'maimai でらっくす': 'maimai DX',
  'maimai DX International Version': 'maimai DX Intl',
  'CHUNITHM International Version': 'CHUNITHM Intl',
  '初音ミク Project DIVA Arcade Future Tone': 'Project DIVA',
  '頭文字D THE ARCADE': '頭文字D',
  'HOUSE OF THE DEAD: SCARLET DAWN': 'HOTD SD',
  'セガNET麻雀 MJ Arcade': 'MJ Arcade',
  'ALL.Net P-ras MULTI バージョン３': 'P-ras MULTI 3',
  'ALL.Net P-ras MULTI': 'P-ras MULTI',
  '占いコレクション トロッテ': 'トロッテ',
};
const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const gshort = n => esc(SHORT[n] || n);
const GCOLOR = [
  [/maimai/, '#ff5fa2'],
  [/CHUNITHM/, '#ffb454'],
  [/オンゲキ/, '#4fa8ff'],
  [/DIVA|初音ミク/, '#4ee1b0'],
  [/頭文字D/, '#ff6a5a'],
  [/Wonderland/, '#b57cff'],
  [/.*/, '#8f8ac0'],
];
const gcolor = n => {
  for (const [re, c] of GCOLOR) if (re.test(n)) return c;
  return '#8f8ac0';
};
const isRhythm = n => RHYTHM.includes(n);

const state = {
  q: '',
  games: new Set(LS.get('games', [])),
  openOnly: false,
  lateOnly: false,
  favOnly: false,
  pref: '',
  origin: LS.get('origin', null),
  radius: LS.get('radius', null),
  favs: new Set(LS.get('favs', [])),
  visited: new Set(LS.get('visited', [])), // 🏆 制霸：去過的店（只存在這個瀏覽器）
  route: LS.get('route', []).filter(id => byId[id]),
  view: 'list',
};
LS.set('route', state.route);
// 路線裡關掉開關的站：留在清單裡，導覽和排行程時跳過
state.routeOff = new Set(LS.get('routeOff', []).filter(id => state.route.includes(id)));
/* 網址 #q=…&g=…&open=1&late=1&pref=…&r=5&at=lat,lng,地名&view=map
   只分享「搜尋此地」的地點，不分享 GPS 定位（避免把自己的位置傳出去） */
function readHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (![...h.keys()].length) return;
  state.q = h.get('q') || '';
  state.games = new Set((h.get('g') || '').split(',').filter(Boolean));
  state.openOnly = h.get('open') === '1';
  state.lateOnly = h.get('late') === '1';
  state.pref = h.get('pref') || '';
  state.view = PAGES.some(([v]) => v === h.get('view')) ? h.get('view') : 'list';
  const at = (h.get('at') || '').split(',');
  if (at.length >= 3 && !isNaN(+at[0]) && !isNaN(+at[1])) {
    state.origin = { lat: +at[0], lng: +at[1], label: at.slice(2).join(','), src: 'search' };
    state.radius = [5, 10, 20].includes(+h.get('r')) ? +h.get('r') : null;
  }
}
function hashOf() {
  const h = new URLSearchParams();
  if (state.q) h.set('q', state.q);
  if (state.games.size) h.set('g', [...state.games].join(','));
  if (state.openOnly) h.set('open', '1');
  if (state.lateOnly) h.set('late', '1');
  if (state.pref) h.set('pref', state.pref);
  if (state.origin && state.origin.src === 'search') {
    const o = state.origin;
    h.set('at', `${o.lat.toFixed(5)},${o.lng.toFixed(5)},${o.label}`);
    if (state.radius) h.set('r', state.radius);
  }
  if (state.view !== 'list') h.set('view', state.view);
  return h.toString();
}
function writeHash() {
  const h = hashOf();
  history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
}
readHash();

function parseHours(s) {
  if (!s) return null;
  if (/24/.test(s) && /(時間|hour)/.test(s)) return [[0, 1440]];
  const m = s.match(/(\d{1,2}):(\d{2})\D+?(\d{1,2}):(\d{2})/);
  if (!m) return null;
  let st = +m[1] * 60 + +m[2],
    en = +m[3] * 60 + +m[4];
  if (en <= st) en += 1440;
  return [[st, en]];
}
/* 當地現在：星期（0=日）與當天第幾分鐘 */
function localNow(off) {
  const d = new Date();
  const u = d.getTime() + d.getTimezoneOffset() * 6e4;
  const j = new Date(u + off * 36e5);
  return { wd: j.getDay(), t: j.getHours() * 60 + j.getMinutes() };
}
const tzOff = d => (d.p === '台灣' ? 8 : 9);
/* 日本國定假日與年末年始（12/29～1/3）：回傳名稱，平常日回傳空字串。iso = YYYY-MM-DD */
const jpHoliday = iso => {
  const md = iso.slice(5);
  return CONFIG.holidays[iso] || (md >= '12-29' || md <= '01-03' ? '年末年始' : '');
};
const jpToday = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const allDay = s => !!s && /24/.test(s) && /(時間|hour)/.test(s);
/* 某一天的營業時段：有週營業時間（d.w，日→六）就用當天的，否則每天都是 d.h */
const dayHours = (d, wd) => (d.w ? d.w[wd] : d.h);
function isLate(d) {
  if (d.cl) return false;
  const h = dayHours(d, localNow(tzOff(d)).wd);
  if (allDay(h)) return true;
  const r = parseHours(h);
  return r ? r.some(x => x[1] >= 1440) : false;
}
function status(d) {
  // Google 地圖標示歇業／暫停營業的，不看營業時間
  if (d.cl) return { s: 'closed', b: { c: 'shut', t: d.cl === 'perm' ? '已歇業' : '暫停營業' } };
  if (!d.w && !parseHours(d.h)) return { s: 'unknown', b: null };
  const { wd, t } = localNow(tzOff(d)),
    today = dayHours(d, wd),
    yest = dayHours(d, (wd + 6) % 7);
  if (allDay(today)) return { s: 'open', b: { c: 'open', t: '24 小時營業' } };
  let open = false,
    toClose = 1e9;
  for (const [s, e] of parseHours(today) || [])
    if (t >= s && t < e) {
      open = true;
      toClose = Math.min(toClose, e - t);
    }
  if (!allDay(yest))
    for (const [s, e] of parseHours(yest) || [])
      if (t + 1440 >= s && t + 1440 < e) {
        open = true;
        toClose = Math.min(toClose, e - t - 1440);
      }
  if (open)
    return toClose <= 60
      ? { s: 'open', b: { c: 'soon', t: `還有 ${toClose} 分打烊` } }
      : { s: 'open', b: { c: 'open', t: '營業中' } };
  let toOpen = 1e9;
  for (let k = 0; k < 8; k++) {
    const h = dayHours(d, (wd + k) % 7);
    const r = allDay(h) ? [[0, 1440]] : parseHours(h) || [];
    for (const [s] of r) {
      const dl = k * 1440 + s - t;
      if (dl > 0) toOpen = Math.min(toOpen, dl);
    }
  }
  if (toOpen <= 60) return { s: 'closed', b: { c: 'opensoon', t: `再 ${toOpen} 分開門` } };
  return {
    s: 'closed',
    b: { c: 'shut', t: d.w && !parseHours(today) && !allDay(today) ? '今日公休' : '已打烊' },
  };
}
/* 「一–五 11:00〜21:30・六日 11:00〜22:00」：把同樣時段的連續日併起來（從星期一排） */
function weekSummary(w) {
  const N = '日一二三四五六',
    ord = [1, 2, 3, 4, 5, 6, 0],
    g = [];
  for (const i of ord) {
    const h = w[i] || '公休';
    const last = g[g.length - 1];
    if (last && last.h === h) last.d.push(i);
    else g.push({ h, d: [i] });
  }
  return g
    .map(
      x =>
        (x.d.length > 2 ? N[x.d[0]] + '–' + N[x.d[x.d.length - 1]] : x.d.map(i => N[i]).join('')) +
        ' ' +
        x.h,
    )
    .join('・');
}
function distKm(a, b) {
  const R = 6371,
    r = x => (x * Math.PI) / 180;
  const dLa = r(b.y - a.lat),
    dLo = r(b.x - a.lng);
  const s = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.y)) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
function fmtDist(km) {
  return km < 1 ? `約 ${Math.round(km * 1000)} m` : `約 ${km.toFixed(1)} km`;
}
function toast(m) {
  const t = document.getElementById('toast');
  t.textContent = m;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2800);
}

// on 給 null 代表按了就做一件事（定位、清除…），不是開關
function chip(cls, label, on, onclick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'chip ' + cls;
  el.textContent = label;
  if (on) el.dataset.on = '1';
  if (on !== null) el.setAttribute('aria-pressed', on);
  el.onclick = () => onclick(el);
  return el;
}

function renderGameRow() {
  const row = document.getElementById('gamerow');
  row.innerHTML = '';
  const extra = [...state.games].filter(g => !isRhythm(g));
  [...RHYTHM, ...extra].forEach(g => {
    const el = chip('g', gshort(g), state.games.has(g), () => {
      state.games.has(g) ? state.games.delete(g) : state.games.add(g);
      LS.set('games', [...state.games]);
      renderGameRow();
      render();
    });
    el.style.setProperty('--gc', gcolor(g));
    row.appendChild(el);
  });
  if (OTHERS.length) {
    const sel = document.createElement('select');
    sel.innerHTML =
      '<option value="">＋ 其他遊戲…</option>' +
      OTHERS.filter(([g]) => !state.games.has(g))
        .map(([g, c]) => `<option value="${esc(g)}">${gshort(g)}（${c}）</option>`)
        .join('');
    sel.onchange = () => {
      if (!sel.value) return;
      state.games.add(sel.value);
      LS.set('games', [...state.games]);
      renderGameRow();
      render();
    };
    row.appendChild(sel);
  }
}
function renderLocRow() {
  const row = document.getElementById('locrow');
  row.innerHTML = '';
  row.appendChild(
    chip('loc', '📍 附近', null, () => {
      if (!navigator.geolocation) return toast('此裝置不支援定位');
      toast('定位中…');
      navigator.geolocation.getCurrentPosition(
        p => setOrigin(p.coords.latitude, p.coords.longitude, '我的位置', 'geo'),
        e => toast('無法定位：' + (e.code === 1 ? '請允許定位權限' : e.message)),
        { enableHighAccuracy: true, timeout: 9000 },
      );
    }),
  );
  const pill = document.createElement('span');
  pill.className = 'locpill';
  pill.id = 'locpill';
  pill.innerHTML = '📍 <b></b><button title="清除定位">✕</button>';
  pill.querySelector('button').onclick = clearOrigin;
  row.appendChild(pill);
  [5, 10, 20].forEach(km =>
    row.appendChild(
      chip('rad', km + 'km', state.radius === km, () => {
        if (!state.origin) return toast('先按「📍附近」或「搜尋此地」定位');
        state.radius = state.radius === km ? null : km;
        LS.set('radius', state.radius);
        renderLocRow();
        render();
      }),
    ),
  );
  refreshLocPill();
}
function renderStatusRow() {
  const row = document.getElementById('statusrow');
  row.innerHTML = '';
  row.appendChild(
    chip('tgl', '只看營業中', state.openOnly, () => {
      state.openOnly = !state.openOnly;
      renderStatusRow();
      render();
    }),
  );
  row.appendChild(
    chip('late', '營業到深夜', state.lateOnly, () => {
      state.lateOnly = !state.lateOnly;
      renderStatusRow();
      render();
    }),
  );
  row.appendChild(
    chip('fav', '★ 收藏', state.favOnly, () => {
      state.favOnly = !state.favOnly;
      renderStatusRow();
      render();
    }),
  );
  const prefs = [...new Set(DATA.map(d => d.p))];
  const sel = document.createElement('select');
  sel.innerHTML =
    '<option value="">全部縣市</option>' +
    prefs.map(p => `<option${p === state.pref ? ' selected' : ''}>${esc(p)}</option>`).join('');
  sel.onchange = () => {
    state.pref = sel.value;
    render();
  };
  row.appendChild(sel);
  const clr = chip('clear', '✕ 清除篩選', null, () => {
    state.games.clear();
    state.openOnly = state.lateOnly = state.favOnly = false;
    state.pref = '';
    state.radius = null;
    state.q = '';
    document.getElementById('q').value = '';
    LS.set('games', []);
    LS.set('radius', null);
    renderAllRows();
    render();
  });
  clr.id = 'clearf';
  row.appendChild(clr);
  // 分頁切換：電腦在標題列下方，手機是畫面底部的導覽列（CSS 處理）
  const vt = document.getElementById('tabs');
  if (!isOn(state.view)) state.view = 'list';
  vt.innerHTML = PAGES.filter(([v]) => isOn(v))
    .map(
      ([v, i, t]) =>
        `<button data-v="${v}"${state.view === v ? ' data-on="1"' : ''}><span class="ti">${i}</span><span>${t}</span></button>`,
    )
    .join('');
  vt.querySelectorAll('button').forEach(
    b =>
      (b.onclick = () => {
        state.view = b.dataset.v;
        renderStatusRow();
        render();
      }),
  );
  row.appendChild(chip('share', '🗓️ 排行程', null, () => openPlan()));
}
function renderAllRows() {
  renderGameRow();
  renderLocRow();
  renderStatusRow();
}
const locPill = () => document.getElementById('locpill');
function refreshLocPill() {
  const p = locPill();
  if (!p) return;
  if (state.origin) {
    p.style.display = 'inline-flex';
    p.querySelector('b').textContent = state.origin.label;
  } else p.style.display = 'none';
}
function setOrigin(lat, lng, label, src) {
  state.origin = { lat, lng, label, src: src || 'geo' };
  LS.set('origin', state.origin);
  renderLocRow();
  render();
}
function clearOrigin() {
  state.origin = null;
  state.radius = null;
  LS.set('origin', null);
  LS.set('radius', null);
  renderLocRow();
  render();
}

window.toggleFav = function (idx, el) {
  const id = DATA[idx].i;
  if (state.favs.has(id)) state.favs.delete(id);
  else state.favs.add(id);
  LS.set('favs', [...state.favs]);
  markChanged('f', id); // 登入中會自動同步
  if (el) el.textContent = state.favs.has(id) ? '★' : '☆';
  if (state.favOnly) render();
};

/* ---- 機廳巡り路線 ---- */
const inRoute = id => state.route.includes(id);
const routeStops = () =>
  state.route
    .filter(id => !state.routeOff.has(id))
    .map(id => byId[id])
    .filter(d => d && 'y' in d);
function saveRoute() {
  for (const id of state.routeOff) if (!state.route.includes(id)) state.routeOff.delete(id);
  LS.set('route', state.route);
  LS.set('routeOff', [...state.routeOff]);
  renderRouteBar();
}
function renderRouteBar() {
  const bar = document.getElementById('routebar');
  if (!bar) return;
  if (state.route.length === 0) {
    bar.style.display = 'none';
    document.body.classList.remove('has-route');
    return;
  }
  document.body.classList.add('has-route');
  bar.style.display = 'flex';
  const off = state.routeOff.size;
  bar.querySelector('.rcount').textContent =
    `已選 ${state.route.length}/${MAX_ROUTE} 站` + (off ? `（${off} 站先不去）` : '');
}
window.toggleRoute = function (idx, el) {
  const d = DATA[idx];
  if (!d || !('y' in d)) return;
  const id = d.i,
    pos = state.route.indexOf(id);
  if (pos >= 0) {
    state.route.splice(pos, 1);
  } else {
    if (state.route.length >= MAX_ROUTE) {
      toast(`路線最多 ${MAX_ROUTE} 站（Google 路線網址上限）`);
      return;
    }
    state.route.push(id);
  }
  saveRoute();
  if (el) {
    const on = inRoute(id);
    el.dataset.on = on ? '1' : '0';
    el.textContent = on ? '✅ 已加入路線' : '🧭 加入路線';
  }
};
document.getElementById('routeclear').onclick = () => {
  state.route = [];
  saveRoute();
  render();
};
document.getElementById('routeedit').onclick = () => openRoute();
function startRoute() {
  const stops = routeStops();
  if (!stops.length) return toast('路線裡沒有要去的機廳');
  const dest = stops[stops.length - 1],
    mids = stops.slice(0, -1);
  let url = `https://www.google.com/maps/dir/?api=1`;
  if (state.origin && state.origin.src === 'search')
    url += `&origin=${state.origin.lat},${state.origin.lng}`;
  url += `&destination=${dest.y},${dest.x}`;
  if (mids.length)
    url += `&waypoints=${encodeURIComponent(mids.map(d => `${d.y},${d.x}`).join('|'))}`;
  window.open(url, '_blank');
}
document.getElementById('routestart').onclick = startRoute;

document.getElementById('q').addEventListener('input', e => {
  state.q = e.target.value.trim();
  render();
});
document.getElementById('geoq').onclick = async () => {
  const q = state.q.trim();
  if (!q) return toast('先在搜尋框輸入地名');
  toast('尋找「' + q + '」…');
  try {
    const r = await fetch(
      'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=jp,tw&q=' +
        encodeURIComponent(q),
    );
    const j = await r.json();
    if (!j.length) return toast('找不到「' + q + '」');
    document.getElementById('q').value = '';
    state.q = '';
    setOrigin(+j[0].lat, +j[0].lon, q, 'search');
  } catch (_) {
    toast('定位服務連線失敗（需要網路）');
  }
};

function match(d, query) {
  if (state.pref && d.p !== state.pref) return false;
  if (state.favOnly && !state.favs.has(d.i)) return false;
  if (query && !d._s.includes(query)) return false;

  for (const g of state.games) {
    if (!d.g.includes(g)) return false;
  }

  if (state.openOnly && status(d).s !== 'open') return false;
  if (state.lateOnly && !isLate(d)) return false;
  return true;
}

function filtered() {
  const query = foldCJK(state.q.toLowerCase());
  let rs = DATA.filter(d => match(d, query));
  if (state.origin) {
    rs.forEach(d => (d._km = 'y' in d ? distKm(state.origin, d) : Infinity));
    if (state.radius) rs = rs.filter(d => d._km <= state.radius);
    rs.sort((a, b) => a._km - b._km);
  }
  return rs;
}

function gtagsHTML(g) {
  const r = g.filter(isRhythm),
    o = g.filter(x => !isRhythm(x));
  return (
    r.map(x => `<span class="gt" style="--gc:${gcolor(x)}">${gshort(x)}</span>`).join('') +
    o.map(x => `<span class="gt dim">${gshort(x)}</span>`).join('')
  );
}
function badgeHTML(d) {
  const b = status(d).b;
  const dist = state.origin && 'y' in d ? `<span class="dist">📍 ${fmtDist(d._km)}</span>` : '';
  return `<div class="rgt">${b ? `<span class="badge ${b.c}">${b.t}</span>` : ''}${dist}</div>`;
}
function navBtns(d) {
  if ('y' in d) {
    const nav = `https://www.google.com/maps/dir/?api=1&destination=${d.y},${d.x}${d.gp ? '&destination_place_id=' + d.gp : ''}`;
    return (
      `<a class="btn" href="${nav}" target="_blank" rel="noopener">導航前往</a>` +
      `<a class="btn ghost" href="${esc(d.u)}" target="_blank" rel="noopener">店家資訊</a>`
    );
  }
  return `<a class="btn" href="${esc(d.u)}" target="_blank" rel="noopener">在 Google 地圖開啟</a>`;
}
function routeBtnHTML(d) {
  if (!('y' in d)) return '';
  const on = inRoute(d.i);
  return `<button class="chip rtbtn" data-on="${on ? 1 : 0}" onclick="toggleRoute(${d._idx},this)">${on ? '✅ 已加入路線' : '🧭 加入路線'}</button>`;
}
function machHTML(d) {
  if (!d.m || !d.m.length) return '';
  const ms = [...d.m].sort(
    (a, b) =>
      (/maimai|CHUNITHM|オンゲキ|ONGEKI/i.test(b.g) ? 1 : 0) -
      (/maimai|CHUNITHM|オンゲキ|ONGEKI/i.test(a.g) ? 1 : 0),
  );
  const tot = {};
  ms.forEach(m => (tot[m.g] = (tot[m.g] || 0) + m.n)); /* 摘要依機種合併台數（官方連線＋獨立網） */
  const ks = Object.keys(tot);
  const sum =
    ks
      .slice(0, 4)
      .map(g => `${esc(g)} ×${tot[g]}`)
      .join('・') + (ks.length > 4 ? ` 等 ${ks.length} 款` : '');
  return (
    `<details class="mach"><summary>🎮 機台：${sum}</summary><ul>` +
    ms
      .map(
        m =>
          `<li><b>${esc(m.g)}</b> ${esc(m.v)} ×${m.n}<div class="mn">${[m.coin, m.q].filter(Boolean).map(esc).join(' · ')}` +
          `${m.upd ? ` · 更新 ${esc(m.upd)}` : ''}${m.note ? `<br>${esc(m.note)}` : ''}</div></li>`,
      )
      .join('') +
    `</ul><div class="src">資料：<a href="https://mgm.wind-chime.info/game_center/${esc(d.mg || '')}" target="_blank" rel="noopener">Music Game Map</a>（玩家回報）</div></details>`
  );
}
function card(d) {
  const star = state.favs.has(d.i) ? '★' : '☆';
  const ref =
    d.hs === 'Google'
      ? ' <span class="clk">（Google 地圖）</span>'
      : d.p === '台灣'
        ? ' <span class="clk">（僅供參考）</span>'
        : '';
  const today = dayHours(d, localNow(tzOff(d)).wd);
  const hours =
    d.h || d.w
      ? `<div class="hours"><span class="clk">🕒</span> ${d.w ? '今日 ' : ''}${esc(today || '公休')}${ref}</div>` +
        (d.w ? `<div class="week">${esc(weekSummary(d.w))}</div>` : '')
      : `<div class="hours clk">🕒 官方未登記營業時間（點「店家資訊」看 Google 地圖）</div>`;
  // SEGA 官網連不上的期間先收起來，點了也打不開
  const detail =
    d.d && !CONFIG.sourceDown
      ? `<a class="btn ghost" href="${esc(d.d)}" target="_blank" rel="noopener">官方詳細</a>`
      : '';
  const closed = d.cl
    ? `<div class="hours clk">⚠️ Google 地圖標示${d.cl === 'perm' ? '已歇業' : '暫停營業'}，出發前請先確認</div>`
    : '';
  return `<div class="card"><div class="crow"><div class="cname">
   <button class="star" onclick="toggleFav(${d._idx},this)">${star}</button> ${esc(d.z || d.zg || d.n)}${d.z || d.zg ? `<div class="ename">${esc(d.n)}</div>` : ''}</div>${badgeHTML(d)}</div>
  ${closed || hours}${d.g.length ? `<div class="gtags">${gtagsHTML(d.g)}</div>` : ''}
  ${machHTML(d)}
  <div class="addr">${esc(d.a)}</div>
  <div class="cacts">${routeBtnHTML(d)}${visitedBtnHTML(d)}</div>
  <div class="cfoot">${navBtns(d)}${detail}</div></div>`;
}
// 「大分県」→「大分」、「東京都」→「東京」；北海道保留原名
const shortPref = p => (p === '北海道' ? p : p.replace(/[都府県縣]$/, ''));
function popupHTML(d) {
  const b = status(d).b;
  const star = state.favs.has(d.i) ? '★' : '☆';
  return `<div class="pop"><div class="pn"><button class="star" onclick="toggleFav(${d._idx},this)">${star}</button>${d.p ? `<span class="ppref">${esc(shortPref(d.p))}</span>` : ''} ${esc(d.z || d.zg || d.n)}</div>
  ${b ? `<span class="badge ${b.c}">${b.t}</span>` : ''} <span class="ph">${esc(dayHours(d, localNow(tzOff(d)).wd) || (d.w ? '今日公休' : '官方未登記營業時間'))}</span>
  <div class="gtags">${gtagsHTML(d.g)}</div>
  <div class="cacts">${routeBtnHTML(d)}${visitedBtnHTML(d)}</div>
  <div class="cfoot">${navBtns(d)}</div></div>`;
}

let map, cluster, meMarker;
function ensureMap() {
  if (map) return true;
  if (typeof L === 'undefined') return false;
  map = L.map('map', { zoomControl: true, preferCanvas: true }).setView([37.5, 137.5], 5);
  // 灰階 OSM 底圖（見 style.css .basemap）＋ OpenRailwayMap 鐵路圖層：只突顯交通
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    className: 'basemap',
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  L.tileLayer('https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png', {
    maxZoom: 19,
    subdomains: 'abc',
    attribution:
      'Style: <a href="https://www.openrailwaymap.org/">OpenRailwayMap</a> (CC-BY-SA 2.0)',
  }).addTo(map);
  // 右下角比例尺（只用公制），疊在版權列上方
  L.control.scale({ position: 'bottomright', imperial: false, maxWidth: 120 }).addTo(map);
  const small = innerWidth < 500;
  cluster = L.markerClusterGroup({
    chunkedLoading: true,
    showCoverageOnHover: false,
    maxClusterRadius: z =>
      z <= 6 ? (small ? 90 : 70) : z <= 9 ? 55 : 40 /* 全國縮小看時併得更積極，避免圈圈疊在一起 */,
    iconCreateFunction: c => {
      const ms = c.getAllChildMarkers(),
        n = ms.length,
        sz = (n < 10 ? 30 : n < 50 ? 36 : 44) - (small ? 6 : 0);
      return L.divIcon({
        html: n,
        iconSize: [sz, sz],
        className: 'mc' + (ms.some(m => m.options.open) ? ' has-open' : ''),
      });
    },
  });
  map.addLayer(cluster);
  return true;
}
function renderMap(rs) {
  const el = document.getElementById('map');
  if (!ensureMap()) {
    el.innerHTML = '<div class="empty">地圖需要網路連線，請改用「清單」。</div>';
    return;
  }
  cluster.clearLayers();
  const pts = rs.filter(d => 'y' in d);
  cluster.addLayers(
    pts.map(d => {
      const open = status(d).s === 'open';
      return L.circleMarker([d.y, d.x], {
        radius: 7,
        weight: 2,
        color: '#fff',
        fillOpacity: 0.95,
        open,
        fillColor: open ? '#39d98a' : '#ff3d9a',
      }).bindPopup(() => popupHTML(d), { maxWidth: 280 });
    }),
  );
  if (meMarker) {
    map.removeLayer(meMarker);
    meMarker = null;
  }
  if (state.origin) {
    meMarker = L.circleMarker([state.origin.lat, state.origin.lng], {
      radius: 8,
      color: '#26e0e6',
      fillColor: '#26e0e6',
      fillOpacity: 0.9,
    }).addTo(map);
    map.setView([state.origin.lat, state.origin.lng], state.radius ? 12 : 11);
  } else if (pts.length) {
    try {
      map.fitBounds(L.latLngBounds(pts.map(d => [d.y, d.x])).pad(0.08));
    } catch (_) {}
  }
  setTimeout(() => map.invalidateSize(), 60);
}

/* 清單先畫前面幾十間，快捲到底再接著畫：一千多張卡片一次畫完，舊手機會卡 */
const LIST_STEP = 40;
let listCards = [],
  listShown = 0,
  listKey = '';
const listIO = new IntersectionObserver(es => es.some(e => e.isIntersecting) && growList(), {
  rootMargin: '1500px',
});
function growList() {
  const more = document.getElementById('listmore');
  if (!more) return;
  more.insertAdjacentHTML(
    'beforebegin',
    listCards
      .slice(listShown, listShown + LIST_STEP)
      .map(f => f())
      .join(''),
  );
  listShown += LIST_STEP;
  // 重新觀察一次：還在畫面附近的話會馬上再補一批
  listIO.unobserve(more);
  if (listShown < listCards.length) listIO.observe(more);
  else more.remove();
}
function renderList(el, cards) {
  // 條件沒變的重畫（取消收藏、同步完…）保留已經畫出來的數量，捲動位置才不會跳掉
  const key = JSON.stringify([hashOf(), state.favOnly, state.origin, state.radius]);
  const n = key === listKey ? Math.max(listShown, LIST_STEP) : LIST_STEP;
  listKey = key;
  listCards = cards;
  listShown = n;
  listIO.disconnect();
  el.innerHTML = cards
    .slice(0, n)
    .map(f => f())
    .join('');
  if (n >= cards.length) return;
  el.insertAdjacentHTML(
    'beforeend',
    '<button type="button" id="listmore" class="btn ghost">顯示更多</button>',
  );
  const more = document.getElementById('listmore');
  more.onclick = growList;
  listIO.observe(more);
}

function render() {
  // 關掉的分頁（舊分享連結、帳號選單的捷徑…）一律退回清單
  if (!isOn(state.view)) state.view = 'list';
  writeHash();
  const listEl = document.getElementById('list'),
    mapEl = document.getElementById('map');
  // 制霸、統計是整頁的檢視，不吃上面的篩選
  const pages = { conquest: renderConquest, stats: renderStats, b50: renderMai };
  document.body.dataset.view = state.view;
  for (const v of Object.keys(pages))
    document.getElementById(v).style.display = state.view === v ? 'block' : 'none';
  document.getElementById('count').style.display = pages[state.view] ? 'none' : '';
  const note = document.getElementById('srcnote');
  if (note) note.hidden = !!pages[state.view];
  const hol = jpHoliday(jpToday()),
    holEl = document.getElementById('holnote');
  holEl.hidden = !hol || !!pages[state.view];
  holEl.textContent = hol
    ? `📅 日本今天是${hol}，營業時間可能和平常不同，出發前請先看店家公告。`
    : '';
  if (pages[state.view]) {
    mapEl.style.display = listEl.style.display = 'none';
    pages[state.view](document.getElementById(state.view));
    return;
  }
  const clr = document.getElementById('clearf');
  if (clr)
    clr.style.display =
      state.games.size ||
      state.openOnly ||
      state.lateOnly ||
      state.favOnly ||
      state.pref ||
      state.radius ||
      state.q
        ? ''
        : 'none';
  const rs = filtered();
  document.getElementById('count').innerHTML =
    (state.origin ? '依距離排序 · ' : '') +
    (state.radius && state.origin ? `${state.radius}km 內 · ` : '') +
    `顯示 ${rs.length} / ${DATA.length} 間` +
    (state.view === 'map'
      ? '<span class="legend"><span><i style="background:#39d98a"></i>營業中</span>' +
        '<span><i style="background:#ff3d9a"></i>未營業／時間未知</span></span>'
      : '');
  if (state.view === 'map') {
    mapEl.style.display = 'block';
    listEl.style.display = 'none';
    renderMap(rs);
    return;
  }
  mapEl.style.display = 'none';
  listEl.style.display = 'block';
  if (!rs.length) {
    listEl.innerHTML = '<div class="empty">沒有符合的機廳。<br>試著清掉搜尋或關掉篩選。</div>';
    return;
  }
  if (state.origin) {
    const head = `<div class="prefhead">附近機廳（離「${esc(state.origin.label)}」由近到遠）</div>`;
    renderList(
      listEl,
      rs.map((d, i) => () => (i ? '' : head) + card(d)),
    );
  } else {
    const byp = {};
    rs.forEach(d => (byp[d.p] = byp[d.p] || []).push(d));
    const cards = [];
    for (const p in byp) {
      const head = `<div class="prefhead">${esc(p)}（${byp[p].length}）</div>`;
      byp[p].forEach((d, i) => cards.push(() => (i ? '' : head) + card(d)));
    }
    renderList(listEl, cards);
  }
}
/* 用鍵盤按篩選或分頁按鈕後，整排會重畫、焦點會不見：重畫完把焦點放回同一顆 */
document.addEventListener(
  'click',
  e => {
    const b = e.detail === 0 && e.target.closest('.chip, #tabs button'),
      box = b && b.parentElement.closest('[id]');
    if (!box) return;
    const id = box.id,
      text = b.textContent;
    setTimeout(() => {
      if (b.isConnected || document.activeElement !== document.body) return;
      const same = [...document.querySelectorAll(`#${CSS.escape(id)} button`)].find(
        x => x.textContent === text,
      );
      if (same) same.focus({ preventScroll: true });
    });
  },
  true,
);

if (state.q) document.getElementById('q').value = state.q;
renderAllRows();
render();
renderRouteBar();
// 頁面開著時又點了分享連結（只有 # 後面變了，瀏覽器不會重新載入）→ 重新讀篩選條件
addEventListener('hashchange', () => {
  readHash();
  document.getElementById('q').value = state.q;
  renderAllRows();
  render();
});
// 統計圖依容器寬度畫，視窗大小改變時重畫
let _rs;
addEventListener('resize', () => {
  clearTimeout(_rs);
  _rs = setTimeout(() => state.view === 'stats' && render(), 200);
});
if ('serviceWorker' in navigator && location.protocol === 'https:')
  navigator.serviceWorker.register('sw.js').catch(() => {});

/* 🌓 深淺色：預設跟系統，按過切換就記住 */
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = LS.get('theme', null),
    dark = t ? t === 'dark' : darkMQ.matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.getElementById('themebtn').setAttribute('aria-checked', String(dark));
  document.querySelector('meta[name="theme-color"]').content = dark ? '#141230' : '#e9ecf3';
}
document.getElementById('themebtn').onclick = () => {
  LS.set('theme', document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  applyTheme();
};
darkMQ.addEventListener('change', applyTheme);
applyTheme();

/* ⚙️ 設定：齒輪點開的小選單 */
const setBtn = document.getElementById('setbtn'),
  setMenu = document.getElementById('setmenu');
function toggleSetMenu(open) {
  setMenu.hidden = !open;
  setBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
}
setBtn.onclick = e => {
  e.stopPropagation();
  toggleSetMenu(setMenu.hidden);
};
document.addEventListener('click', e => {
  if (!setMenu.hidden && !setMenu.contains(e.target)) toggleSetMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !setMenu.hidden) {
    toggleSetMenu(false);
    setBtn.focus();
  }
});
document.getElementById('set-feat').onclick = () => {
  toggleSetMenu(false);
  openFeatures();
};

/* 🧩 功能開啟／關閉：每一列一個開關，改了馬上生效 */
function openFeatures() {
  const sw = (id, on, dis) =>
    `<span class="rt-sw"><input type="checkbox" data-f="${id}"${on ? ' checked' : ''}${dis ? ' disabled' : ''}><span></span></span>`;
  const row = (id, name, hint, sub) =>
    `<label class="feat${sub ? ' feat-sub' : ''}"><span class="feat-n">${name}${hint ? `<small>${hint}</small>` : ''}</span>${sw(id, isOn(id), id === 'list')}</label>`;
  const HINT = {
    list: '固定開啟',
    conquest: '連同機廳卡片上的「標記去過」',
  };
  const maiSubs = MAI_TABS.filter(([t]) => isOn('mai:' + t));
  const html = PAGES.map(([v, i, t]) => {
    let h = row(v, `${i} ${t}`, HINT[v]);
    if (v === 'b50' && isOn('b50'))
      h += MAI_TABS.map(([t, n]) => row('mai:' + t, n, '', true)).join('');
    return h;
  }).join('');
  const d = ensureDialog(
    'features',
    `<h2>功能開啟／關閉</h2>
    <p class="dlg-hint">用不到的分頁可以關掉，畫面會清爽一點。設定只存在這個瀏覽器，資料不會被刪掉，隨時可以再打開。</p>
    <div class="feat-list">${html}</div>`,
  );
  // maimai 子分頁至少留一個：只剩一個開著時把它鎖住
  const last = maiSubs.length === 1 && d.querySelector(`[data-f="mai:${maiSubs[0][0]}"]`);
  if (last) last.disabled = true;
  d.querySelectorAll('input[data-f]').forEach(
    c =>
      (c.onchange = () => {
        c.checked ? featOff.delete(c.dataset.f) : featOff.add(c.dataset.f);
        LS.set('featOff', [...featOff]);
        renderStatusRow();
        render();
        openFeatures(); // 重畫對話框（maimai 子分頁跟著顯示／隱藏）
        d.querySelector(`[data-f="${c.dataset.f}"]`)?.focus();
      }),
  );
  if (!d.open) d.showModal();
}
