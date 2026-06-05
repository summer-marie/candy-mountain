import type { ClientMsg, ChatMessage } from "../protocol";

/*
 * Dark deep-space theme tokens:
 * - Panel background: rgba(8, 10, 28, 0.88) + backdrop-filter: blur(0.75rem)
 * - Border: rgba(100, 120, 200, 0.25)
 * - Trigger button: rgba(12, 15, 35, 0.95) with glow
 * - Text: rgba(220, 225, 245, 0.95) body, rgba(180, 200, 255, 1) accent
 * - Input bg: rgba(15, 18, 40, 0.6)
 * - Panel size: min(25rem, 90vw) × min(32.5rem, 70vh)
 */

export function mountChatPanel(
  container: HTMLElement,
  net: { send: (m: ClientMsg) => void }
): { onChat: (msg: ChatMessage) => void; onHistory: (messages: ChatMessage[]) => void } {
  // State
  let isOpen = false;
  let unreadCount = 0;
  const messages: ChatMessage[] = [];

  // Create DOM structure
  const wrapper = document.createElement("div");
  wrapper.style.cssText = `
    position: absolute;
    bottom: 1rem;
    right: 1rem;
    z-index: 1000;
    pointer-events: none;
    overflow: hidden;
  `;

  // Trigger button
  const triggerBtn = document.createElement("button");
  triggerBtn.textContent = "💬";
  triggerBtn.style.cssText = `
    position: relative;
    width: 3rem;
    height: 3rem;
    border-radius: 50%;
    border: 0.125rem solid rgba(100, 120, 200, 0.5);
    background: rgba(12, 15, 35, 0.95);
    cursor: pointer;
    font-size: 1.5rem;
    box-shadow: 0 0 0.75rem rgba(100, 120, 200, 0.3), 0 0.25rem 0.5rem rgba(0, 0, 0, 0.4);
    pointer-events: auto;
    transition: box-shadow 0.2s ease, border-color 0.2s ease;
  `;

  // Unread badge
  const badge = document.createElement("span");
  badge.style.cssText = `
    position: absolute;
    top: -0.25rem;
    right: -0.25rem;
    background: rgba(220, 60, 80, 0.95);
    color: white;
    border-radius: 1rem;
    padding: 0.125rem 0.375rem;
    font-size: 0.75rem;
    font-weight: bold;
    display: none;
    box-shadow: 0 0 0.5rem rgba(220, 60, 80, 0.6);
  `;
  triggerBtn.appendChild(badge);

  // Panel
  const panel = document.createElement("div");
  panel.style.cssText = `
    position: absolute;
    bottom: 0;
    right: 0;
    width: min(25rem, 90vw);
    height: min(32.5rem, 70vh);
    background: rgba(8, 10, 28, 0.88);
    backdrop-filter: blur(0.75rem);
    border: 0.125rem solid rgba(100, 120, 200, 0.25);
    border-bottom: none;
    border-right: none;
    border-radius: 0.5rem 0 0 0;
    box-shadow: -0.25rem 0 1rem rgba(0, 0, 0, 0.5);
    display: flex;
    flex-direction: column;
    transform: translateX(100%);
    transition: transform 0.25s ease-out;
    pointer-events: none;
  `;

  // Panel header
  const header = document.createElement("div");
  header.style.cssText = `
    padding: 0.75rem;
    border-bottom: 0.0625rem solid rgba(100, 120, 200, 0.2);
    font-weight: bold;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: rgba(5, 7, 20, 0.5);
    color: rgba(180, 200, 255, 1);
    font-size: 0.875rem;
  `;
  header.textContent = "Chat";

  const closeBtn = document.createElement("button");
  closeBtn.textContent = "×";
  closeBtn.style.cssText = `
    border: none;
    background: none;
    font-size: 1.5rem;
    cursor: pointer;
    padding: 0;
    width: 1.5rem;
    height: 1.5rem;
    line-height: 1;
    color: rgba(180, 200, 255, 0.8);
    transition: color 0.2s ease;
  `;
  closeBtn.addEventListener("mouseenter", () => {
    closeBtn.style.color = "rgba(220, 230, 255, 1)";
  });
  closeBtn.addEventListener("mouseleave", () => {
    closeBtn.style.color = "rgba(180, 200, 255, 0.8)";
  });
  header.appendChild(closeBtn);

  // Messages container
  const messagesContainer = document.createElement("div");
  messagesContainer.style.cssText = `
    flex: 1;
    overflow-y: auto;
    padding: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  `;

  // Input container
  const inputContainer = document.createElement("div");
  inputContainer.style.cssText = `
    padding: 0.5rem;
    border-top: 0.0625rem solid rgba(100, 120, 200, 0.2);
    display: flex;
    gap: 0.5rem;
    background: rgba(5, 7, 20, 0.3);
  `;

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Type a message...";
  input.maxLength = 500;
  input.style.cssText = `
    flex: 1;
    padding: 0.5rem;
    border: 0.0625rem solid rgba(100, 120, 200, 0.3);
    border-radius: 0.25rem;
    font-size: 0.875rem;
    background: rgba(15, 18, 40, 0.6);
    color: rgba(220, 225, 245, 0.95);
    outline: none;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  `;
  input.addEventListener("focus", () => {
    input.style.borderColor = "rgba(100, 120, 200, 0.6)";
    input.style.boxShadow = "0 0 0.5rem rgba(100, 120, 200, 0.2)";
  });
  input.addEventListener("blur", () => {
    input.style.borderColor = "rgba(100, 120, 200, 0.3)";
    input.style.boxShadow = "none";
  });

  const sendBtn = document.createElement("button");
  sendBtn.textContent = "Send";
  sendBtn.style.cssText = `
    padding: 0.5rem 1rem;
    border: 0.0625rem solid rgba(100, 120, 200, 0.4);
    background: rgba(40, 50, 90, 0.6);
    border-radius: 0.25rem;
    cursor: pointer;
    font-size: 0.875rem;
    color: rgba(180, 200, 255, 1);
    font-weight: 500;
    transition: background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  `;
  sendBtn.addEventListener("mouseenter", () => {
    sendBtn.style.background = "rgba(50, 65, 110, 0.8)";
    sendBtn.style.borderColor = "rgba(120, 140, 220, 0.6)";
    sendBtn.style.boxShadow = "0 0 0.5rem rgba(100, 120, 200, 0.3)";
  });
  sendBtn.addEventListener("mouseleave", () => {
    sendBtn.style.background = "rgba(40, 50, 90, 0.6)";
    sendBtn.style.borderColor = "rgba(100, 120, 200, 0.4)";
    sendBtn.style.boxShadow = "none";
  });

  // Trigger button hover effect
  triggerBtn.addEventListener("mouseenter", () => {
    triggerBtn.style.borderColor = "rgba(120, 140, 220, 0.7)";
    triggerBtn.style.boxShadow = "0 0 1rem rgba(120, 140, 220, 0.5), 0 0.25rem 0.5rem rgba(0, 0, 0, 0.4)";
  });
  triggerBtn.addEventListener("mouseleave", () => {
    triggerBtn.style.borderColor = "rgba(100, 120, 200, 0.5)";
    triggerBtn.style.boxShadow = "0 0 0.75rem rgba(100, 120, 200, 0.3), 0 0.25rem 0.5rem rgba(0, 0, 0, 0.4)";
  });

  // Assemble panel
  inputContainer.appendChild(input);
  inputContainer.appendChild(sendBtn);
  panel.appendChild(header);
  panel.appendChild(messagesContainer);
  panel.appendChild(inputContainer);

  // Assemble wrapper
  wrapper.appendChild(triggerBtn);
  wrapper.appendChild(panel);
  container.appendChild(wrapper);

  // Helper: render a message
  function renderMessage(msg: ChatMessage) {
    const msgEl = document.createElement("div");
    msgEl.style.cssText = `
      padding: 0.25rem;
      font-size: 0.875rem;
      word-wrap: break-word;
      color: rgba(220, 225, 245, 0.95);
      line-height: 1.4;
    `;
    const nameSpan = document.createElement("strong");
    nameSpan.style.color = "rgba(180, 200, 255, 1)";
    nameSpan.textContent = msg.name + ": ";
    msgEl.appendChild(nameSpan);
    msgEl.appendChild(document.createTextNode(msg.text));
    messagesContainer.appendChild(msgEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  // Helper: update badge
  function updateBadge() {
    if (unreadCount > 0 && !isOpen) {
      badge.textContent = String(unreadCount > 99 ? "99+" : unreadCount);
      badge.style.display = "block";
    } else {
      badge.style.display = "none";
    }
  }

  // Helper: toggle panel
  function togglePanel() {
    isOpen = !isOpen;
    if (isOpen) {
      panel.style.transform = "translateX(0)";
      panel.style.pointerEvents = "auto";
      unreadCount = 0;
      updateBadge();
      input.focus();
    } else {
      panel.style.transform = "translateX(100%)";
      panel.style.pointerEvents = "none";
    }
  }

  // Helper: send message
  function sendMessage() {
    const text = input.value.trim();
    if (text.length === 0) return;
    
    try {
      net.send({ t: "chat", text });
      input.value = "";
      console.log("[ChatPanel] Sent message:", text);
    } catch (error) {
      console.error("[ChatPanel] Failed to send message:", error);
    }
  }

  // Event listeners
  triggerBtn.addEventListener("click", togglePanel);
  closeBtn.addEventListener("click", togglePanel);
  sendBtn.addEventListener("click", sendMessage);
  input.addEventListener("keydown", (e) => {
    e.stopPropagation(); // Prevent WASD/space from triggering game controls
    if (e.key === "Enter") {
      sendMessage();
    }
  });

  // Network handlers
  function onHistory(msgs: ChatMessage[]) {
    console.log(`[ChatPanel] Received history with ${msgs.length} messages`);
    // Clear existing messages and render last 10 from history
    messagesContainer.innerHTML = "";
    messages.length = 0;
    const last10 = msgs.slice(-10);
    last10.forEach((msg) => {
      messages.push(msg);
      renderMessage(msg);
    });
  }

  function onChat(msg: ChatMessage) {
    console.log("[ChatPanel] Received chat message:", msg);
    messages.push(msg);
    renderMessage(msg);
    // Keep only last 100 messages in memory
    if (messages.length > 100) {
      messages.shift();
      messagesContainer.firstChild?.remove();
    }
    // Increment unread if panel is closed
    if (!isOpen) {
      unreadCount++;
      updateBadge();
    }
  }

  return { onChat, onHistory };
}
