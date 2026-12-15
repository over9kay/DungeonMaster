<!-- Moved from table-app/trials/FINDINGS.md on 2026-11-29, when the throwaway trial scripts were removed. Still the reference for the Agent SDK message shapes that server/gm/gm.ts handles. The skill handling below is history: since 2026-12-06 the GM runs with `skills: []` and gets the core and the game's pack as text (DEVELOPING.md, "Where the GM's instructions come from"). -->

# Engine trial findings (25 Nov 2026)

SDK `@anthropic-ai/claude-agent-sdk` 0.3.332, Node 26.13.1, `"type": "module"`.

## Result: PASS
- (a) No login error. `init.apiKeySource` is `"none"` (subscription login), model `claude-fable-5-2`.
- (b) `init.skills` lists `barbarians-of-lemuria-dungeon-master` (and a second copy `anthropic-skills:barbarians-of-lemuria-dungeon-master`).
- (c) Task Roll answer correct (2d6 + attribute + career vs 9).
- (d) Text arrives as deltas.
- (e) `resume: <session id>` remembers the first call.

## Options that worked (names confirmed in sdk.d.ts)
`cwd`, `settingSources`, `includePartialMessages`, `allowedTools`, `resume`, `model`, `abortController`,
`canUseTool(toolName, input, {signal,...}) => {behavior:'allow'} | {behavior:'deny', message}`,
`mcpServers: Record<string, McpServerConfig>`, `systemPrompt: {type:'preset', preset:'claude_code', append}`,
`skills: string[] | 'all'` (filters which skills the model sees), `tools: string[]` (restricts built-in tools),
`settings: { disableAllHooks: true }`, `tool(name, description, zodShape, handler)`, `createSdkMcpServer({name, tools})`.

## Message shapes
- Session id: every message carries `session_id`; first seen on `system` messages.
- Init: `{type:'system', subtype:'init', session_id, skills: string[], tools: string[], apiKeySource, model}`.
- Text delta: `{type:'stream_event', event:{type:'content_block_delta', index, delta:{type:'text_delta', text}}}`.
  Other delta types to ignore: `thinking_delta`, `signature_delta`, `input_json_delta`.
- Assistant message: `{type:'assistant', message:{id, content:[block]}}`. When streaming, each assistant
  message typically carries ONE content block (`thinking` | `tool_use` | `text`), so one API reply
  arrives as several assistant messages sharing `message.id`.
- Tool results come back as `{type:'user', message:{content:[{type:'tool_result',...}]}}` — never forward.
- Other system subtypes to ignore: `hook_started`, `hook_response`, `commands_changed`, `status`,
  `thinking_tokens`, `post_turn_summary`.
- Rate limits: `{type:'rate_limit_event', rate_limit_info:{status:'allowed'|..., resetsAt, rateLimitType}}`.
- Success: `{type:'result', subtype:'success', is_error:false, stop_reason:'end_turn', result: string}`.
- Error (bad model): a `{type:'result', subtype:'success', is_error:true, terminal_reason:'api_error'}` message,
  and then the iterator THROWS `Error: Claude Code returned an error result: <message>`.
  So errors must be handled both as a result with `is_error` and as a thrown error.

## Observations that change the build
- With user settings loaded, every plugin and ~95 skills are in the GM's context (~100k tokens of
  cache writes on the first turn). Restrict with `skills: ['barbarians-of-lemuria-dungeon-master']`
  and `tools: [...]`, and turn hooks off with `settings: { disableAllHooks: true }`, so other plugins
  (e.g. superpowers' session-start hook) cannot steer the GM.
