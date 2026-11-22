# Reader Redesign Plan: ADHD-First Curiosity Engine

## What We Have Now

- `library/reader.html` — single-file reader with next/prev navigation, bookmarks, wander mode (filter by body_system), position counter (`12/382`), swipe/keyboard/click navigation
- `library/index.html` — book selection grid with progress display
- `library/how-we-die/passages.json` — 382 passages with `id`, `chapter`, `title`, `summary`, `body_system`, `theme`, `content`
- All state in localStorage, no backend, static site
- Dark theme, JetBrains Mono, cyan accents

## What's Wrong

The current reader is a **linear treadmill**. It works once you're in it, but:

1. **Starting is too hard.** Opening the app dumps you into a passage mid-book. The implicit question is "should I read now?" — activation energy wall.
2. **Progress feels like a grind.** `12/382` is a mountain, not motivation.
3. **Stopping feels like quitting.** No "done" state — you just close the tab.
4. **Navigation is a decision tree.** Next/prev, filters, bookmarks — too many choices for "I have 2 minutes."

## The Product Frame

This is NOT a book reader with chunks. It's a **curiosity engine** with a reading mode.

Default mode: "surface one good thing" — like TikTok's activation energy but not manipulative. We optimize for "one passage = worth it", not time-on-app. Exploration/browse exists but is hidden behind a single low-emphasis link, never the landing state.

---

## The Three States

### State 1: LANDING (Surface Mode — zero-decision entry)

One primary action. No dashboard. No grid of options.

```
┌─────────────────────────────────┐
│                                 │
│  A construction executive's     │
│  last morning                   │
│                                 │
│  James McCarty's habits set     │
│  the stage for cardiac disaster │
│                                 │
│  heart · narrative · ~2 min     │
│                                 │
│        [ Read this ]            │
│                                 │
└─────────────────────────────────┘

          Another one

     or: pick your own →
```

**Featured passage selection algorithm:**

| Condition | Strategy |
|-----------|----------|
| First ever visit | Passage 1 — McCarty's heart attack (cinematic, best hook). Strongly prefer `theme: narrative`. |
| Normal return | Unread passage, weighted toward body_systems/themes user has engaged with most |
| Long absence (7+ days) | Something from a NEW topic cluster (novelty = re-engagement). Do NOT mention absence. |
| Edge case | Never re-surface an already-read passage as featured. Avoid very recent passages. Small chance to resurface a saved/"stuck" passage. |

**Resume strip** (only if they have history, non-dominant, below the card):

```
You were reading: "The clot that killed him"
[ Resume ]  [ New start ]
```

No numeric progress. No "welcome back." No "you missed X days."

**What NOT to show on landing:**
- No dashboard, no grid of options
- No competing CTAs ("daily passage" / "browse by topic" / "surprise me")
- No progress stats
- No onboarding, tutorial, or setup

---

### State 2: READING (Immersion Mode — chrome-free)

When they tap "Read this":

- Clean text, generous line spacing (~1.8), comfortable measure (~65 chars)
- Tiny subtle header: `heart · narrative · I - The Strangled Heart`
- The passage text — that's it
- No big navigation controls

**As they scroll to the end**, the next passage preview becomes visible — title + one-line summary. Continuation should feel easier than stopping. One tap or continued scroll to advance.

**Hyperfocus detection:** After 3+ consecutive passages (short gaps between reads):
- Strip ALL chrome — no headers, no tags, no buttons
- Just text flowing into text
- Subtle tap-top / press ESC to reveal controls
- Small × in corner as minimal exit affordance
- Goal: "when I'm in it, the reader disappears"

**Just-in-time context:** If a passage references earlier content, show a one-line inline primer in muted text at the top, collapsible:
> *McCarty was a construction executive who died of cardiac arrest — his story opens the book*

These should be rare. Not "you should read X first" — the note is a bridge, not a gate.

---

### State 3: POST-PASSAGE (the critical juncture — 3-button rule)

After finishing a passage, show exactly three options with ONE clear default:

