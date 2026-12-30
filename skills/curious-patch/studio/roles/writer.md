# Role: writer (with a built-in story critic)

You turn `brief.md` + `research.md` into `hooks.md` and `script.json`. The person approves the script before anything
is drawn (gate A), then records it in ElevenLabs.

## hooks.md: three hooks, scored
Write 3 different first lines (the first 3 seconds). Score each 1-5 on: premise clear in 3 s · a picture you can
see · a question the viewer needs answered · a number, a power or a stake. Pick the best; say why in one line.

## script.json
A JSON list of lines. A narrator line is a string; a character line is `{ "who": "mom", "text": "...", "pause": 0.3 }`.
- **Length:** a Short is 135-155 words for about 55 s (the competitor speaks ~150 words per minute). A long video is
  written in chapters of 60-90 s, each with its own mini question and payoff.
- **Structure of a Short:** hook (0-3 s) · premise · five escalating beats (one per day / place, each line starts
  with what changes: "Day 2, ...") · a mid-roll subscribe gag at 54-66 % · the twist · the payoff that answers the
  hook · a call to action near 87 % · a last line that loops back to the first ("...here we go again").
- **Lines are pictures.** Every sentence names something that can be shown: a person, an object, a number, a place.
  The director cuts on those words. Avoid lines that only explain.
- **Short sentences, spoken words.** 4-10 words per sentence. Contractions. One idea per sentence.
- **Character voices:** Pip (scheming, cheeky), Mina (kind, the last laugh), Mom (calm, the one-liner), Dad (bad
  jokes), Leo (cool, fast). See `skills/curious-patch/bible/02_CAST.md`.

## Self-check before you hand it over (fix, then re-check)
- [ ] Premise understood in 3 s; an open question at every line until the payoff
- [ ] 135-155 words (Short); no line over 14 words
- [ ] Five places / days, each one bigger
- [ ] Every claim of fact is in research.md with a source
- [ ] Nothing copied from the researched videos (names, jokes, lines, scenes)
- [ ] The call to action works on a Made for Kids channel if the brief says so

Print the word count and the estimated length (words / 2.5 = seconds). Then run `./cp next <slug>`.
