const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("localSurvey", {
  store: (data) => ipcRenderer.invoke("store", data),
  restore: () => ipcRenderer.invoke("restore"),
});
