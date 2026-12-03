/**
 * MediCare AI — Production Node.js Backend Server (Powered by Google Gemini API)
 * 
 * Serves the compiled production React frontend from /dist
 * and provides the secure server-side /api/chat endpoint for Google Gemini.
 * 
 * Security:
 * - GEMINI_API_KEY is read strictly on the server from environment variables or .env
 * - Never sent or exposed to the browser.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicitly load root .env files using dotenv
dotenv.config({ path: path.resolve(__dirname, '.env.local') });
dotenv.config({ path: path.resolve(__dirname, '.env') });

const PORT = parseInt(process.env.PORT || '5000', 10);
const DIST_DIR = path.join(__dirname, 'dist');

const ALLOWED_ORIGINS = [
  'https://medicare-7348a.web.app',
  'https://medicare-7348a.firebaseapp.com'
];

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  // Allow localhost origins during development
  if (/^http:\/\/localhost(:\d+)?$/.test(origin) || /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) {
    return true;
  }
  return false;
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;
  const origin = req.headers.origin;

  // Set CORS headers
  if (isOriginAllowed(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  // Handle preflight OPTIONS request
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // 1. CHAT API ENDPOINT (GOOGLE GEMINI)
  if (pathname === '/api/chat') {
    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Method Not Allowed' }));
      return;
    }

    let body = '';
    req.on('data', chunk => {
      body += chunk;
    });

    req.on('end', async () => {
      try {
        const data = JSON.parse(body || '{}');
        const { message, conversationId, language = 'en', user = null, clientHistory = [] } = data;

        if (!message || typeof message !== 'string' || !message.trim()) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Message content is required.' }));
          return;
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY' || apiKey.includes('your_') || !apiKey.trim()) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: 'Gemini API key is not configured on the backend server. Please configure GEMINI_API_KEY in your server environment or .env file.'
          }));
          return;
        }

        const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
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

        // Construct multi-turn conversation contents for Gemini (sanitize history)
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

        // Current user message
        contents.push({
          role: 'user',
          parts: [{ text: message.trim().slice(0, 2000) }]
        });

        const primaryModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
        const candidateModels = [primaryModel, 'gemini-3.8-flash', 'gemini-3.5-flash-lite'].filter((v, i, a) => a.indexOf(v) === i);

        // Initialize Google GenAI client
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
            console.warn(`[Server Gemini Notice] Model ${candidate} notice:`, modelErr.status || modelErr.message);
          }
        }

        if (!response || !response.text) {
          throw lastErr || new Error('Unable to generate AI response from Gemini.');
        }

        const assistantReply = response.text;
        const messageId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        const targetConvId = conversationId || `conv-${Date.now()}`;

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          reply: assistantReply,
          conversationId: targetConvId,
          messageId,
          role: userRole,
          createdAt: new Date().toISOString()
        }));
      } catch (err) {
        console.error('[Server Gemini Error]:', err.status || err.code || err.name || err.message);
        const errMsg = String(err.message || '');
        if (err.status === 400 || errMsg.includes('API_KEY_INVALID') || errMsg.includes('API key not valid')) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid Gemini API key configured on backend server. Please verify GEMINI_API_KEY in .env.' }));
          return;
        }
        if (err.status === 429 || errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('quota')) {
          res.writeHead(429, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Gemini API rate limit or quota reached. Please try again later.' }));
          return;
        }
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'An error occurred while generating clinical AI response with Gemini. Please try again later.' }));
      }
    });
    return;
  }

  // 2. STATIC ASSET SERVING FROM /dist (Production SPA)
  if (fs.existsSync(DIST_DIR)) {
    let filePath = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);

    // If file doesn't exist, SPA fallback to index.html
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    try {
      const data = fs.readFileSync(filePath);
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
      return;
    } catch {
      // Fall through to 404
    }
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  const isKeyConfigured = Boolean(
    process.env.GEMINI_API_KEY &&
    !process.env.GEMINI_API_KEY.includes('your_') &&
    process.env.GEMINI_API_KEY !== 'YOUR_GEMINI_API_KEY' &&
    process.env.GEMINI_API_KEY.trim().length > 0
  );

  console.log('====================================================');
  console.log(`[MediCare AI] Backend server running at http://localhost:${PORT}`);
  console.log(`[MediCare AI] Gemini API Key status: ${isKeyConfigured ? 'CONFIGURED (Ready)' : 'NOT CONFIGURED (Action required)'}`);
  console.log(`[MediCare AI] Gemini Model: ${process.env.GEMINI_MODEL || 'gemini-2.0-flash'}`);
  console.log(`[MediCare AI] Chat API endpoint active at http://localhost:${PORT}/api/chat`);
  console.log('====================================================');
});
