// 시트(CSV) → 메뉴 데이터. 화면과 무관한 순수 함수만 둔다. tools/core.py 와 같은 규칙이고 tests/ 에서 서로 대조한다.
// 원칙: 재료 정보가 애매하면 보여 주지 않는다. 모르는 값은 '없음'이 아니라 '모름'이다.

export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => r.some(c => c.trim()))
    .map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

const YES = new Set(['예', 'O', 'o', 'Y', 'y', 'TRUE', 'true', '✓']);
export const isYes = v => YES.has(v || '');
export const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');

// '25,000~55,000원'처럼 낮은 값부터 적은 범위만 [25000, 55000] 으로 읽는다. 아니면 null
export function priceRange(v) {
  const m = /^(\d+)[~〜～](\d+)$/.exec((v || '').replace(/[,원₩\s]/g, ''));
  return m && Number(m[1]) < Number(m[2]) ? [Number(m[1]), Number(m[2])] : null;
}
// 범위 가격이면 가장 낮은 값. 높은 값은 메뉴의 priceMax 에 따로 둔다
export function price(v) {
  const s = (v || '').replace(/[,원₩\s]/g, ''), r = priceRange(v);
  return /^\d+$/.test(s) ? Number(s) : r ? r[0] : null;
}
// 상대 경로와 https 만 허용
export const photo = v => /^https:\/\//.test(v) || /^[\w-]+\.(jpe?g|png|webp)$/i.test(v) ? v : '';

// 이름과 재료가 서로 어긋나면(제육볶음인데 돼지고기 없음, 채식인데 고기) 확인 표시가 있어도 믿지 않는다.
export function contradicts(it, schema) {
  const id = Object.fromEntries(schema.ingredients.map(g => [g.col, g.id]));
  if (schema.hints.some(h => h.level === 'error' && (h.cols || [h.col]).every(c => it.ing[id[c]] === 'no') && new RegExp(h.match).test(it.name.ko))) return true;
  return it.veg === 'yes' && Object.keys(it.ing).some(k => k !== 'alcohol' && ['yes', 'broth', 'seasoning'].includes(it.ing[k]));
}

// 재료 칸을 읽는다.
function facts(r, schema) {
  const guess = (r['짐작한재료'] || '').split(/[·,\s]+/); // 짐작한 칸은 사장님이 확인하기 전까지 모르는 것으로 읽는다
  const ing = Object.fromEntries(schema.ingredients.map(g => [g.id, guess.includes(g.col) ? 'unknown' : schema.values[r[g.col]] || 'unknown']));
  // 김치의 젓갈, 찌개 육수, 고기 양념의 맛술처럼 놓치기 쉬운 재료는 따로 여쭤 봤다는 표시가 없으면 '없음'을 믿지 않는다.
  if (!isYes(r['숨은재료확인'])) for (const h of schema.hints) {
    const g = h.level === 'warn' && schema.ingredients.find(x => x.col === h.col);
    if (g && ing[g.id] === 'no' && new RegExp(h.match).test(r['이름_ko'])) ing[g.id] = 'unknown';
  }
  let veg = guess.includes('채식') ? 'unknown' : schema.veg[r['채식']] || 'unknown';
  // 고기·해산물 칸을 하나라도 모르면 채식이라고 하지 않는다.
  if (veg !== 'no' && Object.keys(ing).some(k => k !== 'alcohol' && ing[k] === 'unknown')) veg = 'unknown';
  return {
    ing, spice: /^[0-3]$/.test(r['맵기'] || '') && !guess.includes('맵기') ? Number(r['맵기']) : null, veg,
    checked: isYes(r['사장님확인']) && isDate(r['확인일']),
    checkedOn: isDate(r['확인일']) ? r['확인일'] : '',
  };
}

