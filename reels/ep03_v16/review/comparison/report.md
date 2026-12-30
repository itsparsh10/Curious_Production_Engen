# EP03 against the 8 competitor Shorts (every frame, OpenCV, 270x480 medians)

Competitor: 13,497 frames. Ours: 1,727 frames (final render). "Before" was measured on one still per shot.

| Measure | competitor | ours now | verdict |
|---|---|---|---|
| dead-flat pixels | 0.47 | 0.40 | matched |
| soft shading | 0.14 | 0.23 | matched (we shade more than they do) |
| diagonal edges, lower frame | 0.25 | 0.25 | matched |
| saturation / brightness | 111 / 183 | 112 / 186 | matched |
| contrast (grey std) | 54 | 47 | BEHIND |
| dark pixels (V < 110) | 14 % | 7.5 % | BEHIND |
| picture change per frame, cuts excluded | 7.4 | 4.7 | BEHIND |

Still shot by shot (before -> now): flat .60 -> .52, soft .09 -> .17, lower diagonals .14 -> .23.

Not repainted: the game arena and the backyard (built-in sets). They only got the edge grade.
Picture: before_after.jpg
