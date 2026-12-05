# Picture trial with Cloudflare's free tier (26 Nov 2026)

Pictures and gallery: `rpg tools\picture-trial\gallery.html`. Trial script:
`rpg tools\table-app\trials\picture-trial.ts`.

## What Cloudflare offers for free (from its pricing page, updated 18 Nov 2026)
- 10,000 "Neurons" per day, reset at 00:00 UTC (01:00 Vienna time in winter).
- On the free plan, going over the limit makes requests fail; it does not start charging.
  Charging only begins if the account is upgraded to the paid Workers plan.

| Model | Cost of one 1024×1024 picture | Pictures per day for free | Verdict |
|---|---|---|---|
| flux-2-klein-4b | about 104 Neurons (plus about 21 per reference picture) | about 70–95 | **Use this one** |
| flux-1-schnell | about 58 Neurons | about 170 | Refused a monster prompt; no reference pictures |
| flux-2-klein-9b | about 1,360 Neurons | 7 | Too expensive for the free tier |
| flux-2-dev | about 3,000 Neurons | 3 | Too expensive |
| leonardo phoenix / lucid-origin | about 2,300–2,700 Neurons | 3–4 | Too expensive |

## Measured (flux-2-klein-4b)
- 7–14 seconds per picture; a 1024×1024 map-style picture took 22 seconds.
- Nothing was refused: a bloody fight, a monster, a chained barbarian in a loincloth, a
  dungeon room and portraits all came through.
- flux-1-schnell refused the monster prompt ("Input prompt contains NSFW content").
- Reference pictures work: two portraits were passed in and the scene kept both faces.
- Cloudflare states "zero data retention" for this model.

## Findings that shape the build
1. **Hero names must stay out of the prompt.** With "Bear" in the text the man got bear
   ears, and with "Wolf" bystanders got wolf heads. Describing looks only, and saying
   "human" outright, fixed it. The paint tool must replace hero names with their stored
   descriptions before sending.
2. **Each hero needs a fixed written description of their looks and one reference portrait.**
   The character sheets have no description of looks; the ones used in the trial were made
   up by Claude and need the group's approval or replacement.
3. **A style line at the start keeps pictures looking like one book.** Used here: pulp
   sword-and-sorcery, 1970s paperback cover, oil painting, torchlight.
4. **Maps from the image model look good and are wrong:** rooms in the wrong places, labels
   garbled ("Pison Cel", "Gurrdroon", "Stars"). This confirms the design's decision to draw
   maps from data.
5. Style still drifts between pictures (painterly portrait, more cartoon-like group scene).

## Not tested
- What happens exactly when the daily allowance runs out (the wording of the error).
- More than two reference pictures at once; pictures of six heroes together.
- How reliable Cloudflare's free tier is on a busy evening.
