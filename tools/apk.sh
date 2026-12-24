#!/bin/sh
# Сглобява подписан APK. Нужни са ключът за подпис и паролата му:
#   TSARITSA_KEYSTORE=/път/tsaritsa.keystore TSARITSA_PASS=… sh tools/apk.sh
set -e
cd "$(dirname "$0")/.."
: "${TSARITSA_KEYSTORE:?Липсва път до ключа}" "${TSARITSA_PASS:?Липсва паролата на ключа}"
(cd android && gradle --no-daemon -q ${GRADLE_ARGS:-} assembleRelease)
cp android/app/build/outputs/apk/release/app-release.apk release/Tsaritsa.apk
ls -la release/Tsaritsa.apk
