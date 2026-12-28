# CUTE LISTS — consolidated update source

This package is the React + Vite + Capacitor project source for `com.pixelvault.app`.
The unrelated Kotlin project and CamPhish folder from the original upload are intentionally excluded.

## Included
- Premium dark / violet UI styling refresh.
- Create Post supports Gallery, dedicated Take Photo, and Record Video inputs, preview, and Publish.
- Profile photo selection, resize/compression, and local persistence; Firestore public profile sync is attempted when current rules permit it.
- Local IndexedDB storage for post media and chat attachments.
- Chat attachment preview URL is registered immediately after local save, and local attachments are retained when Firestore message snapshots refresh the conversation. This addresses the delayed-render behavior reported by the user.
- Chat and post media size limits remain in place.

## Important limitations
- Chat attachments and post media are stored locally on the phone. They do not sync to another phone. Cross-device binary sharing requires a permitted backend/storage service. This package does not enable paid Firebase Storage or billing.
- Profile photo cloud sync depends on deployed Firestore rules allowing the `photoURL` field; local profile photo remains available if sync is rejected.
- Launcher icon selection is not included in this web-source update. Android launcher icons require native Android activity-alias resources and cannot be replaced by simply selecting a Gallery photo. Profile photo and launcher icon are separate features.
- Existing Firestore rules are not modified. Existing online chat/feed behavior still depends on the deployed rules.
- Camera behavior must be verified on the target Android device.

## Build in Termux
Use a Node version supported by Vite 8 (Node 20.19+ or 22.12+). From `~/PIXEL-VAULT` after copying these source files into the project:

```bash
npm ci
npm run build
npx cap sync android
cd android
chmod +x gradlew
./gradlew assembleDebug
cp app/build/outputs/apk/debug/app-debug.apk ~/storage/shared/Download/CUTE-LISTS.apk
```

Install and test the APK on-device before treating it as ready.