// 메뉴에 들어가는 재료만 본다. 옛 시트의 '반찬' 행과 '반찬' 열은 읽지 않는다(v1.3).
// 음료 분류인지. '커피·차'처럼 나눠 적은 이름이 전부 음료일 때만 음료로 본다('식사·음료'는 음식으로 센다).
const isDrink = (name, schema) => { const p = name.split(/[·,\/&]/).map(x => x.trim()).filter(Boolean); return p.length > 0 && p.every(x => new RegExp(schema.drinks).test(x)); };
// 음료로 셀 메뉴인지. 음료 분류에 있거나, 포장 상품 분류에 있으면서 이름이 마시는 것이면 음료다. '커피 원두'처럼 바로 못 마시는 것은 뺀다.
const drinkItem = (cat, name, schema) => { const t = schema.takeout, has = (re, s) => new RegExp(re).test(s); return isDrink(cat, schema) || (has(t.cat, cat) && has(t.drink, name) && !has(t.not, name)); };

// 사장님의 한 그릇: '가게' 행의 추천메뉴(메뉴 번호)와 사장님말씀. 번호가 비면 없는 것으로 보고, 말씀이 비면 이름과 가격만 보인다. 칸이 없는 옛 시트도 그대로 된다.
// 대괄호로 적은 값은 답을 기다리는 자리다. 시안에서만 보이고 배포 검사(D15)에서 막힌다.
export const isBlank = v => /^\[.*\]$/.test(v || '');
function pickOf(r, schema) {
  const no = r['추천메뉴'] || '', say = Object.fromEntries(schema.langs.map(l => [l, r['사장님말씀_ko'] && r[`사장님말씀_${l}`] || '']));
  return no ? { id: no, say } : null;
}

export function normalize(rows, schema) {
  const i18n = (r, p) => Object.fromEntries(schema.langs.map(l => [l, r[`${p}_${l}`] || '']));
  const out = { name: {}, about: {}, notices: [], categories: [], items: [] };
  for (const r of rows) {
    const kind = r['구분'];
    if (kind === '가게') { out.name = i18n(r, '이름'); out.about = i18n(r, '설명'); const p = pickOf(r, schema); if (p) out.pick = p; }
    else if (kind === '공지') out.notices.push(i18n(r, '설명'));
    else if (kind === '분류') { const c = i18n(r, '이름'), note = i18n(r, '설명'); out.categories.push({ ...c, drink: isDrink(c.ko, schema), ...(note.ko ? { note } : {}) }); }
    else if (kind === '메뉴' && r['이름_ko']) {
      const reviewed = (r['번역검수'] || '').split(/[,\s]+/).filter(Boolean);
      const it = {
        id: r['번호'], cat: r['분류'], drink: drinkItem(r['분류'] || '', r['이름_ko'], schema), name: i18n(r, '이름'), desc: i18n(r, '설명'),
        price: price(r['가격']), photo: photo(r['사진'] || ''), soldout: isYes(r['품절']),
        ...facts(r, schema),
        draft: schema.langs.filter(l => l !== 'ko' && !reviewed.includes(l)),
      };
      const r2 = priceRange(r['가격']); if (r2) it.priceMax = r2[1]; // 범위가 아니면 값도 만들지 않는다
      const kind2 = schema.mealKinds[r['식사구분']]; if (kind2) it.kind = kind2; // 칸이 없거나 비면 값도 만들지 않는다
      if (contradicts(it, schema)) it.checked = false;
      out.items.push(it);
    }
  }
  return out;
}

export const fingerprint = it =>
  [it.name.ko, ...Object.keys(it.ing).sort().map(k => `${k}=${it.ing[k]}`), `spice=${it.spice}`, `veg=${it.veg}`].join('|');

// 확인을 받은 뒤 이름·재료가 바뀌었는데 확인일이 그대로면 확인을 무효로 한다.
export function guard(next, prev) {
  const was = prev?.items || [];
  const revoked = [];
  for (const it of next.items) {
    // 번호를 바꿔도 이름으로 찾고, 이름을 바꿔도 번호로 찾는다
    const o = was.find(x => x.name.ko === it.name.ko) || (it.id && was.find(x => x.id === it.id));
    if (!it.checked || !o) continue;
    const base = o.confirmed || (o.checked ? { fp: fingerprint(o), on: o.checkedOn } : null);
    if (base && base.on === it.checkedOn && base.fp !== fingerprint(it)) {
      it.checked = false; it.confirmed = base; revoked.push(it.id || it.name.ko);
    }
  }
  return revoked;
}

