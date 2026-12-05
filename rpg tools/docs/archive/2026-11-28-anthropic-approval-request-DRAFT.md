# Draft: asking Anthropic to approve Claude sign-in in The Lemuria Table

*A draft for you to adapt and send yourself; nothing has been sent. Fill in the parts in [brackets]. Where to send
it: through Anthropic's support or contact pages (support.claude.com, or the contact form on anthropic.com). Ask
there for the team that handles Claude Agent SDK / third-party app questions. Keep a copy of their answer with this
file.*

---

**Subject:** Approval request: free hobby app using the Claude Agent SDK with users' own Claude sign-in

Hello,

I am [your name], and I've built a small free hobby app called **The Lemuria Table**. It lets a group of friends
play a tabletop role-playing game at one shared Windows PC, with Claude as the Game Master.

**How it uses Claude**
- It is built on the **Claude Agent SDK** and runs the bundled Claude Code program (`claude.exe`) on the player's
  own PC.
- The Game Master runs on **the Claude subscription sign-in of that PC**: the same sign-in Claude Code uses
  (`claude auth login`). The app never uses an API key, and it stops if one would be used.
- Each player signs in with **their own** Claude account and plan. Their plan's normal usage limits apply, and the
  app tells them plainly when a limit is reached.
- Nothing is resold or shared. There is no server of mine in between, and the app sends no data anywhere except to
  the services the player sets up.
- Claude's tools are restricted to the game's own folders. It has no web, shell or general file access.

**What I would like to do**
- Offer the app **free of charge** as a Windows installer to other hobby players, in a small way (friends and
  tabletop communities), so that they can play with their own Claude subscriptions.

**Why I'm asking**
- Your Agent SDK documentation says that third-party developers may not offer claude.ai login in their products
  "unless previously approved".
- I would like to do this properly, so I'm asking for that approval. If it can't be approved, I would be grateful to
  know which way you'd recommend for a free, non-commercial app like this.

**Details I can share**
- [link to the code, if you publish it]
- [screenshots]
- [roughly how many people you expect]

Thank you very much,
[your name]
[how to reach you]

---

*Notes for you, not for the message:*
- The quote and the rule come from the Agent SDK overview page (code.claude.com/docs/en/agent-sdk/overview, checked
  2026-11-28). Look at it again before sending, in case it has changed.
- Until there is an answer, the Table is fine on your own PCs. Hold back only from giving it to others.
