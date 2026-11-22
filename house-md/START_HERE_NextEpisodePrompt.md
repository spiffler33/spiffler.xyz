# START HERE — Next Episode Prompt (House MD revival)

Paste the block below into a fresh Claude Code session to build the next episode.

**Current state:** S01E01–S01E09 are DONE, committed, and pushed (live). Next up is **S01E10 "Histories."**

---

Resume the House MD revival on spiffler.xyz. **State: S01E09 "DNR" is DONE** — built, fact-checked (verdict "faithful, well-built kid page with no real problems," 3 minor fixes applied), committed (`5386f56`) and pushed to master (live). It joins S01E01 "Pilot" (the LOCKED page template) plus S01E02–E08. **This session = build S01E10 "Histories"** by copying the template. One episode per session, no hurry.

Read first, in order:
1. `~/dev/DEV_PRIMER.md` (baseline dev protocol)
2. `~/.claude/CLAUDE.md` (behavioral guidelines: Simplicity First, Surgical Changes)
3. `/Users/spiff/dev/projects/spiffler.xyz/house-md/plan.md` (status + spine + the "Next step," which has the full recipe)
4. `/Users/spiff/dev/projects/spiffler.xyz/house-md/s01e01.html` (LOCKED template) and `s01e09.html` (latest worked example)
5. Memory: `house-md-revival` (proven recipe + recurring gotchas) and `advisor-sparingly-and-speed`

Working style (firm): **advisor OFF, Opus max ON.** Use a Workflow for the medical-accuracy fact-check (3 lenses: real-medicine / episode-fidelity-vs-transcript-&-documented-facts / kid-explanation → 1 verifier; copy the S01E09 script at `/Users/spiff/.claude/projects/-Users-spiff-dev-projects-spiffler-xyz/07de7a3c-ee24-48bc-81d3-2ff36db14e14/workflows/scripts/house-s01e09-dnr-factcheck-wf_944767c5-2c2.js` and re-point the PAGE/TRANSCRIPT/FACTS constants + per-lens prompt details). Static only, no framework. Tone "as young as possible." Reuse `../styles.css` + JetBrains Mono + the site shell. Keep the transcript in `~/dev/scratch` ONLY (never the repo — copyrighted dialogue, public Pages); the page may quote only short House one-liners as commentary. Commits: author = user only, no Co-Authored-By trailer; commit only the episode files (`s01e10.html` + `index.html` + `plan.md`). Committing isn't live — must `git push` to deploy.

Before coding, verify:
- `cd /Users/spiff/dev/projects/spiffler.xyz && git status` (the `Library/` + `.claude/settings.local.json` + `BabelSoul/` changes are unrelated and pre-existing — leave them alone; this `START_HERE_NextEpisodePrompt.md` is also expected and can be ignored or deleted)
- Confirm the S01E10 dataset file pulls (guess `house_dataset_histories.jsonl`; S01E06–E09 were all clean first-guesses, but if it 404s, list `https://huggingface.co/api/datasets/morbidnacho/house-md/tree/main` and watch for a space quirk like S01E03/E05):
```
python3 -c "import urllib.request,urllib.parse,pathlib;t=pathlib.Path('~/.cache/huggingface/token').expanduser().read_text().strip();u='https://huggingface.co/datasets/morbidnacho/house-md/resolve/main/'+urllib.parse.quote('house_dataset_histories.jsonl');r=urllib.request.Request(u,headers={'Authorization':f'Bearer {t}','User-Agent':'Mozilla/5.0'});print(len(urllib.request.urlopen(r).read()),'bytes')"
```
- Skim `s01e09.html` for the exact 10-layer card pattern (CSS + JS are identical across episodes — copy verbatim).

Then build S01E10:
1. Download the dataset into `~/dev/scratch/house-md-histories/`; reconstruct the transcript by copying `~/dev/scratch/house-md-dnr/parse.py` and changing only the input filename.
2. Distill the case; **cross-check the diagnosis AND the finale against documented facts** (House Wiki via WebSearch — both house.fandom.com and tvtropes.org 403 on WebFetch, so use Wiki search snippets / en-academic.com / Wikipedia / text recaps). The HF transcript can cut off before the reveal (S01E03/E04/E07/E08), invert the real ending (S01E06), OR contain the full resolution (S01E05/E09) — never trust the transcript's ending alone. (FYI: "Histories" is the homeless-woman-with-rabies case + a Foreman-history B-plot — but confirm against the transcript + documented facts, don't assume.)
3. Write `/house-md/s01e10.html` (copy the 10-layer structure + classes) and add an S01E10 card to `/house-md/index.html`.
4. Run the fact-check Workflow; apply confirmed fixes.
5. `/phase-boundary` (full close incl. commit and push).
