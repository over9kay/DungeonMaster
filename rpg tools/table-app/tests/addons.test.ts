import { expect, test } from "vitest";
import { locateAddon } from "../server/addons/locate.ts";

const PROGRAM = "C:\\Table";
const ADDONS = "C:\\Users\\Kay\\AppData\\Local\\Lemuria Table\\addons";
const has = (...files: string[]) => (p: string) => files.includes(p);

test("an add-on installed from the window is used first", () => {
  const exists = has(`${ADDONS}\\speech\\installed.json`, `${ADDONS}\\speech\\venv\\Scripts\\python.exe`, `${PROGRAM}\\speech\\.venv\\Scripts\\python.exe`);
  expect(locateAddon("speech", { addons: ADDONS, program: PROGRAM, exists })).toEqual({
    python: `${ADDONS}\\speech\\venv\\Scripts\\python.exe`,
    codeDir: `${PROGRAM}\\speech`,
    voicesDir: `${ADDONS}\\speech\\voices`,
    modelsDir: `${ADDONS}\\speech\\models`,
    where: "addon",
  });
});

test("an unfinished install (no marker) is not used; the hand-made one in the program folder is", () => {
  const exists = has(`${ADDONS}\\speech\\venv\\Scripts\\python.exe`, `${PROGRAM}\\speech\\.venv\\Scripts\\python.exe`);
  expect(locateAddon("speech", { addons: ADDONS, program: PROGRAM, exists })).toEqual({
    python: `${PROGRAM}\\speech\\.venv\\Scripts\\python.exe`,
    codeDir: `${PROGRAM}\\speech`,
    voicesDir: `${PROGRAM}\\speech\\voices`,
    where: "program",
  });
});

test("pictures have their code in pictures-local and no voices", () => {
  const exists = has(`${ADDONS}\\pictures\\installed.json`, `${ADDONS}\\pictures\\venv\\Scripts\\python.exe`);
  expect(locateAddon("pictures", { addons: ADDONS, program: PROGRAM, exists })).toEqual({
    python: `${ADDONS}\\pictures\\venv\\Scripts\\python.exe`,
    codeDir: `${PROGRAM}\\pictures-local`,
    modelsDir: `${ADDONS}\\pictures\\models`,
    where: "addon",
  });
  expect(locateAddon("pictures", { addons: ADDONS, program: PROGRAM, exists: has(`${PROGRAM}\\pictures-local\\.venv\\Scripts\\python.exe`) })?.where).toBe("program");
});

test("nothing installed: null", () => {
  expect(locateAddon("speech", { addons: ADDONS, program: PROGRAM, exists: has() })).toBeNull();
});
