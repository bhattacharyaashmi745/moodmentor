export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { messages, recentQuotes } = req.body;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Messages are required' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'API key not configured' });
  }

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
Always include reply and moodScore.${
    recentQuotes && recentQuotes.length > 0
      ? `\n\nIMPORTANT: Do NOT use any of these quotes — Ashmi has already seen them recently:\n${recentQuotes.map((q) => `- "${q}"`).join('\n')}\nPick a DIFFERENT quote she hasn't heard before. Draw from diverse sources — ancient philosophers, modern leaders, poets, scientists, athletes, writers from around the world.`
      : ''
  }`;

  // Build Gemini conversation
  const geminiContents = [];

  // Add system instruction as first user+model pair
  geminiContents.push({
    role: 'user',
    parts: [{ text: systemPrompt }],
  });
  geminiContents.push({
    role: 'model',
    parts: [{ text: 'I understand. I will respond as Mentor in the specified JSON format, being warm yet wise with Ashmi.' }],
  });

  // Add conversation history
  for (const msg of messages) {
    geminiContents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  try {
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: geminiContents,
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 500,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!geminiResponse.ok) {
      const errorData = await geminiResponse.text();
      console.error('Gemini API error:', errorData);
      return res.status(502).json({ error: 'Failed to get response from Gemini' });
    }

    const geminiData = await geminiResponse.json();
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return res.status(502).json({ error: 'Empty response from Gemini' });
    }

    // Parse the JSON response from Gemini
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      // If Gemini didn't return valid JSON, wrap the text
      parsed = {
        reply: rawText,
        quote: null,
        moodScore: 3,
        challenge: null,
      };
    }

    // Build the reply text, appending challenge if present
    let fullReply = parsed.reply || rawText;
    if (parsed.challenge) {
      fullReply += `\n\n🎯 Challenge: ${parsed.challenge}`;
    }

    return res.status(200).json({
      reply: fullReply,
      quote: parsed.quote || null,
      moodScore: parsed.moodScore || 3,
    });
  } catch (err) {
    console.error('Server error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
