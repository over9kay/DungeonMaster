import fs from "node:fs";

/**
 * The end of the Table's log, for the "Copy log" button: at most maxBytes, starting at a whole
 * line, so whoever helps reads the latest lines and never half a line (or half a letter like "ä").
 * Null when there is no log file. Never throws: it runs while the Table is answering a click.
 */
export function readLogTail(file: string, maxBytes = 200_000): string | null {
  let fd: number;
  try {
    fd = fs.openSync(file, "r");
  } catch {
    return null;
  }
  try {
    const size = fs.fstatSync(fd).size;
    const start = Math.max(0, size - maxBytes);
    const buf = Buffer.alloc(size - start);
    let read = 0;
    while (read < buf.length) {
      const n = fs.readSync(fd, buf, read, buf.length - read, start + read);
      if (n === 0) break;
      read += n;
    }
    let tail = buf.subarray(0, read);
    // Cut into the middle of the file: begin after the first line break. A tail without any is
    // all one half line, so nothing of it is given.
    if (start > 0) {
      const nl = tail.indexOf(0x0a);
      tail = nl < 0 ? tail.subarray(tail.length) : tail.subarray(nl + 1);
    }
    return tail.toString("utf8");
  } catch {
    return null;
  } finally {
    try {
      fs.closeSync(fd);
    } catch {
      // nothing more to do
    }
  }
}

/**
 * What "Copy log" does and the sentence the Table says afterwards. In the window copyText puts
 * the log on the clipboard; in the browser there is none, and the black window is the log.
 */
export function copyLog(file: string, copyText: ((text: string) => void) | undefined): string {
  if (!copyText) return "In the browser, the Table's log is what the black window shows.";
  const log = readLogTail(file);
  if (log === null) return "There is no log yet.";
  try {
    copyText(log);
  } catch (e) {
    console.error("Could not copy the log:", e);
    return "The log could not be copied. Please try again.";
  }
  return "The Table's log is copied. Paste it into an e-mail or message to whoever helps you.";
}
