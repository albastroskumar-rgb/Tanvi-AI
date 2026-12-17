const express = require("express");
const path = require("path");
const { chatHandler, imageHandler, videoHandler, documentHandler, upload } = require("./server");
const app = express();
app.use(express.json({ limit: "15mb" }));
// Allow the Cloudflare Pages frontend to call the Render API.
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin === "https://tanvi-ai.pages.dev") {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.static(path.join(__dirname, "public")));
app.post("/api/chat", chatHandler);
app.post("/api/image", imageHandler);
app.post("/api/video", videoHandler);
app.post("/api/document", upload.single("file"), documentHandler);
app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

// Return upload/parser errors as JSON so the frontend can show a useful message.
app.use((err, _req, res, _next) => {
  console.error("Tanvi AI request error:", err);
  if (err && err.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ error: "File 8 MB se chhoti honi chahiye." });
  }
  if (err && err.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({ error: "Please choose one file at a time." });
  }
  return res.status(400).json({ error: err && err.message ? err.message : "File upload nahi ho paya. Dobara try karo." });
});
const port = process.env.PORT || 3000;
app.listen(port, () => console.log("Tanvi AI running on port " + port));
