import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

// Load environment variables for Vite dev server (Node.js runtime only)
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function medicareAiDevChatPlugin() {
  return {
    name: 'medicare-ai-dev-chat-middleware',
    configureServer(server) {
      server.middlewares.use('/api/chat', async (req, res, next) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }

        let body = '';
        req.on('data', chunk => {
          body += chunk;
        });

        req.on('end', async () => {
          try {
            // Re-read .env to catch live key additions without server restarts
            dotenv.config({ path: path.resolve(process.cwd(), '.env.local'), override: true });
            dotenv.config({ path: path.resolve(process.cwd(), '.env'), override: true });

            const data = JSON.parse(body || '{}');
            const { message, conversationId, language = 'en', user = null, clientHistory = [] } = data;

            if (!message || typeof message !== 'string' || !message.trim()) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Message content is required.' }));
              return;
            }

            const apiKey = process.env.GEMINI_API_KEY;
            if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY' || apiKey.includes('your_') || !apiKey.trim()) {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                error: 'Gemini API key is not configured on the backend server. Please configure GEMINI_API_KEY in your .env file.'
              }));
              return;
            }

            const userRole = user?.role || 'guest';
            const userName = user?.name || 'Visitor';

            const langDirectives = {
              en: 'Respond in clear, professional, compassionate, and structured English.'
            };

            const roleDirectives = {
              patient: `The user is an authenticated PATIENT named ${userName}. Provide clear wellness insights, explain medical concepts in accessible terms, and assist with navigating appointments, diagnostic reports, and prescriptions in MediCare AI.`,
              doctor: `The user is a verified MEDICAL DOCTOR named Dr. ${userName}. Provide concise evidence-based clinical summaries, pharmacology reference points, differential considerations, and consultation queue guidance.`,
              hospital_admin: `The user is a HOSPITAL ADMINISTRATOR named ${userName}. Provide operational assistance with department oversight, bed utilization metrics, clinical staff credentialing, and system workflow administration.`,
              guest: `The user is a PUBLIC VISITOR exploring MediCare AI. Provide friendly overviews of platform capabilities, explain patient and doctor features, and guide them on how to register, find care, or sign in.`
            };

            const systemPrompt = `
You are MediCare AI, the intelligent, trusted healthcare assistant on the MediCare AI platform.
User Context: ${roleDirectives[userRole] || roleDirectives.guest}
Language Directive: ${langDirectives[language] || langDirectives.en}

CLINICAL COMMUNICATION GUIDELINES:
1. Empathy & Clarity: Explain medical, health, and wellness concepts in clear, easy-to-understand terms while maintaining scientific rigor.
2. Structured Responses: Use clean Markdown formatting for readability:
   - **Summary**: A concise 1-2 sentence overview answering the core question.
   - **Key Details / Causes**: Structured bullet points explaining essential factors.
   - **Practical Next Steps**: Actionable, safe steps (e.g. hydration, rest, portal navigation, scheduling a visit).
   - **Clinical Advisory**: When to consult a physician or seek medical evaluation.
3. Conversational Continuity: Maintain context across multi-turn messages to understand follow-up questions. When user input is brief, ambiguous, or underspecified (e.g. "my stomach hurts", "what about dosage?"), ask clarifying questions (e.g. location, duration, severity, accompanying symptoms) while providing safe general insights.
4. Evidence-Based & Fact-Checking: Never fabricate medical facts, invent drug interactions, or make unverified health claims. If a condition is variable or clinical consensus is inconclusive, explicitly explain the uncertainty.

CRITICAL SAFETY & MEDICAL BOUNDARIES:
1. INFORMATIONAL ONLY: You provide health guidance and portal navigation. You NEVER provide a definitive diagnosis or write a binding prescription. Always advise consulting a licensed physician for personalized care.
2. MEDICATION SAFETY: Never instruct a patient to abruptly start, stop, or change prescribed drug dosages.
3. EMERGENCY RED FLAGS: If the user mentions life-threatening symptoms (e.g. crushing chest pain, sudden difficulty breathing, stroke warning signs like facial droop or arm weakness, severe uncontrolled bleeding, sudden confusion, anaphylaxis):
   - Immediately lead with a bold **EMERGENCY WARNING**.
   - Instruct them to call local emergency medical services (such as 911 / 112 / 108) or go to the nearest emergency room without delay.
`.trim();

            const contents = [];

            if (Array.isArray(clientHistory) && clientHistory.length > 0) {
              const recent = clientHistory
                .filter(m => m && m.content && m.id !== 'welcome-initial' && !m.content.startsWith('Welcome to **MediCare AI**'))
                .slice(-8);

              for (const msg of recent) {
                if (msg.role === 'user' || msg.role === 'assistant' || msg.role === 'model') {
                  contents.push({
                    role: msg.role === 'assistant' ? 'model' : 'user',
                    parts: [{ text: String(msg.content).slice(0, 1500) }]
                  });
                }
              }
            }

            contents.push({
              role: 'user',
              parts: [{ text: message.trim().slice(0, 2000) }]
            });

            const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
            const candidateModels = [primaryModel, 'gemini-3.8-flash', 'gemini-3.5-flash-lite'].filter((v, i, a) => a.indexOf(v) === i);

            const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
            let response = null;
            let lastErr = null;

            for (const candidate of candidateModels) {
              try {
                response = await ai.models.generateContent({
                  model: candidate,
                  contents,
                  config: {
                    systemInstruction: systemPrompt,
                    temperature: 0.5,
                    maxOutputTokens: 800,
                  }
                });
                if (response && response.text) break;
              } catch (modelErr) {
                lastErr = modelErr;
                console.warn(`[Vite Gemini Notice] Model ${candidate} notice:`, modelErr.status || modelErr.message);
              }
            }

            if (!response || !response.text) {
              throw lastErr || new Error('Unable to generate AI response from Gemini.');
            }

            const assistantReply = response.text;
            const messageId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
            const targetConvId = conversationId || `conv-${Date.now()}`;

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              reply: assistantReply,
              conversationId: targetConvId,
              messageId,
              role: userRole,
              createdAt: new Date().toISOString()
            }));
          } catch (serverErr) {
            console.error('[Vite Gemini Error]:', serverErr);
            const errMsg = String(serverErr.message || '');
            if (serverErr.status === 400 || errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key not valid')) {
              res.statusCode = 401;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Invalid Gemini API key configured on backend server. Please verify GEMINI_API_KEY in .env.' }));
              return;
            }
            if (serverErr.status === 429 || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('quota')) {
              res.statusCode = 429;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Gemini API rate limit or quota reached. Please try again later.' }));
              return;
            }
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'An error occurred while generating clinical AI response with Gemini. Please try again.' }));
          }
        });
      });
    }
  };
}

export default defineConfig({
  plugins: [react(), medicareAiDevChatPlugin()],
  server: {
    port: 5173,
    host: true
  }
});