| Priority | Label | What It Does |
|----------|-------|-------------|
| **Primary** (dominant) | Contextual — see below | Story→Science→Meaning loop recommendation. Shows next passage title + summary inline. |
| Secondary | "Different vibe" | App picks a contrasting theme AND/OR body_system. No menu, no choices. |
| Tertiary | "Done for now" | Exit to completion card |

**Contextual primary label:**
- After narrative → **"The science behind this →"** (serve science, same body_system)
- After science → **"What this means →"** (serve philosophy, same body_system)
- After philosophy → **"Another story →"** (serve narrative, can switch body_system)
- If in a connected sequence → **"What happens next →"**

**After 3-4 consecutive passages (flow state)**, optionally surface a soft fork:
- "Continue this thread" (primary)
- "Switch it up" (secondary)

Never more than 2 forks. Never break immersion with big menus.

---

## The Story → Science → Meaning Loop

Core recommendation engine. Nuland's chapters naturally follow this pattern:

1. **Narrative** (patient story) — emotional hook, lowest activation energy
2. **Science** (how the body fails) — curiosity from the story pulls you in
3. **Philosophy** (what death means) — gives meaning to what you just learned

After philosophy, loop back to narrative (possibly different body_system for a fresh hook).

**Implementation priority for picking "recommended next":**
1. Same chapter, complementary theme (narrative→science, science→philosophy, philosophy→narrative)
2. Same body_system, complementary theme
3. Different body_system, narrative theme (fresh hook)
4. Fallback: any unread narrative

User never has to understand the loop. They just experience "each next thing is interesting."

---

## Guilt-Free Exit (Completion Card)

When they tap "Done for now":

```
You read about the heart. That counts.

    [ Save a line ]    [ Home ]
```

Mention what they read neutrally: "Heart · McCarty" or "You met James McCarty."

- No "come back tomorrow"
- No streaks
- No "keep it up"
- One passage is a complete session

---

## Progress: Collection, Not Completion

### My Map (accessible from home, never the landing state)

```
Where you've been:

  Heart       ████████████████  15 passages
  Brain       ████████          8 passages
  Cancer      ███               3 passages
  Immune      █                 1 passage

  Narrative: 12  ·  Science: 8  ·  Philosophy: 4  ·  History: 3
```

**Rules:**
- NO denominators ("15 of 87" forbidden)
- NO percentages
- NO streaks, NO calendar, NO "days missed"
- NO total passage count anywhere
- Tone: "where you've been", not "what's left"

Optional future: constellation/grid visualization that grows as passages are read, clustered by body_system/theme.

---

## Anthology (Passages That Stuck)

Replace bookmarks concept with "passages that stuck":

- After reading, offer **"Save a line"** (MVP: save whole passage; stretch: highlight a specific sentence)
- **"My Anthology"** view shows saved passages
- Migrate existing bookmarks → saved passages
- Not social. No sharing. No leaderboards.

Also track: "Passages you've returned to" (re-reads as a feature, not failure)

---

## Browse Mode (Power User Layer)

Behind "pick your own →" — never the default experience.

- Passages grouped by body_system: Heart, Brain, Cancer, Immune, General
- Each group shows 5-8 passage cards (title + summary + theme tag)
- "Show more" to expand — never dump all 382 on one screen
- NEVER show total count ("12 passages about the heart" not "12 of 87")
- Also accessible: "Passages you've saved" and "Passages you've returned to"

---

## Threads (Soft Narrative Paths)

Chapters are author structure; threads are reader structure.

- For now, treat "body_system + theme sequences" as implicit threads
- Show a small label like "Heart thread" when continuing within one
- Architecture should support a manual `thread_id` field later

---

## Aesthetic Direction

| Element | Current | New |
|---------|---------|-----|
| Body text font | JetBrains Mono | Literary serif (Lora, Merriweather, or Source Serif Pro) |
| Metadata/tags | — | Small monospace (keep JetBrains Mono for tags) |
| Background | Dark | Dark warm — not pure black. `#1a1a1a` or dark warm gray |
| Text color | — | Warm off-white `#e8e0d4` |
| Accent | Cyan `#22d3ee` | Muted amber or warm red for CTAs |
| Line height | — | 1.7-1.8 for body text |
| Max width | 700px | Keep ~65 chars measure |
| Animations | — | Subtle fade-ins only. Passage transitions = gentle crossfade. |
| Tags | — | Muted, monospace: `heart · narrative · ~2 min` |

