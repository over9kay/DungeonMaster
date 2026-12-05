// Turns build-resources\icon.svg into icon.png (512 px) using Electron itself, so no image tool is needed.
// Run: node_modules\electron\dist\electron.exe scripts\render-icon.cjs
const { app, BrowserWindow, nativeImage } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const dir = path.join(__dirname, "..", "build-resources");
app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, useContentSize: true, backgroundColor: "#00000000", transparent: true });
    await win.loadFile(path.join(dir, "icon.svg"));
    await new Promise((r) => setTimeout(r, 500));
    const shot = await win.webContents.capturePage();
    const sized = shot.resize({ width: 512, height: 512, quality: "best" });
    // The emblem is round: everything outside its rim becomes see-through (with a soft edge).
    const bitmap = Buffer.from(sized.toBitmap());
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 512; x++) {
        const d = Math.hypot(x + 0.5 - 256, y + 0.5 - 256);
        const alpha = d <= 251 ? 255 : d >= 253 ? 0 : Math.round(((253 - d) / 2) * 255);
        const i = (y * 512 + x) * 4;
        bitmap[i + 3] = Math.min(bitmap[i + 3], alpha);
        if (alpha === 0) bitmap[i] = bitmap[i + 1] = bitmap[i + 2] = 0;
      }
    }
    const png = nativeImage.createFromBitmap(bitmap, { width: 512, height: 512 });
    fs.writeFileSync(path.join(dir, "icon.png"), png.toPNG());
    console.log(`Wrote build-resources/icon.png (${shot.getSize().width}x${shot.getSize().height} captured)`);
  } catch (e) {
    console.error("Could not render the icon:", e);
    process.exitCode = 1;
  }
  app.quit();
});
