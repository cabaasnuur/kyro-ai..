import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/+esm";

/* KYRO AI SUPABASE CONFIGURATION */
const SUPABASE_URL = "https://fxhutnqfgiphoycfjmmo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_L73LokMKA6e_MReCAWIXKg_Be7JWs8o";

const CONFIGURED = !SUPABASE_URL.startsWith("YOUR_") && !SUPABASE_PUBLISHABLE_KEY.startsWith("YOUR_");
const supabase = CONFIGURED ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;

const $ = (id) => document.getElementById(id);
const pages = ["chat", "analyzer", "replies", "coach", "memory"];

const titles = {
  chat: "AI Assistant",
  analyzer: "Message Analyzer",
  replies: "Reply Studio",
  coach: "Flirting Coach",
  memory: "Personal Memory"
};

let authMode = "login";
let user = null;
let conversationId = null;
let chatMessages = [];

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.style.display = "none", 2600);
}

function go(page) {
  pages.forEach(p => $(p + "Page").classList.toggle("show", p === page));
  document.querySelectorAll("[data-page]").forEach(b =>
    b.classList.toggle("active", b.dataset.page === page)
  );
  $("pageTitle").textContent = titles[page];
  $("sidebar").classList.remove("open");
}

document.querySelectorAll("[data-page]").forEach(b =>
  b.addEventListener("click", () => go(b.dataset.page))
);

document.querySelectorAll("[data-go]").forEach(b =>
  b.addEventListener("click", () => go(b.dataset.go))
);

$("menuBtn").addEventListener("click", () =>
  $("sidebar").classList.toggle("open")
);

$("themeBtn").addEventListener("click", () => {
  document.body.classList.toggle("light");
  localStorage.setItem(
    "kyro-theme",
    document.body.classList.contains("light") ? "light" : "dark"
  );
});

if (localStorage.getItem("kyro-theme") === "light") {
  document.body.classList.add("light");
}

function setAuthMode(mode) {
  authMode = mode;
  document.querySelectorAll("[data-auth]").forEach(b =>
    b.classList.toggle("active", b.dataset.auth === mode)
  );
  $("authSubmit").textContent =
    mode === "login" ? "Sign in →" : "Create account →";
  $("authPassword").autocomplete =
    mode === "login" ? "current-password" : "new-password";
}

document.querySelectorAll("[data-auth]").forEach(b =>
  b.addEventListener("click", () => setAuthMode(b.dataset.auth))
);

function renderChat() {
  const log = $("chatLog");
  log.innerHTML = "";

  if (!chatMessages.length) {
    const welcome = document.createElement("div");
    welcome.className = "welcome";
    welcome.textContent =
      "Hi! I'm KYRO. Tell me what's happening, and we'll work out a respectful, natural way to communicate.";
    log.append(welcome);
    return;
  }

  for (const m of chatMessages) {
    const d = document.createElement("div");
    d.className = "message " + m.role;
    d.textContent = m.content;
    log.append(d);
  }

  log.scrollTop = log.scrollHeight;
}

function addMessage(role, content) {
  chatMessages.push({ role, content });
  renderChat();
}

async function loadConversations() {
  if (!user) return;

  const { data, error } = await supabase
    .from("conversations")
    .select("id,title")
    .order("updated_at", { ascending: false })
    .limit(1);

  if (error) {
    console.error(error);
    return;
  }

  if (data?.length) {
    conversationId = data[0].id;
    $("conversationTitle").textContent = data[0].title;

    const { data: rows, error: e } = await supabase
      .from("messages")
      .select("role,content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(80);

    if (!e) {
      chatMessages = (rows || []).map(r => ({
        role: r.role,
        content: r.content
      }));
    }

    renderChat();
  } else {
    conversationId = null;
    chatMessages = [];
    renderChat();
  }
}

async function startConversation(firstText) {
  const title = firstText.slice(0, 48) || "New conversation";

  const { data, error } = await supabase
    .from("conversations")
    .insert({
      user_id: user.id,
      title
    })
    .select("id")
    .single();

  if (error) throw error;

  conversationId = data.id;
  $("conversationTitle").textContent = title;
}

async function saveMessage(role, content) {
  const { error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      user_id: user.id,
      role,
      content
    });

  if (error) throw error;

  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);
}

async function callAI(mode, input, options = {}) {
  const { data, error } = await supabase.functions.invoke("kyro-ai", {
    body: {
      mode,
      input,
      language: options.language || $("language").value,
      tone: options.tone || "natural",
      history: options.history || []
    }
  });

  if (error) throw new Error(error.message || "AI service request failed");
  if (!data?.text) throw new Error(data?.error || "No response returned");

  return data.text;
}

async function handleAuth(e) {
  e.preventDefault();

  if (!CONFIGURED) {
    $("authMessage").textContent = "Supabase setup required.";
    return;
  }

  const email = $("authEmail").value.trim().toLowerCase();
  const password = $("authPassword").value;

  $("authSubmit").disabled = true;
  $("authMessage").textContent = "Signing in…";

  try {
    let result;

    if (authMode === "signup") {
      result = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.href } });
    } else {
      result = await supabase.auth.signInWithPassword({ email, password });
    }

    if (result.error) throw result.error;

    if (authMode === "signup" && !result.data.session) {
      $("authMessage").textContent =
        "Account created. Check your email to confirm it, then sign in.";
      return;
    }

    if (!result.data.user) throw new Error("Login response did not include an account. Please try again.");
    $("authMessage").textContent = "Login successful. Opening KYRO AI…";
    await initApp(result.data.user);

  } catch (err) {
    $("authMessage").textContent = err.message || "Authentication failed";
  } finally {
    $("authSubmit").disabled = false;
  }
}

