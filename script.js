/* ===== Constants & Config ===== */
// DEV MODE: Set to true to call Gemini directly from browser (local testing only)
// Set to false when deploying to Vercel (uses serverless function instead)
const DEV_MODE = true;
const DEV_API_KEY = 'YOUR_GEMINI_API_KEY_HERE'; // Paste your key here for local testing only

const API_URL = '/api/chat';
const STORAGE_KEYS = {
  streak: 'moodmentor_streak',
  journal: 'moodmentor_journal',
  favorites: 'moodmentor_favorites',
};

const SUGGESTIONS = [
  "I feel stuck today",
  "I'm anxious about tomorrow",
  "I just need a push",
  "I feel overwhelmed",
  "I'm tired of trying",
  "I feel lost and confused",
  "I need some motivation",
  "I'm feeling lonely",
  "I can't focus on anything",
  "I feel like giving up",
  "I'm stressed about work",
  "I need to believe in myself",
];

/* ===== State ===== */
let chatHistory = [];
let currentMoodScore = null;
let heatmapDate = new Date();
let isTyping = false;

/* ===== DOM Elements ===== */
const $ = (id) => document.getElementById(id);

const greetingText = $('greetingText');
const streakMessage = $('streakMessage');
const streakCount = $('streakCount');
const moodInput = $('moodInput');
const sendBtn = $('sendBtn');
const suggestions = $('suggestions');
const chatSection = $('chatSection');
const chatContainer = $('chatContainer');
const chatInput = $('chatInput');
const chatSendBtn = $('chatSendBtn');
const newSessionBtn = $('newSessionBtn');
const moodInputSection = $('moodInputSection');
const heatmapGrid = $('heatmapGrid');
const heatmapTitle = $('heatmapTitle');
const heatmapTooltip = $('heatmapTooltip');
const favoritesSidebar = $('favoritesSidebar');
const sidebarOverlay = $('sidebarOverlay');
const sidebarContent = $('sidebarContent');
const emptyFavorites = $('emptyFavorites');

/* ===== Initialize ===== */
document.addEventListener('DOMContentLoaded', () => {
  setGreeting();
  updateStreak();
  renderHeatmap();
  renderFavorites();
  showRandomSuggestions();
  bindEvents();
});

/* ===== Greeting ===== */
function setGreeting() {
  const hour = new Date().getHours();
  let greeting;
  if (hour >= 5 && hour < 12) greeting = 'Good morning, Ashmi';
  else if (hour >= 12 && hour < 17) greeting = 'Good afternoon, Ashmi';
  else if (hour >= 17 && hour < 21) greeting = 'Good evening, Ashmi';
  else greeting = "Late night, Ashmi? I'm here for you";
  greetingText.textContent = greeting;
}

/* ===== Streak ===== */
function getStreak() {
  const data = localStorage.getItem(STORAGE_KEYS.streak);
  return data ? JSON.parse(data) : { count: 0, lastVisit: null };
}

function updateStreak() {
  const streak = getStreak();
  const today = new Date().toISOString().split('T')[0];

  if (streak.lastVisit === today) {
    // Already visited today
  } else {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    if (streak.lastVisit === yesterdayStr) {
      streak.count += 1;
    } else {
      streak.count = 1;
    }
    streak.lastVisit = today;
    localStorage.setItem(STORAGE_KEYS.streak, JSON.stringify(streak));

    checkMilestone(streak.count);
  }

  streakCount.textContent = streak.count;
  streakMessage.textContent = `You've shown up ${streak.count} day${streak.count !== 1 ? 's' : ''} in a row 🔥`;
}

function checkMilestone(count) {
  const milestones = {
    7: "One whole week! You're building something beautiful 🌱",
    14: "Two weeks strong! Consistency is your superpower 💪",
    30: "30 days! A whole month of showing up for yourself ✨",
    50: "50 days! You're unstoppable 🚀",
    100: "100 DAYS! This is legendary 👑",
  };

  if (milestones[count]) {
    showMilestoneToast(milestones[count]);
  }
}

function showMilestoneToast(message) {
  const toast = document.createElement('div');
  toast.className = 'milestone-toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.add('show');
  });
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 500);
  }, 4000);
}

