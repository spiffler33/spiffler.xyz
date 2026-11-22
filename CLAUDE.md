# CLAUDE.md - spiffler.xyz

spiff's static site ("spiff's little cave"), a public repo that GitHub Pages serves as-is. index.html is the whole catalogue; tinker/ holds games copied in from their source folders; library/ is the passage reader (library/<book>/passages.json); house-md/ holds the episode pages; word-runner/, physics-playground/ and brain-learning/ are single-page toys. .claude/HANDOFF.md is the site's handoff.

House style: lowercase everywhere, no emoji, ascii only, no gradients; proper names keep their case.

## Fresh machine: install, check, run

Nothing to install: python3 serves the site and node runs the checks. Skip `npm install` (package.json only lists an unused package).

    python3 -m http.server 8002   # from the repo root, then http://localhost:8002/

Serve over HTTP, not file://: fcved, the library and station-nova break without it. brain-learning loads React from a CDN, so it needs the internet.

Checks:

    node tinker/gravity-golf/test/generation.js    # prints ALL CHECKS PASS
    node tinker/gravity-golf/test/mechanics.js     # prints BOUNCE + WARP INVARIANTS HOLD
    node tinker/gravity-golf/test/playthrough.js

In a browser, http://localhost:8002/tinker/station-nova/?autotest=1 shows a PASS badge after about 45 s (it wipes the save). .claude/HANDOFF.md has the copy checks for station-nova and fcved.

## Deploy

`git push origin master`. GitHub Pages (legacy build) serves master:/ at https://spiffler.xyz (CNAME). Everything committed is public, in the repo and on the site.

## Inputs that live only on spiff's Mac

- tinker/ games are copies of ~/dev/projects/games/<slug>: fcved is its Vite dist/, station-nova its runtime files only (never PLAN.md or tests/, which hold the puzzle solutions). A cloud session can edit the copies but cannot rebuild them from source.
- library/<book>/passages.json is made by extract_passages.py from a local EPUB that must never be committed (book text); it needs ANTHROPIC_API_KEY.
- house-md episodes use transcripts under ~/dev/scratch and a Hugging Face token file; see house-md/START_HERE_NextEpisodePrompt.md.

## Secrets

.env.example names ANTHROPIC_API_KEY, needed only by extract_passages.py. The Hugging Face token is a file (~/.cache/huggingface/token), not an env var. No page asks for a token at runtime.

## Standing rules (copied from ~/dev/CLAUDE.md)

- Always check `git status --short` before editing an existing repo.
- Never overwrite user changes, secrets, `.venv`, `node_modules`, or local data.
- Keep changes minimal and reversible.
- Python: use `uv`, default Python 3.12.
- Frontend: use project-local npm/Vite.
- Folder layout on spiff's Mac: real projects in `~/dev/projects`, experiments in `~/dev/scratch`, archive and reference in `~/dev/archive`, data in `~/dev/data`, models in `~/dev/models`. Read `~/dev/DEV_PRIMER.md` (Mac only) before scaffolding a new project.
