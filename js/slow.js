// 오래된 휴대폰이라 app.js 가 안 돌거나 파일을 못 받았을 때. 옛 문법만 쓴다.
// index.html 에서 app.js 보다 앞에 둔다. 뒤에 두면 app.js 가 느릴 때 이 파일도 같이 기다려서 안내가 안 나온다.
setTimeout(function () {
  var p = document.querySelector('#app > p.boot');
  var sk = document.querySelector('.sk');
  if (p && sk) sk.parentNode.removeChild(sk);
  if (p) p.innerHTML = '메뉴판이 아직 안 열렸어요. 새로고침해 보고, 그래도 안 되면 직원에게 종이 메뉴판을 부탁해 주세요.<br>The menu hasn’t opened yet. Please refresh the page, or ask our staff for the paper menu.';
}, 10000);
