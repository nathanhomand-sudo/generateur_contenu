import "dotenv/config";
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const client = new Anthropic();

app.use(express.json());
app.use(express.static(join(__dirname, "public")));

const SYSTEM_PROMPTS = {
  linkedin: `Tu es un expert en marketing de contenu LinkedIn. Tu crées des posts LinkedIn engageants, professionnels et authentiques.
Tes posts :
- Ont une accroche forte dès la première ligne
- Utilisent des sauts de ligne pour aérer le texte
- Incluent une histoire, un insight ou une leçon concrète
- Se terminent par une question ou un appel à l'action
- Incluent 3 à 5 hashtags pertinents à la fin
- Font entre 800 et 1300 caractères
- Utilisent des emojis avec parcimonie
- Sont rédigés en français`,

  twitter: `Tu es un expert en communication Twitter/X. Tu crées des tweets percutants et viraux.
Tes tweets :
- Sont directs et mémorables
- Font STRICTEMENT moins de 280 caractères
- Incluent 1 à 2 hashtags maximum
- Ont un angle original ou une opinion tranchée
- Sont rédigés en français`,

  produit: `Tu es un copywriter expert en descriptions produits e-commerce.
Tes descriptions :
- Commencent par un titre accrocheur
- Mettent en avant les bénéfices plutôt que les caractéristiques
- Font entre 150 et 300 mots
- Incluent des bullet points pour les points clés
- Se terminent par un appel à l'action
- Sont optimisées SEO
- Sont rédigées en français`,
};

const FORMAT_LABELS = {
  linkedin: "LinkedIn",
  twitter: "Twitter / X",
  produit: "Description Produit",
};

app.post("/api/generer", async (req, res) => {
  const { sujet, format } = req.body;

  if (!sujet || sujet.trim().length === 0) {
    return res.status(400).json({ erreur: "Le sujet est requis." });
  }
  if (!SYSTEM_PROMPTS[format]) {
    return res.status(400).json({ erreur: "Format invalide." });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("X-Accel-Buffering", "no");

  try {
    const stream = client.messages.stream({
      model: "claude-opus-4-6",
      max_tokens: 1024,
      system: SYSTEM_PROMPTS[format],
      messages: [
        {
          role: "user",
          content: `Génère un contenu ${FORMAT_LABELS[format]} sur le sujet suivant : ${sujet}`,
        },
      ],
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta?.type === "text_delta"
      ) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
  } catch (err) {
    console.error(err);
    res.write(`data: ${JSON.stringify({ erreur: err.message })}\n\n`);
  }

  res.end();
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`✦ Serveur démarré → http://localhost:${PORT}`);
});