// 구글 시트에서는 가격과 품절만 받는다. 재료·설명·확인 표시는 빌드 때 검사를 통과한 저장본이 기준이다.
// 시트의 재료나 확인 칸이 저장본과 다르면 그 메뉴의 재료를 숨긴다. 시트만 고쳐서 새로 '확인 완료'가 되는 길은 없다.
export function applySheet(base, rows, schema) {
  const has = rows.length && schema.ingredients.some(g => g.col in rows[0]); // 가격·품절만 있는 시트도 된다
  const differs = (r, it) => {
    if (!has) return false;
    const x = normalize([r], schema).items[0];
    return !x || !x.checked || x.checkedOn !== it.checkedOn || fingerprint(x) !== fingerprint(it);
  };
  const menuRows = rows.filter(r => r['구분'] === '메뉴' && r['이름_ko']), items = [];
  for (const it of base.items) {
    const near = menuRows.filter(r => r['번호'] === it.id || r['이름_ko'] === it.name.ko);
    if (!near.length) continue; // 시트에서 지운 메뉴
    const hit = near.filter(r => r['번호'] === it.id && r['이름_ko'] === it.name.ko), r = hit[0], x = { ...it };
    if (hit.length !== 1 || near.length !== 1) x.checked = false;
    else {
      const p = price(r['가격']), pr = priceRange(r['가격']);
      if (p !== null || r['가격'] === '시가') { x.price = p; delete x.priceMax; if (pr) x.priceMax = pr[1]; }
      x.soldout = isYes(r['품절']);
      if (differs(r, it)) x.checked = false;
    }
    items.push(x);
  }
  if (!items.length) return base;
  return { ...base, items };
}

// 못 먹는 재료를 고른 손님이 지금 주문할 수 있는 음식과 음료 수. 품절은 세지 않는다.
export function okCount(items, avoid) {
  const ok = items.filter(it => !it.soldout && verdict(it, avoid).state === 'ok');
  const drink = ok.filter(it => it.drink).length;
  return { food: ok.length - drink, drink };
}

// 식사와 추가 메뉴로 나눈 음식 수. 음료가 아닌 메뉴에 구분이 하나라도 비어 있으면 나누지 않는다(null). 추가 메뉴를 식사로 세는 것보다 지금 문구가 낫다
export function mealCount(items, avoid) {
  const food = items.filter(it => !it.drink);
  if (!food.length || !food.every(it => it.kind)) return null;
  const ok = food.filter(it => !it.soldout && verdict(it, avoid).state === 'ok'), addon = ok.filter(it => it.kind === 'addon').length;
  return { meal: ok.length - addon, addon };
}

// 추천 칸을 어떻게 보일지. null 이면 칸이 없다. state: none(고른 재료 없음) · ok · ask(확인 전)
// 고른 재료가 들어 있거나, 품절이거나, 시트에서 지운 메뉴면 숨긴다. 다른 메뉴를 대신 권하지 않는다.
// 메뉴 하나가 아니라 분류를 권한 가게(추천메뉴가 '분류:코스요리'). 그 분류의 메뉴를 하나로 합쳐 본다. 가격은 가장 낮은 값부터 높은 값까지,
// 재료는 하나라도 들어가면 들어감이고 하나라도 모르면 모름이다. 품절은 빼고, 남은 메뉴가 없으면 null
export function pickGroup(menu, id) {
  const cat = menu.categories.find(c => '분류:' + c.ko === id), its = cat ? menu.items.filter(i => i.cat === cat.ko && !i.soldout) : []; if (!its.length) return null;
  const worst = (vs, order) => order.find(v => vs.includes(v)), low = its.map(i => i.price).filter(p => p !== null), high = its.map(i => i.priceMax || i.price).filter(p => p !== null);
  const it = { id, group: cat.ko, its, name: cat, photo: its.find(i => i.photo)?.photo || '', soldout: false, price: low.length ? Math.min(...low) : null,
    ing: Object.fromEntries(Object.keys(its[0].ing).map(k => [k, worst(its.map(i => i.ing[k]), ['yes', 'broth', 'seasoning', 'unknown', 'no'])])),
    spice: its.some(i => i.spice > 0) ? Math.max(...its.map(i => i.spice || 0)) : its.some(i => i.spice === null) ? null : 0, veg: worst(its.map(i => i.veg), ['no', 'unknown', 'yes']),
    checked: its.every(i => i.checked), typical: its.every(known) };
  it.sure = [...Object.keys(it.ing), 'spicy', 'veg'].filter(a => its.every(i => certain(i, a))); // 모든 메뉴에서 확인된 칸만 확인된 것이다
  if (high.length && Math.max(...high) > it.price) it.priceMax = Math.max(...high);
  return it;
}

