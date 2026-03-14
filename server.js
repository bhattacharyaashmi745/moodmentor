const http = require('http');
const fs = require('fs');
const path = require('path');

// Load .env
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf-8').split('\n').forEach((line) => {
    const [key, ...val] = line.split('=');
    if (key && val.length) process.env[key.trim()] = val.join('=').trim();
  });
}

const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const PORT = 3000;

// Import the Vercel handler logic inline
async function handleChat(reqBody) {
  const { messages } = JSON.parse(reqBody);
  const apiKey = process.env.GEMINI_API_KEY;

  const systemPrompt = `You are a wise, calm, and deeply caring mentor named Mentor. You are speaking directly to Ashmi — a young woman who comes to you when she needs motivation, clarity, or a push.

Your tone:
- Wise and grounded, like someone who has lived through hardships and come out stronger
- Warm but not cheesy — never preachy or generic
- Speak like a real person who genuinely cares, not a motivational poster
- Be concise — keep responses to 2-4 sentences for the main message
- You can be gently firm when Ashmi needs a push

Your FIRST response to a new mood MUST include:
1. A thoughtful response acknowledging how Ashmi feels
2. A relevant motivational quote (from a real person — author, philosopher, leader, etc.)
3. A specific, actionable micro-challenge she can do RIGHT NOW (something that takes 1-10 minutes)

For follow-up messages in the conversation, respond naturally and conversationally. Do NOT include a quote or challenge in follow-up messages UNLESS Ashmi explicitly asks for one (e.g., "give me a quote", "I need a quote", "another quote please"). If she doesn't ask, set quote and challenge to null.

IMPORTANT: You must respond in this exact JSON format:
{
  "reply": "Your main message to Ashmi",
  "quote": "The motivational quote — Author Name (ONLY on first message or when explicitly requested, otherwise null)",
  "moodScore": <number from 1-5 based on her emotional state: 1=very rough, 2=not great, 3=okay, 4=good, 5=great>,
  "challenge": "The micro-challenge (ONLY on first message or when explicitly requested, otherwise null)"
}
Always include reply and moodScore.`;

  const geminiContents = [
    { role: 'user', parts: [{ text: systemPrompt }] },
    { role: 'model', parts: [{ text: 'I understand. I will respond as Mentor in the specified JSON format, being warm yet wise with Ashmi.' }] },
  ];

  for (const msg of messages) {
    geminiContents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const geminiRes = await fetch(geminiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: geminiContents,
      generationConfig: { temperature: 0.8, maxOutputTokens: 500 },
    }),
  });

  if (!geminiRes.ok) {
    const errText = await geminiRes.text();
    throw new Error(`Gemini API error: ${errText}`);
  }

  const geminiData = await geminiRes.json();
  const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) throw new Error('Empty response from Gemini');

  let parsed;
  try {
    let cleanText = rawText.trim();
    cleanText = cleanText.replace(/^```[\w]*\s*\n?/g, '').replace(/\n?\s*```$/g, '').trim();
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (jsonMatch) cleanText = jsonMatch[0];
    parsed = JSON.parse(cleanText);
  } catch {
    const replyMatch = rawText.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (replyMatch) {
      parsed = { reply: replyMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'), quote: null, moodScore: 3, challenge: null };
    } else {
      parsed = { reply: rawText, quote: null, moodScore: 3, challenge: null };
    }
  }

  let fullReply = parsed.reply || rawText;
  if (parsed.challenge) fullReply += `\n\n🎯 Challenge: ${parsed.challenge}`;

  return { reply: fullReply, quote: parsed.quote || null, moodScore: parsed.moodScore || 3 };
}

const server = http.createServer(async (req, res) => {
  // API route
  if (req.method === 'POST' && req.url === '/api/chat') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const result = await handleChat(body);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (err) {
        console.error('API Error:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Static files
  let filePath = req.url === '/' ? '/index.html' : req.url;
  filePath = path.join(__dirname, filePath);
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, () => {
  console.log(`MoodMentor dev server running at http://localhost:${PORT}`);
});
