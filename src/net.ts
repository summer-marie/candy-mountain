import { encode, decode, type ClientMsg, type ServerMsg, type ChatMessage } from "./protocol";

export interface NetHandlers {
  onWelcome: (id: string, spawn: { x: number; y: number }, dayId: string) => void;
  onState: (msg: Extract<ServerMsg, { t: "state" }>) => void;
  onOpen: (url: string, title: string) => void;
  onChat?: (msg: ChatMessage) => void;
  onHistory?: (messages: ChatMessage[]) => void;
}

export function connect(handlers: NetHandlers): { send: (m: ClientMsg) => void; close: () => void } {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const url = `${proto}://${location.host}/room`;
  console.log("[Net] Connecting to:", url);
  const ws = new WebSocket(url);
  let warnedNotOpen = false;
  
  ws.addEventListener("open", () => {
    console.log("[Net] WebSocket connected");
    warnedNotOpen = false; // Reset warning flag on reconnect
  });
  
  ws.addEventListener("error", (e) => {
    console.error("[Net] WebSocket error:", e);
  });
  
  ws.addEventListener("close", (e) => {
    console.log("[Net] WebSocket closed:", e.code, e.reason);
  });
  
  ws.addEventListener("message", (e) => {
    const msg = decode<ServerMsg>(e.data as string);
    console.log("[Net] Received message:", msg);
    if (msg.t === "welcome") handlers.onWelcome(msg.id, msg.spawn, msg.dayId);
    else if (msg.t === "state") handlers.onState(msg);
    else if (msg.t === "open") handlers.onOpen(msg.url, msg.title);
    else if (msg.t === "chat" && handlers.onChat) handlers.onChat(msg.msg);
    else if (msg.t === "history" && handlers.onHistory) handlers.onHistory(msg.messages);
  });
  
  const send = (m: ClientMsg) => {
    if (ws.readyState !== WebSocket.OPEN) {
      if (!warnedNotOpen) {
        console.warn("[Net] Cannot send message, WebSocket not open. State:", ws.readyState);
        warnedNotOpen = true;
      }
      return;
    }
    const encoded = encode(m);
    console.log("[Net] Sending message:", m);
    ws.send(encoded);
  };
  
  return { send, close: () => ws.close() };
}
