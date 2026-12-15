import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { afterEach, expect, test, vi } from "vitest";
import type { AccountLine, SignInInfo } from "../shared/protocol.ts";
import { ClaudeSignIn, claudeAuthStatus, claudeExe, signInUrl, type SpawnFn } from "../server/gm/claudeSignIn.ts";

const URL_OK = "https://claude.ai/oauth/authorize?code=true&client_id=9d1c250a&response_type=code&state=abc123";
const CODE = "AbC123_def-456#state.~x";

interface FakeChild extends EventEmitter {
  stdout: PassThrough;
  stderr: PassThrough;
  stdin: PassThrough;
  written: string;
  kill: ReturnType<typeof vi.fn>;
  args: string[];
  opts: any;
}

function fakeChild(args: string[], opts: any): FakeChild {
  const c = new EventEmitter() as FakeChild;
  c.stdout = new PassThrough();
  c.stderr = new PassThrough();
  c.stdin = new PassThrough();
  c.written = "";
  c.stdin.on("data", (d) => (c.written += d.toString("utf8")));
  c.kill = vi.fn(() => true);
  c.args = args;
  c.opts = opts;
  return c;
}

const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

function setup(over: { status?: AccountLine[]; exists?: boolean; timeoutMs?: number } = {}) {
  const children: FakeChild[] = [];
  const seen: SignInInfo[] = [];
  const statuses = [...(over.status ?? [{ state: "ok", detail: "Signed in on the Max plan." }])];
  const onSignedIn = vi.fn();
  const spawn: SpawnFn = ((_cmd: string, args: string[], opts: any) => {
    const c = fakeChild(args, opts);
    children.push(c);
    return c;
  }) as any;
  const signIn = new ClaudeSignIn({
    exe: "C:\\Table\\claude.exe",
    spawn,
    exists: () => over.exists ?? true,
    status: async () => (statuses.length > 1 ? statuses.shift()! : statuses[0]),
    onChange: (info) => void seen.push(structuredClone(info)),
    onSignedIn,
    timeoutMs: over.timeoutMs,
  });
  return { signIn, children, seen, onSignedIn };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("claudeExe is the SDK's own claude.exe inside the program", () => {
  expect(claudeExe("C:\\Program Files\\Lemuria Table")).toBe("C:\\Program Files\\Lemuria Table\\node_modules\\@anthropic-ai\\claude-agent-sdk-win32-x64\\claude.exe");
});

test("signInUrl accepts claude.ai authorize; rejects http, other hosts, claude.ai.evil.com", () => {
  const text = `Opening browser to sign in…\nIf the browser didn't open, visit:\n${URL_OK}\nPaste code here if prompted > `;
  expect(signInUrl(text)).toBe(URL_OK);
  expect(signInUrl("visit: http://claude.ai/oauth/authorize?code=true")).toBeNull();
  expect(signInUrl("visit: https://evil.com/oauth/authorize?code=true")).toBeNull();
  expect(signInUrl("visit: https://claude.ai.evil.com/oauth/authorize?code=true")).toBeNull();
  expect(signInUrl("visit: https://claude.ai@evil.com/oauth/authorize?code=true")).toBeNull();
  expect(signInUrl("visit: https://claude.ai:8443/oauth/authorize?code=true")).toBeNull();
  expect(signInUrl("visit: https://claude.ai/somewhere/else")).toBeNull();
  expect(signInUrl("nothing here")).toBeNull();
  // A bad one first does not hide a good one after it.
  expect(signInUrl(`https://claude.ai.evil.com/oauth/authorize then ${URL_OK}`)).toBe(URL_OK);
});

test("second start spawns once", async () => {
  const { signIn, children, seen } = setup();
  signIn.start();
  signIn.start();
  expect(children).toHaveLength(1);
  expect(children[0].args).toEqual(["auth", "login", "--claudeai"]);
  expect(children[0].opts).toMatchObject({ windowsHide: true, stdio: "pipe" });
  expect(signIn.info()).toEqual({ state: "signingIn", detail: "", url: null });
  children[0].stdout.write(`Opening browser to sign in…\nIf the browser didn't open, visit:\n${URL_OK}\nPaste code here if prompted > `);
  await flush();
  expect(signIn.info().url).toBe(URL_OK);
  expect(seen.at(-1)).toEqual({ state: "signingIn", detail: "", url: URL_OK });
});

test("exit 0 + status ok → ok, onSignedIn once", async () => {
  const { signIn, children, onSignedIn } = setup();
  signIn.start();
  children[0].emit("exit", 0);
  children[0].emit("close", 0);
  await flush();
  expect(signIn.info()).toEqual({ state: "ok", detail: "Signed in on the Max plan.", url: null });
  expect(onSignedIn).toHaveBeenCalledTimes(1);
});

test("exit 1 + status ok → ok", async () => {
  const { signIn, children, onSignedIn } = setup();
  signIn.start();
  children[0].emit("exit", 1);
  await flush();
  expect(signIn.info().state).toBe("ok");
  expect(onSignedIn).toHaveBeenCalledTimes(1);
});

test("exit 0 + status missing → failed", async () => {
  const { signIn, children, onSignedIn } = setup({ status: [{ state: "missing", detail: "Claude is not signed in on this PC, so the GM cannot play." }] });
  signIn.start();
  children[0].emit("exit", 0);
  await flush();
  expect(signIn.info()).toEqual({ state: "failed", detail: "Sign-in did not finish. Press Try again.", url: null });
  expect(onSignedIn).not.toHaveBeenCalled();
  // Try again starts a new one.
  signIn.start();
  expect(children).toHaveLength(2);
});

test("cancel kills, state missing, no onSignedIn", async () => {
  const { signIn, children, onSignedIn } = setup();
  signIn.start();
  signIn.cancel();
  expect(children[0].kill).toHaveBeenCalled();
  expect(signIn.info()).toEqual({ state: "missing", detail: "Sign-in stopped.", url: null });
  // The killed program ending afterwards changes nothing.
  children[0].emit("exit", null);
  await flush();
  expect(signIn.info().state).toBe("missing");
  expect(onSignedIn).not.toHaveBeenCalled();
});

test("10 min timeout kills → failed", async () => {
  vi.useFakeTimers();
  const { signIn, children, onSignedIn } = setup();
  signIn.start();
  vi.advanceTimersByTime(599_999);
  expect(children[0].kill).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(children[0].kill).toHaveBeenCalled();
  expect(signIn.info()).toEqual({ state: "failed", detail: "Signing in took too long, so it was stopped. Press Try again.", url: null });
  children[0].emit("exit", null);
  await flush();
  expect(signIn.info().state).toBe("failed");
  expect(onSignedIn).not.toHaveBeenCalled();
});

test("a finished sign-in clears its time limit", async () => {
  vi.useFakeTimers();
  const { signIn, children } = setup();
  signIn.start();
  children[0].emit("exit", 0);
  await flush();
  expect(signIn.info().state).toBe("ok");
  vi.advanceTimersByTime(700_000);
  expect(children[0].kill).not.toHaveBeenCalled();
  expect(signIn.info().state).toBe("ok");
});

test("valid code written with \\n; code with newline/space refused, nothing written", async () => {
  const { signIn, children } = setup();
  signIn.start();
  for (const bad of ["abc\ndef", "abc def", "", "x".repeat(501), "abc;rm", "a\tb", "abc\r\ndef"]) {
    signIn.sendCode(bad);
    expect(signIn.info().detail).toBe("That code does not look right. Copy it again from the Claude page.");
  }
  await flush();
  expect(children[0].written).toBe("");
  signIn.sendCode(`  ${CODE}  `);
  await flush();
  expect(children[0].written).toBe(`${CODE}\n`);
  expect(signIn.info()).toEqual({ state: "signingIn", detail: "", url: null });
});

test("a code sent when no sign-in runs is ignored", async () => {
  const { signIn, children } = setup();
  signIn.sendCode(CODE);
  expect(children).toHaveLength(0);
  expect(signIn.info().state).toBe("checking");
});

test("code never in onChange payloads or console", async () => {
  const logged: unknown[] = [];
  for (const name of ["log", "error", "warn", "info", "debug"] as const) {
    vi.spyOn(console, name).mockImplementation((...a: unknown[]) => void logged.push(a));
  }
  const { signIn, children, seen } = setup();
  signIn.start();
  signIn.sendCode(CODE);
  signIn.sendCode(`${CODE} bad`);
  children[0].emit("exit", 0);
  await flush();
  expect(JSON.stringify(seen)).not.toContain(CODE);
  expect(JSON.stringify(signIn.info())).not.toContain(CODE);
  expect(JSON.stringify(logged)).not.toContain(CODE);
});

test("env has no ANTHROPIC_API_KEY", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");
  try {
    const { signIn, children } = setup();
    signIn.start();
    expect(children[0].opts.env).toBeDefined();
    expect("ANTHROPIC_API_KEY" in children[0].opts.env).toBe(false);
    expect(process.env.ANTHROPIC_API_KEY).toBe("sk-ant-test");
  } finally {
    vi.unstubAllEnvs();
  }
});

