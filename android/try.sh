#!/bin/bash
# Installs the app on a virtual phone, starts a ride and takes pictures. Fails if the app reports an error
set -e
mkdir -p pictures_of_app
adb shell settings put global hide_error_dialogs 1 # the virtual phone is slow, and its own apps complain about that
adb install "$1"
adb logcat -c
adb shell am start -W -n io.github.rudra1358.flamingoroad/game.flamingoroad.MainActivity
sleep 150
adb exec-out screencap -p > pictures_of_app/1_title.png
adb shell input tap 540 2012 # the big button: Ride
sleep 40
adb exec-out screencap -p > pictures_of_app/2_ride.png
adb shell input keyevent KEYCODE_BACK
sleep 15
adb exec-out screencap -p > pictures_of_app/3_back.png
adb logcat -d -s FlamingoRoad AndroidRuntime | tee pictures_of_app/log.txt
adb shell pidof io.github.rudra1358.flamingoroad
grep -q 'page loaded' pictures_of_app/log.txt
if grep -E ' E (FlamingoRoad|AndroidRuntime)' pictures_of_app/log.txt; then exit 1; fi
for f in pictures_of_app/*.png; do echo "PICTURE $f"; convert "$f" -resize 25% -quality 60 jpg:- | base64 -w 0; echo; done
