// 조회 수 집계. 쿠키·개인정보 없이 '가게/위치' 이름만 GoatCounter 로 보낸다.
// 공개 주소(https)에서만 센다. 로컬, 자동 검사, 주소에 preview=1 을 붙여 연 것, check- 로 시작하는 사장님 확인용 가게, 아직 '공개 전' 띠가 있는 가게는 세지 않는다.
const SRC = ['door', 'counter', 'card']; // QR 을 붙인 곳. 인쇄 키트가 주소의 src= 에 적는다
const wait = []; // 보낼 차례를 기다리는 이름
let base = '', busy = false;
export function setup(cfg, preview) {
  if (/^[a-z0-9-]+$/.test(cfg.goatcounter || '') && location.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname) && !preview && !navigator.webdriver) base = `https://${cfg.goatcounter}.goatcounter.com/count`;
}
export function count(path) {
  if (!base) return;
  wait.push(path); if (!busy) send();
}
// GoatCounter 는 1초에 4번까지만 받는다. 하나를 보낸 뒤 0.3초를 쉬고 다음 것을 보낸다.
// 시각을 미리 잡아 두면 휴대폰이 잠깐 멈췄을 때 밀린 것이 한꺼번에 나간다
function send() {
  const path = wait.shift(); busy = path !== undefined; if (!busy) return;
  new Image().src = `${base}?p=${encodeURIComponent(path)}&e=1&rnd=${Math.random().toString(36).slice(2)}`;
  setTimeout(send, 300);
}
// 같은 탭에서 새로고침한 것은 한 번으로 친다.
export function once(path) {
  try { if (sessionStorage.getItem(path)) return; sessionStorage.setItem(path, '1'); } catch { /* 저장소 차단 */ }
  count(path);
}
// 메뉴판 열림 = scan/가게/위치. src 가 없거나 모르는 값이면 unknown.
// 연 뒤에는 주소에서 src 를 지우므로, 새로고침하면 이 탭에 적어 둔 위치를 다시 쓴다.
export function scan(slug, src) {
  const key = 'src:' + slug;
  let from = SRC.includes(src) ? src : 'unknown';
  try { if (src === null) from = sessionStorage.getItem(key) || from; sessionStorage.setItem(key, from); } catch { /* 저장소 차단 */ }
  once(`scan/${slug}/${from}`);
}