/* ===== Suggestions ===== */
function showRandomSuggestions() {
  const shuffled = [...SUGGESTIONS].sort(() => 0.5 - Math.random());
  const picked = shuffled.slice(0, 3);
  const chips = suggestions.querySelectorAll('.suggestion-chip');
  chips.forEach((chip, i) => {
    chip.textContent = `"${picked[i]}"`;
    chip.dataset.text = picked[i];
  });
}

/* ===== Events ===== */
function bindEvents() {
  // Mood input
  sendBtn.addEventListener('click', handleMoodSubmit);
  moodInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleMoodSubmit();
  });

  // Suggestion chips
  suggestions.querySelectorAll('.suggestion-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      moodInput.value = chip.dataset.text;
      handleMoodSubmit();
    });
  });

  // Chat input
  chatSendBtn.addEventListener('click', handleChatSend);
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleChatSend();
  });

  // New session
  newSessionBtn.addEventListener('click', startNewSession);

  // Favorites sidebar
  $('favoritesBtn').addEventListener('click', openSidebar);
  $('sidebarClose').addEventListener('click', closeSidebar);
  sidebarOverlay.addEventListener('click', closeSidebar);

  // Heatmap navigation
  $('heatmapPrev').addEventListener('click', () => {
    heatmapDate.setMonth(heatmapDate.getMonth() - 1);
    renderHeatmap();
  });
  $('heatmapNext').addEventListener('click', () => {
    heatmapDate.setMonth(heatmapDate.getMonth() + 1);
    renderHeatmap();
  });
}

/* ===== Mood Submit ===== */
async function handleMoodSubmit() {
  const text = moodInput.value.trim();
  if (!text || isTyping) return;

  // Transition to chat view
  moodInputSection.style.display = 'none';
  chatSection.style.display = 'block';

  // Add user message
  chatHistory = [{ role: 'user', text }];
  addChatMessage('user', text);

  moodInput.value = '';
  await sendToMentor();
}

/* ===== Chat Send ===== */
async function handleChatSend() {
  const text = chatInput.value.trim();
  if (!text || isTyping) return;

  chatHistory.push({ role: 'user', text });
  addChatMessage('user', text);
  chatInput.value = '';
  await sendToMentor();
}

/* ===== Send to Mentor (API or Direct Gemini in dev mode) ===== */
async function sendToMentor() {
  isTyping = true;
  sendBtn.disabled = true;
  chatSendBtn.disabled = true;

  // Show typing indicator
  const typingEl = showTypingIndicator();

  try {
    let data;

    if (DEV_MODE) {
      data = await callGeminiDirect();
    } else {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chatHistory }),
      });
      if (!response.ok) throw new Error('API request failed');
      data = await response.json();
    }

    // Remove typing indicator
    typingEl.remove();

    // Add mentor response with typing effect
    chatHistory.push({ role: 'mentor', text: data.reply });

    await addMentorMessage(data.reply, data.quote, data.moodScore);

    // Save mood to journal (only on first message)
    if (chatHistory.filter((m) => m.role === 'user').length === 1 && data.moodScore) {
      currentMoodScore = data.moodScore;
      saveMoodToJournal(chatHistory[0].text, data.moodScore);
      renderHeatmap();
    }
  } catch (err) {
    typingEl.remove();
    addChatMessage('mentor', "I'm having trouble connecting right now. Take a deep breath — I'll be here when things are back up. 🌙");
    console.error('API Error:', err);
  }

  isTyping = false;
  sendBtn.disabled = false;
  chatSendBtn.disabled = false;
}

