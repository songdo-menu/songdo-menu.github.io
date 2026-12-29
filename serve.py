"""러너 안에서만 여는 시험 서버. 포트마다 저장소(localStorage)가 따로라 장면끼리 섞이지 않는다."""
import functools, http.server, os, threading, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent / 'sites'
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header('Cache-Control', 'max-age=600'); super().end_headers()
    def log_message(self, *a): pass
    # &probe=1 을 붙여 연 페이지에만 자리 재는 코드를 넣는다. 잰 값은 러너 안 파일로만 간다
    def send(self, b, t):
        self.send_response(200); self.send_header('Content-Type', t); self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        path = self.path.split('?')[0]
        if path == '/probe.js': return self.send((ROOT.parent / 'lab/probe.js').read_bytes(), 'text/javascript')
        if path == '/geom': return self.send(GEOM[0], 'application/json')
        if 'probe=1' in self.path:
            f = Path(self.translate_path(path)); f = f / 'index.html' if f.is_dir() else f
            return self.send(f.read_bytes().replace(b'</head>', b'<script src="/probe.js"></script></head>', 1), 'text/html; charset=utf-8')
        super().do_GET()
    def do_POST(self):
        b = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if self.path == '/geom': GEOM[0] = b
        else:
            with LOCK, open(os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), 'out/probe.txt'), 'ab') as f: f.write(f'{self.server.server_port} '.encode() + b + b'\n')
        self.send_response(204); self.send_header('Content-Length', '0'); self.end_headers()
# 메뉴판을 먼저 열면 분류마다의 높이를 여기에 적어 두고, 단순한 페이지가 같은 길이로 만든다
GEOM, LOCK = [b'[]'], threading.Lock()
n = int(sys.argv[1]) if len(sys.argv) > 1 else 40
for p in range(4200, 4200 + n):
    s = http.server.ThreadingHTTPServer(('0.0.0.0', p), functools.partial(H, directory=str(ROOT)))
    threading.Thread(target=s.serve_forever, daemon=True).start()
print('ok', flush=True); threading.Event().wait()
