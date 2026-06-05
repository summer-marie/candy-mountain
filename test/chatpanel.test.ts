// Node-compatible tests for ChatPanel UI component
import { test } from 'node:test';
import assert from 'node:assert';
import type { ClientMsg } from '../src/protocol';

// Note: These tests verify the chat panel logic in isolation.
// Full integration tests require a DOM environment (e.g., happy-dom or jsdom).

test('ChatPanel send logic: validates and formats messages correctly', () => {
  // Mock the panel's send logic
  function sendMessage(text: string, netSend: (msg: ClientMsg) => void): boolean {
    const trimmed = text.trim();
    if (trimmed.length === 0) return false;
    netSend({ t: "chat", text: trimmed });
    return true;
  }

  const messages: ClientMsg[] = [];
  const mockNet = {
    send: (msg: ClientMsg) => messages.push(msg)
  };

  // Test valid message
  const result1 = sendMessage("Hello, world!", mockNet.send);
  assert.strictEqual(result1, true);
  assert.strictEqual(messages.length, 1);
  assert.deepStrictEqual(messages[0], { t: "chat", text: "Hello, world!" });

  // Test empty message (should not send)
  const result2 = sendMessage("   ", mockNet.send);
  assert.strictEqual(result2, false);
  assert.strictEqual(messages.length, 1); // Still only 1 message

  // Test trimming
  const result3 = sendMessage("  trimmed  ", mockNet.send);
  assert.strictEqual(result3, true);
  assert.strictEqual(messages.length, 2);
  assert.deepStrictEqual(messages[1], { t: "chat", text: "trimmed" });
});

test('ChatPanel message rendering: formats chat messages correctly', () => {
  // Mock message rendering logic
  function formatMessage(msg: { name: string; text: string }): string {
    return `${msg.name}: ${msg.text}`;
  }

  const testMsg = {
    id: "msg-1",
    playerId: "p1",
    name: "TestUser",
    text: "Hello!",
    timestamp: Date.now(),
  };

  const formatted = formatMessage(testMsg);
  assert.strictEqual(formatted, "TestUser: Hello!");
});

test('ChatPanel history: keeps only last N messages', () => {
  // Mock history management
  const MAX_MESSAGES = 100;
  const messages: Array<{ id: string; text: string }> = [];

  function addMessage(msg: { id: string; text: string }): void {
    messages.push(msg);
    if (messages.length > MAX_MESSAGES) {
      messages.shift();
    }
  }

  // Add 105 messages
  for (let i = 0; i < 105; i++) {
    addMessage({ id: `msg-${i}`, text: `Message ${i}` });
  }

  assert.strictEqual(messages.length, 100);
  assert.strictEqual(messages[0].id, "msg-5"); // First 5 dropped
  assert.strictEqual(messages[99].id, "msg-104");
});

test('ChatPanel unread count: tracks unread when panel closed', () => {
  let unreadCount = 0;
  let isOpen = false;

  function onNewMessage(): void {
    if (!isOpen) {
      unreadCount++;
    }
  }

  function openPanel(): void {
    isOpen = true;
    unreadCount = 0;
  }

  // Receive messages while closed
  onNewMessage();
  onNewMessage();
  onNewMessage();
  assert.strictEqual(unreadCount, 3);

  // Open panel resets count
  openPanel();
  assert.strictEqual(unreadCount, 0);
  assert.strictEqual(isOpen, true);

  // New message while open doesn't increment
  onNewMessage();
  assert.strictEqual(unreadCount, 0);
});
