const { contextBridge, ipcRenderer } = require("electron");

let next = 0;
const receivers = new Map();

ipcRenderer.on("kaf-visite:reponse", (_event, key, kind, value) => {
  const receive = receivers.get(key);
  if (receive) receive(kind, value);
});

contextBridge.exposeInMainWorld("KafVisiteTransport", {
  // Réponse immédiate pour que la dernière découverte survive à la fermeture.
  book(bits) {
    return ipcRenderer.sendSync("kaf-visite:carnet", bits);
  },
  open(route, receive) {
    const key = ++next;
    receivers.set(key, receive);
    ipcRenderer.send("kaf-visite:message", key, "open", route);
    return key;
  },
  send(key, message) {
    if (!receivers.has(key)) return false;
    ipcRenderer.send("kaf-visite:message", key, "send", message);
    return true;
  },
  close(key) {
    receivers.delete(key);
    ipcRenderer.send("kaf-visite:message", key, "close");
  },
});
