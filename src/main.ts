import { createWorld, applyState, interpolateRemotes, stepSelf } from "./game/world";
import { createInput } from "./game/input";
import { drawScene } from "./game/render";
import { loadOrCreateCosmetics } from "./game/cosmetics";
import { loadAssets } from "./game/assets";
import { connect } from "./net";
import { mountChatPanel } from "./ui/ChatPanel";

const app = document.getElementById("app")!;
const canvas = document.createElement("canvas");
app.appendChild(canvas);
const ctx = canvas.getContext("2d")!;
let vw = 0, vh = 0;
function resize() { vw = canvas.width = innerWidth; vh = canvas.height = innerHeight; }
addEventListener("resize", resize); resize();

const world = createWorld();
const input = createInput();
const cosmetics = loadOrCreateCosmetics(localStorage);
world.selfCosmetics = cosmetics;

let opening: { url: string; start: number } | null = null;
let connected = false;

const chatHandlers = { onChat: (msg: any) => {}, onHistory: (msgs: any[]) => {} };
const net = connect({
  onWelcome: (id, spawn) => { 
    world.selfId = id; 
    world.self.x = spawn.x; 
    world.self.y = spawn.y; 
    net.send({ t: "hello", cosmetics });
    connected = true; // Connection ready after welcome handshake
  },
  onState: (msg) => applyState(world, msg.players, msg.spots, msg.charge),
  onOpen: (url) => { opening = { url, start: performance.now() }; },
  onChat: (msg) => chatHandlers.onChat(msg),
  onHistory: (msgs) => chatHandlers.onHistory(msgs),
});

async function start() {
  const assets = await loadAssets();
  let last = performance.now();
  let lastSent = 0;
  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    stepSelf(world, input.state, dt);
    interpolateRemotes(world);
    if (connected && now - lastSent > 66) { // ~15 Hz, only send when connected
      lastSent = now;
      net.send({ t: "move", x: world.self.x, y: world.self.y, facing: world.self.facing, moving: world.self.moving });
    }
    drawScene(ctx, world, assets, vw, vh, now);
    if (opening) {
      const k = Math.min(1, (now - opening.start) / 900);
      ctx.fillStyle = `rgba(255,255,255,${k})`;
      ctx.fillRect(0, 0, vw, vh);
      if (k >= 1) location.href = opening.url;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start();

// Mount chat panel
const panel = mountChatPanel(app, net);
chatHandlers.onChat = panel.onChat;
chatHandlers.onHistory = panel.onHistory;
