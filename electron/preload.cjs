// VaniForge preload bridge - exposes read-only platform info to the web app.
const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("vaniforgeDesktop", {
  platform: process.platform,
  versions: {
    electron: process.versions.electron || "",
    chrome: process.versions.chrome || "",
    node: process.versions.node || ""
  }
});
