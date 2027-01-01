import { parseCSV, applySheet, verdict, okCount, mealCount, pickView, isBlank, staffPlan, known, isTypical, certain, sureCells, full, progress } from './core.js?v=9e8230bd';
import { LANG, t as tr, pickLang, won } from './i18n.js?v=9e8230bd';
import { icon } from './icons.js?v=9e8230bd';
import { setup, count, once, scan } from './count.js?v=9e8230bd';

// 배포할 때 tools/stamp.py 가 버전을 적고 js·css 주소에 ?v= 를 붙인다. json 도 같은 ?v= 로 받아야 옛 파일과 섞이지 않는다
const BUILD = 'good-20270101m (9e8230bd)', V = new URL(import.meta.url).search;
console.info(`메뉴판 버전: ${BUILD}, 화면 틀: ${document.documentElement.dataset.version}`);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장소 차단 */ } } };
const q = new URLSearchParams(location.search);
// 링크 뒤에 마침표나 글이 붙거나 대문자가 섞여도 그 가게를 연다. 남는 이름이 없으면 비워 두고 주소 안내를 낸다. 샘플은 s 가 아예 없을 때만 연다
const slug = q.get('s') ? /^[a-z0-9-]*/.exec(q.get('s').trim().toLowerCase())[0].replace(/-+$/, '') : 'sample';
let home = slug; // 데이터와 사진이 있는 가게. 인쇄한 QR 의 짧은 주소는 데이터 파일에 {"same": 다른 주소} 만 있고, 그 주소의 메뉴판을 그대로 보여 준다
const avoidKey = 'avoid:' + slug; // 고른 재료는 가게마다 따로 기억한다. 다른 가게를 열면 그 가게에서 고른 것만 나온다
const app = $('#app'), sheet = $('#sheet');
// iOS 15.3 이하에는 <dialog> 가 없다. 여닫는 것만 흉내 내고 모양은 base.css 의 .nodlg 가 맡는다
const plain = () => {
  document.documentElement.classList.add('nodlg'); sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
  Object.defineProperty(sheet, 'open', { get: () => sheet.hasAttribute('open') });
  sheet.showModal = () => sheet.setAttribute('open', ''); sheet.close = () => sheet.removeAttribute('open');
};
if (!sheet.showModal) plain();
const S = { lang: pickLang(navigator.languages, q.get('lang') || store.get('lang')), avoid: [], menu: null, schema: null, theme: 'harbor' };
const T = (k, v) => tr(S.lang, k, v);
const NT = 'translate="no"'; // 브라우저 번역기가 직원이 읽을 한국어와 메뉴의 한국어 이름을 바꾸지 못하게 한다
const L = o => o[S.lang] || o.en || o.ko;
const same = o => S.lang === 'ko' || L(o) === o.ko;
const AVOID = () => [...S.schema.ingredients.map(g => ({ id: g.id, ic: g.id, name: fullName(g) })),
  { id: 'spicy', ic: 'chili', name: T('spicy') }, { id: 'veg', ic: 'leaf', name: T('vegOnly') }];
// 재료 고르기·상세·범례에서는 요리술까지 풀어 쓴 긴 이름을 쓴다
const fullName = g => L(g.long || g.name);
const nameOf = id => id === 'spicy' ? T('spicy') : id === 'veg' ? T('veg') : L(S.schema.ingredients.find(g => g.id === id).name);

