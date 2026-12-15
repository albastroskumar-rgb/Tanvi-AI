const { GoogleGenerativeAI } = require("@google/generative-ai");

async function chatHandler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  try {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return res.status(500).json({ error: "Gemini API key is not configured on the server." });
    const { messages = [], image } = req.body || {};
    if (!Array.isArray(messages) || !messages.length) return res.status(400).json({ error: "Please enter a message." });
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({ model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" });
    const history = messages.slice(0, -1).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }]
    }));
    const last = messages[messages.length - 1];
    const parts = [{ text: String(last.content || "") }];
    if (image && image.data && image.mimeType) parts.push({ inlineData: { data: image.data, mimeType: image.mimeType } });
    const chat = model.startChat({ history });
    const result = await chat.sendMessage(parts);
    return res.status(200).json({ reply: result.response.text() });
  } catch (err) {
    console.error("Tanvi AI error:", err);
    return res.status(500).json({ error: err.message || "Gemini request failed." });
  }
}
module.exports = { chatHandler };
