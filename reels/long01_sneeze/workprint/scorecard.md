# V16 scorecard: long01_workprint  (7/11 pass)

| # | Assessment | Result | Measured | Target | Fix |
|---|---|---|---|---|---|
| 1 | Camera angle (flat) | PASS | 0 tilted frames, 0 tilted cards | 0 / 0 |  |
| 2 | Camera motion | FAIL | push 78 %, settle 0 %, shake 4 % | push 50-78, settle <= 15, shake <= 12 | set camera.push 0 on more holds / reactions, drop extra shakes (impacts only) |
| 3 | Overlap (OpenCV) | PASS | 0 FAIL, 7 touching | 0 FAIL, touching <= 15 % |  |
| 4 | Faces clear | FAIL | 3 faces hidden or cut | 0 | shot 71: caption covers 9 % of mina's face; shot 113: caption covers 10 % of mina's face; shot 115: caption covers 10 % of mina's face |
| 5 | Text + graphics | FAIL | 1 text FAIL, graphics 64 %, vfx 35 % | 0, >= 50 %, >= 20 % | add a graphic / light vfx to bare cards; move text off UI |
| 6 | Depth (front piece) | PASS | 100 % of 4 room shots | >= 45 % |  |
| 7 | Colour | PASS | sat 118, bright 187, loud 24% | sat 98-126, bright 172-214, loud 10-32 %, no clash |  |
| 8 | Background detail | FAIL | edge 0.093; thin rooms none; flat walls none | edge .04-.09 (whole frame), 3+ wall objects + furniture, pattern or band | add back-wall objects and a mid furniture piece; give the wall a pattern or a band |
| 9 | Editing rhythm | PASS | median 1.44 s, 0 over 3 s, 8 cuts in 10 s, 21 % under 1 s | 1.0-2.2 s, <= 25 %, >= 6, >= 10 % (16:9) |  |
| 10 | Variety | PASS | 13 templates, 1 runs of 3, top place s18_door 17 %, 0 alike neighbours | >= 12, <= 12 %, <= 40 %, <= 1 % (16:9) |  |
| 11 | Light and depth | PASS | flat 0.47, soft 0.11, lower diagonals 0.38 | flat <= 0.6, soft >= 0.099, diagonals >= 0.25 |  |
