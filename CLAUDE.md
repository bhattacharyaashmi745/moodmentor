# CLAUDE.md — MoodMentor Development Guide

## What is this project?
MoodMentor is Ashmi's personal motivational website. She types her mood, an AI wise mentor responds with motivation and challenges, and the site tracks her mood journey over time. See PRD.md for full requirements.

## Tech & Constraints
- **Pure frontend:** HTML + CSS + vanilla JS. No frameworks, no build tools, no npm for frontend.
- **Serverless backend:** Single Vercel serverless function (`api/chat.js`) to proxy Gemini API calls and protect the API key.
- **API:** Google Gemini 2.5 Flash via REST API.
- **Storage:** localStorage only. No database.
- **Hosting:** Vercel. Project must be Vercel-compatible out of the box.

## File Structure
```
index.html       → Single page, all sections
style.css        → All styles (dark minimal + pastel accents)
script.js        → All frontend logic
api/chat.js      → Vercel serverless function (Gemini proxy)
.env             → GEMINI_API_KEY (never committed)
.gitignore       → Excludes .env
vercel.json      → Vercel routing config (if needed)
```

## Key Design Decisions
- **Single HTML file** — no routing, no SPA framework. Sections are shown/hidden with JS.
- **All styles in one CSS file** — no CSS-in-JS, no preprocessors.
- **All JS in one file** — keep it simple. Organize with clear comment sections.
- **Dark background (#0a0a0f) + pastel accents** — lavender, mint, peach, soft pink.
- **System font stack or Inter** — clean sans-serif.
- **Typing effect** on AI responses — character by character with slight delay.
- **Chat is conversational** — full message history sent to Gemini for context.

## Gemini API Integration
- Use Gemini 2.5 Flash model: `gemini-2.5-flash`
- Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`
- API key stored in `.env` as `GEMINI_API_KEY`
- System prompt sets the wise mentor persona, requests mood score (1-5) and quote in structured format
- Parse response to extract: reply text, mood score, quote (if present)

## localStorage Keys
- `moodmentor_streak` — { count, lastVisit }
- `moodmentor_journal` — { "YYYY-MM-DD": { mood, score } }
- `moodmentor_favorites` — [{ quote, date }]

## Development Workflow
- Edit files → open index.html in browser to test
- For testing the API route locally: `npx vercel dev` (requires Vercel CLI)
- For deployment: `vercel` from project root

## Coding Style
- Use modern JS (ES6+), no TypeScript
- Use async/await for API calls
- CSS custom properties (variables) for colors and spacing
- Semantic HTML elements
- No unnecessary comments — code should be self-explanatory
- Keep functions small and focused