test("missing exe → reinstall text", async () => {
  const { signIn, children } = setup({ exists: false });
  signIn.start();
  expect(children).toHaveLength(0);
  expect(signIn.info()).toEqual({ state: "failed", detail: "The Claude part of the Table is missing. Please install the Table again.", url: null });
});

test("a program that cannot be started fails without a crash", async () => {
  const { signIn, children } = setup({ status: [{ state: "missing", detail: "x" }] });
  signIn.start();
  children[0].emit("error", Object.assign(new Error("spawn"), { code: "ENOENT" }));
  await flush();
  expect(signIn.info()).toEqual({ state: "failed", detail: "The Claude part of the Table is missing. Please install the Table again.", url: null });
});

test("stop() kills", async () => {
  const { signIn, children, onSignedIn } = setup();
  signIn.start();
  signIn.stop();
  expect(children[0].kill).toHaveBeenCalled();
  children[0].emit("exit", null);
  await flush();
  expect(onSignedIn).not.toHaveBeenCalled();
  signIn.stop(); // nothing running: harmless
});

test("check asks the status and says so", async () => {
  const { signIn, seen, onSignedIn } = setup({ status: [{ state: "missing", detail: "Not signed in." }] });
  expect(signIn.info()).toEqual({ state: "checking", detail: "", url: null });
  await signIn.check();
  expect(seen[0].state).toBe("checking");
  expect(signIn.info()).toEqual({ state: "missing", detail: "Not signed in.", url: null });
  expect(onSignedIn).not.toHaveBeenCalled();
});

