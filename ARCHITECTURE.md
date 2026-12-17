# Lingua path: architecture (v3: grammar, reading & listening)

A personal, offline-capable language app. No server, no database, no build step, no framework.
You can understand all of it in an afternoon and host it for free.

## 1. The whole system

```
  ┌──────────────────────── Your phone / laptop (Chrome) ────────────────────────┐
  │                                                                              │
  │  index.html  ── UI shell + styles                                            │
  │      │                                                                       │
  │      ├── data/arabic.js   ┐  COURSE CONTENT (plain JS objects)               │
  │      ├── data/german.js   ┘  levels → lessons → items + sentences            │
  │      ├── data/*-extra.js     grammar notes per lesson + 1 story per level    │
  │      │                                                                       │
  │      └── app.js  ── ENGINE                                                   │
  │            ├─ Router       (#home, #course-arabic, #grammar-arabic, #practice)│
  │            ├─ Unlock rule  (lesson N opens when lesson N-1 ≥ 80%)            │
  │            ├─ Session builder  (new items + review of earlier items)         │
  │            ├─ Exercises    (meaning, script, listen, build, reply, speak)    │
  │            ├─ Leitner SRS  (box 1–5 per word, weakest first)                 │
  │            ├─ Speech out   (browser Text-to-Speech, ar / de voices)          │
  │            └─ Speech in    (browser speech recognition, fuzzy match)         │
  │                                                                              │
  │  localStorage['lingua-v1']  ── progress, scores, word strength, XP, streak   │
  │  sw.js (service worker)     ── caches every file → works offline             │
  │  manifest.webmanifest       ── "Install app" on Android home screen          │
  └──────────────────────────────────────────────────────────────────────────────┘
                ▲
                │ static files only (GitHub Pages / Netlify / Cloudflare Pages, free)
```

## 2. Folder layout

```
lingua/
├─ index.html            UI shell + CSS
├─ app.js                engine (~400 lines)
├─ data/arabic.js        Arabic: 6 levels, 36 lessons, 301 words/phrases, 43 dialogue turns
├─ data/german.js        German A1–C2: 6 levels, 31 lessons, 255 words/phrases
├─ data/arabic-extra.js  36 grammar notes (with drills) + 6 reading/listening stories
├─ data/german-extra.js  31 grammar notes (with drills) + 6 reading/listening stories
├─ manifest.webmanifest  PWA install info
├─ sw.js                 offline cache
└─ icons/                app icons
```

## 3. Content model (how to add lessons)

```js
level  = { id, title, desc, lessons: [...], locked?, plan? }
lesson = { id, title, goal, tip,
           items:     [['شكرا', 'shukran', 'thank you'], ...],          // text, transliteration, meaning
           sentences: [['أريد|قهوة', 'I want coffee'], ...],            // tokens split by |
           dialogue:  [[['كيف حالك؟','kayfa ḥāluk?','How are you?'],    // they say
                        ['بخير','bi-khayr','Fine']], ...] }             // your reply
```
Append a lesson object and it appears in the path, gets exercises, unlock rules and review automatically.
A new language = a new `data/<lang>.js` file + one `<script>` tag. Nothing else changes.

## 4. How "build on previous lessons" works (the key requirement)

Every lesson session is assembled from:

| Part | Source | Amount |
|---|---|---|
| Learn cards | the new lesson's items | all |
| New-item questions | the new lesson | 2 per item (meaning + script or listening) |
| Review questions | **all earlier lessons**, weakest words first | ~60% of new-item count (min 4) |
| Sentence building | this lesson + 1 sentence from an earlier lesson | 2–4 |
| Dialogue replies | this lesson's conversation + 1 earlier exchange | 1–4 |
| Speaking | 1 new phrase + 1 earlier phrase, said aloud | 2 (optional) |
| Grammar fill-the-gap | this lesson's grammar drills + 1 drill from an earlier lesson | 1–4 |
| Story (last lesson of each level) | read & listen to the text, then meaning, listening and comprehension questions | 10–15 |

Word strength uses Leitner boxes: correct → box +1 (max 5), wrong → back to box 1.
Words with a low box and not seen for a long time are picked first. Wrong answers re-appear before the
lesson ends. So you never need to open an old lesson to revise; the old material comes to you.
A separate **Daily review** button runs a session of only the 14 weakest learned words.

## 5. Progression

- Pass mark 80% (first-try correct). Below that: retry; the next lesson stays locked.
- Arabic path: Foundations → Everyday life → Past & future → Real situations → Roots & patterns → Advanced conversation.
- German path: CEFR A1 → A2 → B1 → B2 → C1 → C2, same engine.

## 6. Deliberate simplicity (and when to upgrade)

| Now (POC) | Upgrade later only if needed |
|---|---|
| localStorage + backup code | Supabase/Firebase for automatic sync across devices |
| Device TTS voice | Recorded native audio files in `audio/` |
| Hand-written content files | JSON files + an AI-assisted content generator script |
| Vanilla JS | Only move to a framework if the UI gets much bigger |

## 7. Grammar and stories

- **Grammar:** each lesson opens with its grammar card (explanation + examples with audio) after the new words, then drills it with fill-the-gap questions. Earlier grammar drills come back in later lessons and in Daily review.
- **Grammar reference page:** 📘 Grammar on the course screen lists every grammar point by level, with search.
- **Stories:** the last lesson of every level is a short text using that level's words. Read it line by line (tap for meaning), press Play all to listen, then answer comprehension and listening questions. Story lines then join the review pool.
- Format of the extra files: `GRAMMAR[course][lessonId] = { t, x, ex: [[text, translit, meaning]], q: [['… ___ …', correct, [wrong], hint]] }` and story lessons `{ id, title, goal, tip, story: { lines: [...], questions: [[question, correct, [wrong]]] } }`.

## 8. Other features

- **Backup & restore:** copy a backup code (your whole progress as text) and paste it on another device.
- **Settings:** transliteration on/off, speaking exercises on/off.
- **Continue button** jumps to your next lesson; level completion is celebrated.

## 9. Ideas for later

1. Recorded native-speaker audio instead of device voices.
2. More lessons per level (just append to the data files).
3. A third language: copy german.js, translate, add one script tag.
