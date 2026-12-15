# PIXEL VAULT — Supabase ချိတ်ဆက်မှု ပြင်ဆင်ချက်

## ဒီ ZIP ထဲမှာ ပါဝင်တာ
- မူလ Android package `com.pixelvault.app` ကို မပြောင်းထားပါ။
- versionCode 3 / versionName 2.1.0 သို့ မြှင့်ထားသည်။
- INTERNET permission ထည့်ထားသည်။
- Project URL နှင့် Publishable Key ကို client configuration အဖြစ် ထည့်ထားသည်။
- `supabase/schema.sql` တွင် Auth user တစ်ဦး၏ device များနှင့် messages များအတွက် RLS ပါသော schema ပါသည်။
- မူလ Vault encryption/store နှင့် MainActivity ကို မပြောင်းထားပါ။

## အရေးကြီး — မပြီးသေးသောအပိုင်း
ဒီအဆင့်သည် Cloud Chat ကို အပြည့်အဝဖွင့်ပြီးသား APK မဟုတ်သေးပါ။ လက်ရှိ ChatStore သည် local-only ဖြစ်သည်။ Google OAuth sign-in UI/token flow၊ REST/Realtime integration၊ message delivery/read states နှင့် call infrastructure ကို မချိတ်ရသေးပါ။ ထို့ကြောင့် ဒီ ZIP တစ်ခုတည်းဖြင့် ဖုန်းနှစ်လုံးကြား chat sync အလုပ်လုပ်မည်ဟု မယူဆပါနှင့်။

## Supabase SQL တင်ရန်
1. https://supabase.com/dashboard ကိုဖွင့်ပြီး PIXEL VAULT project ကိုရွေးပါ။
2. SQL Editor ကိုဖွင့်ပါ။
3. `supabase/schema.sql` ဖိုင်ထဲက SQL အားလုံးကို ကူးထည့်ပြီး Run လုပ်ပါ။
4. Database > Publications ထဲတွင် `pv_messages` ကို `supabase_realtime` publication ထဲ ထည့်ပါ (မပါသေးလျှင်)။
5. Authentication > Providers မှ Google ကို enable လုပ်ပြီး Google OAuth Client ID/Secret နှင့် redirect URL များကို configure လုပ်ပါ။ Gmail password ကို App ထဲ မထည့်ပါနှင့်။

## လုံခြုံရေး
- Publishable key သည် client-side key ဖြစ်သော်လည်း RLS policies မပါဘဲ private data မထားပါနှင့်။
- Database password နှင့် service_role/secret key ကို Android app သို့မဟုတ် GitHub source ထဲ မထည့်ပါနှင့်။
- Vault AES key/master password ကို server သို့ မပို့ပါနှင့်။
- Google OAuth configuration ပြီးမှ authenticated session ဖြင့် device နှစ်လုံးကို တူညီသော Supabase user အဖြစ် ချိတ်နိုင်မည်။

## Build
GitHub repo ထဲသို့ source ကို update လုပ်ပြီး Actions > ETERNAL/PIXEL VAULT Android Build ကို Run လုပ်ပါ။ Build အောင်မြင်မှသာ APK ကို download လုပ်ပါ။
