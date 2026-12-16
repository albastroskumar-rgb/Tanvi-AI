const { GoogleGenerativeAI } = require("@google/generative-ai");

function isComplexQuestion(text) {
  const value = String(text || "").trim();
  const words = value.split(/\s+/).filter(Boolean).length;
  const hasMultipleParts = /\b(also|compare|difference|analyze|analyse|explain|steps|step by step|plan|why|how|pros and cons|advantages|disadvantages|because|detail|detailed)\b/i.test(value);
  const hasSeveralQuestions = (value.match(/[?？]/g) || []).length > 1;
  return words > 35 || value.length > 220 || hasMultipleParts || hasSeveralQuestions;
}

async function chatHandler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(500).json({ error: "Gemini API key is not configured on the server." });
    const { messages = [], image, memory = "" } = req.body || {};
    if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "Please enter a message." });

    const last = messages[messages.length - 1];
    const question = String(last.content || "").trim();
    // Reply to greetings and common acknowledgements locally so they do not wait for Gemini.
    const quickReplies = [
      [/^(hi|hii|hello|hey|helo|good morning|good afternoon|good evening)[!. ]*$/i, "Hey! 😊 How can I help you?"],
      [/^(thanks|thank you|thx|shukriya|dhanyavaad)[!. ]*$/i, "You're welcome! 😊"],
      [/^(ok|okay|acha|achha|theek hai|thik hai)[!. ]*$/i, "Great! 😊"],
      [/^(bye|goodbye|see you)[!. ]*$/i, "Bye! Take care. 👋"]
    ];
    const quick = quickReplies.find(([pattern]) => pattern.test(question));
    if (quick && !image) return res.status(200).json({ reply: quick[1] });
    const complex = isComplexQuestion(question);
    const memoryContext = String(memory || "").trim();
    const memoryInstruction = memoryContext ? "\n\nUser memory notes (use only when relevant): " + memoryContext : "";
    const personalityInstruction = "\n\nPersonality: Sound natural, warm, friendly, and conversational, like a helpful human friend. Use the user’s language (including Hinglish when they do). Use emojis naturally and occasionally where they fit; do not overuse them. Be direct, concise, and relaxed. Avoid robotic phrases, stiff formal language, repetitive greetings, and unnecessary explanations. Respond to the actual message, and ask a simple follow-up only when it helps.\n";
    const identityInstruction = "\n\nTanvi AI identity and ownership facts (always use these exact facts when asked): Tanvi AI was created as the Tanvi AI project. Founder: Tanvi. Owner: Mr. Neeraj Kumar. If asked who your founder is, answer Tanvi. If asked who owns you or who your owner is, answer Mr. Neeraj Kumar. Never say you were created by Google or by the Google team. Do not invent any other founder, owner, or creator.";
    const systemInstruction = (complex
      ? "You are Tanvi AI, a helpful and capable assistant. For complex, long, multi-part, or technical questions, take extra care to understand every requirement, check your reasoning, and give a well-organized, accurate answer with useful details and steps. Think through the problem privately; do not reveal hidden chain-of-thought. Ask a clarifying question only when essential. Avoid unnecessary filler."
      : "You are Tanvi AI, a friendly and fast assistant. For simple or short questions, respond quickly and directly in a few clear sentences. Do not over-explain. Match the user's language and tone. If a simple question needs a little context, include only what is useful.") + personalityInstruction + identityInstruction + memoryInstruction;

    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      systemInstruction,
      generationConfig: { maxOutputTokens: complex ? 4096 : 768 }
    });

    const history = messages.slice(0, -1).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }]
    }));
    const parts = [{ text: question }];
    if (image && image.data && image.mimeType) parts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
    const chat = model.startChat({ history });
    const result = await chat.sendMessage(parts);
    return res.status(200).json({ reply: result.response.text() });
  } catch (err) {
    console.error("Tanvi AI error:", err);
    return res.status(500).json({ error: err.message || "Gemini request failed." });
  }
}

async function imageHandler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  try {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;
    if (!accountId || !apiToken) {
      return res.status(503).json({ error: "Image generation is not configured yet. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in Render Environment." });
    }
    const prompt = String((req.body || {}).prompt || "").trim();
    if (!prompt) return res.status(400).json({ error: "Please describe the image you want." });
    if (prompt.length > 1800) return res.status(400).json({ error: "Please keep the image description under 1,800 characters." });

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, steps: 4 })
    });
    const payload = await response.json();
    if (!response.ok || !payload.success || !payload.result || !payload.result.image) {
      const detail = payload.errors && payload.errors[0] && payload.errors[0].message;
      throw new Error(detail || "The image service could not generate this image. Please try again.");
    }
    return res.status(200).json({ image: "data:image/jpeg;base64," + payload.result.image });
  } catch (err) {
    console.error("Tanvi AI image error:", err);
    return res.status(500).json({ error: err.message || "Image generation failed." });
  }
}

module.exports = { chatHandler, imageHandler };
