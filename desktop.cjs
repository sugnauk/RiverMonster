const { app, BrowserWindow, protocol, ipcMain } = require("electron");
const fs = require("node:fs"),
  path = require("node:path");
protocol.registerSchemesAsPrivileged([
  { scheme: "soundings", privileges: { standard: true, secure: true } },
]);
const isLocal = (url) =>
  url === "soundings://local/" || url === "soundings://local/?gl2=1";
app.whenReady().then(() => {
  protocol.handle("soundings", (req) =>
    isLocal(req.url)
      ? new Response(fs.readFileSync(path.join(__dirname, "dist/index.html")), {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Content-Security-Policy":
              "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:",
          },
        })
      : new Response(null, { status: 404 }),
  );
  ipcMain.handle("store", (event, data) => {
    if (
      !isLocal(event.senderFrame.url) ||
      typeof data !== "string" ||
      data.length > 4500000 ||
      JSON.parse(data).version !== 2
    )
      throw Error("Invalid save");
    const file = path.join(app.getPath("userData"), "survey.json");
    fs.writeFileSync(file + ".tmp", data);
    fs.renameSync(file + ".tmp", file);
  });
  ipcMain.handle("restore", (event) => {
    if (isLocal(event.senderFrame.url)) {
      try {
        return fs.readFileSync(
          path.join(app.getPath("userData"), "survey.json"),
          "utf8",
        );
      } catch {
        return null;
      }
    }
  });
  const w = new BrowserWindow({
    width: 1440,
    height: 900,
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs"),
    },
  });
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("will-navigate", (event, url) => {
    if (!isLocal(url)) event.preventDefault();
  });
  w.loadURL("soundings://local/");
});
app.on("window-all-closed", () => app.quit());