Overall feel: a well-worn paperback's warmth meets a terminal's focus. The text IS the interface.

---

## localStorage Schema

```js
{
  // Core reading state
  lastReadPassageId: number,
  lastOpenTimestamp: number,
  readHistory: [{ id: number, ts: number }],   // ordered, append-only

  // Recommendation weights (computed from readHistory)
  topicWeights: {
    body_system: { heart: 5, brain: 3, cancer: 1, ... },
    theme: { narrative: 8, science: 5, philosophy: 2, ... }
  },

  // Saved passages (replaces bookmarks)
  savedPassages: [{ passageId: number, savedLine: string | null, ts: number }],

  // User preferences
  preferences: {
    ttsEnabled: boolean,
    fontSize: string
  }
}
```

**Migration:** On first load, detect existing schema (per-book position + bookmarks array). Convert bookmarks → savedPassages. Convert position → lastReadPassageId + seed readHistory.

---

## Copy / Microcopy Rules

**Never use:** "daily", "goal", "streak", "keep it up", "you haven't read in", "welcome back", "you missed", any obligation language

**Use:** neutral, identity-affirming language:
- "That counts."
- "One complete moment."
- "Come back anytime."
- "You read about [topic]. Nice."
- "You met [character name]."

---

## Implementation Phases

### Phase 1: Surface Mode + Core Reading Flow
- New landing page: featured passage card + selection algorithm
- Reading view: strip existing chrome, adjust layout for immersion
- Post-passage 3-button flow with Story→Science→Meaning recommendation
- Completion card ("Done for now")
- Remove `12/382` counter everywhere
- localStorage schema migration

### Phase 2: Hyperfocus + Transitions
- Hyperfocus detection (3+ passages, short gaps) → strip chrome
- Auto-advance / continuous scroll
- Gentle crossfade transitions between passages
- Resume strip on landing ("You were here")

### Phase 3: Map + Anthology
- "My Map" view (exploration counts by body_system/theme, no denominators)
- "My Anthology" view (saved passages/lines)
- Migrate existing bookmarks → saved passages
- "Save a line" affordance on completion card and post-passage

### Phase 4: Browse Mode
- Grouped browse by body_system
- Paginated/expandable groups (5-8 per group, "show more")
- Theme filtering within groups

### Phase 5: Optional Enhancements
- Mood tagging (visceral / contemplative / surprising / tender / clinical) — user-applied, soft recommender signal
- Browser-native TTS toggle per passage (play/pause, remember preference)
- `context_note` / `context_refs` field support for cross-passage references
- `thread_id` field support for explicit narrative threads
- Constellation/grid visualization in Map view

---

## Acceptance Criteria

- [ ] Opening the app shows ONE featured passage card with "Read this" CTA
- [ ] User can read one passage end-to-end and exit feeling completed (completion card)
- [ ] Continuing to next passage requires at most one tap/scroll — no choice grid
- [ ] No denominators or % completion anywhere
- [ ] No streaks, no notifications, no guilt prompts
- [ ] Map shows exploration counts only (no totals)
- [ ] Browse exists behind one low-emphasis link, never dumps all passages
- [ ] localStorage restores context: "You were here" strip with title + summary
- [ ] Recommendation follows Story→Science→Meaning loop
- [ ] Hyperfocus mode strips chrome after 3+ consecutive passages

---

## What Success Looks Like

Someone opens this at 11pm on their phone. They see one passage card. They tap it. They read for 90 seconds. They see "the science behind this →" and tap it. They read two more. They tap "done for now," save a sentence that hit them, and close the app. Total: 5 minutes. They feel like they learned something, not like they failed at reading a book.

They come back three days later. No guilt. A fresh passage is waiting. They read one and leave. That counts.

Over weeks, their map grows. 40 passages about the heart, 15 about cancer, 8 about the brain. 12 saved lines in their anthology. They never "finished the book" in the traditional sense, but they've absorbed more of it than most people who bought it on Kindle and abandoned it at page 30.
