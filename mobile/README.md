# Gym Coach — native app (Capacitor)

Wraps the web app (repo root) in a native **Capacitor** shell. The web assets are
bundled into the app, so it runs offline (the AI gym-scan still needs a connection
the first time to fetch the ML model).

- **App id:** `com.gymcoach.app`  ·  **Name:** Gym Coach

## Android — build a shareable APK

Prerequisites (already satisfied on the build machine):
- **JDK 17** (`brew install openjdk@17`)
- **Android SDK** with platform `android-34` + build-tools (Android Studio or
  `cmdline-tools`), licenses accepted (`sdkmanager --licenses`)

```bash
cd mobile
npm install
export JAVA_HOME="/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"

node copy-web.js                 # refresh mobile/www from the repo root
npx cap add android              # first time only (creates android/)
npx @capacitor/assets generate --android --assetPath assets   # app icon (first time)
npx cap sync android
cd android && ./gradlew assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk` — install on any phone
with "Install unknown apps" enabled, or `adb install app-debug.apk`.

After changing the web app, re-run: `node copy-web.js && npx cap sync android && (cd android && ./gradlew assembleDebug)`.

### Release (Play Store) build
A debug APK is debug-signed (fine for testing, not for the Store). For a release
build, create a keystore and run `./gradlew assembleRelease` / `bundleRelease` (AAB),
signed with your key. See <https://capacitorjs.com/docs/android/deploying-to-google-play>.

## iOS (not built here)

iOS needs **Xcode** + an **Apple Developer account** ($99/yr) and can't be sideloaded.
To add it on a Mac with Xcode:

```bash
cd mobile
npm i @capacitor/ios
npx cap add ios
npx @capacitor/assets generate --ios --assetPath assets
npx cap sync ios
npx cap open ios            # build & run / Archive → TestFlight in Xcode
```
