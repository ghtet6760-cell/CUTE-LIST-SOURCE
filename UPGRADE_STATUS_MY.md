# PIXEL VAULT 2.2.0 — Upgrade status

ဤ package သည် ရှိပြီးသား `com.pixelvault.app` project ကို ဆက်လက်အသုံးပြုထားသည်။ `versionCode` ကို 4၊ `versionName` ကို 2.2.0 သို့ တိုးထားသည်။ Vault storage format နှင့် encryption implementation ကို မပြောင်းထားပါ။

## လက်ရှိ source ထဲတွင် ရှိပြီးသား
- Master Password ဖြင့် Vault unlock
- AES/GCM video encryption implementation
- Cover တစ်ခုလျှင် video 30 ခုအထိ
- Video add / replace / delete / playback flows
- Local-only Chat message save / delete / copy

## မပြီးသေးသောအရာများ — မလုပ်နိုင်သေးကြောင်း အတိအလင်းဖော်ပြရန်
- Chat သည် local-only ဖြစ်ပြီး ဖုန်းနှစ်လုံးကြား sync မလုပ်ပါ။
- Supabase URL နှင့် publishable key ချိတ်ဆက်ထားသော production cloud sync မပါသေးပါ။
- Real audio/video calls နှင့် WebRTC signaling မပါသေးပါ။
- PIN + biometric, Emoji Lock, Password lock switching တို့၏ production-grade combined Lock Center မပါသေးပါ။
- Encrypted cloud backup / restore မပါသေးပါ။

## Safety / data preservation
- Application ID ကို `com.pixelvault.app` အတိုင်းထားသည်။
- VaultStore / VaultCrypto data format ကို မပြောင်းထားပါ။
- App data ကို uninstall/clear မလုပ်ပါနှင့်။ Update ကို APK install ဖြင့်သာ လုပ်ပါ။

## Build
GitHub Actions workflow ကို အသုံးပြုပြီး `gradle -p . assembleDebug` ဖြင့် build လုပ်ရန် ရည်ရွယ်ထားသည်။ Build/test ကို GitHub Actions အောင်မြင်မှသာ APK ကို install လုပ်ပါ။
