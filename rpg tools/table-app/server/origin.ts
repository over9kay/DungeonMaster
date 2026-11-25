const LOCAL_NAMES = ["localhost", "127.0.0.1"];

/** True only for the table's own page. Stops other websites from talking to the GM through this PC. */
export function isLocalOrigin(origin: string | undefined, port: number): boolean {
  if (!origin) return false;
  return LOCAL_NAMES.some((name) => origin === `http://${name}:${port}`);
}

/** True only for requests addressed to this PC by a local name (guards against DNS rebinding). */
export function isLocalHost(host: string | undefined, port: number): boolean {
  if (!host) return false;
  return LOCAL_NAMES.some((name) => host === `${name}:${port}`);
}
