import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, Schema } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Chatbot API Endpoint
  app.post('/api/chat', async (req, res) => {
    try {
      const { message, history } = req.body;
      
      const responseSchema: Schema = {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: "The response from the customer support agent.",
          },
          category: {
            type: Type.STRING,
            description: "The category of the user's query. e.g. 'billing', 'technical', 'shipping', 'account', 'general'",
          },
          sentiment: {
            type: Type.STRING,
            description: "The sentiment of the user's message. e.g. 'positive', 'neutral', 'negative'",
          }
        },
        required: ["reply", "category", "sentiment"]
      };

      const systemInstruction = `You are a helpful, professional customer support agent for a generic e-commerce and software company called "TechNova". 
Your goal is to assist the user with their issues politely and efficiently. 
You must also categorize their query and detect their sentiment to help populate the dashboard analytics.`;

      let contents = [];
      if (history && Array.isArray(history)) {
        contents = history.map((msg: any) => ({
          role: msg.role,
          parts: [{ text: msg.content }]
        }));
      }
      contents.push({ role: 'user', parts: [{ text: message }] });

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: contents,
        config: {
          responseMimeType: "application/json",
          responseSchema: responseSchema,
          systemInstruction: systemInstruction,
          temperature: 0.7,
        }
      });

      const responseText = response.text;
      if (responseText) {
        const data = JSON.parse(responseText);
        res.json(data);
      } else {
        res.status(500).json({ error: 'Failed to generate response' });
      }
    } catch (error) {
      console.error('Error generating chat response:', error);
      res.status(500).json({ error: 'An error occurred while processing the request.' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