/* ===== Dev Mode: Direct Gemini Call ===== */
async function callGeminiDirect() {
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

  for (const msg of chatHistory) {
    geminiContents.push({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    });
  }

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${DEV_API_KEY}`;

  const response = await fetch(geminiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: geminiContents,
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 500,
      },
    }),
  });

  if (!response.ok) throw new Error('Gemini API request failed');

  const geminiData = await response.json();
  const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!rawText) throw new Error('Empty response from Gemini');

  let parsed;
  try {
    // Clean potential markdown code fences and whitespace from response
    let cleanText = rawText.trim();
    // Remove ```json ... ``` or ``` ... ``` wrappers (any variation)
    cleanText = cleanText.replace(/^```[\w]*\s*\n?/g, '').replace(/\n?\s*```$/g, '').trim();
    // Try to extract JSON object if there's extra text around it
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanText = jsonMatch[0];
    }
    parsed = JSON.parse(cleanText);
  } catch (e) {
    console.error('JSON parse error:', e, 'Raw text:', rawText);
    // Last resort: try to extract just the reply text from the raw response
    const replyMatch = rawText.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (replyMatch) {
      parsed = {
        reply: replyMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"'),
        quote: null,
        moodScore: 3,
        challenge: null,
      };
    } else {
      parsed = { reply: rawText, quote: null, moodScore: 3, challenge: null };
    }
  }

  let fullReply = parsed.reply || rawText;
  if (parsed.challenge) {
    fullReply += `\n\n🎯 Challenge: ${parsed.challenge}`;
  }

  return {
    reply: fullReply,
    quote: parsed.quote || null,
    moodScore: parsed.moodScore || 3,
  };
}

/* ===== Chat UI ===== */
function addChatMessage(role, text) {
  const msgDiv = document.createElement('div');
  msgDiv.className = `chat-message ${role}`;

  const label = document.createElement('span');
  label.className = 'message-label';
  label.textContent = role === 'user' ? 'You' : 'Mentor';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';
  bubble.textContent = text;

  msgDiv.appendChild(label);
  msgDiv.appendChild(bubble);
  chatContainer.appendChild(msgDiv);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

async function addMentorMessage(reply, quote, moodScore) {
  const msgDiv = document.createElement('div');
  msgDiv.className = 'chat-message mentor';

  const label = document.createElement('span');
  label.className = 'message-label';
  label.textContent = 'Mentor';

  const bubble = document.createElement('div');
  bubble.className = 'message-bubble';

  const replySpan = document.createElement('span');
  replySpan.className = 'reply-text';

  msgDiv.appendChild(label);
  msgDiv.appendChild(bubble);
  bubble.appendChild(replySpan);
  chatContainer.appendChild(msgDiv);

  // Typing effect for reply
  await typeText(replySpan, reply);

  // Add quote block if present
  if (quote) {
    const quoteBlock = document.createElement('span');
    quoteBlock.className = 'message-quote';
    bubble.appendChild(quoteBlock);
    await typeText(quoteBlock, quote, 20);

    // Add heart button for the quote
    const actions = document.createElement('div');
    actions.className = 'message-actions';
    const heartBtn = document.createElement('button');
    heartBtn.className = 'heart-btn';
    heartBtn.innerHTML = '♡';
    heartBtn.title = 'Save to favorites';
    heartBtn.addEventListener('click', () => {
      toggleFavorite(quote, heartBtn);
    });

    // Check if already favorited
    const favorites = getFavorites();
    if (favorites.some((f) => f.quote === quote)) {
      heartBtn.innerHTML = '♥';
      heartBtn.classList.add('active');
    }

    actions.appendChild(heartBtn);
    bubble.appendChild(actions);
  }

  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function showTypingIndicator() {
  const div = document.createElement('div');
  div.className = 'typing-indicator';
  div.innerHTML = '<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
  chatContainer.appendChild(div);
  chatContainer.scrollTop = chatContainer.scrollHeight;
  return div;
}

function typeText(element, text, speed = 15) {
  return new Promise((resolve) => {
    let i = 0;
    const cursor = document.createElement('span');
    cursor.className = 'typing-cursor';
    element.appendChild(cursor);

    function type() {
      if (i < text.length) {
        element.insertBefore(document.createTextNode(text[i]), cursor);
        i++;
        chatContainer.scrollTop = chatContainer.scrollHeight;
        setTimeout(type, speed);
      } else {
        cursor.remove();
        resolve();
      }
    }
    type();
  });
}

/* ===== New Session ===== */
function startNewSession() {
  chatHistory = [];
  currentMoodScore = null;
  chatContainer.innerHTML = '';
  chatSection.style.display = 'none';
  moodInputSection.style.display = 'block';
  showRandomSuggestions();
  moodInput.focus();
}

/* ===== Mood Journal ===== */
function getJournal() {
  const data = localStorage.getItem(STORAGE_KEYS.journal);
  return data ? JSON.parse(data) : {};
}

function saveMoodToJournal(mood, score) {
  const journal = getJournal();
  const today = new Date().toISOString().split('T')[0];
  journal[today] = { mood, score };
  localStorage.setItem(STORAGE_KEYS.journal, JSON.stringify(journal));
}

/* ===== Heatmap ===== */
function renderHeatmap() {
  const journal = getJournal();
  const year = heatmapDate.getFullYear();
  const month = heatmapDate.getMonth();

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  heatmapTitle.textContent = `${monthNames[month]} ${year}`;

  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();

  // Monday = 0, Sunday = 6
  let startDay = firstDay.getDay() - 1;
  if (startDay < 0) startDay = 6;

  const today = new Date().toISOString().split('T')[0];

  heatmapGrid.innerHTML = '';

  // Empty cells before first day
  for (let i = 0; i < startDay; i++) {
    const cell = document.createElement('div');
    cell.className = 'heatmap-cell empty';
    heatmapGrid.appendChild(cell);
  }

  // Day cells
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const cell = document.createElement('div');
    cell.className = 'heatmap-cell';

    if (dateStr === today) cell.classList.add('today');

    const entry = journal[dateStr];
    if (entry) {
      cell.classList.add('has-data', `score-${entry.score}`);
      cell.addEventListener('mouseenter', (e) => showTooltip(e, dateStr, entry));
      cell.addEventListener('mouseleave', hideTooltip);
    }

    heatmapGrid.appendChild(cell);
  }
}

function showTooltip(event, dateStr, entry) {
  const date = new Date(dateStr + 'T00:00:00');
  const formatted = date.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  });

  heatmapTooltip.innerHTML = `
    <div class="tooltip-date">${formatted}</div>
    <div class="tooltip-mood">"${entry.mood}"</div>
  `;
  heatmapTooltip.style.display = 'block';

  const rect = event.target.getBoundingClientRect();
  const sectionRect = $('heatmapSection').getBoundingClientRect();
  heatmapTooltip.style.left = `${rect.left - sectionRect.left + rect.width / 2}px`;
  heatmapTooltip.style.top = `${rect.top - sectionRect.top - 60}px`;
}

function hideTooltip() {
  heatmapTooltip.style.display = 'none';
}

/* ===== Favorites ===== */
function getFavorites() {
  const data = localStorage.getItem(STORAGE_KEYS.favorites);
  return data ? JSON.parse(data) : [];
}

function saveFavorites(favorites) {
  localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
}

function toggleFavorite(quote, btn) {
  let favorites = getFavorites();
  const exists = favorites.findIndex((f) => f.quote === quote);

  if (exists >= 0) {
    favorites.splice(exists, 1);
    btn.innerHTML = '♡';
    btn.classList.remove('active');
  } else {
    favorites.push({ quote, date: new Date().toISOString().split('T')[0] });
    btn.innerHTML = '♥';
    btn.classList.add('active');
  }

  saveFavorites(favorites);
  renderFavorites();
}

function renderFavorites() {
  const favorites = getFavorites();

  // Remove old cards
  sidebarContent.querySelectorAll('.favorite-card').forEach((c) => c.remove());

  if (favorites.length === 0) {
    emptyFavorites.style.display = 'block';
    return;
  }

  emptyFavorites.style.display = 'none';

  favorites.forEach((fav, index) => {
    const card = document.createElement('div');
    card.className = 'favorite-card';

    const date = new Date(fav.date + 'T00:00:00');
    const formatted = date.toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
    });

    card.innerHTML = `
      <div class="favorite-quote">"${fav.quote}"</div>
      <div class="favorite-date">${formatted}</div>
      <button class="favorite-remove" title="Remove from favorites">×</button>
    `;

    card.querySelector('.favorite-remove').addEventListener('click', () => {
      const favs = getFavorites();
      favs.splice(index, 1);
      saveFavorites(favs);
      renderFavorites();
    });

    sidebarContent.appendChild(card);
  });
}

function openSidebar() {
  favoritesSidebar.classList.add('active');
  sidebarOverlay.classList.add('active');
}

function closeSidebar() {
  favoritesSidebar.classList.remove('active');
  sidebarOverlay.classList.remove('active');
}
