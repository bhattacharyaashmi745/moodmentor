# MoodMentor — Personal Motivational Website

## Overview
A personal mood-based motivational website for Ashmi. She types how she's feeling, and a wise AI mentor (powered by Gemini 2.5 Flash) responds with tailored motivation, quotes, and actionable challenges — in a chat-like conversation.

## Target User
- Ashmi (sole user, no authentication needed)
- Hosted on Vercel (public URL but personal use only)

## Tech Stack
- **Frontend:** HTML, CSS, vanilla JavaScript (no frameworks)
- **AI:** Google Gemini 2.5 Flash API
- **Backend:** Vercel serverless function (API route to protect API key)
- **Storage:** localStorage (no database)
- **Hosting:** Vercel

## Project Structure
```
myfirstwebsite/
├── index.html          # Main page
├── style.css           # All styles
├── script.js           # Frontend logic
├── api/
│   └── chat.js         # Vercel serverless function (Gemini proxy)
├── .env                # GEMINI_API_KEY (never committed)
├── .gitignore          # Excludes .env, node_modules
├── vercel.json         # Vercel config (if needed)
├── PRD.md              # This file
└── CLAUDE.md           # Development instructions
```

---

## Core Features

### 1. Time-Aware Greeting
- Greets Ashmi by name based on time of day
- Morning (5am–12pm): "Good morning, Ashmi"
- Afternoon (12pm–5pm): "Good afternoon, Ashmi"
- Evening (5pm–9pm): "Good evening, Ashmi"
- Night (9pm–5am): "Late night, Ashmi? I'm here for you"
- Subtle, warm — sets the tone

### 2. Mood Input
- **Big centered search-bar style input** — prominent, inviting
- Placeholder: "How are you feeling right now?"
- Below it: **prompt suggestions** in soft text, e.g.:
  - "try: I feel stuck today"
  - "try: I'm anxious about tomorrow"
  - "try: I just need a push"
- Suggestions rotate or are randomized on each visit
- Submit on Enter or click a send button

### 3. AI Chat (Wise Mentor)
- **Typing effect** — response appears letter by letter, like someone is speaking to you
- **Tone:** Wise mentor — calm, grounded, experienced, believes in you. Not cheesy or preachy.
- **First response** includes:
  - A motivational quote relevant to the mood
  - An actionable micro-challenge (e.g., "Take a 5-minute walk", "Write 3 things you're grateful for")
- **Chat sessions** — this is a conversation, not one-and-done
  - Ashmi can reply, ask follow-ups, push back ("but what if I fail?")
  - The mentor responds thoughtfully each time
  - Chat history is visible and scrollable for the current session
  - Chat context is sent to Gemini so the conversation is coherent
- **New session** — a way to start fresh (clear chat, new mood entry)

### 4. Mood Journal (Calendar Heatmap)
- **Visually compelling calendar heatmap** at the bottom of the page
- Each day is a cell, color-coded by mood:
  - Pastel green → great
  - Pastel yellow → okay
  - Pastel orange → not great
  - Pastel pink/red → rough
- Mood score is derived from the AI response (Gemini returns a 1-5 mood score along with its response)
- Clicking a day shows what Ashmi typed that day
- Data stored in localStorage
- Shows current month by default, can navigate to past months

### 5. Favorite Quotes
- Each AI response that contains a quote has a **heart icon** next to it
- Click to save the quote to favorites
- **Sidebar** — slides in from the right
- Shows all saved quotes, scrollable
- Can remove quotes from favorites
- Stored in localStorage

### 6. Streak Tracker
- **Prominent display:** "You've shown up X days in a row 🔥" below the greeting
- **Corner indicator:** Small flame icon + number always visible in top bar
- Streak resets if Ashmi misses a full calendar day
- Stored in localStorage
- Celebrate milestones (7 days, 30 days, etc.) with a subtle animation or message

---

## Visual Design

### Style: Dark Minimal + Pastel Accents
- **Background:** Dark (near-black, e.g., #0a0a0f or #111118)
- **Text:** Light/white for primary, soft gray for secondary
- **Accents:** Pastel shades for interactive elements, heatmap, highlights:
  - Pastel lavender, mint, peach, soft pink, pale yellow
- **Cards/containers:** Subtle dark elevated cards (slightly lighter than bg)
- **Typography:** Clean sans-serif (Inter or system font stack)
- **Animations:**
  - Typing effect on AI responses
  - Fade-in for new elements
  - Smooth slide for sidebar
  - Subtle hover effects on interactive elements

### Layout (Single Page)
```
┌──────────────────────────────────────────────┐
│  🔥 12          [♡ Favorites]  ← top bar     │
│                                              │
│        Good evening, Ashmi                   │
│    You've shown up 12 days in a row 🔥       │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │ How are you feeling right now?       │    │
│  └──────────────────────────────────────┘    │
│    try: "I feel overwhelmed"                 │
│                                              │
│  ┌──────────────────────────────────────┐    │
│  │  Chat area                           │    │
│  │  - Ashmi's message (right-aligned)   │    │
│  │  - Mentor response (left, typing)    │    │
│  │  - Back and forth...                 │    │
│  │                                      │    │
│  │  [type a reply...]           [send]  │    │
│  └──────────────────────────────────────┘    │
│                                              │
│  📅 Mood Heatmap                             │
│  ┌──────────────────────────────────────┐    │
│  │ Mon Tue Wed Thu Fri Sat Sun          │    │
│  │  ██  ██  ██  ██  ██  ██  ██         │    │
│  │  ██  ██  ██  ██  ██  ██  ██         │    │
│  └──────────────────────────────────────┘    │
│                                              │
│           ┌─────────────────┐                │
│           │ ♡ Favorites     │ ← sidebar      │
│           │ "Quote 1..."    │   (slides in)  │
│           │ "Quote 2..."    │                │
│           └─────────────────┘                │
└──────────────────────────────────────────────┘
```

---

## API Design

### Serverless Function: `api/chat.js`
- **POST** `/api/chat`
- **Request body:**
  ```json
  {
    "messages": [
      { "role": "user", "text": "I feel overwhelmed today" },
      { "role": "mentor", "text": "..." },
      { "role": "user", "text": "but what if I can't handle it?" }
    ]
  }
  ```
- **Gemini system prompt:** Instructs the AI to act as a wise, calm mentor. First response must include a quote and a micro-challenge. Returns a mood score (1-5) with each response.
- **Response:**
  ```json
  {
    "reply": "The mentor's response text...",
    "moodScore": 3,
    "quote": "The only way out is through. — Robert Frost"
  }
  ```

---

## localStorage Schema

### `moodmentor_streak`
```json
{ "count": 12, "lastVisit": "2026-03-14" }
```

### `moodmentor_journal`
```json
{
  "2026-03-14": { "mood": "I feel overwhelmed", "score": 2 },
  "2026-03-13": { "mood": "Feeling great today", "score": 5 }
}
```

### `moodmentor_favorites`
```json
[
  { "quote": "The only way out is through. — Robert Frost", "date": "2026-03-14" }
]
```

---

## Non-Goals (Out of Scope)
- No authentication / login
- No database — localStorage only
- No mobile app — responsive web only
- No multi-user support
- No social sharing features
