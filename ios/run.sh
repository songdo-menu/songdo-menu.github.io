#!/bin/bash
# run.sh <iOS 버전> <기종> <장면들>   러너 안에서만 돌린다. XCODE 는 쓸 Xcode 버전
set -uo pipefail
cd "$(dirname "$0")"; IOS=$1; DEV=$2; SCENES=$3; OUT="$RUNNER_TEMP/out"; mkdir -p "$OUT"
export DEVELOPER_DIR=/Applications/Xcode_$XCODE.app; xcodebuild -version
rt(){ xcrun simctl list runtimes -j | DEV="$DEV" python3 -c "import json,sys,os;l=[r for r in json.load(sys.stdin)['runtimes'] if r['isAvailable'] and r['platform']=='iOS' and (r['version']+'.').startswith('$IOS.')];l.sort(key=lambda r:not any(d['name']==os.environ['DEV'] for d in r.get('supportedDeviceTypes',[])));print(l[0]['identifier'] if l else '')"; } # 같은 버전이 두 벌이면 이 기종을 만들 수 있는 쪽
R=$(rt); if [ -z "$R" ]; then echo "내려받기 iOS $IOS"; time xcodebuild -downloadPlatform iOS -buildVersion "$IOS" 2>&1 | tail -3; R=$(rt); fi
[ -n "$R" ] || { echo "iOS $IOS 없음"; xcrun simctl list runtimes; exit 1; }
xcodebuild build-for-testing -project Lab.xcodeproj -scheme Lab -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath "$RUNNER_TEMP/dd" ARCHS=$(uname -m) -quiet || exit 1
cp -R ../lab ../sites/lab
python3 ../serve.py > "$RUNNER_TEMP/serve.log" 2>&1 & curl -s --retry 20 --retry-connrefused --retry-delay 1 -o /dev/null http://127.0.0.1:4200/new/ || exit 1
mk(){ xcrun simctl create phone "$DEV" "$R" | grep -E "^[0-9A-F-]{36}$"; }; U=$(mk || { sleep 20; mk; })   # 못 만들면 오류 글이 번호 자리에 들어오므로 번호만 받는다
if [ -z "$U" ]; then   # 러너에 따라 기종을 못 만들 때가 있다. 그 iOS 가 지원하는 마지막 아이폰으로 대신한다
  DEV=$(xcrun simctl list runtimes -j | python3 -c "import json,sys;print([d['name'] for r in json.load(sys.stdin)['runtimes'] if r['identifier']=='$R' for d in r['supportedDeviceTypes'] if d['name'].startswith('iPhone')][-1])"); echo "대신 $DEV"; U=$(mk) || exit 1
fi
xcrun simctl bootstatus "$U" -b | tail -1; xcrun simctl list devices booted
case "$SCENES" in *look=light*) ;; *) xcrun simctl ui "$U" appearance dark;; esac; xcrun simctl ui "$U" appearance
echo "$DEV / $R" > "$OUT/device.txt"
# iOS 27.0 은 막 켠 직후 시험 도구가 20분씩 멈춘 적이 있다. 사파리를 한 번 열어 두고 조용해지기를 기다린다
if [ "$IOS" = 27.0 ]; then
  xcrun simctl openurl "$U" "http://127.0.0.1:4200/new/?s=sample&preview=1&lang=ko"
  for i in $(seq 40); do sleep 15; L=$(sysctl -n vm.loadavg | awk '{print int($2)}'); echo "데우기 $i 부하 $L"; [ $i -gt 8 ] && [ "$L" -lt 4 ] && break; done
  xcrun simctl io "$U" screenshot --type=jpeg "$OUT/host-warm.jpg"
fi
if [ "$(uname -m)" = x86_64 ]; then
  # 인텔 러너는 느리다. 녹화 대신 몇 초마다 화면을 찍고, 사파리를 먼저 한 번 열어 데운 뒤 조용해지기를 기다린다
  export TEST_RUNNER_SLOW=4
  xcrun simctl openurl "$U" "http://127.0.0.1:4200/new/?s=sample&preview=1&lang=ko"
  for i in $(seq 24); do sleep 10; L=$(sysctl -n vm.loadavg | awk '{print int($2)}'); echo "데우기 $i 부하 $L"; [ $i -gt 5 ] && [ "$L" -lt 6 ] && break; done
  xcrun simctl io "$U" screenshot --type=jpeg "$OUT/host-warm.jpg"
  case "$SCENES" in *:owner*) xcrun simctl io "$U" recordVideo --codec h264 -f "$OUT/video.mp4" > "$OUT/video.log" 2>&1 & V=$!; sleep 2; date +%s.%N > "$OUT/video-start.txt";; *) (while :; do xcrun simctl io "$U" screenshot --type=jpeg "$OUT/host-$(date +%s).jpg" >/dev/null 2>&1; sleep 4; done) & V=$!;; esac
