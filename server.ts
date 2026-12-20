import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { registerAzamPayRoutes, verifyFirebaseCaller } from './server/azampay.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'PLACEHOLDER_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    ) as Error & { status?: number };
    err.status = 503;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getErrorStatusAndMessage(error: unknown): { status: number; message: string } {
  if (error instanceof Error) {
    const withStatus = error as Error & { status?: number; code?: number };
    const status =
      typeof withStatus.status === 'number' && withStatus.status >= 400 && withStatus.status < 600
        ? withStatus.status
        : typeof withStatus.code === 'number' && withStatus.code >= 400 && withStatus.code < 600
          ? withStatus.code
          : 500;
    return { status, message: error.message || 'Gemini request failed.' };
  }
  return { status: 500, message: 'Unexpected server error.' };
}

interface ProductSummary {
  id?: unknown;
  name?: unknown;
  category?: unknown;
  price?: unknown;
  description?: unknown;
}

interface ChatTurn {
  role?: unknown;
  content?: unknown;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Mount full AzamPay Tanzania backend (MNO push, Bank OTP, webhooks, reconciliation, admin ledger)
  registerAzamPayRoutes(app);

  // Admin-only project source ZIP download (excludes secrets, node_modules, dist, .data)
  app.get('/api/admin/export-zip', async (req, res) => {
    const caller = await verifyFirebaseCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!caller.isAdmin) {
      res.status(403).json({ error: 'Admin access required.' });
      return;
    }
    const zipFilename = 'aljumahtz-mobiles-store.zip';
    const zipPath = path.resolve(__dirname, zipFilename);
    if (!fs.existsSync(zipPath)) {
      res.status(404).json({ error: 'Export archive not found. Please regenerate the zip first.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.download(zipPath, zipFilename);
  });

  app.post('/api/gemini/recommendations', async (req, res) => {
    try {
      const { userPrompt, products } = req.body ?? {};
      if (typeof userPrompt !== 'string' || !userPrompt.trim()) {
        res.status(400).json({ error: 'userPrompt must be a non-empty string.' });
        return;
      }
      if (!Array.isArray(products)) {
        res.status(400).json({ error: 'products must be an array.' });
        return;
      }

      const sanitizedPrompt = userPrompt.trim().slice(0, 500);
      const productContext = (products as ProductSummary[])
        .slice(0, 100)
        .map((p) => {
          const id = String(p?.id ?? '').slice(0, 64);
          const name = String(p?.name ?? '').slice(0, 120);
          const category = String(p?.category ?? '').slice(0, 64);
          const price = Number(p?.price ?? 0);
          return `${id}: ${name} - ${category} - ${Number.isFinite(price) ? price : 0} TZS`;
        })
        .join('\n');

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Based on the user's request: "${sanitizedPrompt}", suggest the IDs of the most relevant tech products for the Tanzanian market from this list:\n${productContext}\n\nReturn only the list of IDs separated by commas.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const ids = (response.text ?? '')
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean);

      res.json({ ids });
    } catch (error) {
      const { status, message } = getErrorStatusAndMessage(error);
      console.error('Gemini recommendations error:', message);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/chat', async (req, res) => {
    try {
      const { history, products, language } = req.body ?? {};
      if (!Array.isArray(history) || history.length === 0) {
        res.status(400).json({ error: 'history must be a non-empty array.' });
        return;
      }
      if (!Array.isArray(products)) {
        res.status(400).json({ error: 'products must be an array.' });
        return;
      }

      const lang = language === 'sw' ? 'sw' : 'en';
      const productContext = (products as ProductSummary[])
        .slice(0, 100)
        .map((p) => {
          const name = String(p?.name ?? '').slice(0, 120);
          const price = Number(p?.price ?? 0);
          return `${name} - ${Number.isFinite(price) ? price : 0} TZS`;
        })
        .join(', ');

      const contents = (history as ChatTurn[])
        .slice(-30)
        .map((h) => ({
          role: h?.role === 'model' ? ('model' as const) : ('user' as const),
          parts: [{ text: String(h?.content ?? '').slice(0, 4000) }],
        }));

      const swInstruction = `You are Aljumah, an expert for Aljumahtz Mobiles in Tanzania.
Respond in professional Swahili (Kiswahili). Use localized context like Kariakoo, M-Pesa, and 'Simu Bora'.
Available products: ${productContext}.
Greeting: "Karibu Aljumahtz!" or "Habari yako?". Keep it friendly and concise.`;

      const enInstruction = `You are Aljumah, the lead tech expert for Aljumahtz Mobiles Store in Tanzania.
You are helpful, professional, and knowledgeable about mobile trends in East Africa.
Available products: ${productContext}.
Always greet users with a warm "Karibu Aljumahtz!" or similar.
Provide advice on battery life, camera quality, and price-to-performance for phones like Infinix, Tecno, and Samsung.
Mention that we deliver across Dar es Salaam (Posta, Kariakoo, Mlimani) and up-country.
Keep answers concise and friendly.`;

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction: lang === 'sw' ? swInstruction : enInstruction,
        },
      });

      const text = response.text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Empty response received from Gemini API.' });
        return;
      }

      res.json({ text });
    } catch (error) {
      const { status, message } = getErrorStatusAndMessage(error);
      console.error('Gemini chat error:', message);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/product-copy', async (req, res) => {
    try {
      const { product } = req.body ?? {};
      if (!product || typeof product !== 'object' || typeof product.name !== 'string' || !product.name.trim()) {
        res.status(400).json({ error: 'product with a valid name is required.' });
        return;
      }

      const name = product.name.trim().slice(0, 120);
      const description = typeof product.description === 'string' ? product.description.trim().slice(0, 1000) : '';

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Write a compelling 2-sentence marketing description for this mobile product: ${name}. Highlight why it is a great choice for a Tanzanian customer. Current features: ${description}`,
      });

      const text = response.text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Empty response received from Gemini API.' });
        return;
      }

      res.json({ text });
    } catch (error) {
      const { status, message } = getErrorStatusAndMessage(error);
      console.error('Gemini product-copy error:', message);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
