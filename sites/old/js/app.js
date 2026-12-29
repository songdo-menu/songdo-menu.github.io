import { parseCSV, applySheet, verdict, okCount, staffPlan, known, isTypical } from './core.js';
import { LANG, t as tr, pickLang, won } from './i18n.js';
import { icon } from './icons.js';
import { setup, count, once, scan } from './count.js';

// 배포할 때 tools/stamp.py 가 버전을 적고 js·css 주소에 ?v= 를 붙인다. json 도 같은 ?v= 로 받아야 옛 파일과 섞이지 않는다
const BUILD = 'dev', V = new URL(import.meta.url).search;
console.info(`메뉴판 버전: ${BUILD}, 화면 틀: ${document.documentElement.dataset.version}`);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장소 차단 */ } } };
const q = new URLSearchParams(location.search);
const slug = /^[a-z0-9-]+$/.test(q.get('s') || '') ? q.get('s') : 'sample';
const avoidKey = 'avoid:' + slug; // 고른 재료는 가게마다 따로 기억한다. 다른 가게를 열면 그 가게에서 고른 것만 나온다
const app = $('#app'), sheet = $('#sheet');
// iOS 15.3 이하에는 <dialog> 가 없다. 여닫는 것만 흉내 내고 모양은 base.css 의 .nodlg 가 맡는다
if (!sheet.showModal) {
  document.documentElement.classList.add('nodlg'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
  Object.defineProperty(sheet, 'open', { get: () => sheet.hasAttribute('open') });
  sheet.showModal = () => sheet.setAttribute('open', ''); sheet.close = () => sheet.removeAttribute('open');
}
const S = { lang: pickLang(navigator.languages, q.get('lang') || store.get('lang')), avoid: [], menu: null, schema: null, theme: 'harbor' };
const T = (k, v) => tr(S.lang, k, v);
const NT = 'translate="no"'; // 브라우저 번역기가 직원이 읽을 한국어와 메뉴의 한국어 이름을 바꾸지 못하게 한다
const L = o => o[S.lang] || o.en || o.ko;
const same = o => S.lang === 'ko' || L(o) === o.ko;
const AVOID = () => [...S.schema.ingredients.map(g => ({ id: g.id, ic: g.id, name: fullName(g), none: L(g.none) })),
  { id: 'spicy', ic: 'chili', name: T('spicy'), none: T('notSpicy') }, { id: 'veg', ic: 'leaf', name: T('vegOnly'), none: T('veg') }];
// 재료 고르기·상세·범례에서는 요리술까지 풀어 쓴 긴 이름을 쓴다
const fullName = g => L(g.long || g.name);
const nameOf = id => id === 'spicy' ? T('spicy') : id === 'veg' ? T('veg') : L(S.schema.ingredients.find(g => g.id === id).name);

/* ---------- 메뉴 한 줄 ---------- */
const src = it => /^https:/.test(it.photo) ? it.photo : `img/${slug}/${it.photo}`;
const chilis = n => icon('chili').repeat(n);
const pend = () => T(S.menu.preview ? 'pendPv' : 'pending');
// 사장님 확인 전이라 일반 레시피로 채운 메뉴에 붙는다. 사장님이 확인하면(checked) 사라진다
const typTag = it => isTypical(it) ? `<span class="tag typ">${T('typical')}</span>` : '';
// 화면에 물음표가 남은 메뉴. 하나도 없으면 물음표 안내문도 내지 않는다
const asking = it => it.spice === null || it.veg === 'unknown' || Object.values(it.ing).includes('unknown');
function tags(it) {
  if (!known(it)) return `<span class="tag pend">${icon('ask')}${pend()}</span>`;
  const hit = id => S.avoid.includes(id) ? ' hit' : '';
  let h = '';
  for (const g of S.schema.ingredients) {
    const v = it.ing[g.id];
    if (v === 'no') continue;
    const note = { broth: T('tBroth'), seasoning: T('tSeasoning'), unknown: '?' }[v];
    h += `<span class="tag${v === 'unknown' ? '' : hit(g.id)}">${icon(g.id)}${esc(L(g.name))}${note ? `<small>${note}</small>` : ''}</span>`;
  }
  if (it.spice) h += `<span class="tag hot${hit('spicy')}"><span class="ch">${chilis(it.spice)}</span>${T('s' + it.spice)}</span>`;
  if (S.menu.check && it.spice === null) h += `<span class="tag">${icon('chili')}${T('spice')}<small>?</small></span>`;
  if (it.veg === 'yes' && !isTypical(it)) h += `<span class="tag veg">${icon('leaf')}${T('veg')}</span>`;
  return h + typTag(it);
}
const LIST = () => S.lang === 'en' || S.lang === 'vi' ? ', ' : S.lang === 'ko' ? ' · ' : '、';
const low = s => S.lang === 'en' || S.lang === 'vi' ? s.toLowerCase() : s;
// 부정문이라 'fish & seafood' 를 풀어 pork, fish or seafood 처럼 마지막에만 or 를 붙인다
const orList = a => { const or = { en: ' or ', vi: ' hoặc ' }[S.lang], x = or ? a.flatMap(s => s.split(' & ')) : a; return or && x.length > 1 ? x.slice(0, -1).join(', ') + or + x[x.length - 1] : x.join(S.lang === 'ko' ? '·' : '、'); };
function mark(it) {
  const v = verdict(it, S.avoid);
  if (v.state === 'none' || (it.soldout && v.state !== 'has')) return ['', '']; // 품절 메뉴에는 '먹을 수 있음' 표시를 붙이지 않는다
  if (v.state === 'ok' && isTypical(it)) { // 사장님 확인 전: 초록 확정 표시를 쓰지 않는다
    const x = S.avoid.filter(a => a !== 'spicy' && a !== 'veg').map(a => low(nameOf(a)));
    return ['ok', `<span class="vd may">${icon('ask')}<span>${esc([x.length && T('mayNo', { x: orList(x) }), S.avoid.includes('spicy') && T('mayMild'), S.avoid.includes('veg') && T('mayVeg')].filter(Boolean).join(' · '))}<br>${T('mayCheck')}</span></span>`];
  }
  if (v.state === 'ok') return ['ok', `<span class="vd ok">${icon('check')}${esc(AVOID().filter(a => S.avoid.includes(a.id)).map(a => a.none).join(' · '))}</span>`];
  if (v.state === 'ask') return ['ask', known(it) ? `<span class="vd ask">${icon('ask')}${T('askX')}</span>` : ''];
  const names = low(v.why.map(nameOf).join(LIST()));
  const parts = v.why.filter(w => w !== 'spicy' && w !== 'veg').map(x => low(nameOf(x))).join(LIST());
  const txt = [parts && T('has', { x: parts }), v.why.includes('spicy') && T('isSpicy'), v.why.includes('veg') && !parts && T('notVeg')].filter(Boolean).join(' · ');
  return ['has', `<span class="vd has">${v.why.filter(w => w !== 'veg').map(w => icon(w === 'spicy' ? 'chili' : w)).join('')}${esc(txt)}</span>`];
}
const val = v => T(v === 'unknown' && S.menu.check ? 'askOwner' : v);
const priceHTML = it => `<span class="pr">${won(it.price, S.lang)}</span>`;
function itemHTML(it) {
  const [st, vd] = mark(it);
  return `<li class="item ${st} ${it.soldout ? 'sold' : ''} ${it.photo ? '' : 'nopic'}"><button type="button" data-item="${esc(it.id)}">
<span class="tx"><span class="nm">${esc(L(it.name))}</span>${same(it.name) ? '' : `<span class="ko" lang="ko" ${NT}>${esc(it.name.ko)}</span>`}${priceHTML(it)}<span class="tags">${tags(it)}</span>${vd}</span>
${it.photo ? `<span class="ph"><img src="${esc(src(it))}" alt="" loading="lazy" decoding="async">${it.soldout ? `<b>${T('soldout')}</b>` : ''}</span>` : it.soldout ? `<span class="so">${T('soldout')}</span>` : ''}</button></li>`;
}
/* 표 테마: 재료를 열로 놓는다 (알레르기 표와 같은 방식) */
const glyph = { yes: 'check', broth: 'check', seasoning: 'check', unknown: 'ask' };
function rowHTML(it) {
  const [st] = mark(it);
  const cell = (id, v, label) => `<td class="c ${v} ${S.avoid.includes(id) ? 'on' : ''}">${v === 'no' ? '' : icon(glyph[v])}<span class="sr">${esc(label)}</span></td>`;
  const marks = known(it) ? S.schema.ingredients.map(g => cell(g.id, it.ing[g.id], T(isTypical(it) && it.ing[g.id] === 'no' ? 'mayRow' : it.ing[g.id]))).join('') +
      `<td class="c sp ${S.avoid.includes('spicy') ? 'on' : ''}">${it.spice ? `<b>${it.spice}</b>` : it.spice === 0 ? '' : icon('ask')}<span class="sr">${it.spice ? T('s' + it.spice) : T('notSpicy')}</span></td>`
    : `<td class="pendc" colspan="${S.schema.ingredients.length + 1}">${pend()}</td>`;
  return `<tr class="item ${st} ${it.soldout ? 'sold' : ''}"><th scope="row"><button type="button" data-item="${esc(it.id)}"><span class="nm">${esc(L(it.name))}</span><span class="sub">${same(it.name) ? '' : `<span class="ko" lang="ko" ${NT}>${esc(it.name.ko)}</span>`}${it.soldout ? `<span class="so">${T('soldout')}</span>` : priceHTML(it)}${typTag(it)}</span></button></th>${marks}</tr>`;
}
const listHTML = items => S.theme !== 'ledger' ? `<ul class="list">${items.map(itemHTML).join('')}</ul>`
  : `<table class="tbl"><thead><tr><td></td>${[...S.schema.ingredients.map(g => [g.id, g.id, L(g.name)]), ['spicy', 'chili', T('spice')]].map(([id, ic, n]) => `<th scope="col" class="${S.avoid.includes(id) ? 'on' : ''}">${icon(ic)}<span>${esc(n)}</span></th>`).join('')}</tr></thead><tbody>${items.map(rowHTML).join('')}</tbody></table>`;

// 하단 띠의 개수. 음료만 되는데 먹을 음식이 있는 줄 알지 않게 음식과 음료를 나눠 말한다
const okText = () => {
  const { food: n, drink: m } = okCount(S.menu.items, S.avoid);
  const may = S.menu.items.some(isTypical) ? 'may' : 'ok';
  return T(n ? may + (m ? 'Both' : 'N') : m ? may + 'Drink' : 'okNone', { n, m });
};

/* ---------- 화면 ---------- */
function render() {
  const m = S.menu;
  document.documentElement.lang = LANG[S.lang][1];
  document.documentElement.dataset.theme = S.theme;
  document.title = L(m.name);
  const cats = m.categories.map(c => ({ c, items: m.items.filter(i => i.cat === c.ko) })).filter(x => x.items.length);
  const chosen = AVOID().filter(a => S.avoid.includes(a.id));
  app.innerHTML = `${m.preview ? `<p class="pv" role="note"><b lang="ko">${tr('ko', m.check ? 'previewCheck' : 'preview')}</b>${S.lang === 'ko' ? '' : `<span>${T(m.check ? 'previewCheck' : 'preview')}</span>`}</p>` : ''}${introHTML()}<header class="top"><div class="bar"><h1>${esc(L(m.name))}</h1>
<button type="button" class="lang" ${NT} data-open="lang" aria-label="${T('lang')}: ${LANG[S.lang][0]}">${icon('globe')}${LANG[S.lang][0]}${icon('down', 'sm')}</button></div>
${L(m.about) ? `<p class="about">${esc(L(m.about))}</p>` : ''}<p class="how">${T({ tablet: 'orderTablet', kiosk: 'orderKiosk' }[m.order] || 'order')}</p></header>
<nav class="tabs" aria-label="${T('all')}"><div class="scr">${cats.map((x, i) => `<a href="#c${i}">${esc(L(x.c))}</a>`).join('')}</div><button type="button" class="more" data-open="cats" aria-label="${T('all')}">${icon('down')}</button></nav>
<main>${m.items.some(isTypical) ? `<p class="note typn">${T('typicalNote')}${m.check && m.items.some(asking) && T('askOwnerNote') ? ' ' + T('askOwnerNote') : ''}</p>` : ''}${m.notices.map(n => `<p class="note">${esc(L(n))}</p>`).join('')}
${cats.map((x, i) => `<section id="c${i}"><h2>${esc(L(x.c))}</h2>${listHTML(x.items)}</section>`).join('')}
<footer><h2>${T('legend')}</h2>${legendHTML()}<p>${T('allergy')}</p><p>${T('vegNote')}</p>${m.items.some(i => i.photo) ? `<p>${T('photoNote')}</p>` : ''}${m.items.some(i => i.draft.includes(S.lang)) ? `<p>${T('draft')}</p>` : ''}
${m.credits.length ? `<details><summary>${T('photos')}</summary><ul>${m.credits.map(c => `<li><a href="${esc(c.source)}" rel="noopener" target="_blank">${esc(c.title)}</a>, ${esc(c.by)}, <a href="${esc(c.license_url)}" rel="noopener" target="_blank">${esc(c.license)}</a></li>`).join('')}</ul></details>` : ''}<p>${T('counted')}</p>${makerHTML()}</footer></main>
<div class="dock"><button type="button" class="dl" ${NT} data-open="lang" aria-label="${T('lang')}: ${LANG[S.lang][0]}">${icon('globe')}<span>${LANG[S.lang][0]}</span></button>${!m.items.some(known) ? '' : chosen.length ? `<button type="button" class="cta set" data-open="avoid">${chosen.length > 1 ? '' : `<span class="pick">${icon(chosen[0].ic)}</span>`}<span class="n" aria-live="polite">${okText()}</span><span class="ed">${T('edit')}</span></button>`
    : `<button type="button" class="cta" data-open="avoid">${T('pick')}</button>`}</div>`;
  spy();
}
// 견본을 한국어로 열면(대개 사장님) 외국어 메뉴판이라는 것을 맨 위에서 알린다. 실제 가게 화면에는 나오지 않는다.
const introHTML = () => S.lang !== 'ko' || !(S.menu.sample || S.menu.preview) ? '' : `<div class="intro"><p>${T('intro')}</p><div>${Object.entries(LANG).filter(([k]) => k !== 'ko').map(([k, [n, code]]) => `<button type="button" data-lang="${k}" lang="${code}">${n}</button>`).join('')}</div></div>`;
// 견본 맨 아래에 서포터즈 표기. 로고는 사용 허락을 받아 stores.json 의 g20_logo.show 를 켰을 때만 나온다. 문의처는 정해졌을 때만 붙인다.
const makerHTML = () => {
  if (!S.menu.sample && !S.contact) return '';
  const m = /^@([\w.]+)$/.exec(S.contact);
  const to = m ? `<a href="https://www.instagram.com/${m[1]}/" rel="noopener" target="_blank">${esc(S.contact)}</a>` : esc(S.contact);
  return `<div class="maker">${S.menu.sample ? `${S.logo ? `<img src="${esc(S.logo)}" alt="G20">` : ''}<p>${T('makerOf')}</p>` : ''}${S.contact ? `<p>${T('contact')}: ${to}</p>` : ''}</div>`;
};
const legendHTML = () => `<ul class="legend">${S.schema.ingredients.map(g => `<li>${icon(g.id)}${esc(fullName(g))}</li>`).join('')}
<li>${icon('leaf')}${T('veg')}</li>${[1, 2, 3].map(n => `<li><span class="ch">${chilis(n)}</span>${T('s' + n)}</li>`).join('')}${S.menu.items.every(isTypical) ? '' : `<li>${icon('ask')}${pend()}</li>`}</ul>`;

let onScroll = null, tabsRO = null, dockRO = null;
/* ---------- 움직임 ---------- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
const fadeIn = (el, o = {}) => { if (el && !still.matches) el.animate([{ opacity: 0, transform: `translateY(${o.y || 0}px)` }, { opacity: 1, transform: 'none' }], { duration: o.d || 160, delay: o.w || 0, easing: 'cubic-bezier(0,0,.2,1)', fill: 'backwards' }); };
// 재료를 고른 결과. 시트가 내려가는 중간부터 화면에 보이는 메뉴만 위에서 차례로 표시한다. 재료 이름과 아이콘은 늦추지 않는다.
function reveal() {
  if (still.matches) return;
  $$('.item').filter(x => { const r = x.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).forEach((x, i) => {
    const w = 120 + Math.min(i, 4) * 30;
    $$('.vd', x).forEach(v => fadeIn(v, { d: 200, w, y: 4 }));
    if (x.classList.contains('has')) x.animate([{ backgroundColor: 'transparent' }, { backgroundColor: getComputedStyle(x).backgroundColor }], { duration: 200, delay: w, easing: 'cubic-bezier(0,0,.2,1)', fill: 'backwards' });
  });
  fadeIn($('.dock .cta'), { d: 200, w: 120, y: 4 });
}
// 탭을 눌러 이동하는 동안에는 목적지를 잡아 둬서 밑줄이 중간 분류에 들르지 않게 한다. 스크롤이 멎거나 손을 대면 푼다.
let goal = null, goalT = 0;
const release = ms => { clearTimeout(goalT); goalT = setTimeout(() => { goal = null; }, ms); };
addEventListener('scroll', () => { if (goal !== null) release(150); }, { passive: true });
for (const e of ['touchstart', 'wheel']) addEventListener(e, () => { goal = null; }, { passive: true });
function spy() {
  const links = $$('.tabs a'), secs = $$('main section'), scr = $('.tabs .scr');
  let cur = -1;
  const bar = S.theme === 'rail' ? null : scr.appendChild(Object.assign(document.createElement('i'), { className: 'ul' }));
  const place = () => { const a = links[cur]; if (bar && a) bar.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})`; };
  const upd = () => {
    const line = $('.tabs').getBoundingClientRect()[S.theme === 'rail' ? 'top' : 'bottom'] + 40;
    let k = 0;
    secs.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) k = i; });
    if (goal !== null && links[goal]) k = goal;
    if (k === cur) return;
    const first = cur < 0; cur = k;
    links.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    const a = links[k];
    if (bar && first) { bar.style.transition = 'none'; place(); bar.getBoundingClientRect(); bar.style.transition = ''; } else place();
    if (a) scr.scrollTo({ left: a.offsetLeft - 20, top: 0 });
  };
  if (onScroll) removeEventListener('scroll', onScroll);
  addEventListener('scroll', onScroll = upd, { passive: true });
  upd();
  // 글꼴이 늦게 떠서 탭 폭이 바뀌어도 밑줄을 맞춘다
  tabsRO?.disconnect(); if (bar) { tabsRO = new ResizeObserver(place); links.forEach(a => tabsRO.observe(a)); }
  // 글자를 크게 보면 하단 띠가 높아진다. 너무 높으면(보통 크기에서는 80px 이하) 띠의 글자를 줄이고, 마지막 메뉴가 가려지지 않게 그만큼 비워 둔다
  dockRO?.disconnect(); const dock = $('.dock'); dockRO = new ResizeObserver(() => { if (dock.lastElementChild.offsetHeight > 90) dock.classList.add('tall'); app.style.paddingBottom = `${dock.offsetHeight + 18}px`; }); dockRO.observe(dock);
}

/* ---------- 아래에서 올라오는 시트 ---------- */
const head = title => `<div class="sh"><h2 tabindex="-1">${esc(title)}</h2><button type="button" class="xb" data-close aria-label="${T('close')}">${icon('x')}</button></div>`;
const views = {
  lang: () => head(T('lang')) + `<ul class="opts" ${NT}>${Object.entries(LANG).map(([k, [n, code]]) => `<li><button type="button" data-lang="${k}" lang="${code}" aria-pressed="${k === S.lang}"><span>${n}</span>${icon('check')}</button></li>`).join('')}</ul>`,
  cats: () => head(T('all')) + `<ul class="opts">${$$('.tabs a').map(a => `<li><button type="button" data-go="${a.getAttribute('href').slice(1)}"><span>${a.innerHTML}</span></button></li>`).join('')}</ul>`,
  avoid: () => head(T('pick')) + `<p class="help">${T('pickHelp')}</p><ul class="opts chk">${AVOID().map(a => `<li><label><input type="checkbox" value="${a.id}" ${S.avoid.includes(a.id) ? 'checked' : ''}>${icon(a.ic, 'lg')}<span>${esc(a.name)}</span><i>${icon('check')}</i></label></li>`).join('')}</ul><p class="help fine">${T('vegNote')}${S.lang === 'zh' || S.lang === 'ja' ? '' : ' '}${T('allergy')}</p>
<div class="act"><button type="button" class="ghost" data-clear>${T('clear')}</button><button type="button" class="cta" data-apply>${T('apply')}</button></div>`,
  item: id => {
    const it = S.menu.items.find(i => i.id === id); if (!it) return '';
    const vd = mark(it)[1];
    const row = (ic, n, v, txt) => `<li class="${v}">${icon(ic, 'lg')}<span>${esc(n)}</span><em>${txt}</em></li>`;
    const typ = isTypical(it), list = !known(it) ? `<p class="pendbox">${icon('ask')}${T('pendingLong')}</p>` : `${typ ? `<p class="pendbox typb">${icon('ask')}<span>${T('typicalNote')}${S.lang === 'zh' || S.lang === 'ja' ? '' : ' '}${T('typicalAsk')}</span></p>` : ''}<ul class="ing">${[...S.schema.ingredients].sort((a, b) => (it.ing[a.id] === 'no') - (it.ing[b.id] === 'no')).map(g => row(g.id, fullName(g), it.ing[g.id], typ && it.ing[g.id] === 'no' ? T('mayRow') : val(it.ing[g.id]))).join('')}
${row('chili', T('spice'), it.spice === null ? 'unknown' : it.spice ? 'yes' : 'no', it.spice === null ? val('unknown') : it.spice ? T('s' + it.spice) : T(typ ? 'mayMild' : 'notSpicy'))}
${typ && it.veg === 'yes' ? '' : row('leaf', T('veg'), 'v-' + it.veg, { yes: T('veg'), no: T('vegNo'), unknown: val('unknown') }[it.veg])}</ul>${typ ? '' : `
<p class="chkd">${icon('check')}${T(S.menu.sample ? 'checkedDemo' : 'checked')} <time datetime="${it.checkedOn}">${it.checkedOn.replaceAll('-', '.')}</time></p>`}`;
    return `<div class="det">${it.photo ? `<img class="big" src="${esc(src(it))}" alt="">` : ''}${head(L(it.name))}
<p class="dn">${same(it.name) ? '' : `<span lang="ko" ${NT}>${esc(it.name.ko)}</span>`}${it.soldout ? `<b>${T('soldout')}</b>` : ''}</p><p class="dp">${won(it.price, S.lang)}</p>
${it.checked && L(it.desc) ? `<p class="ds">${esc(L(it.desc))}</p>` : ''}${vd ? `<p class="dv">${vd}</p>` : ''}<h3>${T('ingredients')}</h3>${list}<p class="help">${T('allergy')}</p></div>
<div class="act">${verdict(it, S.avoid).state === 'has' ? `<button type="button" class="ghost" data-open="staff:${esc(it.id)}">${T('show')}</button><button type="button" class="cta" data-close>${T('other')}</button>` : `<button type="button" class="cta" data-open="staff:${esc(it.id)}">${T('show')}</button>`}</div>`;
  },
  staff: id => {
    const it = S.menu.items.find(i => i.id === id); if (!it) return '';
    // 직원이 읽는 한국어 아래에, 손님이 무슨 말을 보여 주는지 알 수 있게 손님 언어를 붙인다
    const ko = id => id === 'spicy' ? tr('ko', 'spicy') : S.schema.ingredients.find(g => g.id === id).name.ko, me = id => low(nameOf(id));
    const line = (k, ids) => { const x = ids.filter(a => a !== 'veg'); return x.length ? [[k, { x: x.map(ko).join(', ') }, { x: S.lang === 'ko' ? x.map(me).join('、') : orList(x.map(me)) }]] : []; };
    const p = staffPlan(it, S.avoid);
    let say, note = [];
    if (p.has.length) say = [...line('sayNo', S.avoid), ...(S.avoid.includes('veg') ? [['sayVegOnly']] : []), ['sayOther']];
    else {
      say = [...line('sayDish', p.ask.filter(a => a !== 'spicy')), ...(p.ask.includes('spicy') ? [['saySpicy']] : []), ...(p.ask.includes('veg') ? [['sayVeg']] : [])];
      if (!say.length) say.push(['sayTake']);
      // 이미 확인된 재료는 묻지 않고, 손님이 무엇을 안 먹는지만 작게 알려 준다
      const known = S.avoid.filter(a => !p.ask.includes(a));
      note = [...line('sayNo', known), ...(known.includes('veg') ? [['sayVegOnly']] : [])];
    }
    const long = Math.max(...it.name.ko.split(/\s+/).map(w => w.length)); // 띄어쓰기 없는 긴 이름은 글자를 줄여 '김/밥'처럼 갈라지지 않게 한다
    const lines = s => esc(s).replace(/([.?]) |([。？])(?=.)/g, '$1$2<br>'); // 문장마다 줄을 바꿔 바쁜 직원이 빨리 읽게 한다
    const own = (cls, s) => S.lang === 'ko' ? '' : `<p class="${cls}" lang="${LANG[S.lang][1]}">${lines(s)}</p>`;
    return head(T('showHelp')) + `<div class="staff" lang="ko"><p ${NT} class="sn${long > 11 ? ' xs' : long > 8 ? ' s' : ''}">${esc(it.name.ko)}</p>${same(it.name) ? '' : own('so2', L(it.name))}<p class="sp" ${NT}>${won(it.price, 'ko')}</p>${say.map(([k, a, b]) => `<p class="sq" ${NT}>${lines(tr('ko', k, a))}</p>${own('so2', T(k, b))}`).join('')}${note.length ? `<div class="also">${note.map(([k, a, b]) => `<p ${NT}>${esc(tr('ko', k, a))}</p>${own('so3', T(k, b))}`).join('')}</div>` : ''}</div>`;
  },
};
let stack = [], closing = 0, afterShut = null;
function show(key) {
  const [v, arg] = key.split(':');
  const html = views[v]?.(arg); if (!html) return;
  clearTimeout(closing); closing = 0; afterShut = null; // 닫히는 중에 다른 메뉴를 누르면 닫기를 취소한다
  sheet.className = 'v-' + v; sheet.innerHTML = html;
  if (!sheet.open) { sheet.showModal(); document.documentElement.classList.add('lock'); }
  sheet.scrollTop = 0; $('h2', sheet)?.focus({ preventScroll: true });
}
function open(key) {
  stack.push(key); history.pushState({ sheet: [...stack] }, ''); show(key);
  if (key.startsWith('item:')) count(`menu/${slug}/${key.slice(5)}`);
  if (key.startsWith('staff:')) count(`staff/${slug}`);
}
function shut() {
  stack = []; if (closing) return;
  if (marked) { marked = false; if (S.avoid.length) once(`filter/${slug}`); S.avoid.forEach(a => once(`avoid/${slug}/${a}`)); reveal(); }
  if (still.matches || !sheet.open) return shutNow();
  sheet.classList.add('out'); closing = setTimeout(shutNow, 200); // base.css 의 닫는 시간과 같다
}
function shutNow() {
  clearTimeout(closing); closing = 0; sheet.classList.remove('out'); sheet.close(); document.documentElement.classList.remove('lock');
  const f = afterShut; afterShut = null; f?.();
}
// 손님이 언어를 직접 고르면 주소의 ?lang= 을 지운다. 남겨 두면 새로고침할 때 링크의 언어로 돌아간다. 시트가 닫혀 원래 기록으로 돌아온 뒤에 지운다.
let picked = false;
const dropLang = () => { const u = new URLSearchParams(location.search); if (picked && u.has('lang')) { u.delete('lang'); history.replaceState(history.state, '', '?' + u); } };
// 휴대폰 뒤로가기 = 시트 한 장 닫기
addEventListener('popstate', e => { dropLang(); stack = e.state?.sheet ? [...e.state.sheet] : []; stack.length ? show(stack[stack.length - 1]) : sheet.open && shut(); });
const back = after => { if (closing) return; if (after) afterShut = after; const n = stack.length; n ? history.go(-n) : shut(); };
sheet.addEventListener('cancel', e => { e.preventDefault(); if (!closing) history.back(); });
sheet.addEventListener('click', e => { if (e.target === sheet) back(); });
if ($('.nodlg')) document.addEventListener('click', e => { if (sheet.open && (e.target === document.body || e.target === document.documentElement)) back(); });

const keepY = f => { const y = scrollY; f(); scrollTo(0, y); };
document.addEventListener('click', e => {
  const b = e.target.closest('button, .tabs a'); if (!b) return;
  const d = b.dataset;
  if (b.matches('.tabs a')) { e.preventDefault(); return jump(b.getAttribute('href').slice(1)); }
  if (d.item) open('item:' + d.item);
  else if (d.open) open(d.open);
  else if ('close' in d) { if (!closing) history.back(); }
  else if (d.go) back(() => jump(d.go));
  else if (d.lang) { S.lang = d.lang; store.set('lang', d.lang); picked = true; if (!stack.length) dropLang(); once(`lang/${slug}/${d.lang}`); keepY(render); back(); }
  else if ('clear' in d) { $$('input', sheet).forEach(i => { i.checked = false; }); setAvoid(); }
  else if ('apply' in d) back();
  else if ('retry' in d) location.reload();
});
// 재료를 누르는 즉시 메뉴에 반영한다. X·뒤로가기·바깥 누르기 어느 쪽으로 닫아도 고른 것이 남는다.
let marked = false;
function setAvoid() { S.avoid = $$('input:checked', sheet).map(i => i.value); store.set(avoidKey, S.avoid.join(',')); marked = true; keepY(render); }
sheet.addEventListener('change', e => { if (e.target.matches('.chk input')) setAvoid(); });
function jump(id) {
  const s = document.getElementById(id), nav = $('.tabs');
  goal = +id.slice(1); release(700); onScroll();
  const off = S.theme === 'rail' ? 8 : nav.offsetHeight;
  scrollTo({ top: s.getBoundingClientRect().top + scrollY - off + 1, behavior: still.matches ? 'auto' : 'smooth' });
}
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.closest('.ph, .big')?.remove(); }, true);

