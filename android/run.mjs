// 장면 = "앱:버전:가게:언어:순서[:옵션]". 스크롤은 adb 손가락 끌기, 누르기는 브라우저의 터치 입력으로 한다. 앱: chrome, wv(시스템 WebView)
import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
const OUT = process.env.OUT, adb = (...a) => execFileSync('adb', a, { maxBuffer: 1 << 28, timeout: 60000 }), sh = c => adb('shell', c).toString().trim(), wait = ms => new Promise(r => setTimeout(r, ms));
let REAL = null, scene = '', n = 0, ws, id = 0, pend = new Map(), W = 1080, H = 2400;
const log = s => appendFileSync(`${OUT}/log.txt`, `${(Date.now() / 1000).toFixed(2)} ${scene} ${s}\n`);
const cdp = (method, params = {}) => new Promise((ok, no) => { const i = ++id, t = setTimeout(() => { pend.delete(i); no(new Error('시간 초과 ' + method)); }, 15000); pend.set(i, m => { clearTimeout(t); m.error ? no(new Error(m.error.message)) : ok(m.result); }); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async e => { const r = await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
const STATE = `(()=>{const e=document.elementFromPoint(innerWidth/2,innerHeight*.55);return {y:Math.round(scrollY),h:innerHeight,w:innerWidth,dw:document.documentElement.scrollWidth,sc:visualViewport.scale,open:!!document.querySelector('#sheet')?.open,mid:(e?.closest('button,section,footer,dialog,p')?.innerText||e?.tagName||'').slice(0,40)}})()`;
// 에뮬레이터는 그림이 몇 초 늦게 나온다. 같은 화면이 두 번 이어질 때까지 기다린 뒤 찍는다(최대 8초). 이름이 a 로 끝나면 바로 찍는다
async function still() { let a = adb('exec-out', 'screencap'); for (let i = 0; i < 16; i++) { await wait(450); const b = adb('exec-out', 'screencap'), k = b.length / 14 | 0; if (a.subarray(k).equals(b.subarray(k))) return true; a = b; } log('안 멎음'); return false; }
async function shot(what) { if (!/(\da|-a)$/.test(what)) await still(); const f = `${scene.replaceAll(':', '_')}__${String(n++).padStart(2, '0')}-${what}`; writeFileSync(`${OUT}/${f}.png`, adb('exec-out', 'screencap', '-p')); let s; try { s = await js(STATE); } catch (e) { s = String(e); } log(`shot ${f}.jpg`); log('state ' + JSON.stringify(s)); return s; }
const swipe = (a, b, ms) => sh(`input swipe ${W / 2 | 0} ${H * a | 0} ${W / 2 | 0} ${H * b | 0} ${ms}`);
const drag = async (a, b) => { swipe(a, b, 500); await wait(500); }, fling = (up = true) => up ? swipe(.75, .2, 60) : swipe(.35, .85, 60);
async function tap(sel, what) {
  const r = await js(`(()=>{const v=e=>{const r=e.getBoundingClientRect();if(!r.width)return;const x=r.x+r.width/2,y=r.y+r.height/2,t=document.elementFromPoint(x,y);return t&&(e.contains(t)||t.contains(e))?{x,y}:0};const l=[...document.querySelectorAll(${JSON.stringify(sel)})];return l.length?(l.map(v).find(Boolean)||'가려짐'):'없음'})()`);
  if (!r.x) { log(`MISS ${what} ${r}`); await shot('MISS-' + what); return false; }
  log(`tap ${what}`);
  // 옛 WebView 는 개발자 도구로 넣는 터치를 안 받아 진짜 손가락 누르기로 한다(장면 옵션 real=1)
  if (REAL) { if (!REAL.m) { sh('uiautomator dump /sdcard/u.xml >/dev/null'); REAL.m = sh('cat /sdcard/u.xml').match(/class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); } if (!REAL.m) { log('MISS 웹 영역'); return false; } const d = await js('devicePixelRatio'); sh(`input tap ${+REAL.m[1] + r.x * d | 0} ${+REAL.m[2] + r.y * d | 0}`); REAL.m = 0; await wait(1500); return true; }
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [r] }); await wait(40); await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(900); return true;
}
const rot = r => sh(`settings put system user_rotation ${r}; cmd window user-rotation lock ${r} 2>/dev/null || wm user-rotation lock ${r}; true`);
const back = async () => { sh('input keyevent 4'); await wait(1000); };
async function open(app, url) {
  ws?.close(); const chrome = app !== 'wv', pkg = app === 'cr' ? 'org.chromium.chrome' : chrome ? 'com.android.chrome' : 'test.menu.lab';
  sh(`am force-stop ${pkg}; pm clear ${pkg}`);
  if (chrome) sh(`am set-debug-app --persistent ${pkg}; pm grant ${pkg} android.permission.POST_NOTIFICATIONS 2>/dev/null; true`);
  sh(chrome ? `am start -W -a android.intent.action.VIEW -d '${url}' ${pkg}` : `am start -W -n ${pkg}/.Main -d '${url}'`);
  for (let i = 0; i < 60; i++) {
    await wait(1000);
    const sock = (sh('cat /proc/net/unix').match(chrome ? /@chrome_devtools_remote\b/ : /@webview_devtools_remote_\d+/) || [])[0]; if (!sock) continue;
    try {
      adb('forward', 'tcp:9333', 'localabstract:' + sock.slice(1)); const t = (await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(5000) })).json()).find(x => x.type === 'page' && x.url.includes('?s=')); if (!t) continue;
      ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((o, e) => { ws.onopen = o; ws.onerror = e; });
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { pend.get(m.id)?.(m); pend.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') log('JSERR ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300)); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') log('CONSOLE ' + m.params.entry.text.slice(0, 200)); };
      await cdp('Runtime.enable'); await cdp('Log.enable'); for (let k = 0; k < 40 && !(await js(`!!document.querySelector('.dock')`)); k++) await wait(500);
      if (await js(`!!document.querySelector('.dock')`)) { await wait(1200); return true; } break;
    } catch (e) { log('붙는 중 ' + e.message); }
  }
  log('FAIL page did not open'); return false;
}
async function scroll(bottom) {
  await shot('top'); for (let i = 1; i < 5; i++) { await drag(.7, .62); await shot('small' + i); }
  await drag(.6, .68); await shot('small-back'); for (let i = 1; i < 4; i++) { await drag(.75, .35); await shot('mid' + i); }
  for (let i = 1; i < 3; i++) { fling(); await shot(`fling${i}a`); await wait(1200); await shot(`fling${i}b`); }
  fling(false); await shot('flingdown-a'); await wait(1200); await shot('flingdown-b'); if (!bottom) return;
  for (let i = 0; i < 30; i++) { const y = await js('scrollY'); fling(); await wait(600); if (await js('scrollY') === y) break; }
  await wait(1000); await shot('bottom'); for (let i = 0; i < 30 && await js('scrollY') > 0; i++) { fling(false); await wait(500); } await wait(800); await shot('back-top'); await drag(.35, .5); await wait(1500); await shot('top-over');
}
// 진짜 손가락 누르기(adb). 화면 속 웹 영역의 위치는 uiautomator 로 읽는다
let area = {};
async function press(sel, what) {
  // 화면 읽기(uiautomator)를 여러 번 부르면 크롬이 멈춘 적이 있어 장면마다 한 번만 읽는다. 주소창이 펴진 맨 위에서 쓴다
  if (area.scene !== scene) { area = { scene }; for (let k = 0; k < 6 && !area.m; k++) { try { sh('uiautomator dump /sdcard/u.xml >/dev/null'); area.m = sh('cat /sdcard/u.xml').match(/class="android\.webkit\.WebView"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); } catch (e) { log('화면 읽기 ' + e.message.slice(0, 80)); } await wait(1500); } } const m = area.m; if (!m) { log('MISS 웹 영역'); return false; }
  const r = await js(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>{const r=e.getBoundingClientRect();return r.top>innerHeight*.12&&r.bottom<=innerHeight});if(!e)return null;const r=e.getBoundingClientRect();return {x:(r.x+r.width/2)*devicePixelRatio,y:(r.y+r.height/2)*devicePixelRatio}})()`); if (!r) { log('MISS ' + what); return false; }
  log(`press ${what}`); sh(`input tap ${+m[1] + r.x | 0} ${+m[2] + r.y | 0}`); await wait(1500); return true;
}
// 직원 화면에서 뒤로가기를 한 번씩 눌러 무엇이 닫히는지 본다. drag=직원 화면을 밀어 본 뒤, plain=그냥
async function backs() {
  await js(`window.__e=[];for(const t of ['popstate','cancel','close','keydown'])addEventListener(t,e=>__e.push(t+':'+JSON.stringify(e.state??e.key??null)),true)`);
  for (const how of ['plain', 'drag', 'plain']) {
    if (!await press('.item button', 'item')) return; await press('#sheet [data-open^=staff]', 'staff'); await shot(how + '-staff'); if (how === 'drag') { await drag(.75, .45); await shot('drag-moved'); }
    for (let k = 1; k < 5; k++) { const o = await js(`document.querySelector('#sheet').open?document.querySelector('#sheet').className:''`); if (!o) { log(`RESULT ${how}: 뒤로가기 ${k - 1}번에 메뉴로`); break; } sh('input keyevent 4'); await wait(2500); const now = await js(`(document.querySelector('#sheet').open?document.querySelector('#sheet').className:'닫힘')+' '+JSON.stringify(__e.splice(0))+' hist '+history.length`); log(`BACK ${how} ${k}: ${o} -> ${now}`); await shot(`${how}-back${k}`); }
  }
}
// 창을 닫은 뒤에는 자리뿐 아니라 손가락으로 실제로 밀리는지도 본다. 맨 끝일 수 있어 양쪽으로 밀어 본다
async function moves(what) {
  let d = 0; const y = await js('scrollY');
  for (const [a, b] of [[.65, .5], [.4, .6], [.35, .8]]) { await drag(a, b); await wait(400); d = Math.round(await js('scrollY') - y); if (Math.abs(d) > 15) break; }
  log(`${Math.abs(d) > 15 ? 'RESULT 밀림' : 'FAIL 안 밀림'} ${what} 닫은 뒤 ${d}px 잠금=${await js(`document.documentElement.className+'/'+document.querySelector('#sheet').open`)}`); await js(`scrollTo(0,${y})`); await wait(500);
}
async function full() {
  await shot('top'); await drag(.72, .5); await shot('scrolled');
  if (await tap('.tabs a:nth-child(2)', 'tab2')) { await wait(700); await shot('tab2'); }
  if (await tap('.more', 'cats')) { await shot('cats'); await tap('#sheet li:last-child [data-go]', 'cats-last'); await wait(1000); await shot('cats-last'); await moves('전체 분류'); }
  if (await tap('.dock [data-open=lang]', 'lang')) { await shot('lang'); const l = await js('document.documentElement.lang'); await tap(`#sheet [data-lang=${l === 'ko' ? 'en' : 'ko'}]`, 'lang-pick'); await wait(700); await shot('lang-done'); await moves('언어'); }
  await drag(.35, .7); const a = await shot('before-sheet');
  if (await tap('.dock [data-open=avoid]', 'avoid')) {
    await shot('avoid'); await drag(.75, .45); await shot('avoid-scrolled'); await drag(.45, .8); await drag(.17, .23); const b = await js('scrollY'); if (Math.abs(b - a.y) > 2) log(`LEAK 시트 뒤 화면이 밀림 ${a.y} -> ${b}`);
    await tap('.chk li:first-child label', 'pork'); await shot('avoid-picked'); await tap('[data-apply]', 'apply'); await wait(700); const c = await shot('applied'); log(`고른 뒤 위치 ${a.y} -> ${c.y}`); await moves('재료 고르기');
  }
  const it = await js(`[...document.querySelectorAll('.item button')].find(b=>{const r=b.getBoundingClientRect();return r.top>innerHeight*.15&&r.top<innerHeight*.6})?.dataset.item`);
  const top = i => js(`Math.round(document.querySelector('[data-item="${i}"]').getBoundingClientRect().top)`), was = it && await top(it);
  if (it && await tap(`[data-item="${it}"]`, 'item')) {
    await shot('item'); await drag(.8, .4); await shot('item-scrolled'); fling(); await wait(600); fling(); await wait(600); await shot('item-end');
    if (await tap('#sheet [data-open^=staff]', 'staff')) { await shot('staff'); await drag(.75, .45); await shot('staff-scrolled'); await back(); await shot('back-to-item'); await back(); const s = await shot('back-to-menu'); const now = await top(it); log(`${s.open || Math.abs(now - was) < 4 ? '' : 'FAIL '}뒤로 온 자리 ${was} -> ${now}`); if (s.open) { log('참고: 뒤로가기 두 번 뒤에도 창이 열려 있음(크롬 113까지 알려진 것)'); await back(); } await moves('직원 화면에서 뒤로'); await shot('menu-after');
      if (await tap('.item button', 'item2')) { await back(); if (await js(`document.querySelector('#sheet').open`)) await back(); await moves('상세에서 뒤로'); } if (await tap('.item button', 'item3')) { await tap('#sheet [data-close]', 'close'); await moves('상세 X'); } }
  } else log('MISS item');
  fling(); await wait(1300); await shot('avoid-fling'); await drag(.4, .55); await shot('avoid-small');
  rot(1); await wait(2500); const wide = await js('innerWidth>innerHeight'); if (!wide) log('참고: 화면이 가로로 안 돌아가 가로 시험은 건너뜀'); else { [W, H] = [H, W]; await shot('land'); await drag(.75, .45); await shot('land-scrolled'); fling(); await wait(1200); await shot('land-fling');
  if (await tap('.dock [data-open=avoid]', 'land-avoid')) { await shot('land-avoid'); await tap('#sheet [data-close]', 'close'); await moves('가로 재료 고르기 X'); }
  [W, H] = [H, W]; } rot(0); await wait(2500); await shot('port-again'); { const v = await js(`(()=>{const a=document.querySelector('.tabs [aria-current]'),b=document.querySelector('.tabs');if(!a)return 1;const r=a.getBoundingClientRect(),q=b.getBoundingClientRect();return r.left>=q.left-2&&r.left<q.right-60})()`); if (!v) log('FAIL 돌린 뒤 지금 분류 탭이 화면 밖'); } await drag(.7, .6); await shot('port-small');
  sh('input keyevent 3'); await wait(1500); sh(`monkey -p ${scene.startsWith('cr:') ? 'org.chromium.chrome' : scene.startsWith('chrome') ? 'com.android.chrome' : 'test.menu.lab'} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; true`); await wait(2000); await shot('resume'); await drag(.6, .5); const seen = await shot('resume-small');
  // 새로고침해도 보던 자리인지. 새 버전(df8a8abb)부터의 약속
  const at = await js('scrollY'); await cdp('Page.reload'); await wait(5000); const again = await shot('reload'), y2 = await js('scrollY'); log(`${Math.abs(y2 - at) < 40 || again.mid && again.mid === seen.mid ? '' : 'FAIL '}새로고침한 자리 ${at} -> ${y2}`);
}
// 보던 자리: 재료를 고른 뒤 뒤로가기, 새로고침, 창 연 채 새로고침, 다른 사이트에 갔다 오기, 뒤로 한 번에 나가기
// 메뉴마다 상세와 직원 화면을 열어 글자가 화면 오른쪽 밖으로 나가는지 잰다
async function staff() {
  const over = what => js(`(()=>{const o=[],w=document.createTreeWalker(document.querySelector('#sheet'),4);for(let t;t=w.nextNode();){if(!t.data.trim())continue;const r=document.createRange();r.selectNodeContents(t);for(const b of r.getClientRects())if(b.width&&(b.right>innerWidth+1||b.left<-1))o.push(t.data.trim().slice(0,20)+' '+Math.round(b.right))}return [innerWidth,document.querySelector('#sheet').scrollWidth-document.querySelector('#sheet').clientWidth,o]})()`).then(r => log(`${r[2].length || r[1] > 1 ? 'FAIL 글자 나감' : 'RESULT 글자 안 나감'} ${what} ${JSON.stringify(r)}`));
  const c = await js(`document.querySelectorAll('.item button').length`);
  for (let k = 0; k < c; k++) {
    await js(`document.querySelectorAll('.item button')[${k}].scrollIntoView({block:'center'})`); await wait(700);
    if (!await tap(`.item:nth-child(${k + 1}) button`, `item ${k}`)) continue; await over(`상세 ${k}`); await shot(`item${k}-s`);
    if (await tap('#sheet [data-open^=staff]', 'staff')) { await over(`직원 화면 ${k}`); await shot(`staff${k}-s`); } for (let b = 0; b < 5 && await js(`document.querySelector('#sheet').open`); b++) await back();
  }
}
async function seat() {
  const see = () => js(`(()=>{const l=document.querySelector('.tabs').getBoundingClientRect().bottom,e=[...document.querySelectorAll('[data-item]')].find(e=>e.getBoundingClientRect().bottom>l+40);return e?e.dataset.item+'@'+Math.round(e.getBoundingClientRect().top):'?'})()`);
  const same = (a, b, d) => { const [i, y] = a.split('@'), [j, z] = b.split('@'); return i === j && Math.abs(y - z) < d; }, say = (w, a, b, d = 4) => log(`${same(a, b, d) ? 'RESULT 맞음' : 'FAIL 밀림'} ${w}: ${a} -> ${b}`), isOpen = () => js(`document.querySelector('#sheet').open`);
  for (let i = 0; i < 5; i++) { await drag(.75, .3); if (await isOpen()) { log('참고: 느려서 밀기가 누르기로 들어감, 닫고 계속'); await tap('#sheet [data-close]', 'close'); await wait(800); } }
  await tap('.dock [data-open=avoid]', 'avoid'); await tap('.chk li:first-child label', 'pork'); await tap('[data-apply]', 'apply'); await wait(800); const a = await see(); await shot('picked');
  const it = await js(`[...document.querySelectorAll('.item button')].find(b=>{const r=b.getBoundingClientRect();return r.top>innerHeight*.15&&r.top<innerHeight*.6})?.dataset.item`), item = `[data-item="${it}"]`;
  for (const deep of [0, 1]) for (const how of ['plain', 'touch']) {
    await tap(item, 'item'); if (deep) await tap('#sheet [data-open^=staff]', 'staff'); if (how === 'touch') await drag(.75, .6);
    let k = 0; while (await isOpen() && k < 4) { await back(); await wait(1200); k++; } say(`${deep ? '직원 화면' : '상세'} ${how} 뒤로 ${k}번`, a, await see());
  }
  await shot('backs-done');
  await cdp('Page.reload'); await wait(5000); say('새로고침', a, await see(), 40); await shot('reload');
  await tap(item, 'item'); await cdp('Page.reload'); await wait(5000); log(`${await isOpen() ? 'RESULT 맞음' : 'FAIL'} 창 연 채 새로고침하면 창이 그대로`); await shot('reload-sheet'); await back(); await wait(1200); if (await isOpen()) log('FAIL 새로고침 뒤 뒤로가기로 창이 안 닫힘'); say('창 연 채 새로고침하고 닫기', a, await see(), 40);
  await tap(item, 'item'); await tap('#sheet [data-close]', 'close'); await js(`location.href='https://example.com/'`); await wait(6000); await shot('away'); await back(); await wait(5000); say('다른 사이트에 갔다 뒤로', a, await see().catch(() => '?@0') || '?@0', 40); await shot('away-back');
  const before = await js('location.href'); await back(); await wait(2500); await shot('leave'); const top = (sh('dumpsys activity activities').match(/(topResumedActivity|mResumedActivity)[^\n]*/) || [''])[0]; const now = await Promise.race([js('location.href').catch(() => '닫힘'), wait(3000).then(() => '답 없음')]);
  log(`RESULT 뒤로 한 번에 나가기: ${/launcher/i.test(top) || now !== before ? '나감' : '안 나감'} ${top.slice(0, 120)}`);
}
// 창을 닫은 뒤에도 손가락 스크롤이 먹는지. 닫는 방법마다 새로 열어서 잰다
async function stuck() {
  const info = () => js(`(()=>{const c=e=>{const s=getComputedStyle(e);return [s.overflowX,s.overflowY,s.position,s.touchAction,e.inert,e.className].join('/')},e=document.elementFromPoint(innerWidth/2,innerHeight*.6),a=document.activeElement;return JSON.stringify({y:Math.round(scrollY),html:c(document.documentElement),body:c(document.body),open:document.querySelector('#sheet').open,dialogs:document.querySelectorAll('dialog[open]').length,top:e?.tagName+'.'+e?.className,hist:history.length,st:history.state,vv:[visualViewport.height,visualViewport.scale,innerHeight],foc:a?.className||a?.tagName,ev:(window.__t||[]).splice(0).join(' ')})})()`);
  const move = async (what, a = .7, b = .5) => { const y = await js('scrollY'); await js('window.__t=[]'); swipe(a, b, 500); await wait(900); const d = Math.round(await js('scrollY') - y); log(`${Math.abs(d) > 20 ? 'RESULT 움직임' : 'FAIL 안 움직임'} ${what}: ${d}px ${await info()}`); return Math.abs(d) > 20; };
  const real = (sel, what) => press(sel, what), fake = (sel, what) => tap(sel, what), IT = '.item button', ST = '#sheet [data-open^=staff]', X = '#sheet [data-close]';
  const ways = {
    '상세 X': [fake, IT, X], '상세 뒤로': [fake, IT, 'back'], '직원 X X': [fake, IT, ST, X, X], '직원 뒤로 뒤로': [fake, IT, ST, 'back', 'back'], '직원 밀고 뒤로 뒤로': [fake, IT, ST, 'drag', 'back', 'back'], '직원 뒤로 연타': [fake, IT, ST, 'rapid'], '상세 뒤로 연타': [fake, IT, 'rapid'], '재료 고르고 직원 뒤로 뒤로': [fake, '.dock [data-open=avoid]', '.chk li:first-child label', '[data-apply]', IT, ST, 'back', 'back'],
    '진짜 손가락 상세 뒤로': [real, IT, 'back'], '진짜 손가락 직원 뒤로 뒤로': [real, IT, ST, 'back', 'back'], '진짜 손가락 직원 밀고 뒤로 뒤로': [real, IT, ST, 'drag', 'back', 'back'], '언어 창 뒤로': [real, '.dock [data-open=lang]', 'back'],
  };
  for (const [name, [hit, ...steps]] of Object.entries(ways)) {
    if (process.env.ONLY && !name.startsWith(process.env.ONLY)) continue; if (scene.includes(':m=') && /언어/.test(name)) continue; if (scene.startsWith('cr') && hit === real) continue;
    await js('scrollTo(0,300)'); await cdp('Page.reload'); await wait(4500); await js(`for(const t of ['touchstart','touchmove','touchcancel','pointercancel','popstate','close','cancel'])addEventListener(t,e=>(window.__t=window.__t||[]).push(t+(e.defaultPrevented?'!':'')),{capture:true,passive:true})`);
    await move(name + ' / 처음'); await js('scrollTo(0,300)'); await wait(600); if (hit === real) for (let k = 0; k < 3; k++) { fling(false); await wait(400); } for (const s of steps) s === 'back' ? await back() : s === 'rapid' ? (sh('input keyevent 4 4'), await wait(2500), sh(`monkey -p ${scene.startsWith('cr:') ? 'org.chromium.chrome' : 'com.android.chrome'} -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; true`), await wait(2500)) : s === 'drag' ? await drag(.75, .45) : await hit(s, s);
    await wait(1200); if (JSON.parse(await info()).open) { log('창이 아직 열림 ' + name); await back(); await wait(1200); }
    if (await move(name + ' / 닫은 뒤')) continue; await shot('stuck'); await move(name + ' / 두 번째'); await wait(3000); await move(name + ' / 3초 뒤'); await js('scrollBy(0,60)'); await wait(500); log('스크립트로 민 뒤 ' + await info()); await move(name + ' / 스크립트 뒤'); await tap('.tabs a:nth-child(2)', 'tab'); await wait(800); await move(name + ' / 분류 누른 뒤');
  }
}
const size = sh('wm size').match(/(\d+)x(\d+)/g).pop().split('x').map(Number); [W, H] = size;
let i = -1, bad = 0;
for (const s of process.env.SCENES.split(' ')) {
  i++; const p = s.split(':'), opt = Object.fromEntries(p.slice(5).map(x => x.split('='))), port = 4200 + i; scene = s; n = 0; [W, H] = size; REAL = opt.real ? {} : null;
  try {
    adb('reverse', `tcp:${port}`, `tcp:${port}`); sh(`settings put system user_rotation 0; settings put system font_scale ${opt.font || 1}; cmd uimode night ${opt.look === 'light' ? 'no' : 'yes'}`); log('START');
    const rec = spawn('adb', ['shell', `screenrecord --time-limit 175 --bit-rate 6000000 --size ${W / 2 & ~1}x${H / 2 & ~1} /sdcard/${i}.mp4`]);
    const url = p[1] === 'live' ? `https://songdo-menu.github.io/?s=sample\\&preview=1\\&lang=${p[3]}` : p[1] === 'lab' ? `http://localhost:${port}/lab/plain.html?s=x&m=${opt.m || ''}` : `http://localhost:${port}/${p[1]}/?s=${p[2]}&preview=1&lang=${p[3]}`;
    if (await open(p[0], url.replaceAll('\\', ''))) p[4] === 'full' ? await full() : p[4] === 'backs' ? await backs() : p[4] === 'seat' ? await seat() : p[4] === 'stuck' ? await stuck() : p[4] === 'staff' ? await staff() : await scroll(p[4] === 'scroll'); else { writeFileSync(`${OUT}/${scene.replaceAll(':', '_')}__noopen.png`, adb('exec-out', 'screencap', '-p')); bad++; }
    try { sh('pkill -INT screenrecord; true'); } catch { /* 이미 끝남 */ } await wait(1500); rec.kill(); adb('pull', `/sdcard/${i}.mp4`, `${OUT}/${scene.replaceAll(':', '_')}.mp4`); log('END');
  } catch (e) { log('FAIL ' + e.message.slice(0, 300)); bad++; sh('settings put system user_rotation 0'); }
}
process.exit(bad ? 1 : 0);
