# Curious Patch world: art direction (v7, our own look, competitor-level colour)

Goal: keep the competitor's readability (clean outlines, soft gradients, a visible floor plane, a blurred foreground)
and their level of colour (light-but-saturated sets, clean blue skies, 3+ hue families), with the cast still the first
thing the eye reads, but make every place unmistakably ours. A viewer who knows the competitor
should never mistake a Curious Patch frame for theirs.

## What the competitor does (avoid copying it)
- Rooms: cream or peach walls, orange plank wood floors, teal or blue sofas, purple curtains, rectangular windows
  with a green garden, red-checked kitchen tablecloths, red-brick schools.
- Game world: grey or white baseplate, primary-colour Roblox stalls, generic blocky trees and clouds.

## Our idea: the Patchwork world
The brand is a *patch*: things are sewn, stitched, buttoned and quilted. Every set carries that craft language.

**Signature elements (use 3+ in every set, visible in a wide shot):**
1. **Stitch seams:** a dashed stitch line just inside the edges of walls panels, furniture, rugs and signs.
   Use `stitch`-style dashes: short dashes, round caps, a lighter or contrasting thread colour.
2. **Sewn patches:** small shapes sewn onto things (star, heart, circle, the gold star patch from Pip's hoodie), each
   with its own stitch ring. On sofas, beds, cushions, walls, game platforms.
3. **Buttons:** big round 4-hole buttons as knobs, drawer pulls, wall clocks, lamp bases, game platforms, checkpoints.
4. **Arches and scallops:** windows and doors have rounded arch tops; wall tops and shelves carry a scalloped trim.
   No plain rectangular windows.
5. **Quilt and gingham textures:** quilted diamond stitching on sofas, beds and walls; small gingham or polka-dot
   patterns instead of plain fills on curtains, cushions and wallpaper.
6. **Thread and yarn:** yarn-ball pendant lamps, a spool shelf, string lights hung on a thread, a ribbon bunting.
7. **The Patch star:** our gold stitched star appears somewhere in every set (a cushion, a sign, a clock face, a flag).

## Colour rule (v7, measured; replaces the v6 "sets stay calmer than the cast: saturation 25-55 %, value 80-97 %")
The v6 rule plus a pastel palette and milky haze made the sets light, milky and low in chroma (episode frames: mean
saturation 0.34, strongly saturated pixels 19 %, colourfulness 74, 2 hue families). The client asked for the
competitor's level of colour (their shorts: saturation 0.45, strong 37 %, colourfulness 78, value 0.58-0.76).
- **Targets.** Every set's default view, in both formats, measured on the `tools/test.js` frames with
  `analysis/tools/framing.py` `colour()` (frame scaled to 720 / 1280 px wide): mean saturation >= 0.45, strongly
  saturated pixels (s > .45 and v > .45) >= 32 %, Hasler-Suesstrunk colourfulness >= 80, >= 3 hue families,
  mean value 0.62-0.82. Night variants: deep saturated blues and purples (never grey), colourfulness >= 55.
  Dark-concept sets (`voidServer`) follow the night rule. v7 result: 14 day sets median sat 0.49-0.51, strong 60-66 %,
  colourfulness 104-108, 6 hue families, value 0.78-0.80 (the v6 sets measured 0.26-0.28 / 17 % / 67-70 / 2 / 0.85-0.88).
- **Structure of a set.** A light-but-saturated wall (HSV s 0.5-0.6, v 0.82-0.96, not milky), one deep complementary
  band (wainscot, counters, sofa, roofs, stone; v 0.55-0.75), a mid-value warm floor (v 0.75-0.9), one accent.
  That gives 3+ hue families per frame on its own.
- **No white wash.** Haze and atmosphere mix at most 0.1-0.3 toward a *saturated* colour (afternoon `#9ACFFF`, night
  `#2C3496`); far layers get darker and bluer, never whiter. Skies are clean saturated gradients with white clouds.
  White gloss, sheen and reflection overlays stay small (<= .25 alpha).
- **The cast stays first** through value contrast, ink outlines and gloss, not through grey sets. Never paint a big set
  area in a cast colour at full strength: walls, floors, plazas, roofs, lockers and deep bands stay >= 45 RGB units
  (Euclidean) from Pip `#2F6BFF`, Mina `#FFC62E`, Mom `#FF5E7E`, Dad `#22C46E`, Leo `#FF8A1F`, Bloom `#8B4DFF`,
  Zoe `#FF3DA5`; thin trims, bunting, small cubes and the gold Patch-star family may come closer. Keep the band right behind face height
  calm: two close tones, no high-contrast pattern (e.g. the hallway's centre locker bank is two teals; the warm
  tomato / sunflower banks sit at the sides; the kitchen hex tiles sit on light-orange grout).
- **Untouched:** whites (`#FFFFFF`, `#FFFBF2` trims and thread), ink `#2A1F24`, skin tones, the gold Patch star.
- **New small props:** start from a pastel and push it the same way the v7 remap did: HSV saturation
  s' = 1 - (1 - s)^2, value v' = v - 0.19 (v - 0.5) / 0.5 for v > 0.5, then check the cast-distance rule.

## Palette (v7: per set a light wall, a deep complementary band and an accent; our own schemes)
| set | wall | deep band | floor / ground | accents |
| --- | --- | --- | --- | --- |
| livingRoom (teal + coral) | turquoise-mint quilt `#65DBC4` | deep teal wainscot `#159094`, berry-plum sofa `#A34193` | terracotta-honey herringbone `#DB934B` / `#BD692D` | coral curtains + scallop `#FA9278`, coral rug `#F5977A`, mustard ties |
| kitchen (pistachio + tomato) | pistachio-lime dots `#A5D65A` | peacock counters `#1C87AD` | patchwork squares `#E6C06A` `#E68860` `#55C29E` `#EBE26A` | tomato hex tiles `#E6592E` / `#FA935F`, tomato skirting `#E66637` |
| bedroom (violet + lime) | violet-periwinkle star print `#8277E6` | ceiling `#715CDB` | honey herringbone `#D19147` / `#B2662B` | lime scallop `#9EDB42`, lime dot curtains `#95D640`, lime rug `#A1DB4B`, coral quilt |
| classroom (sunflower + teal) | sunflower dots `#F5D671` | deep teal wainscot `#159599`, violet skirting `#774BBD` | herringbone `#D9884A` / `#BA6330` | coral scallop `#FA7655` |
| hallway (aqua + tomato) | aqua dots `#58B9D1` | violet skirting `#6444BD`; centre lockers teal `#2EB2AE` / `#5ACCB1` | patchwork `#DBBD69` `#8460D6` `#51AAD6` `#DB8C58` | side lockers tomato `#EB7450` / lemon `#F0DE6C`, tomato scallop `#FF7354` |
| backyard | candy-pink quilted house `#ED80BA` | far trees `#25855D` | lawn `#6FCC4E`, hills `#8ED868` | honey fence `#E6AD57` |
| street (Patch Lane) | houses `#F084AB` `#73C0F0` `#AEE063` `#F5B66E` `#AD93F5` `#4ECCBB` `#F5D867` | roofs `#7A4FD0` `#178F86` `#E2603A` `#2C479E` `#BD871C` `#C24A86` | violet-slate road `#5D58A3`, lawns `#72CD52` | round topiary, arched doors |
| schoolExterior (Patch Academy) | aqua-teal walls `#4ECCBB` (wings `#46C2B5`) | brass-gold dome + trim `#D1A53F` | lawn `#6FCC4E` | coral name banner, cream picket fence `#FFF3D6` (light, so the cast's legs read) |
| skies | home afternoon `#216BCC` > `#3F95E0` > `#79C0F2`; world afternoon `#194FB2` > `#2D76CF` > `#5FA8E3` | | | white clouds, cloud shadow `#8AB5E6` |
| Patch Park | candy portals | violet felt plaza `#7A5AD1` (rim `#7252CC`) | green felt baseplate `#67C750` | candy blocks |
| game blocks (all world sets, blockify) | vivid toy candy `#ED85AF` `#59B5EB` `#F0DA6C` `#8ADB58` `#A481F0` (+ `#5CDBCC` `#F09D73`) | | | outlined, studs as buttons (stud lighten 0.1) |
| obby / lava | | violet stone pillars `#6557C2`, teal thimble island `#32A8A0` | hot lava `#DE4C23` / near `#BD2A13`, crust `#FFB13B` | lava sky glows pink to orange at the horizon |
| tycoon | candy stalls | coral plot rim | coral plot mat `#E37E5F` on green felt | |
| hatchArena | | lavender stage `#A27EE0` | green felt | candy eggs on spool pedestals |
| skyIsland | | violet stone underside | grass island `#62CC58`, dirt `#E8955A`, blue sea of clouds | |
| voidServer | deep indigo void `#170C4A` > `#3E2496` | violet floor `#4A36B8` (top `#5E5AD6`) | | cyan / violet cubes `#3FD0FF` `#8E6BFF` |
| night | sky `#120F52` > `#1F2A84` > `#3A3CB0` (world), `#0F1250` > `#1C2884` > `#3540AE` (home), tint `#2630A0` 0.3 | | | stitched-star constellations, crescent moon with a stitch seam |

## Shapes
- Rounder everything: corner radii about 1.5x the competitor's, arch-top openings, scalloped edges.
- Herringbone or patchwork-square floors instead of plank strips.
- Furniture silhouettes we own: a scalloped-back sofa, a round button ottoman, a quilt-covered bed with a patch
  headboard, a yarn-ball lamp, a spool side table, a sewing-box toy chest.

## Keep exactly as they are
- Set function names, options (`time`, `mess`, `damage`, `blockify`, `break`, `glitch`, `level`, `freeze`, `sky`, ...),
  returned `spots` and their positions, depth layers, performance, and the test files' structure.
- `blockify` still turns a set into the toy-block world, now in the vivid toy candy palette with button studs.