export function pickView(menu, avoid) {
  const p = menu.pick; if (!p) return null;
  if (isBlank(p.id)) return { it: null, blank: p.id, say: p.say, state: avoid.length ? 'ask' : 'none' }; // 메뉴가 안 정해졌으니 재료도 모른다
  const it = menu.items.find(i => i.id === p.id) || pickGroup(menu, p.id), each = it && (it.its || [it]).map(i => verdict(i, avoid).state), state = it && ['has', 'ask', 'ok', 'none'].find(s => each.includes(s));
  return !it || it.soldout || state === 'has' ? null : { it, say: p.say, state };
}

// 재료를 화면에 보여 줄 수 있는 메뉴. typical 은 사장님 확인 전이라 일반적인 레시피로 채운 것(비공개 시안)이고, 사장님이 확인하면 checked 가 이긴다.
export const isTypical = it => !it.checked && !!it.typical;
export const known = it => it.checked || isTypical(it);
// 사장님이 확인해 준 값인지 칸마다 본다(재료 id, 'spicy', 'veg'). 메뉴가 통째로 확인됐거나(checked), 그 칸이 확인 기록에 있을 때(sure)만 참이다.
// 값을 모르거나 짐작한 칸이면 기록이 있어도 거짓이다. 이것이 참일 때만 화면이 '보통' 없이 말한다(2026-12-31 오너 결정, CHECKLIST S17)
export const certain = (it, a) => ['has', 'ok'].includes(verdict(it, [a]).state) && (it.checked || (!!it.sure?.includes(a) && !it.guessed?.includes(a)));

// 이 메뉴에서 확인된 칸. full 은 모든 칸이 확인된 메뉴
export const sureCells = it => [...Object.keys(it.ing), 'spicy', 'veg'].filter(a => certain(it, a));
export const full = it => it.checked || sureCells(it).length === Object.keys(it.ing).length + 2;
// 가게의 확인 정도. all: 모든 메뉴의 모든 칸이 확인됨 · some: 확인된 칸이 하나라도 있음 · none: 하나도 없음. 맨 위 안내를 이것으로 고른다
export const progress = items => items.every(full) ? 'all' : items.some(i => i.checked || sureCells(i).length) ? 'some' : 'none';

// 직원에게 보여 줄 말의 재료. 사장님이 확인해 준 것은 다시 묻지 않고, 모르는 것만 ask 에 담는다. has 는 요리에 들어 있음 → 다른 메뉴
// 일반 레시피로 채운 메뉴는 이 가게가 확인해 준 것이 아니므로 고른 재료를 전부 직원에게 묻는다.
// 칸마다 따로 확인받은 가게(sure)는 확인받은 칸만 빼고 묻는다.
export const staffPlan = (it, avoid) => ({ has: avoid.filter(a => certain(it, a) && verdict(it, [a]).state === 'has'), ask: avoid.filter(a => !certain(it, a)) });

// avoid: 재료 id 집합 + 'spicy' + 'veg'. 결과: has(들어감) > ask(직원에게) > ok
export function verdict(it, avoid) {
  if (!avoid.length) return { state: 'none', why: [] };
  if (!known(it)) return { state: 'ask', why: [] };
  const has = [], ask = [];
  for (const a of avoid) {
    const v = a === 'spicy' ? (it.spice === null ? 'unknown' : it.spice > 0 ? 'yes' : 'no')
      : a === 'veg' ? { yes: 'no', no: 'yes', unknown: 'unknown' }[it.veg]
      : it.ing[a];
    if (v === 'no') continue;
    (v === 'yes' || v === 'broth' || v === 'seasoning' ? has : ask).push(a);
  }
  if (has.length) return { state: 'has', why: has };
  if (ask.length) return { state: 'ask', why: ask };
  return { state: 'ok', why: [] };
}
