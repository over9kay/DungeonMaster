# Pictures and maps for the AI game master (researched 25 Nov 2026)

Claude cannot paint pictures itself; it can only draw with shapes (which is what we saw in
session 1). To get real illustrations the GM needs a tool that calls an image model. This PC
has an RTX 3070 with 8 GB of video memory, which matters for the local option.

## Hosted image services
Prices for one roughly 1-megapixel image; "session" means 20 images.

| Model | Per image | Session | Keeps a character consistent (reference images) | Content control |
|---|---|---|---|---|
| FLUX 3 Image Klein (Black Forest Labs) | $0.009 | $0.18 | Yes, free | Adjustable strictness 0-4 |
| FLUX 3 Image (Black Forest Labs) | $0.048 | $0.96 | Yes, up to 10, free | same |
| Nano Banana 2.1 (Google) | $0.034 | $0.67 | Yes | Filters can be lowered, hard filters remain |
| Nano Banana Pro (Google) | $0.134 | $2.68 | Yes | same |
| gpt-image-2 medium / high (OpenAI) | $0.053 / $0.211 | $1.06 / $4.22 | Yes | "low" moderation, cannot be turned off |
| Recraft V4 / V4 Pro | $0.04 / $0.25 | $0.80 / $5 | Styles | not checked |
| Ideogram 3.0 | $0.03-0.20 | $0.60-4 | Character reference (costs extra) | not checked |
| Stability SD3.5 Large / Ultra | $0.065 / $0.08 | $1.30-1.60 | not checked | not checked |

- Quality: OpenAI's newest gpt-image model currently tops the public leaderboards, ahead of
  Google's Nano Banana 2.1. No ranking found for FLUX 3.
- OpenAI says complex prompts can take up to 2 minutes, and lists recurring characters and
  exact layouts as weaknesses.
- Google's official price page shows no free tier for image models (blogs claim otherwise).
- Free hosted option: Cloudflare Workers AI, roughly 90+ small FLUX images per day at no cost.

## Local generation (free, private, no content filter)
- ComfyUI is the tool to use; it can be driven by a program and has Claude connectors.
- Models that fit 8 GB: FLUX 3 Image Klein (compressed build), FLUX.2 klein 4B, or SDXL.
- Expect it to be slower than hosted and to need some setup (several GB of downloads).
  Speed on a 3070 was not measured.

## Ready-made connectors for Claude
| Connector | What it drives |
|---|---|
| shinpr/mcp-image | Gemini, GPT Image and Seedream; saves pictures to a folder our app can show |
| Comfy-Org/comfy-mcp | A local ComfyUI (official, updated Nov 2026) |
| artokun/comfyui-mcp | Local ComfyUI as a Claude Code plugin, Windows supported |
| fal (hosted) | Many models through one account |
| Replicate (hosted) | Many models through one account |

For our own app a small custom "paint this" tool that calls one image service directly is
simpler than any of these.

## Maps are a different problem
- Image models paint attractive map *art* but do not reliably keep rooms, walls, doors and
  grid squares where the story says they are. A map that contradicts the GM is worse than none.
- Dedicated map makers (Dungeon Alchemist, Inkarnate, Dungeondraft, Watabou, Azgaar) are
  click-by-hand programs with no real way for the GM to drive them.
- Recommended approach, in two layers:
  1. The GM writes the map as data (rooms, corridors, doors, labels, where each hero stands)
     and our app draws it exactly, with proper textures and tokens. Always correct, instant,
     free, and the tokens can move as the fight goes on.
  2. Optional: an image model repaints that drawing in a hand-drawn or painted style.
     Whether the repaint keeps the layout intact is untested; needs a trial.
- Region and city maps (no grid needed) can go straight to the image model.

## Three realistic setups
- **Cheapest:** FLUX 3 Image Klein via Black Forest Labs, about $0.18 per session.
  Cloudflare's free tier is the $0 alternative.
- **Best quality:** OpenAI's newest gpt-image model for showpiece scenes ($1-4 per session),
  FLUX 3 Image for recurring heroes because its reference images are free.
- **Fully local:** ComfyUI with FLUX 3 Klein or SDXL, $0, no filter, more setup, slower.

## Not verified
- How each hosted service reacts to pulp violence and barely dressed barbarians. Only the
  settings are known. A five-prompt test is needed before committing to one.
- Recraft, Ideogram and Stability prices come from secondary sources.
- Generation speed on this PC; hosted speed apart from OpenAI's own figure.
- That FLUX 3 Klein has open weights and an 8 GB build comes from blogs only.

## Sources
- https://developers.openai.com/api/docs/pricing
- https://developers.openai.com/api/docs/guides/image-generation
- https://aistudio.google.com/docs/pricing
- https://bfl.ai/pricing
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://www.recraft.ai/docs/api-reference/pricing.md
- https://arena.ai/leaderboard/text-to-image
- https://artificialanalysis.ai/image/leaderboard/text-to-image
- https://github.com/shinpr/mcp-image
- https://github.com/Comfy-Org/comfy-mcp
- https://github.com/artokun/comfyui-mcp
- https://fal.ai/docs/model-apis/mcp
- https://replicate.com/docs/reference/mcp
- https://docs.comfy.org/tutorials/flux/flux-2-klein
- https://alphasignal.ai/news/black-forest-labs-flux-3-klein-runs-image-generation-on-8gb-gpus
- https://civitai.com/models/799901
- https://foundryvtt.com/packages/ai-battle-map-maker
- https://github.com/Azgaar/Fantasy-Map-Generator
- https://github.com/ondras/rot.js
