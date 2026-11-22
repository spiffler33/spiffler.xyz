# Product Design Brief: ADHD-Friendly Book Reader

I'm building a web-based book reader designed specifically for people with ADHD. I need your deep thinking on the product design, UX, and psychology. Don't write code — think about the experience.

---

## The Problem

I love learning. I buy books. I genuinely want to read them. But picking up a book is daunting. A 400-page book feels like a commitment my brain won't sign up for. I'll stare at it on the shelf, feel guilty, and go do something else.

But here's the thing: **when I'm hooked, I read voraciously.** I can hyperfocus on a compelling passage for an hour. The desire and ability are both there. What's missing is the bridge from "not reading" to "plugged in."

Kindle doesn't solve this. Large font doesn't solve this. They still present reading as a linear slog through hundreds of pages. The activation energy to start (and re-start, every single time) is too high.

## What Exists So Far

I've taken a real book — "How We Die" by Sherwin B. Nuland (a brilliant, narrative-driven book about how the human body fails) — and broken it into ~380 small passages (150-400 words each), cut at natural narrative break points. Each passage has metadata:

```json
{
  "id": 1,
  "chapter": "I - The Strangled Heart",
  "title": "A construction executive's last morning",
  "summary": "James McCarty's habits set the stage for cardiac disaster",
  "body_system": "heart",
  "theme": "narrative",
  "content": "...the actual passage text..."
}
```

- **body_system**: heart, brain, cancer, immune, general — based on the chapter's medical focus
- **theme**: narrative (patient stories), science (how the body works), philosophy (reflections on death/dignity), history, personal

The book is uniquely suited to non-linear reading. Nuland weaves patient stories with medical science with philosophical reflection. Each chapter opens with a dying patient, explains the biology, then reflects on what it means. The stories are the hooks, the science is the learning, the philosophy is the meaning.

## The Current Reader (and Why It Fails)

Right now I have a simple passage reader: shows one passage at a time, swipe/click to go next/prev, bookmarks, a body_system tag filter, position indicator (12/382). Resume from localStorage.

**This is just Kindle with extra steps.** It's a linear treadmill through 382 passages. It solves nothing about the activation energy problem. The metadata is wasted. The experience is identical to reading the book with large font.

## The Design Direction I'm Exploring

The core insight: **this should be a passage explorer, not a book reader.** The book is source material. The experience is curiosity-driven discovery.

### The Activation Energy Problem

Every time someone opens this, they face a decision: "do I want to read right now?" The answer is usually no, because "reading" implies 20+ minutes of sustained attention.

The reframe: opening this means "here's one interesting thing, 90 seconds." That's it. One passage. The commitment is trivially small. If it hooks you, there's more. If not, you read one passage and that counts.

### The Funnel I'm Thinking About

**Level 0 → Level 1 (not reading → glance):** Something catches your eye. A passage title, a one-line summary. Takes < 5 seconds. Creates curiosity.

**Level 1 → Level 2 (glance → read one passage):** You tap in. 60-90 seconds. Short enough to finish before your brain objects. You feel the author's voice.

**Level 2 → Level 3 (one passage → plugged in):** Something hooked you. A patient's story, a surprising fact, an emotional sentence. You want more. Now the reader gets out of the way.

### Key Design Ideas So Far

1. **Dashboard landing, not passage text.** Don't dump someone into a wall of text. Show hooks: passage titles, summaries, topics. Create curiosity before commitment.

2. **Multiple entry points.** "Continue where you left off" (with context so you re-orient in 2 seconds). "Daily passage" (zero-decision, changes each day). "Browse by topic" (heart, brain, cancer). "Surprise me." Never force linear chapter-1-first reading.

3. **Post-passage branching, not just "next."** After each passage, offer choices: continue the sequence / explore more about this topic / something completely different / I'm done for now. Every passage is both a natural stopping point and a branching point.

4. **Progress as exploration, not a grind.** Not "12/382" (you're 3% done, feel bad). Instead: topics as territories you've explored. A map, not a progress bar. "You've explored 12 passages about the heart" feels different from "you're on page 47 of 400."

5. **Guilt-free exit.** Stopping should feel like completion, not abandonment. "You read about McCarty's heart. Nice." Every single passage is a complete experience.

6. **Nuland-specific: Story → Science → Meaning loop.** Lead with narratives (they're the hooks). Let curiosity about the story pull you into the science. Surface philosophy as reward/reflection. The reader should facilitate this natural learning loop.

---

## What I Want From You

Think deeply about this product. Challenge my assumptions. Build on the ideas. Poke holes. Specifically:

1. **Is the core insight right?** Is "passage explorer, not book reader" the right frame? Or is there a better way to think about what this product is?

2. **The dashboard/landing experience.** What should someone see when they open this? How do you create curiosity in < 5 seconds for someone who's resistant to starting? What works for ADHD brains specifically — not neurotypical "clean design" but actual ADHD psychology (novelty-seeking, dopamine-driven, choice-paralysis-prone, guilt-sensitive)?

3. **The post-passage moment.** This is the critical juncture — they just read something. How do you convert "I read one thing" into "I want more" without making it feel like a treadmill? How many choices is right (too many = paralysis, too few = treadmill)?

4. **Non-linear reading.** The book has a narrative arc across chapters but also works as standalone passages. How do you let someone explore non-linearly without getting lost or confused? Do they need "previously..." context? How do you handle the fact that some passages reference earlier ones?

5. **Progress and motivation.** What kind of progress visualization actually works for ADHD? What feels rewarding without creating guilt when you don't read? How do you make someone want to come back without streaks, daily goals, or any of the toxic gamification patterns?

6. **What am I missing?** What about ADHD reading psychology haven't I considered? Are there patterns from other products (not just reading apps — games, social media, learning tools) that solve the activation energy problem in ways I should steal?

7. **What should I absolutely NOT do?** What features sound good but would actually make this worse for ADHD users?

Think about this as a product designer who deeply understands ADHD, not as an engineer. I'll handle the implementation. I need the thinking.
