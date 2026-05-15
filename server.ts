import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API route for AI translation
  app.post("/api/translate", async (req, res) => {
    try {
      const { text, sourceLang, targetLangs } = req.body;
      
      const model = genAI.getGenerativeModel({ 
        model: "gemini-1.5-flash",
        generationConfig: { responseMimeType: "application/json" }
      });
      
      const prompt = `
        Translate the word or phrase "${text}" from ${sourceLang} to the following languages: ${targetLangs.join(", ")}.
        Also provide a simple phonetic pronunciation for each language.
        Return the result as a JSON object:
        {
          "translations": { "id": "...", "en": "...", "cn": "..." },
          "pronunciations": { "id": "...", "en": "...", "cn": "..." }
        }
      `;
      
      const result = await model.generateContent(prompt);
      const data = JSON.parse(result.response.text());
      res.json(data);
    } catch (error: any) {
      console.error("Translation error:", error);
      const status = error?.status === 429 ? 429 : 500;
      const message = error?.status === 429 ? "Rate limit exceeded. Please try again in a moment." : "Failed to translate";
      res.status(status).json({ error: message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
