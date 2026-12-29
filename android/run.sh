#!/bin/bash
# run.sh <API> <기종> <장면들>   ubuntu 러너의 안드로이드 에뮬레이터
set -uo pipefail
cd "$(dirname "$0")"; API=$1; DEV=$2; export SCENES=$3 OUT="$RUNNER_TEMP/out"; mkdir -p "$OUT"
sudo chmod 666 /dev/kvm; export ANDROID_HOME=${ANDROID_HOME:-/usr/local/lib/android/sdk}; export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$(ls -d "$ANDROID_HOME"/cmdline-tools/*/bin | tail -1):$PATH"
IMG="system-images;android-$API;google_apis;x86_64"
yes 2>/dev/null | sdkmanager --install "$IMG" emulator platform-tools > "$RUNNER_TEMP/sdk.log" 2>&1 || tail -5 "$RUNNER_TEMP/sdk.log"
export ANDROID_AVD_HOME="$RUNNER_TEMP/avd"; mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd -n phone -k "$IMG" -d "$DEV" -p "$ANDROID_AVD_HOME/phone.avd" | tail -1
printf 'hw.ramSize=3072\nhw.keyboard=yes\n' >> "$ANDROID_AVD_HOME/phone.avd/config.ini"
emulator -avd phone -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect -cores 4 > "$RUNNER_TEMP/emu.log" 2>&1 &
timeout 420 adb wait-for-device shell 'while [ -z "$(getprop sys.boot_completed)" ]; do sleep 1; done' || { tail -20 "$RUNNER_TEMP/emu.log"; exit 1; }
adb root; sleep 3; adb wait-for-device
adb shell 'settings put global hide_error_dialogs 1; settings put system screen_off_timeout 3600000; settings put system accelerometer_rotation 0; cmd uimode night yes; input keyevent 82'
F='--disable-fre --no-default-browser-check --no-first-run --disable-features=Translate,FeatureEngagementTracker'
adb shell "for f in chrome-command-line webview-command-line; do echo 'chrome $F' > /data/local/tmp/\$f; chmod 644 /data/local/tmp/\$f; done; am set-debug-app --persistent com.android.chrome"
{ echo "$DEV / Android $(adb shell getprop ro.build.version.release)"; adb shell 'dumpsys package com.android.chrome | grep -m1 versionName; dumpsys webviewupdate | grep -m1 "Current WebView"; wm size; wm density; pm list packages | grep webview'; } | tee "$OUT/device.txt"
BT=$(ls -d "$ANDROID_HOME"/build-tools/3[4-6]* | tail -1); PJ=$(ls "$ANDROID_HOME"/platforms/android-3[4-6]/android.jar | tail -1); L="$RUNNER_TEMP/lab"; mkdir -p "$L"
"$BT/aapt2" link -o "$L/u.apk" -I "$PJ" --manifest app/AndroidManifest.xml && javac -nowarn -source 8 -target 8 -cp "$PJ" -d "$L" app/src/Main.java 2>/dev/null && "$BT/d8" --lib "$PJ" --output "$L" "$L"/test/menu/lab/*.class && (cd "$L" && zip -q u.apk classes.dex) \
 && "$BT/zipalign" -f 4 "$L/u.apk" "$L/a.apk" && keytool -genkeypair -keystore "$L/k" -storepass android -alias a -keyalg RSA -dname CN=lab >/dev/null 2>&1 && "$BT/apksigner" sign --ks "$L/k" --ks-pass pass:android "$L/a.apk" && adb install "$L/a.apk" || echo "FAIL 앱 만들기"
cp -R ../lab ../sites/lab
# cr 장면: 구글이 공개로 올리는 가장 새 크로미움(데스크톱 안드로이드용 x64)을 깔아 본다
case "$SCENES" in *cr:*) B=https://www.googleapis.com/storage/v1/b/chromium-browser-snapshots/o; R=$(curl -s "$B/AndroidDesktop_x64%2FLAST_CHANGE?alt=media"); curl -s -o "$L/c.zip" "$B/AndroidDesktop_x64%2F$R%2Fchrome-android-desktop.zip?alt=media"; unzip -q -o "$L/c.zip" -d "$L/c"; find "$L/c" -name '*.apk' | xargs ls -la; adb shell getprop ro.product.cpu.abilist; adb install -r "$(find "$L/c" -name 'ChromePublic.apk' -o -name 'ChromePublic*x64*.apk' | head -1)"; adb shell 'dumpsys package org.chromium.chrome | grep -m1 versionName' | tee -a "$OUT/device.txt";; esac
python3 ../serve.py > "$RUNNER_TEMP/serve.log" 2>&1 & sleep 2
node --version; timeout 2400 node run.mjs; C=$?
cat "$OUT/log.txt" | grep -vE " (shot|tap|state) "
cd "$OUT"; python3 -c "import PIL" 2>/dev/null || pip3 install -q pillow --break-system-packages
python3 -c "
from pathlib import Path; from PIL import Image
for f in Path('.').glob('*.png'): Image.open(f).convert('RGB').save(f.with_suffix('.jpg'),quality=80); f.unlink()"
ls | wc -l; du -sh .; exit $C