elif [ "$IOS" = 27.0 ]; then   # 27.0 은 러너가 버거워해 녹화를 빼고 6초마다 찍는다
  (while :; do xcrun simctl io "$U" screenshot --type=jpeg "$OUT/host-$(date +%s).jpg" >/dev/null 2>&1; sleep 6; done) & V=$!
else
  xcrun simctl io "$U" recordVideo --codec h264 -f "$OUT/video.mp4" > "$OUT/video.log" 2>&1 & V=$!; sleep 2; date +%s.%N > "$OUT/video-start.txt"
fi
# jam=1 이 붙은 장면이 있으면 러너를 25초 막고 15초 풀기를 되풀이한다. 화면이 하얗게 남은 때가 러너가 심하게 막힌 때였다
J=; case "$SCENES" in *jam=1*) (while :; do echo "$(date +%s) 막기" >> "$OUT/jam.txt"; for _ in $(seq $(( $(sysctl -n hw.ncpu) * 4 ))); do perl -e '$e=time+25; 1 while time<$e' & done; wait; sleep 15; done) & J=$!;; esac
# 장면마다 따로 돌린다. 하나가 멈춰도 나머지는 이어지고, 끝까지 못 간 장면은 한 번 더 한다
N=0; for sc in $SCENES; do for try in 1 2; do
  case "$sc" in *reboot=1*) xcrun simctl shutdown "$U"; sleep 3; xcrun simctl bootstatus "$U" -b | tail -1; sleep $([ "$(uname -m)" = x86_64 ] && echo 45 || echo 15);; esac   # 막 켠 상태를 되풀이한다
  TEST_RUNNER_OUT="$OUT" TEST_RUNNER_SCENES="$sc" TEST_RUNNER_PORT=$((4200+N)) perl -e 'alarm shift; exec @ARGV' $([ "$IOS" = 27.0 ] && echo 780 || echo 1200) xcodebuild test-without-building -project Lab.xcodeproj -scheme Lab -sdk iphonesimulator -destination "id=$U" -derivedDataPath "$RUNNER_TEMP/dd" -parallel-testing-enabled NO >> "$RUNNER_TEMP/test.log" 2>&1
  tail -1 "$OUT/log.txt" | grep -q "$sc END" && break; echo "$(date +%s) $sc AGAIN$try 끝까지 못 감" >> "$OUT/log.txt"
done; N=$(((N+1)%20)); done
[ -n "$J" ] && kill $J; kill -INT $V; [ -f "$OUT/video-start.txt" ] && wait $V || kill $V; grep -E "error:|Test Case|TEST EXEC" "$RUNNER_TEMP/test.log" | tail -40
python3 - <<'P'
import glob,json,os
for f in sorted(glob.glob(os.path.expanduser('~/Library/Logs/DiagnosticReports/*.ips')))[-6:]:
    try:
        h,b=open(f).read().split('\n',1); b=json.loads(b); print('꺼짐', b.get('procName'), b.get('exception',{}).get('type'), json.dumps(b.get('asi',b.get('termination')))[:500])
    except Exception as e: print(os.path.basename(f), e)
P
cat "$OUT/log.txt" | grep -vE " (shot|tap) " ; cat "$OUT/js.txt" 2>/dev/null | sort | uniq -c | head -20
# 녹화를 초당 3장으로 뽑아 작은 그림으로 남긴다. 빈 정도는 frames/frames.csv
case "$SCENES" in *:owner*) xcrun --sdk macosx swiftc -O look.swift -o "$RUNNER_TEMP/look" && "$RUNNER_TEMP/look" frames "$OUT/video.mp4" 3 "$OUT/frames" $(python3 -c "print(max(0,float(open('$OUT/log.txt').readline().split()[0])-float(open('$OUT/video-start.txt').read())))"); (cd "$OUT/frames" && sips -Z 520 *.jpg >/dev/null 2>&1); [ -s "$OUT/frames/frames.csv" ] && rm -f "$OUT/video.mp4";; esac   # 그림으로 뽑았으면 큰 녹화는 올리지 않는다
cd "$OUT"; for f in *; do g=$(printf %s "$f" | tr -d '":<>|*?' ); [ "$g" = "$f" ] || mv "$f" "$g"; done   # 산출물 이름에 못 쓰는 글자
for f in *.png; do sips -s format jpeg -s formatOptions 80 "$f" --out "${f%.png}.jpg" >/dev/null 2>&1 && rm "$f"; done; ls | wc -l; du -sh .
[ -s log.txt ] || exit 1
exit 0
