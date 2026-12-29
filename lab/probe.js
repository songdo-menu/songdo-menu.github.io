// 누르거나 민 뒤 5초 동안 아무 일이 없으면 한 번만 자리를 잰다. 화면을 다시 그리게 하지 않으려고 그 전에는 아무것도 하지 않는다
(() => {
  let t = 0, last = '';
  const box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); };
  const name = e => e ? `${e.tagName}.${e.className}#${e.id} ${(e.textContent || '').trim().slice(0, 24)}` : null;
  const at = y => name(document.elementFromPoint(innerWidth / 2, y));
  function measure() {
    const tabs = document.querySelector('.tabs'), secs = [...document.querySelectorAll('main section')], y = innerHeight, tb = box(tabs);
    const here = secs.filter(s => { const r = s.getBoundingClientRect(); return r.bottom > 0 && r.top < y; });
    const cs = tabs && getComputedStyle(tabs), ms = here[0] && getComputedStyle(here[0]);
    fetch('/probe', { method: 'POST', body: JSON.stringify({ t: (Date.now() / 1000).toFixed(1), after: last, scrollY: Math.round(scrollY), max: document.documentElement.scrollHeight - y, win: [innerWidth, y], vv: visualViewport && [visualViewport.offsetTop, visualViewport.height, visualViewport.scale].map(Math.round), tabs: tb, tabsPos: cs && cs.position, main: box(document.querySelector('main')), secs: here.map(s => [s.id, ...box(s)]), op: ms && [ms.opacity, ms.visibility], dialog: !!document.querySelector('dialog[open]'), center: at(y / 2), under: tb && at(tb[1] + tb[3] + 60), low: at(y * .7) }) });
    if (secs.length && !location.pathname.startsWith('/lab/')) fetch('/geom', { method: 'POST', body: JSON.stringify({ first: Math.round(secs[0].getBoundingClientRect().top + scrollY), h: secs.map(s => Math.round(s.getBoundingClientRect().height)), total: document.documentElement.scrollHeight }) });
  }
  const arm = e => { last = `${e.type} ${name(e.target.closest?.('a,button') || e.target)}`; clearTimeout(t); t = setTimeout(measure, 5000); };
  for (const k of ['click', 'touchend']) addEventListener(k, arm, { capture: true, passive: true });
})();
