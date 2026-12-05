# Other AI roleplaying tools, and how to build our own table app (researched 25 Nov 2026)

Marks: **[docs]** read in official documentation, **[listing]** seen only in a search result or
directory listing, **[unchecked]** not looked up.

## Part 1: Tools worth knowing

Most ready-made RPG add-ons for Claude are built for D&D 5e. Barbarians of Lemuria is a small
2d6 system, so a few small tools of our own (dice roller, campaign state) fit better than
adopting one of these.

### Add-ons for Claude (MCP servers, plugins, skills) [listing]
| Tool | What it does | Fits us? |
|---|---|---|
| dnd-mcp (wyatt727) | 5e dice, campaign state with checkpoints and rewind | Wrong rule system |
| MythxEngine (`@mythxengine/mcp-server`) | System-agnostic dice, clocks, combat, saved state | Possible, but very early (v0.1) |
| DMCP (shawnrushefsky) | System-agnostic GM state server | Possible |
| Corvran / Adventure Engine (rjroy) | Claude Code plugin with web UI and persistent world state | Closest existing thing to what we want; worth studying |
| game-facilitator skill (jwynia), agentic-rpg (Ironsworn), mimir-dm | GM helper skills | Ideas only |

### Ready-made AI game master apps
| Tool | What it does | Fits us? |
|---|---|---|
| Tavern (t11z) | Self-hosted, Claude as GM, D&D 5e | Wrong system [listing] |
| Ink & Bone | Local-first, 14 systems | Does not use our skill [listing] |
| SillyTavern / KoboldCpp | Chat front-end and local-model backend | A separate world; does not plug into Claude Code [listing] |
| Friends & Fables, RPGGO, AI Dungeon | Commercial platforms | Closed, no integration |

### Virtual tabletops
| Tool | Notes |
|---|---|
| Foundry VTT + Foundry MCP (adambdooley) | Lets Claude drive Foundry; listings say 5e / PF2e only [listing] |
| Owlbear Rodeo | Simple shared map; has an extension kit, our app could be embedded in it [listing] |
| Roll20 | [unchecked] |

### Music and sound
| Tool | Notes |
|---|---|
| Kenku FM | Free local music/soundboard player with a remote control our app could call. Best fit. [listing] |
| Syrinscape Online | Paid soundscapes, controllable by link + token, no stable official API [listing] |
| ElevenLabs Sound Effects | Text-to-sound API: the GM could create a door creak or a monster roar on demand [listing] |
| Suno (AI music) | Reportedly no official public API [unverified] |
| Tabletop Audio | Free ambience tracks [unchecked] |

### Session recaps and campaign wikis
| Tool | Notes |
|---|---|
| Recap Raven, Loracle | Discord session recorders [listing] |
| rpg-session-processor | Open-source recap tool [listing] |
| Kanka | Campaign wiki with an API and a community Claude connector [listing] |
| World Anvil | Has an API, docs last updated 2023 [listing] |
| Obsidian | Plain Markdown files, so Claude can read and write a vault directly, no plugin needed |

Our GM skill already keeps a campaign record as Markdown in `campaign/`, which covers the
wiki need for now.

## Part 2: How to build our own table app

### Two ways to get a custom window

**1. A "mod" inside the Claude desktop app** [docs]
Claude Code plugins can add a side pane with buttons, text fields and tabs next to the chat.
- Good: no separate program, stays inside the app we already use.
- Limits: on Desktop the pane shows only vector drawings and text, not generated pictures.
  One chat, one user. No microphone or speaker control.
- Verdict: fine for a small GM dashboard (character sheets, dice), not for what we asked.

**2. A standalone local web app driven by the Claude Agent SDK** [docs]
A small program on this PC that opens in the browser and talks to the same engine Claude Code uses.
- Our GM skill in `~/.claude/skills` loads automatically.
- Replies stream in word by word, like in the desktop app.
- We can give the GM its own tools (roll dice, generate image, draw map, update character sheet).
- Sessions can be resumed, so a campaign evening can continue where it stopped.
- A tool can hand a generated picture back to Claude (so the GM sees its own map) and our
  program shows the same picture in the chat window.
- Needs Node.js (not yet installed on this PC) or Python (3.14 is installed). The TypeScript
  version of the SDK is the more complete one.

### Paying for the GM: subscription or API key
- The SDK can run on the existing Claude login on this PC; usage then counts against the
  subscription limits. [docs]
- Anthropic's terms say plan limits assume ordinary individual use, and that developers may
  not offer claude.ai login in products for others. A private app on your own PC for your own
  table is not explicitly addressed. It is a grey area, not a clear yes. [docs + our reading]
- The clean alternative is an API key from console.anthropic.com, billed per use.

## Sources
- https://code.claude.com/docs/en/agent-sdk/quickstart
- https://code.claude.com/docs/en/agent-sdk/streaming-output
- https://code.claude.com/docs/en/agent-sdk/skills
- https://code.claude.com/docs/en/agent-sdk/custom-tools
- https://code.claude.com/docs/en/agent-sdk/sessions
- https://code.claude.com/docs/en/authentication
- https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-plan
- https://code.claude.com/docs/en/legal-and-compliance
- https://code.claude.com/docs/en/plugins/mods/overview
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- https://www.claudepluginhub.com/marketplaces/rjroy-adventure-engine-corvran
- https://socket.dev/npm/package/@mythxengine/mcp-server
- https://lobehub.com/en/mcp/shawnrushefsky-dmcp
- https://github.com/karimn/agentic-rpg
- https://t11z.github.io/tavern
- https://github.com/digitalghost404/inkandbone
- https://github.com/sillytavern/SillyTavern
- https://glama.ai/mcp/servers/adambdooley/foundry-vtt-mcp
- https://docs.owlbear.rodeo
- https://github.com/owlbear-rodeo/kenku-fm
- https://elevenlabs.io/docs/capabilities/sound-effects
- https://github.com/megazear7/rpg-session-processor
- https://app.kanka.io/api-docs/1.0/overview