$("authForm").addEventListener("submit", handleAuth);

async function initApp(currentUser) {
  user = currentUser;
  $("authGate").hidden = true;
  $("appContent").hidden = false;
  $("connectionText").textContent = "Signed in";
  $("accountEmail").textContent = user.email || "Signed in";
  $("accountBtn").textContent = (user.email || "A").slice(0, 1).toUpperCase();

  await loadConversations();
}

async function signOut() {
  if (supabase) await supabase.auth.signOut();

  user = null;
  conversationId = null;
  chatMessages = [];

  $("authGate").hidden = false;
  $("appContent").hidden = true;
  $("connectionText").textContent = "Not connected";
}

$("logoutBtn").addEventListener("click", signOut);
$("accountBtn").addEventListener("click", () => go("memory"));

$("newChat").addEventListener("click", async () => {
  conversationId = null;
  chatMessages = [];
  $("conversationTitle").textContent = "New conversation";
  renderChat();
  go("chat");
});

$("chatForm").addEventListener("submit", async e => {
  e.preventDefault();

  const text = $("chatInput").value.trim();
  if (!text || !user) return;

  $("chatInput").value = "";
  addMessage("user", text);
  $("chatForm").querySelector("button").disabled = true;

  try {
    if (!conversationId) await startConversation(text);

    await saveMessage("user", text);

    const answer = await callAI("chat", text, {
      history: chatMessages.slice(-11, -1)
    });

    addMessage("assistant", answer);
    await saveMessage("assistant", answer);

  } catch (err) {
    toast(err.message);
    addMessage(
      "assistant",
      "I couldn't complete that request. Check the Supabase Edge Function and its secrets, then try again."
    );
  } finally {
    $("chatForm").querySelector("button").disabled = false;
  }
});

document.querySelectorAll("[data-prompt]").forEach(b =>
  b.addEventListener("click", () => {
    $("chatInput").value = b.dataset.prompt;
    $("chatInput").focus();
  })
);

$("clearConversation").addEventListener("click", async () => {
  if (!conversationId) {
    chatMessages = [];
    renderChat();
    return;
  }

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("id", conversationId);

  if (error) {
    toast(error.message);
    return;
  }

  conversationId = null;
  chatMessages = [];
  $("conversationTitle").textContent = "New conversation";
  renderChat();
  toast("Conversation deleted");
});

$("analyzeBtn").addEventListener("click", async () => {
  const input = $("analyzeInput").value.trim();

  if (!input) {
    toast("Paste a message first");
    return;
  }

  const out = $("analysisOutput");
  out.textContent = "Analyzing…";

  try {
    out.textContent = await callAI("analyze", input, {
      language: $("analyzeLang").value
    });
  } catch (e) {
    out.textContent = e.message;
    toast("Analysis failed");
  }
});

$("replyBtn").addEventListener("click", async () => {
  const input = $("replyInput").value.trim();

  if (!input) {
    toast("Describe the situation first");
    return;
  }

  const out = $("replyOutput");
  out.textContent = "Generating drafts…";

  try {
    const answer = await callAI("replies", input, {
      language: $("replyLang").value,
      tone: $("tone").value
    });

    out.innerHTML = "";

    const d = document.createElement("div");
    d.className = "draft";

    const p = document.createElement("p");
    p.textContent = answer;

    const copy = document.createElement("button");
    copy.textContent = "Copy drafts";

    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(answer);
        toast("Copied");
      } catch {
        toast("Copy not available in this browser");
      }
    };

    d.append(p, copy);
    out.append(d);

  } catch (e) {
    out.textContent = e.message;
    toast("Reply generation failed");
  }
});

$("language").addEventListener("change", () =>
  localStorage.setItem("kyro-language", $("language").value)
);

$("language").value = localStorage.getItem("kyro-language") || "both";
$("memoryLang").value = $("language").value;

$("memoryLang").addEventListener("change", e => {
  $("language").value = e.target.value;
  localStorage.setItem("kyro-language", e.target.value);
});

$("deleteAll").addEventListener("click", async () => {
  if (!user || !confirm("Permanently delete all your saved conversations?")) return;

  const { error } = await supabase
    .from("conversations")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    toast(error.message);
    return;
  }

  conversationId = null;
  chatMessages = [];
  renderChat();
  toast("Conversation history deleted");
});

if (!CONFIGURED) {
  $("authMessage").textContent =
    "Before sign-in works, configure Supabase URL and publishable key in app.js. The AI key belongs only in Supabase Edge Function Secrets.";
} else {
  supabase.auth.getSession().then(({ data }) => {
    if (data.session) initApp(data.session.user);
  });

  supabase.auth.onAuthStateChange((_event, session) => {
    if (session && !user) initApp(session.user);
    else if (!session && user) signOut();
  });
}
