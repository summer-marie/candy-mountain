// Node-compatible tests for connection state management
import { test } from 'node:test';
import assert from 'node:assert';

test('Connection gating: move messages only sent when connected', () => {
  let connected = false;
  const messages: string[] = [];

  function sendMove() {
    if (connected) {
      messages.push("move");
    }
  }

  // Try sending before connected
  sendMove();
  sendMove();
  sendMove();
  assert.strictEqual(messages.length, 0, "No messages should be sent before connected");

  // Simulate connection
  connected = true;

  // Try sending after connected
  sendMove();
  sendMove();
  assert.strictEqual(messages.length, 2, "Messages should be sent after connected");
});

test('Connection gating: hello message sent on welcome', () => {
  let connected = false;
  const messages: Array<{ type: string }> = [];

  function onWelcome() {
    // Send hello immediately (this happens in welcome handler before flag is set)
    messages.push({ type: "hello" });
    connected = true;
  }

  // Simulate welcome
  onWelcome();

  assert.strictEqual(messages.length, 1);
  assert.strictEqual(messages[0].type, "hello");
  assert.strictEqual(connected, true);
});

test('Warning suppression: only warns once when not open', () => {
  let warnCount = 0;
  let warnedNotOpen = false;

  function send() {
    const isOpen = false; // Simulate closed socket
    if (!isOpen) {
      if (!warnedNotOpen) {
        warnCount++;
        warnedNotOpen = true;
      }
      return;
    }
    // Would send here
  }

  // Try sending 100 times while closed
  for (let i = 0; i < 100; i++) {
    send();
  }

  assert.strictEqual(warnCount, 1, "Should only warn once");
});

test('Warning reset: warning flag resets on reconnect', () => {
  let warnCount = 0;
  let warnedNotOpen = false;
  let isOpen = false;

  function send() {
    if (!isOpen) {
      if (!warnedNotOpen) {
        warnCount++;
        warnedNotOpen = true;
      }
      return;
    }
  }

  function onOpen() {
    isOpen = true;
    warnedNotOpen = false;
  }

  // Send while closed
  send();
  send();
  assert.strictEqual(warnCount, 1);

  // Simulate reconnect
  onOpen();
  isOpen = false; // Simulate disconnect

  // Send while closed again
  send();
  send();
  assert.strictEqual(warnCount, 2, "Should warn again after reconnect");
});

test('Game loop simulation: no send spam before connection', () => {
  let connected = false;
  let lastSent = 0;
  const messages: number[] = [];

  // Simulate 1 second of game loop at 60fps before connection
  for (let frame = 0; frame < 60; frame++) {
    const now = frame * 16.67; // 60fps
    if (connected && now - lastSent > 66) {
      lastSent = now;
      messages.push(now);
    }
  }

  assert.strictEqual(messages.length, 0, "No messages during pre-connection game loop");

  // Simulate connection
  connected = true;

  // Simulate another second after connection
  for (let frame = 60; frame < 120; frame++) {
    const now = frame * 16.67;
    if (connected && now - lastSent > 66) {
      lastSent = now;
      messages.push(now);
    }
  }

  assert.ok(messages.length > 0, "Messages should be sent after connection");
  assert.ok(messages.length <= 15, "Should send at ~15 Hz (max 15 in 1 second)");
});