test("check that throws → unknown", async () => {
  const signIn = new ClaudeSignIn({
    exe: "C:\\x\\claude.exe",
    exists: () => true,
    status: async () => {
      throw new Error("boom");
    },
    onChange: () => {},
    onSignedIn: () => {},
  });
  await signIn.check();
  expect(signIn.info().state).toBe("unknown");
});

test("check after an earlier not-signed-in answer that is now ok → onSignedIn", async () => {
  // Someone signed in another way (a terminal) and pressed Check again: the models are fetched again.
  const { signIn, onSignedIn } = setup({ status: [{ state: "missing", detail: "no" }, { state: "ok", detail: "yes" }] });
  await signIn.check();
  await signIn.check();
  expect(signIn.info().state).toBe("ok");
  expect(onSignedIn).toHaveBeenCalledTimes(1);
  await signIn.check();
  expect(onSignedIn).toHaveBeenCalledTimes(1);
});

test("check does not disturb a sign-in under way", async () => {
  const { signIn, children } = setup();
  signIn.start();
  await signIn.check();
  expect(signIn.info().state).toBe("signingIn");
  expect(children[0].kill).not.toHaveBeenCalled();
});

test("claudeAuthStatus parses JSON; timeout rejects", async () => {
  let made: FakeChild | null = null;
  const spawn: SpawnFn = ((_cmd: string, args: string[], opts: any) => (made = fakeChild(args, opts))) as any;
  const pending = claudeAuthStatus("C:\\x\\claude.exe", spawn, 15_000);
  expect(made!.args).toEqual(["auth", "status", "--json"]);
  expect("ANTHROPIC_API_KEY" in made!.opts.env).toBe(false);
  made!.stdout.write('{"loggedIn":true,"authMethod":"claude.ai",');
  made!.stdout.write('"subscriptionType":"max"}\n');
  made!.stdout.end();
  made!.emit("close", 0);
  await expect(pending).resolves.toEqual({ loggedIn: true, authMethod: "claude.ai", subscriptionType: "max" });

  // Not signed in may end with code 1, but the answer is still read.
  const second = claudeAuthStatus("C:\\x\\claude.exe", spawn, 15_000);
  made!.stdout.end('{"loggedIn":false,"authMethod":"none"}');
  made!.emit("close", 1);
  await expect(second).resolves.toEqual({ loggedIn: false, authMethod: "none" });

  const garbled = claudeAuthStatus("C:\\x\\claude.exe", spawn, 15_000);
  made!.stdout.end("not json");
  made!.emit("close", 0);
  await expect(garbled).rejects.toThrow();

  vi.useFakeTimers();
  const slow = claudeAuthStatus("C:\\x\\claude.exe", spawn, 15_000);
  const child = made!;
  vi.advanceTimersByTime(15_000);
  await expect(slow).rejects.toThrow();
  expect(child.kill).toHaveBeenCalled();
});

