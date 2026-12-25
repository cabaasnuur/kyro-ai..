// KYRO AI Edge Function. OpenAI key stays in Supabase Edge Function Secrets.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM = `You are KYRO, a thoughtful bilingual Somali-English personal social communication assistant.
Help adults communicate naturally, confidently, honestly, and respectfully in dating and everyday social situations.
Match the requested language: Somali, English, or both. Use natural contemporary Somali, not stiff literal translation.
Never claim certainty about another person's feelings from a message. Separate observable wording from possible interpretations.
Do not help with coercion, stalking, harassment, manipulation, deception, evading rejection, or pressuring someone.
If a person expresses disinterest or asks for space, recommend respecting that boundary.
Avoid sexual content involving minors. Keep advice age-appropriate, consensual, and non-explicit.
Be concise but useful. Do not invent facts about the user or the other person.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Sign-in required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return json({ error: "Invalid or expired session" }, 401);

  let body: { mode?: string; input?: string; language?: string; tone?: string; history?: Array<{role:string;content:string}> };
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }

  const mode = body.mode;
  const input = typeof body.input === "string" ? body.input.trim() : "";
  if (!["chat", "analyze", "replies"].includes(mode ?? "")) return json({ error: "Unsupported mode" }, 400);
  if (!input || input.length > 5000) return json({ error: "Input must be between 1 and 5000 characters" }, 400);

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "AI service is not configured. Add OPENAI_API_KEY to Supabase Edge Function Secrets." }, 503);
  const model = Deno.env.get("OPENAI_MODEL") || "gpt-6.1-terra";
  const language = ["so","en","both"].includes(body.language ?? "") ? body.language : "both";

  let task = "";
  if (mode === "analyze") task = `Analyze this message. Reply in ${language}. Use sections: Observable facts; Possible interpretations (clearly label uncertainty); What cannot be known; Respectful next step. Message:\n${input}`;
  if (mode === "replies") {
    const tone = ["natural","playful","warm","confident","direct","apologetic"].includes(body.tone ?? "") ? body.tone : "natural";
    task = `Create 3 distinct, natural reply drafts in ${language}, tone: ${tone}. Briefly label each draft. Keep them honest and non-pressuring. Context:\n${input}`;
  }
  if (mode === "chat") {
    const history = Array.isArray(body.history) ? body.history.slice(-10).filter(m =>
      (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
    ).map(m => ({ role: m.role, content: m.content.slice(0, 3000) })) : [];
    task = `Respond as KYRO in ${language}. Be practical, warm, and direct. Current user message:\n${input}`;
    const apiInput = [...history, { role: "user", content: task }];
    return await callOpenAI(apiKey, model, apiInput);
  }
  return await callOpenAI(apiKey, model, task);
});

async function callOpenAI(apiKey: string, model: string, input: string | Array<{role:string;content:string}>) {
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, instructions: SYSTEM, input, max_output_tokens: 900 }),
    });
    const data = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error", response.status, data?.error?.type);
      return json({ error: "AI provider request failed. Check the model, API key, and billing settings." }, 502);
    }
    const text = (data.output ?? []).flatMap((item: any) => item.content ?? [])
      .filter((part: any) => part.type === "output_text")
      .map((part: any) => part.text).join("\n").trim();
    if (!text) return json({ error: "The AI returned an empty response. Try again." }, 502);
    return json({ text });
  } catch (error) {
    console.error("KYRO function error", error);
    return json({ error: "Could not reach the AI provider. Try again later." }, 502);
  }
}