/* ---------- 메뉴 한 줄 ---------- */
const src = it => /^https:/.test(it.photo) ? it.photo : `img/${home}/${it.photo}`;
const chilis = n => icon('chili').repeat(n);
const pend = () => T('pendPv'); // "직원에게 물어보세요"는 맨 위 안내에 한 번만 쓴다
// 사장님 확인 전이라 일반 레시피로 채운 메뉴에 붙는다. 사장님이 확인하면(checked) 사라진다
const typTag = it => isTypical(it) ? `<span class="tag typ">${T('typical')}</span>` : '';
// 화면에 물음표가 남은 메뉴. 하나도 없으면 물음표 안내문도 내지 않는다
const asking = it => it.spice === null || it.veg === 'unknown' || Object.values(it.ing).includes('unknown');
// 모든 메뉴가 재료 확인 전인 가게. 메뉴마다 같은 안내를 붙이지 않고 가게 이름 아래에 한 번만 보여 준다.
// guess 는 짐작한 재료를 고르기에만 쓰는 가게: 고르면 '보통'이라고 말하고, 목록과 상세에는 재료를 적지 않는다
const allPend = () => !!S.menu.guess || !S.menu.items.some(known);
function tags(it) {
  if (allPend() && !S.menu.guess) return '';
  const ok = a => !S.menu.guess || certain(it, a); // 짐작한 재료로 고르는 가게는 확인된 칸만 적는다
  if (!known(it)) return `<span class="tag pend">${icon('ask')}${pend()}</span>`;
  const hit = id => S.avoid.includes(id) ? ' hit' : '';
  let h = '';
  for (const g of S.schema.ingredients) {
    const v = it.ing[g.id];
    if (v === 'no' || !ok(g.id)) continue;
    const note = { broth: T('tBroth'), seasoning: T('tSeasoning'), unknown: '?' }[v];
    h += `<span class="tag${v === 'unknown' ? '' : hit(g.id)}">${icon(g.id)}${esc(L(g.name))}${note ? `<small>${note}</small>` : ''}</span>`;
  }
  if (it.spice && ok('spicy')) h += `<span class="tag hot${hit('spicy')}"><span class="ch">${chilis(it.spice)}</span>${T('s' + it.spice)}</span>`;
  if (S.menu.check && it.spice === null && !S.menu.guess) h += `<span class="tag">${icon('chili')}${T('spice')}<small>?</small></span>`;
  if (it.veg === 'yes' && (S.menu.guess ? ok('veg') : !isTypical(it))) h += `<span class="tag veg">${icon('leaf')}${T('veg')}</span>`;
  // 적힌 재료가 전부라고 읽히지 않게, 확인 안 된 칸이 남은 메뉴에는 그렇다고 붙인다
  if (S.menu.guess) return h && !full(it) ? h + `<span class="tag rest">${icon('ask')}${T('restTag')}</span>` : h;
  return h + typTag(it);
}
const LIST = () => S.lang === 'en' || S.lang === 'vi' ? ', ' : S.lang === 'ko' ? ' · ' : '、';
// 사파리는 keep-all 에서 '이에요(' 뒤에서 줄을 바꾼다. 여는 괄호를 다음 글자와 묶는다
const paren = s => esc(s).replace(/\([^\s()/+]{1,3}/g, '<span class="nb">$&</span>'); // 여는 괄호가 줄 끝에 혼자 남지 않게 앞 세 글자만 묶는다. 더 묶으면 큰 글자에서 (직화낙지볶음 이 화면 밖으로 나간다
const low = s => S.lang === 'en' || S.lang === 'vi' ? s.toLowerCase() : s;
// 부정문이라 'fish & seafood' 를 풀어 pork, fish or seafood 처럼 마지막에만 or 를 붙인다
const orList = a => { const or = { en: ' or ', vi: ' hoặc ' }[S.lang], x = or ? a.flatMap(s => s.split(' & ')) : a; return or && x.length > 1 ? x.slice(0, -1).join(', ') + or + x[x.length - 1] : x.join(S.lang === 'ko' ? '·' : '、'); };
function mark(it) {
  const v = verdict(it, S.avoid);
  if (v.state === 'none' || (it.soldout && v.state !== 'has')) return ['', '']; // 품절 메뉴에는 '먹을 수 있음' 표시를 붙이지 않는다
  if (v.state === 'ok') { // 고른 칸이 모두 사장님 확인일 때만 초록 확정 표시. 하나라도 짐작이면 통째로 '보통'이라고 한다
    const sure = S.avoid.every(a => certain(it, a)), x = S.avoid.filter(a => a !== 'spicy' && a !== 'veg').map(a => low(nameOf(a)));
    const say = (no, mild, veg) => esc([x.length && T(no, { x: orList(x) }), S.avoid.includes('spicy') && T(mild), S.avoid.includes('veg') && T(veg)].filter(Boolean).join(' · '));
    return ['ok', sure ? `<span class="vd ok">${icon('check')}<span>${say('sureNo', 'notSpicy', 'veg')}</span></span>` : `<span class="vd may">${icon('ask')}<span>${say('mayNo', 'mayMild', 'mayVeg')}<br>${T('mayCheck')}</span></span>`];
  }
  if (v.state === 'ask') return ['ask', known(it) ? `<span class="vd ask">${icon('ask')}${T('askX')}</span>` : ''];
  const maybe = w => !!it.guessed?.includes(w), list = f => v.why.filter(w => w !== 'spicy' && w !== 'veg' && f(w)).map(x => low(nameOf(x))).join(LIST());
  const sure = list(w => !maybe(w)), may = list(maybe);
  const txt = [sure && T('has', { x: sure }), may && T('mayHas', { x: may }), v.why.includes('spicy') && T(maybe('spicy') ? 'maySpicy' : 'isSpicy'), v.why.includes('veg') && !sure && !may && T(maybe('veg') ? 'mayNotVeg' : 'notVeg')].filter(Boolean).join(' · ');
  return ['has', `<span class="vd has">${v.why.filter(w => w !== 'veg').map(w => icon(w === 'spicy' ? 'chili' : w)).join('')}${esc(txt)}</span>`];
}
const val = v => T(v === 'unknown' && S.menu.check ? 'askOwner' : v);
// 범위 가격은 자리가 모자랄 때만 물결표 뒤에서 줄을 바꾼다. 숫자 가운데서는 바꾸지 않는다
const pay = (it, lang) => it.priceMax ? `<span class="rg">${won(it.price, lang, it.priceMax).replace(/^(.*[~〜–])(.*)$/, '<span class="nb">$1</span><wbr><span class="nb">$2</span>')}</span>` : won(it.price, lang);
const priceHTML = it => `<span class="pr">${pay(it, S.lang)}</span>`;
function itemHTML(it) {
  const [st, vd] = mark(it);
  return `<li class="item ${st} ${it.soldout ? 'sold' : ''} ${it.photo ? '' : 'nopic'}"><button type="button" data-item="${esc(it.id)}">
<span class="tx"><span class="nm">${esc(L(it.name))}</span>${same(it.name) ? '' : `<span class="ko" lang="ko" ${NT}>${esc(it.name.ko)}</span>`}${priceHTML(it)}${(t => t || !allPend() ? `<span class="tags">${t}</span>` : '')(tags(it))}${vd}</span>
${it.photo ? `<span class="ph"><img src="${esc(src(it))}" alt="" width="96" height="96" loading="lazy" decoding="async">${it.soldout ? `<b>${T('soldout')}</b>` : ''}</span>` : it.soldout ? `<span class="so">${T('soldout')}</span>` : ''}</button></li>`;
}
/* 표 테마: 재료를 열로 놓는다 (알레르기 표와 같은 방식) */
const glyph = { yes: 'check', broth: 'check', seasoning: 'check', unknown: 'ask' };
function rowHTML(it) {
  const [st] = mark(it);
  const cell = (id, v, label) => `<td class="c ${v} ${S.avoid.includes(id) ? 'on' : ''}">${v === 'no' ? '' : icon(glyph[v])}<span class="sr">${esc(label)}</span></td>`;
  const marks = known(it) ? S.schema.ingredients.map(g => cell(g.id, it.ing[g.id], T(it.ing[g.id] === 'no' && !certain(it, g.id) ? 'mayRow' : it.ing[g.id]))).join('') +
      `<td class="c sp ${S.avoid.includes('spicy') ? 'on' : ''}">${it.spice ? `<b>${it.spice}</b>` : it.spice === 0 ? '' : icon('ask')}<span class="sr">${it.spice ? T('s' + it.spice) : it.spice === null ? val('unknown') : T(certain(it, 'spicy') ? 'notSpicy' : 'mayMild')}</span></td>`
    : `<td class="pendc" colspan="${S.schema.ingredients.length + 1}">${pend()}</td>`;
  return `<tr class="item ${st} ${it.soldout ? 'sold' : ''}"><th scope="row"><button type="button" data-item="${esc(it.id)}"><span class="nm">${esc(L(it.name))}</span><span class="sub">${same(it.name) ? '' : `<span class="ko" lang="ko" ${NT}>${esc(it.name.ko)}</span>`}${it.soldout ? `<span class="so">${T('soldout')}</span>` : priceHTML(it)}${typTag(it)}</span></button></th>${marks}</tr>`;
}
const listHTML = items => S.theme !== 'ledger' || allPend() ? `<ul class="list">${items.map(itemHTML).join('')}</ul>`
  : `<table class="tbl"><thead><tr><td></td>${[...S.schema.ingredients.map(g => [g.id, g.id, L(g.name)]), ['spicy', 'chili', T('spice')]].map(([id, ic, n]) => `<th scope="col" class="${S.avoid.includes(id) ? 'on' : ''}">${icon(ic)}<span>${esc(n)}</span></th>`).join('')}</tr></thead><tbody>${items.map(rowHTML).join('')}</tbody></table>`;

// 하단 띠의 개수. 음료만 되는데 먹을 음식이 있는 줄 알지 않게 음식과 음료를 나눠 말한다
// 재료도 확인 전인 가게에서 기름만 확인 전이라고 하면 재료는 확인한 것으로 읽힌다
const oil = all => T(S.menu.guess && !all ? 'pendPv' : 'oil');
const okText = () => {
  const { food: n, drink: m } = okCount(S.menu.items, S.avoid);
  // 세는 메뉴가 모두 확인된 값일 때만 '보통'을 뺀다
  const left = S.menu.items.filter(i => !i.soldout && verdict(i, S.avoid).state === 'ok'), all = left.every(i => S.avoid.every(a => certain(i, a))), may = all ? 'ok' : 'may';
  const k = mealCount(S.menu.items, S.avoid), small = (...x) => ` <small>${x.filter(Boolean).join(' · ')}</small>`;
  // 남은 메뉴가 확인 전이라서 0개일 때 "없어요"라고 하면 모두 들어 있다는 말이 된다
  if (S.menu.guess && !(n || m) && S.menu.items.some(i => verdict(i, S.avoid).state === 'ask')) return T('ownerAsk');
  if (!k || !(n || m)) return T(n ? may + (m ? 'Both' : 'N') : m ? may + 'Drink' : 'okNone', { n, m });
  // 식사와 추가 메뉴를 나눠 적은 가게. 추가 메뉴만 남았는데 식사가 있는 줄 알지 않게 한다
  return n ? T(may + 'N', { n }) + small(T('split', { a: k.meal, b: k.addon })) + small(m && T('drinkN', { m }), oil(all)) : T(may + 'Drink', { n, m }) + small(oil(all));
};

/* ---------- 사장님의 한 그릇 ---------- */
// 시트에 추천 메뉴와 말씀이 있을 때만 나온다. 외국어 화면에는 번역 아래에 한국어 원문을 같이 둔다. 번역이 없으면 원문만 보인다
const quote = s => isBlank(s) ? esc(s) : `“${paren(s)}”`;
function pickHTML() {
  const v = pickView(S.menu, S.avoid); if (!v) return '';
  const { it, say } = v, own = S.lang !== 'ko' && say[S.lang];
  const words = !say.ko ? '' : `${own ? `<span class="rs">${quote(own)}</span>` : ''}<span class="${own ? 'rk' : 'rs'}" lang="ko" ${NT}>${quote(say.ko)}</span>`;
  const state = v.state === 'ask' ? `<span class="vd ask">${icon('ask')}${T('ownerAsk')}</span>` : v.state === 'ok' ? mark(it)[1] : '';
  const name = it ? `<span class="nm">${esc(L(it.name))}</span>${same(it.name) ? '' : `<span class="ko" lang="ko" ${NT}>${esc(it.name.ko)}</span>`}${priceHTML(it)}` : `<span class="nm" lang="ko" ${NT}>${esc(v.blank)}</span>`;
  const body = `<span class="rb"><span class="tx">${name}</span>${it && it.photo ? `<span class="rp"><img src="${esc(src(it))}" alt="" width="76" height="76" decoding="async"></span>` : ''}</span>${words}${state}`;
  return `<div class="rec"><h2>${T('owner')}</h2>${it ? `<button type="button" ${it.group ? `data-cat="${esc(it.group)}"` : `data-open="item:${esc(it.id)}"`}>${body}</button>` : `<div class="rx">${body}</div>`}${S.menu.sample ? `<p class="rd">${T('ownerDemo')}</p>` : ''}</div>`;
}

/* ---------- 화면 ---------- */
function render() {
  const m = S.menu;
  document.documentElement.lang = LANG[S.lang][1];
  document.documentElement.dataset.theme = S.theme;
  document.title = L(m.name);
  const cats = m.categories.map(c => ({ c, items: m.items.filter(i => i.cat === c.ko) })).filter(x => x.items.length);
  const chosen = AVOID().filter(a => S.avoid.includes(a.id));
  // 추천 칸이 없는 사장님 확인용 링크는 띠와 안내로 작은 휴대폰의 첫 화면이 차서, 가게 안내를 메뉴 아래에 둔다
  const low = m.check && !m.guess && !m.pick, notices = m.notices.map(n => `<p class="note">${paren(L(n))}</p>`).join('');
  app.innerHTML = `${m.preview ? `<p class="pv" role="note"><b lang="ko">${tr('ko', m.check ? 'previewCheck' : 'preview')}</b>${S.lang === 'ko' ? '' : `<span>${T(m.check ? 'previewCheck' : 'preview')}</span>`}</p>` : ''}${introHTML()}<header class="top"><div class="bar"><h1><span>${esc(L(m.name))}</span></h1>
<button type="button" class="lang" ${NT} data-open="lang" aria-label="${T('lang')}: ${LANG[S.lang][0]}">${icon('globe')}${LANG[S.lang][0]}${icon('down', 'sm')}</button></div>
${L(m.about) ? `<p class="about">${esc(L(m.about))}</p>` : ''}<p class="how">${T({ tablet: 'orderTablet', kiosk: 'orderKiosk' }[m.order] || 'order')}</p></header>${topNote()}${pickHTML()}
<nav class="tabs" aria-label="${T('all')}"><div class="scr">${cats.map((x, i) => `<a href="#c${i}">${esc(L(x.c))}</a>`).join('')}</div><button type="button" class="more" data-open="cats" aria-label="${T('all')}">${icon('down')}</button></nav>
<main>${m.check && !m.guess && m.items.some(asking) && T('askOwnerNote') ? `<p class="note typn">${T('askOwnerNote')}</p>` : ''}${low ? '' : notices}
${cats.map((x, i) => `<section id="c${i}"><h2>${esc(L(x.c))}</h2>${x.c.note ? `<p class="note">${paren(L(x.c.note))}</p>` : ''}${listHTML(x.items)}</section>`).join('')}
${low ? notices : ''}<footer><h2>${T('legend')}</h2>${legendHTML()}<p>${T('allergy')}</p>${S.menu.items.some(known) ? `<p>${T('vegNote')}</p>` : ''}${m.items.some(i => i.photo) ? `<p>${T('photoNote')}</p>` : ''}${m.items.some(i => i.draft.includes(S.lang)) ? `<p>${T('draft')}</p>` : ''}
${m.credits.length ? `<details><summary>${T('photos')}</summary><ul>${m.credits.map(c => `<li><a href="${esc(c.source)}" rel="noopener" target="_blank">${esc(c.title)}</a>, ${esc(c.by)}, <a href="${esc(c.license_url)}" rel="noopener" target="_blank">${esc(c.license)}</a></li>`).join('')}</ul></details>` : ''}<p>${T('counted')}</p>${makerHTML()}${cheerHTML()}</footer></main>
<div class="dock"><button type="button" class="dl" ${NT} data-open="lang" aria-label="${T('lang')}: ${LANG[S.lang][0]}">${icon('globe')}<span>${LANG[S.lang][0]}</span></button>${!m.items.some(known) ? '' : chosen.length ? `<button type="button" class="cta set${mealCount(m.items, []) ? ' two' : ''}" data-open="avoid">${chosen.length > 1 || mealCount(m.items, []) ? '' : `<span class="pick">${icon(chosen[0].ic)}</span>`}<span class="n" aria-live="polite">${okText()}</span><span class="ed">${T('edit')}</span></button>`
    : `<button type="button" class="cta" data-open="avoid">${T('pick')}</button>`}</div>`;
  $$('.ph img').slice(0, 2).forEach(i => { i.loading = 'eager'; }); // 첫 화면에 보이는 사진은 미루지 않는다
  try { spy(); } catch (e) { console.error(e); } // 탭 밑줄이 안 되더라도 메뉴는 보여 준다
}
// 재료가 어디까지 확인됐는지 가게 이름 아래에 한 번만 사실대로 말한다. 모두 확인된 가게에는 없다(2026-12-31 오너 결정)
const topNote = () => { const p = progress(S.menu.items); return p === 'all' ? '' : `<p class="note penda">${icon('ask')}<span>${T(p === 'some' ? 'partAll' : S.menu.items.some(known) ? 'guessAll' : 'pendingAll')}</span></p>`; };
// 견본을 한국어로 열면(대개 사장님) 외국어 메뉴판이라는 것을 맨 위에서 알린다. 실제 가게 화면에는 나오지 않는다.
const introHTML = () => S.lang !== 'ko' || !(S.menu.sample || S.menu.preview) ? '' : `<div class="intro"><p>${T('intro')}</p><div>${Object.entries(LANG).filter(([k]) => k !== 'ko').map(([k, [n, code]]) => `<button type="button" data-lang="${k}" lang="${code}">${n}</button>`).join('')}</div></div>`;
// 견본 맨 아래에 서포터즈 표기. 로고는 사용 허락을 받아 stores.json 의 g20_logo.show 를 켰을 때만 나온다. 문의처는 정해졌을 때만 붙인다.
const makerHTML = () => {
  if (!S.menu.sample && !S.contact) return '';
  const m = /^@([\w.]+)$/.exec(S.contact);
  const to = m ? `<a href="https://www.instagram.com/${m[1]}/" rel="noopener" target="_blank">${esc(S.contact)}</a>` : esc(S.contact);
  return `<div class="maker">${S.menu.sample ? `${S.logo ? `<img src="${esc(S.logo)}" alt="G20">` : ''}<p>${T('makerOf')}</p>` : ''}${S.contact ? `<p>${T('contact')}: ${to}</p>` : ''}</div>`;
};
// 맨 아래 G20 유치 응원 한 줄과 인천시 서명 페이지 링크(2027-01-01 오너 결정). 응원하는 쪽은 서포터즈이고 가게가 아니다. 공개한 가게와 샘플에만 나온다
const cheerHTML = () => !S.cheer || S.menu.preview || [slug, home].some(s => S.cheer.except.includes(s)) ? '' : `<div class="cheer"><p>${T('cheer')}</p><a href="${esc(S.cheer.url)}" rel="noopener noreferrer" target="_blank" data-cheer>${T('cheerGo')}</a><p class="cn">${T('cheerNote')}</p></div>`;
// 재료 확인 전인 가게: 고르기가 없으면 물음표만, 있으면 고른 뒤에 나오는 표시만 설명한다
const legendHTML = () => allPend() ? `<ul class="legend">${S.menu.guess ? S.schema.ingredients.map(g => `<li>${icon(g.id)}${esc(fullName(g))}</li>`).join('') + `<li>${icon('chili')}${T('spicy')}</li>` : ''}<li>${icon('ask')}${pend()}</li></ul>` : `<ul class="legend">${S.schema.ingredients.map(g => `<li>${icon(g.id)}${esc(fullName(g))}</li>`).join('')}
<li>${icon('leaf')}${T('veg')}</li>${[1, 2, 3].map(n => `<li><span class="ch">${chilis(n)}</span>${T('s' + n)}</li>`).join('')}${!S.menu.items.every(isTypical) ? `<li>${icon('ask')}${S.menu.items.every(i => i.checked) ? T('pending') : pend()}</li>` : S.menu.items.some(asking) ? `<li>${icon('ask')}${val('unknown')}</li>` : ''}</ul>`;

let onScroll = null, tabsRO = null, dockRO = null;
/* ---------- 움직임 ---------- */
// 움직임과 관찰은 꾸밈이다. 막히거나 첫 장면(투명)에서 멈춰도 메뉴는 보여야 해서, 끝났을 때쯤 지워 원래 모습으로 돌려놓는다(CHECKLIST T18)
const still = window.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };
const move = (el, frames, o) => { try { const a = el.animate(frames, o); setTimeout(() => a.cancel(), o.duration + (o.delay || 0) + 300); } catch { /* 움직임 없이 보여 준다 */ } };
const RO = window.ResizeObserver || class { constructor(f) { this.f = f; } observe() { this.f(); } disconnect() {} };
const fadeIn = (el, o = {}) => { if (el && !still.matches) move(el, [{ opacity: 0, transform: `translateY(${o.y || 0}px)` }, { opacity: 1, transform: 'none' }], { duration: o.d || 160, delay: o.w || 0, easing: 'cubic-bezier(0,0,.2,1)', fill: 'backwards' }); };
// 재료를 고른 결과. 시트가 내려가는 중간부터 화면에 보이는 메뉴만 위에서 차례로 표시한다. 재료 이름과 아이콘은 늦추지 않는다.
function reveal() {
  if (still.matches) return;
  $$('.item').filter(x => { const r = x.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).forEach((x, i) => {
    const w = 120 + Math.min(i, 4) * 30;
    $$('.vd', x).forEach(v => fadeIn(v, { d: 200, w, y: 4 }));
    if (x.classList.contains('has')) move(x, [{ backgroundColor: 'transparent' }, { backgroundColor: getComputedStyle(x).backgroundColor }], { duration: 200, delay: w, easing: 'cubic-bezier(0,0,.2,1)', fill: 'backwards' });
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
    if (a) scr.scrollLeft = a.offsetLeft - 20;
  };
  if (onScroll) removeEventListener('scroll', onScroll);
  addEventListener('scroll', onScroll = upd, { passive: true });
  upd();
  // 글꼴이 늦게 떠서 탭 폭이 바뀌어도 밑줄을 맞춘다. 휴대폰을 돌려 탭 줄의 폭이 바뀌면 지금 분류를 다시 보이는 곳에 둔다
  tabsRO?.disconnect(); if (bar) { let wide = scr.clientWidth; tabsRO = new RO(() => { place(); if (scr.clientWidth !== wide) { wide = scr.clientWidth; if (links[cur]) scr.scrollLeft = links[cur].offsetLeft - 20; } }); [scr, ...links].forEach(a => tabsRO.observe(a)); }
  // 글자를 크게 보면 하단 띠가 높아진다. 너무 높으면(보통 크기에서는 80px 이하) 띠의 글자를 줄이고(눕히는 도중 잠깐 높아졌다 돌아오면 다시 되돌린다), 마지막 메뉴가 가려지지 않게 그만큼 비워 둔다
  dockRO?.disconnect(); const dock = $('.dock'); dockRO = new RO(() => requestAnimationFrame(() => { dock.classList.remove('tall'); if (dock.lastElementChild.offsetHeight > 90) dock.classList.add('tall'); app.style.paddingBottom = `${dock.offsetHeight + 18}px`; })); dockRO.observe(dock);
}

/* ---------- 아래에서 올라오는 시트 ---------- */
const head = title => `<div class="sh"><h2 tabindex="-1">${esc(title)}</h2><button type="button" class="xb" data-close aria-label="${T('close')}">${icon('x')}</button></div>`;
const views = {
  lang: () => head(T('lang')) + `<ul class="opts" ${NT}>${Object.entries(LANG).map(([k, [n, code]]) => `<li><button type="button" data-lang="${k}" lang="${code}" aria-pressed="${k === S.lang}"><span>${n}</span>${icon('check')}</button></li>`).join('')}</ul>`,
  cats: () => head(T('all')) + `<ul class="opts">${$$('.tabs a').map(a => `<li><button type="button" data-go="${a.getAttribute('href').slice(1)}"><span>${a.innerHTML}</span></button></li>`).join('')}</ul>`,
  avoid: () => head(T('pick')) + `<p class="help">${T('pickHelp')}</p><ul class="opts chk">${AVOID().map(a => `<li><label><input type="checkbox" value="${a.id}" ${S.avoid.includes(a.id) ? 'checked' : ''}>${icon(a.ic, 'lg')}<span>${esc(a.name)}</span><i>${icon('check')}</i></label></li>`).join('')}</ul><p class="help fine">${T('vegNote')}${S.lang === 'zh' || S.lang === 'ja' ? '' : ' '}${T('allergy')}${S.menu.guess || mealCount(S.menu.items, []) ? (S.lang === 'zh' || S.lang === 'ja' ? '' : ' ') + T(S.menu.guess ? 'pendingAll' : 'oilNote') : ''}</p>
<div class="act"><button type="button" class="ghost" data-clear>${T('clear')}</button><button type="button" class="cta" data-apply>${T('apply')}</button></div>`,
  item: id => {
    const it = S.menu.items.find(i => i.id === id); if (!it) return '';
    const vd = mark(it)[1];
    const row = (ic, n, v, txt) => `<li class="${v}">${icon(ic, 'lg')}<span>${esc(n)}</span><em>${txt}</em></li>`;
    const typ = isTypical(it), sure = S.menu.guess ? sureCells(it) : null, on = a => !sure || sure.includes(a), rest = k => `<p class="pendbox">${icon('ask')}${T(k)}</p>`, list = !known(it) || (sure && !sure.length) ? rest('pendingLong') : `${typ && !sure ? `<p class="pendbox typb">${icon('ask')}<span>${T('typicalNote')}${S.lang === 'zh' || S.lang === 'ja' ? '' : ' '}${T('typicalAsk')}</span></p>` : ''}<ul class="ing">${S.schema.ingredients.filter(g => on(g.id)).sort((a, b) => (it.ing[a.id] === 'no') - (it.ing[b.id] === 'no')).map(g => row(g.id, fullName(g), it.ing[g.id], it.ing[g.id] === 'no' && !certain(it, g.id) ? T('mayRow') : val(it.ing[g.id]))).join('')}
${!on('spicy') ? '' : row('chili', T('spice'), it.spice === null ? 'unknown' : it.spice ? 'yes' : 'no', it.spice === null ? val('unknown') : it.spice ? T('s' + it.spice) : T(certain(it, 'spicy') ? 'notSpicy' : 'mayMild'))}
${!on('veg') || (typ && !sure && it.veg === 'yes') ? '' : row('leaf', T('veg'), 'v-' + it.veg, { yes: T('veg'), no: T('vegNo'), unknown: val('unknown') }[it.veg])}</ul>${sure ? full(it) ? '' : rest('pendingRest') : typ ? '' : `
<p class="chkd">${icon('check')}${T(S.menu.sample ? 'checkedDemo' : 'checked')} <time datetime="${it.checkedOn}">${it.checkedOn.replace(/-/g, '.')}</time></p>`}`;
    return `<div class="det">${it.photo ? `<img class="big" src="${esc(src(it))}" alt="">` : ''}${head(L(it.name))}
<p class="dn">${same(it.name) ? '' : `<span lang="ko" ${NT}>${esc(it.name.ko)}</span>`}${it.soldout ? `<b>${T('soldout')}</b>` : ''}</p><p class="dp">${pay(it, S.lang)}</p>
${L(it.desc) ? `<p class="ds">${esc(L(it.desc))}</p>` : ''}${vd ? `<p class="dv">${vd}</p>` : ''}<h3>${T('ingredients')}</h3>${list}<p class="help">${T('allergy')}</p></div>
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
    const title = s => esc(s).replace(/\. (?=\d)/g, '.\u00a0'); // 메뉴 이름은 문장이 아니다. '(min. / 2 people)'처럼 끊기지 않게 한다
    const own = (cls, s, f = lines) => S.lang === 'ko' ? '' : `<p class="${cls}" lang="${LANG[S.lang][1]}">${f(s)}</p>`;
    return head(T('showHelp')) + `<div class="staff" lang="ko"><p ${NT} class="sn${long > 11 ? ' xs' : long > 8 ? ' s' : ''}">${paren(it.name.ko)}</p>${same(it.name) ? '' : own('so2', L(it.name), title)}<p class="sp" ${NT}>${pay(it, 'ko')}</p>${say.map(([k, a, b]) => `<p class="sq" ${NT}>${lines(tr('ko', k, a))}</p>${own('so2', T(k, b))}`).join('')}${note.length ? `<div class="also">${note.map(([k, a, b]) => `<p ${NT}>${esc(tr('ko', k, a))}</p>${own('so3', T(k, b))}`).join('')}</div>` : ''}</div>`;
  },
};
// 보던 자리 = 분류 탭 바로 아래에 보이는 메뉴와 그 높이. 재료 표시가 붙거나 글자가 긴 언어로 바뀌어 화면이 길어져도 같은 메뉴를 같은 자리에 둔다
let spot = null;
function where() {
  const bar = $('.tabs')?.getBoundingClientRect(); if (!bar) return { y: scrollY };
  const one = $('.item [data-item]');
  if (bar.top > 1) return S.menu.pick && scrollY > 1 && one ? { y: scrollY, top: one.closest('.item').getBoundingClientRect().top, find: `[data-item="${one.dataset.item}"]` } : { y: scrollY }; // 맨 위 머리띠가 보일 때. 추천 칸이 사라져도 보던 메뉴가 밀리지 않게 한다
  const line = S.theme === 'rail' ? 0 : bar.bottom, all = $$('.item, footer').map(e => [e, e.getBoundingClientRect()]);
  const [e, r] = all.find(([, r]) => r.bottom > line + 40) || []; if (!e) return { y: scrollY };
  return { y: scrollY, top: r.top, find: e.matches('.item') ? `[data-item="${$('[data-item]', e).dataset.item}"]` : 'footer' };
}
function put(w) {
  if (!w) return;
  const e = w.find && $(w.find), box = e && (e.closest('.item') || e), y = box ? scrollY + box.getBoundingClientRect().top - w.top : w.y;
  if (Math.abs(y - scrollY) > .5) scrollTo(0, y);
}
// 스크롤 자리는 늘 우리가 되돌린다. 브라우저에 맡기면 크롬은 재료를 고르기 전의 자리로 튕기고, 사파리는 메뉴를 그리기 전에 되돌려 새로고침하면 맨 위로 간다
const byUs = () => { try { history.scrollRestoration = 'manual'; } catch { /* 옛 브라우저 */ } };
const seatKey = `seat:${slug}`;
const keepSeat = () => { if (S.menu && $('.tabs')) try { sessionStorage.setItem(seatKey, JSON.stringify(spot || where())); } catch { /* 저장이 막혀 있으면 맨 위에서 다시 본다 */ } };
addEventListener('pagehide', keepSeat); document.addEventListener('visibilitychange', () => { if (document.hidden) keepSeat(); });
// 새로고침했거나 다른 곳에 갔다 돌아왔을 때만 보던 자리로 간다. QR 을 새로 찍으면 맨 위부터 본다
const lastSeat = () => { try { return performance.getEntriesByType('navigation')[0].type === 'navigate' ? null : JSON.parse(sessionStorage.getItem(seatKey)); } catch { return null; } };
let again = null; // 크롬이 창을 스스로 닫은 뒤 기록을 되돌릴 때 한 번 더 맞출 자리. 그사이 손님이 화면을 밀면 버린다
for (const e of ['touchstart', 'wheel']) addEventListener(e, () => { again = null; }, { passive: true });
// 창을 닫고 초점을 돌려주면 아이폰은 손가락으로 쓰는 중에도 키보드용 테두리를 그린다. 손가락으로 쓰는 동안은 숨기고, 글쇠를 누르면 다시 보인다(base.css 의 .touch)
const byTouch = on => document.documentElement.classList.toggle('touch', on);
for (const e of ['pointerdown', 'touchstart']) addEventListener(e, () => byTouch(true), { passive: true, capture: true });
addEventListener('keydown', e => { if (/^(Tab|Enter|Escape| |Home|End|Page|Arrow)/.test(e.key)) byTouch(false); }, true);
let refocus = '.dock .cta';
let stack = [], closing = 0, afterShut = null, moving = 0, opened = 0, settle = 0;
function show(key) {
  const [v, arg] = key.split(':');
  const html = views[v]?.(arg); if (!html) return;
  clearTimeout(closing); closing = 0; afterShut = null; // 닫히는 중에 다른 메뉴를 누르면 닫기를 취소한다
  sheet.className = 'v-' + v; sheet.innerHTML = html;
  if (!sheet.open) {
    try { sheet.showModal(); } catch { plain(); sheet.showModal(); }
    document.documentElement.classList.add('lock'); document.addEventListener('touchmove', hold, { passive: false }); opened = performance.now(); delete sheet.dataset.set;
    clearTimeout(settle); settle = setTimeout(() => { if (!closing) sheet.dataset.set = ''; }, 500); // 올라오는 움직임이 멈춰 버려도 창은 제자리에 온다
  }
  sheet.scrollTop = 0; try { $('h2', sheet)?.focus({ preventScroll: true }); } catch { /* 초점을 못 옮겨도 창은 쓴다 */ }
}
function open(key) {
  if (!stack.length) { refocus = key === 'lang' ? '.dock .dl' : '.dock .cta'; spot = where(); }
  stack.push(key);
  try { history.pushState({ sheet: [...stack], n: depth() + 1 }, ''); } catch { /* 사파리는 짧은 동안 많이 열면 막는다. 기록 없이 연다 */ }
  byUs(); show(key);
  if (key.startsWith('item:')) count(`menu/${slug}/${key.slice(5)}`);
  if (key.startsWith('staff:')) count(`staff/${slug}`);
}
function shut() {
  stack = []; if (closing) return;
  if (marked) { marked = false; if (S.avoid.length) once(`filter/${slug}`); S.avoid.forEach(a => once(`avoid/${slug}/${a}`)); reveal(); }
  if (still.matches || !sheet.open) return shutNow();
  delete sheet.dataset.set; sheet.classList.add('out'); closing = setTimeout(shutNow, 200); // base.css 의 닫는 시간과 같다
}
function shutNow() {
  clearTimeout(closing); closing = 0; sheet.classList.remove('out'); sheet.close(); document.documentElement.classList.remove('lock'); document.removeEventListener('touchmove', hold);
  put(spot); spot = null;
  const f = afterShut; afterShut = null; f?.();
  const at = document.activeElement;
  if (!sheet.open && (!at || at === document.body || sheet.contains(at))) try { $(refocus)?.focus({ preventScroll: true }); } catch { /* 초점은 없어도 된다 */ } // 메뉴를 다시 그려 원래 버튼이 없어졌을 때. 화면 낭독기가 맨 처음으로 돌아가지 않게 한다
}
// 손님이 언어를 직접 고르면 주소의 ?lang= 을 지운다. 남겨 두면 새로고침할 때 링크의 언어로 돌아간다. 시트가 닫혀 원래 기록으로 돌아온 뒤에 지운다.
const swap = (s, u) => { try { history.replaceState(s, '', u); } catch { /* 주소를 못 바꿔도 메뉴는 보여 준다 */ } };
let picked = false;
const dropLang = () => { const u = new URLSearchParams(location.search); if (picked && u.has('lang')) { u.delete('lang'); swap(history.state, '?' + u); } };
// 휴대폰 뒤로가기 = 시트 한 장 닫기
const land = keys => { clearTimeout(moving); moving = 0; stack = [...keys]; stack.length ? show(stack[stack.length - 1]) : (sheet.open || locked()) && shut(); };
// 답을 기다리는 사이 브라우저가 창을 먼저 닫았으면 창은 없는데 잠금만 남아 있다. 그때도 끝까지 닫는다
const locked = () => document.documentElement.classList.contains('lock');
// 답이 1초 넘게 늦으면 우리가 먼저 화면을 바꾼다(late). 그 뒤에 온 답은 화면을 건드리지 않고, 브라우저 기록만 지금 화면에 맞춘다
let late = false;
addEventListener('popstate', e => {
  byUs(); if (again) { const w = again; again = null; put(w); requestAnimationFrame(() => put(w)); }
  if (!late) { dropLang(); return land(e.state?.sheet || []); }
  const n = depth(), want = stack.length; late = false;
  if (n > want) { late = true; try { history.go(want - n); } catch { late = false; } }
  else if (want) try { history[n < want ? 'pushState' : 'replaceState']({ sheet: [...stack], n: Math.min(n + 1, want) }, ''); } catch { /* 기록이 안 맞아도 닫기는 된다 */ }
  else dropLang();
});
function go(n, keys) {
  moving = setTimeout(() => { late = true; land(keys); }, 1000);
  try { history.go(-n); } catch { land(keys); }
}
// 브라우저 기록에 우리가 쌓은 장 수. 이보다 많이 뒤로 가면 메뉴판을 떠난다
const depth = () => { const s = history.state; return s?.n ?? s?.sheet?.length ?? 0; };
// 기록을 n 장 되돌리고 keys 화면이 된다. 답을 기다리는 동안 또 누른 것은 버리고(두 번 누르면 메뉴판을 떠난다), 답이 안 오면 직접 닫는다
function rewind(n, keys) {
  if (closing || moving) return;
  if (!n || late) return land(keys); // 아직 답을 못 받은 뒤로가기가 있으면 더 부탁하지 않는다. 겹치면 메뉴판을 떠난다
  go(n, keys);
}
const back = after => { if (closing || moving) return; if (after) afterShut = after; stack.length ? rewind(depth(), []) : shut(); };
const backOne = () => rewind(history.state?.sheet?.length === stack.length ? Math.min(depth(), 1) : 0, stack.slice(0, -1));
sheet.addEventListener('cancel', e => { e.preventDefault(); backOne(); });
// 크롬은 뒤로가기나 Esc 를 거푸 누르면 우리에게 묻지 않고 창을 닫는다. 그대로 두면 메뉴가 잠긴 채 스크롤이 안 된다
sheet.addEventListener('close', () => { if (sheet.open || !stack.length || moving) return; const n = depth(); stack = []; again = n && !late ? spot : null; shutNow(); if (n && !late) try { history.go(-n); } catch { /* 창은 이미 닫혔다 */ } });
// 메뉴를 빠르게 두 번 누르면 두 번째는 막 올라온 창에 떨어진다. 바로 닫히거나 다른 것이 눌리지 않게 버린다
sheet.addEventListener('click', e => { if (e.isTrusted && performance.now() - opened < 300) { e.stopPropagation(); e.preventDefault(); } }, true);
// 창 뒤의 메뉴가 같이 밀리지 않게 한다. 아이폰은 overflow:hidden 을 안 지키는 버전이 있고(WebKit 299084, 240860), 넘치지 않는 창에는 overscroll-behavior 가 안 먹는다(WebKit 243452). 확대해서 볼 때는 막지 않는다
// 창에만 걸면 크롬은 창 바깥(어두운 곳)을 밀 때 부르지 않는다. 문서에 걸되, 평소 스크롤이 느려지지 않게 창이 열린 동안만 건다
function hold(e) {
  const inside = e.target !== sheet && sheet.contains(e.target);
  if (e.cancelable && e.touches.length === 1 && !(window.visualViewport?.scale > 1.01) && !(inside && sheet.scrollHeight > sheet.clientHeight + 1)) e.preventDefault();
}
sheet.addEventListener('click', e => { if (e.target === sheet) back(); });
document.addEventListener('click', e => { if (sheet.open && $('.nodlg') && (e.target === document.body || e.target === document.documentElement)) back(); });

const keepY = f => { const w = sheet.open && spot || where(); f(); put(w); };
document.addEventListener('click', e => {
  if (e.target.closest('[data-cheer]')) count(`cheer/${slug}`); // 서명 페이지로 이동한 수. 서명을 마친 수가 아니다
  const b = e.target.closest('button, .tabs a'); if (!b) return;
  const d = b.dataset;
  if (b.matches('.tabs a')) { e.preventDefault(); return jump(b.getAttribute('href').slice(1)); }
  if (d.cat) return jump('c' + S.menu.categories.filter(c => S.menu.items.some(i => i.cat === c.ko)).findIndex(c => c.ko === d.cat)); // 추천 칸이 분류를 권할 때
  if (d.item) open('item:' + d.item);
  else if (d.open) open(d.open);
  else if ('close' in d) backOne();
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
  goal = +id.slice(1); release(700); onScroll?.();
  const off = S.theme === 'rail' ? 8 : nav.offsetHeight;
  const top = s.getBoundingClientRect().top + scrollY - off + 1;
  try { scrollTo({ top, behavior: still.matches ? 'auto' : 'smooth' }); } catch { scrollTo(0, top); }
}
document.addEventListener('error', e => { if (e.target.tagName === 'IMG') e.target.closest('.ph, .rp, .big')?.remove(); }, true);

/* ---------- 시작 ---------- */
const json = u => fetch(u).then(r => { if (!r.ok) throw Object.assign(new Error(`${u} ${r.status}`), { status: r.status }); return r.json(); });
const wait = ms => new Promise(r => setTimeout(r, ms));
// 가게 와이파이가 한 번 끊긴 것으로 실패 화면을 내지 않게, 답을 못 받았을 때만 한 번 더 받아 본다
const load = u => json(u).catch(e => e.status && e.status < 500 ? Promise.reject(e) : wait(700).then(() => json(u)));
const shop = async () => { const m = await load(`data/${slug}.json${V}`); if (!m.same) return m; home = m.same; const t = await load(`data/${home}.json${V}`); return m.open ? { ...t, preview: false, check: false } : t; }; // open: 공개를 허락한 손님용 주소. 내용은 확인용 링크와 같고 띠와 확인용 문구만 없다
async function live(snap) { // 구글 시트가 연결돼 있으면 가격과 품절만 받아 온다. 실패하면 저장본을 그대로 쓴다.
  const u = new URL(snap.live); if (u.origin !== 'https://docs.google.com') return;
  const stop = new AbortController(); setTimeout(() => stop.abort(), 6000); // AbortSignal.timeout 은 iOS 15 에 없다
  const r = await fetch(u, { signal: stop.signal }); if (!r.ok) return;
  S.menu = applySheet(snap, parseCSV(await r.text()), S.schema);
  if (!sheet.open || closing) keepY(render);
}
// 모듈 맨 바깥에서 await 하지 않는다. iOS 15~26 의 사파리는 이 문법을 온전히 지원하지 않는다(WebKit 242740)
(async () => { try {
  const cfgLate = json('config.json' + V).catch(() => ({})), from = q.get('src');
  const [schema, menu] = await Promise.all([load('schema.json' + V), (slug ? shop() : Promise.reject(Object.assign(new Error('주소에 가게가 없음'), { status: 404 }))).catch(e => { e.gone = e.status === 404; throw e; })]);
  S.schema = schema; S.menu = menu; S.theme = ['harbor', 'signal', 'ledger', 'rail'].includes(q.get('theme')) ? q.get('theme') : menu.theme;
  const begin = cfg => { S.contact = cfg.contact || ''; S.logo = cfg.g20Logo || ''; S.cheer = cfg.cheer || null; setup(cfg, q.get('preview') === '1' || slug.startsWith('check-') || !!menu.preview); scan(slug, from); once(`lang/${slug}/${S.lang}`); };
  // 설정 파일은 집계와 문의처에만 쓴다. 늦으면 메뉴부터 보여 준다
  const cfg = await Promise.race([cfgLate, wait(800)]);
  if (cfg) begin(cfg); else cfgLate.then(c => { begin(c); if ((S.contact || S.logo || S.cheer) && !sheet.open) keepY(render); });
  // 손님이 주소를 친구에게 보내면 그건 QR 스캔이 아니다. 센 뒤에 표시를 지운다(q 는 옛 QR)
  if (q.has('src') || q.has('q')) { q.delete('src'); q.delete('q'); swap(history.state, '?' + q); }
  if (menu.items.some(known)) S.avoid = AVOID().map(a => a.id).filter(id => (store.get(avoidKey) || '').split(',').includes(id)); // 지금 없는 재료 이름은 버린다
  byUs(); render(); const seat = lastSeat(); put(seat); fadeIn($('main'));
  // 시트를 연 채 새로고침하면(휴대폰이 탭을 다시 읽을 때도) 브라우저 기록에는 시트가 남아 있다. 보던 시트를 그대로 열어야 뒤로가기와 X 가 맞는다
  const kept = history.state?.sheet;
  if (kept) { stack = [...kept]; spot = seat || where(); show(stack[stack.length - 1]); if (!sheet.open) { stack = []; spot = null; swap(null, location.search); } }
  if (menu.live) live(menu).catch(() => {});
} catch (e) {
  console.error(e);
  document.documentElement.lang = LANG[S.lang][1];
  app.innerHTML = `<div class="boot">${e.gone ? `<h1>${T('gone')}</h1><p>${T('goneHelp')}</p>` : `<h1>${T('fail')}</h1><p>${T('failHelp')}</p><button type="button" class="cta" data-retry>${T('retry')}</button>`}</div>`;
} })();
