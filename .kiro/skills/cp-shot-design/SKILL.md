---
name: cp-shot-design
description: Designs Curious Patch shots and places at competitor level. Turns a script and recorded voice into a studio plan (studio.json) of shot cards and scene specs, which the engine renders with no hand-written drawing code. Use for planning any episode's pictures, designing a new place, choosing camera size and angle, or fixing shots that look repetitive or generic.
---
# cp-shot-design

You never write engine code. You write `studio.json`: **scene specs** (what each place looks like) and **shot cards**
(what each shot shows). Code checks every rule and generates the animation. Paths are relative to the project root.

## V15 (read this first)
The whole pipeline now runs through `./cp next <slug>` (see `AGENTS.md`). Role files in `skills/curious-patch/studio/roles/`
are the current instructions: `scene_artist.md` (V15 palettes, `v_*` parts, `"style": "v15"`) and `director.md`
(flat level camera, editing). After planning: `./cp check <slug>` then `./cp board <slug>` (stills, OpenCV layout
sheet, 10-point scorecard). The picture is silent; the video carries the voice only.

## Read first (in this order)
1. `skills/curious-patch/studio/VISUAL_BIBLE.md`: the rules, each measured on 425 competitor shots.
2. `skills/curious-patch/studio/schemas/studio.schema.md`: every field you may write.
3. `skills/curious-patch/studio/examples/pilot_v14.studio.json`: a finished, passing plan.
4. When unsure how a beat should look, search the library: `python3 skills/curious-patch/studio/tools/find_refs.py <words>`
   It returns competitor shots with the same purpose or object and what made each work.

## The method (do it in this order, never skip a step)
1. **Beats.** Split the script into beats: hook, premise, five days, twist, payoff, CTA, loop.
2. **Places first.** One new place per day, about 9-10 per Short. For each, write a scene spec with the 5-layer recipe:
   wall colour + pattern, 3-6 back-wall objects that name the room, midground furniture, **a front piece** that hides
   the legs, an optional blurred foreground. Give the hero's colour a contrasting wall.
3. **One card per shot**, cut on spoken words (about one shot per 0.9 s). Every card answers:
   - `picture`: what the viewer sees, in one sentence
   - `change`: what visibly changes inside the shot (a face snaps, an object pops, a counter rolls)
   - `template` and `purpose`: from the vocabulary in the bible
   - `object`: the hero object, held near the face or shown as an insert
   - `graphics` and `vfx`: the competitor carries a graphic on 80 % of shots and a light vfx on 55 %
4. **Vary by size and subject, never by angle.** V15 is level on every shot (86 % of competitor shots tilt <= 2°). Alternate face ↔ body ↔ object ↔ screen.
5. **Edit as you plan** (bible section 10): the picture shows what is said; cut on content words, often mid-sentence;
   inside a place cut size in → insert → back to a face → reverse → reaction (0.45 s, in the pause after a reveal);
   bursts of short shots in lists and action; long holds only with `"hold": true`. Write `start` on the word itself:
   the compiler puts the picture one frame early.
6. **Check**: `python3 skills/curious-patch/studio/tools/check_plan.py <episode>`. Fix every FAIL line exactly as it says.
7. **Generate and look**: `python3 skills/curious-patch/studio/tools/plan_to_web.py <episode>`, then the storyboard stills
   (`cd <episode> && node ../../skills/curious-patch/engine2/tools/render.js stills shots`), then
   `python3 skills/curious-patch/studio/tools/check_frames.py <episode>`. Hand the stills to the critic.

## Hard rules
- Our cast only (Pip, Mina, Mom, Dad, Leo, Nana, Button, h0llow); faces and outfits never change.
- No competitor scene, prop, name or logo. Copy the method, never the art.
- Every place is new for this episode unless marked `"home": true`; the registry refuses reuse.
- Captions are automatic; keep every graphic in the top 45 % or at 77-84 % of the height.
- If a picture needs a part that does not exist, describe it in `"missing_parts"` instead of faking it.