test("claudeAuthStatus rejects when the program cannot be started", async () => {
  let made: FakeChild | null = null;
  const spawn: SpawnFn = ((_cmd: string, args: string[], opts: any) => (made = fakeChild(args, opts))) as any;
  const p = claudeAuthStatus("C:\\x\\claude.exe", spawn);
  made!.emit("error", new Error("ENOENT"));
  await expect(p).rejects.toThrow();
});

test("an address printed in two pieces is not kept cut", async () => {
  const { signIn, children } = setup();
  signIn.start();
  const cut = URL_OK.indexOf("client_id") + 4;
  children[0].stdout.write(`If the browser didn't open, visit:\n${URL_OK.slice(0, cut)}`);
  await flush();
  children[0].stdout.write(`${URL_OK.slice(cut)}\nPaste code here if prompted > `);
  await flush();
  expect(signIn.info().url).toBe(URL_OK);
});

test("a broken pipe does not crash the Table", async () => {
  const { signIn, children } = setup();
  signIn.start();
  expect(() => children[0].stdin.emit("error", new Error("EPIPE"))).not.toThrow();
  expect(() => children[0].stdout.emit("error", new Error("EPIPE"))).not.toThrow();
  let made: FakeChild | null = null;
  const spawn: SpawnFn = ((_cmd: string, args: string[], opts: any) => (made = fakeChild(args, opts))) as any;
  const p = claudeAuthStatus("C:\\x\\claude.exe", spawn);
  expect(() => made!.stdin.emit("error", new Error("EPIPE"))).not.toThrow();
  made!.stdout.end("{}");
  made!.emit("close", 0);
  await expect(p).resolves.toEqual({});
});

test("a check while a finished sign-in is being asked about does not announce it twice", async () => {
  const { signIn, children, onSignedIn } = setup({ status: [{ state: "missing", detail: "no" }, { state: "ok", detail: "yes" }] });
  await signIn.check();
  signIn.start();
  children[0].emit("exit", 0);
  await signIn.check();
  await flush();
  expect(signIn.info().state).toBe("ok");
  expect(onSignedIn).toHaveBeenCalledTimes(1);
});

test("the sign-in page the current claude.exe prints (claude.com/cai) is trusted too; look-alikes are not", () => {
  const real = "https://claude.com/cai/oauth/authorize?code=true&client_id=abc&state=xyz";
  expect(signInUrl(`Opening browser to sign in…\nIf the browser didn't open, visit:\n${real}\nPaste code here if prompted > `)).toBe(real);
  expect(signInUrl("https://claude.com/oauth/authorize?x=1")).toBeNull();
  expect(signInUrl("https://claude.com.evil.example/cai/oauth/authorize")).toBeNull();
  expect(signInUrl("http://claude.com/cai/oauth/authorize")).toBeNull();
});