/* ---------- 시작 ---------- */
const json = u => fetch(u).then(r => { if (!r.ok) throw Object.assign(new Error(`${u} ${r.status}`), { status: r.status }); return r.json(); });
async function live(snap) { // 구글 시트가 연결돼 있으면 가격과 품절만 받아 온다. 실패하면 저장본을 그대로 쓴다.
  const u = new URL(snap.live); if (u.origin !== 'https://docs.google.com') return;
  const stop = new AbortController(); setTimeout(() => stop.abort(), 6000); // AbortSignal.timeout 은 iOS 15 에 없다
  const r = await fetch(u, { signal: stop.signal }); if (!r.ok) return;
  S.menu = applySheet(snap, parseCSV(await r.text()), S.schema);
  if (!sheet.open || closing) keepY(render);
}
try {
  const [schema, menu, cfg] = await Promise.all([json('schema.json' + V), json(`data/${slug}.json${V}`).catch(e => { e.gone = e.status === 404; throw e; }), json('config.json' + V).catch(() => ({}))]);
  S.schema = schema; S.menu = menu; S.theme = ['harbor', 'signal', 'ledger', 'rail'].includes(q.get('theme')) ? q.get('theme') : menu.theme;
  S.contact = cfg.contact || ''; S.logo = cfg.g20Logo || ''; setup(cfg, q.get('preview') === '1');
  scan(slug, q.get('src')); once(`lang/${slug}/${S.lang}`);
  // 손님이 주소를 친구에게 보내면 그건 QR 스캔이 아니다. 센 뒤에 표시를 지운다(q 는 옛 QR)
  if (q.has('src') || q.has('q')) { q.delete('src'); q.delete('q'); history.replaceState(null, '', '?' + q); }
  if (menu.items.some(known)) S.avoid = AVOID().map(a => a.id).filter(id => (store.get(avoidKey) || '').split(',').includes(id)); // 지금 없는 재료 이름은 버린다
  render(); fadeIn($('main'));
  // 시트를 연 채 새로고침하면(휴대폰이 탭을 다시 읽을 때도) 브라우저 기록에는 시트가 남아 있다. 보던 시트를 그대로 열어야 뒤로가기와 X 가 맞는다
  const kept = history.state?.sheet;
  if (kept) { stack = [...kept]; show(stack[stack.length - 1]); if (!sheet.open) { stack = []; history.replaceState(null, ''); } }
  if (menu.live) live(menu).catch(() => {});
} catch (e) {
  console.error(e);
  document.documentElement.lang = LANG[S.lang][1];
  app.innerHTML = `<div class="boot">${e.gone ? `<h1>${T('gone')}</h1><p>${T('goneHelp')}</p>` : `<h1>${T('fail')}</h1><p>${T('failHelp')}</p><button type="button" class="cta" data-retry>${T('retry')}</button>`}</div>`;
}
