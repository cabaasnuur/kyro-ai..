# KYRO AI — Full project

## Waxa ku jira
- Frontend mobile-responsive (GitHub Pages)
- Supabase Auth (email/password)
- Conversations + messages database with Row Level Security
- Supabase Edge Function `kyro-ai`
- OpenAI Responses API integration (key server-side only)
- Message Analyzer, Reply Studio, Chat, Coach, Memory/settings

## MUHIIM
GitHub Pages wuxuu martigeliyaa frontend-ka oo keliya. Supabase Edge Function ayaa ah backend-ka. OpenAI API key waligiis ha gelin `app.js`, GitHub, ama browser-ka.

## Tallaabooyinka setup-ka (hal mar)
1. Supabase project samee ama dooro project aad adigu leedahay.
2. Supabase Dashboard → SQL Editor → ku orod dhammaan `supabase/schema.sql`.
3. Supabase → Project Settings → API: koobi Project URL iyo publishable key (ama legacy anon key).
4. Fur `app.js`; ku beddel `YOUR_SUPABASE_PROJECT_URL` iyo `YOUR_SUPABASE_PUBLISHABLE_KEY` qiimayaashaada.
5. Supabase Dashboard → Edge Functions → Deploy function `kyro-ai`, adigoo gelinaya `supabase/functions/kyro-ai/index.ts` (ama deploy adigoo adeegsanaya Supabase CLI).
6. Supabase → Edge Function Secrets: ku dar `OPENAI_API_KEY`. Ikhtiyaar ahaan ku dar `OPENAI_MODEL` (default-ku waa `gpt-6.1-terra`).
7. Hubi function-ku inuu leeyahay JWT verification ON (`verify_jwt = true`).
8. GitHub repository `KYRO-AI` → upload/replace `index.html`, `style.css`, `app.js`, iyo folder-ka `supabase` (iyo README). Commit.
9. GitHub Pages → Settings → Pages → Deploy from branch `main` / root. Sug deployment-ka.

## GitHub Pages note
`app.js` waxa uu isticmaalaa Supabase JS CDN ESM import. Haddii browser-ku xannibo CDN, hubi internetka iyo console-ka browser-ka. App-ka wuxuu ku shaqaynayaa HTTPS GitHub Pages.

## Security
- RLS waa ON labada table.
- Policies waxay ku xaddidan yihiin `auth.uid() = user_id`.
- Edge Function wuxuu hubiyaa Supabase user session.
- OpenAI key waxa lagu kaydiyaa Supabase Edge Function Secrets oo keliya.
- Ha isticmaalin `service_role` ama Supabase secret key gudaha frontend.
- Email confirmation haddii uu ON yahay, user-ku waa inuu email-ka xaqiijiyaa ka hor sign-in.

## Waxyaabaha u baahan lacag
- GitHub Pages: free tier
- Supabase: free tier ayaa ku filan tijaabada, xadad ayuu leeyahay
- OpenAI API: usage-based billing; API key keliya kuma filna haddii billing aan la hawlgelin

## Tijaabinta
- Samee account, sign in.
- Tijaabi chat; fariinta iyo jawaabta waa inay ka muuqdaan chat log.
- Refresh samee; history-ga conversation-kii ugu dambeeyey waa inuu soo noqdaa.
- Tijaabi Analyzer iyo Reply Studio.
- Samee account labaad oo hubi inuusan arki karin conversations-ka account-ka koowaad.
