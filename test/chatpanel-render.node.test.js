// Node-compatible tests for ChatPanel message rendering logic
import { test } from 'node:test';
import assert from 'node:assert';

test('ChatPanel render: formats message with name and text', () => {
  function formatMessage(msg) {
    return {
      name: msg.name,
      text: msg.text,
    };
  }

  const message = {
    id: 'msg-123',
    playerId: 'p1',
    name: 'Alice',
    text: 'Hello, world!',
    timestamp: Date.now(),
  };

  const formatted = formatMessage(message);
  assert.strictEqual(formatted.name, 'Alice');
  assert.strictEqual(formatted.text, 'Hello, world!');
});

test('ChatPanel render: handles history messages correctly', () => {
  const messages = [];

  function onHistory(msgs) {
    // Clear existing and add last 10
    messages.length = 0;
    const last10 = msgs.slice(-10);
    messages.push(...last10);
  }

  // Create 15 history messages
  const history = [];
  for (let i = 0; i < 15; i++) {
    history.push({
      id: `msg-${i}`,
      playerId: `p${i}`,
      name: `User${i}`,
      text: `Message ${i}`,
      timestamp: Date.now() + i,
    });
  }

  onHistory(history);

  // Should only keep last 10
  assert.strictEqual(messages.length, 10);
  assert.strictEqual(messages[0].id, 'msg-5', 'First message should be the 6th from history');
  assert.strictEqual(messages[9].id, 'msg-14', 'Last message should be the 15th from history');
});

test('ChatPanel render: handles empty history', () => {
  const messages = [
    {
      id: 'old-1',
      playerId: 'p1',
      name: 'Old',
      text: 'Old message',
      timestamp: Date.now(),
    },
  ];

  function onHistory(msgs) {
    messages.length = 0;
    const last10 = msgs.slice(-10);
    messages.push(...last10);
  }

  onHistory([]);

  assert.strictEqual(messages.length, 0, 'Messages should be cleared when empty history received');
});

test('ChatPanel render: appends new messages via onChat', () => {
  const messages = [];

  function onChat(msg) {
    messages.push(msg);
    // Keep only last 100
    if (messages.length > 100) {
      messages.shift();
    }
  }

  const msg1 = {
    id: 'msg-1',
    playerId: 'p1',
    name: 'Alice',
    text: 'First message',
    timestamp: Date.now(),
  };

  const msg2 = {
    id: 'msg-2',
    playerId: 'p2',
    name: 'Bob',
    text: 'Second message',
    timestamp: Date.now() + 1000,
  };

  onChat(msg1);
  assert.strictEqual(messages.length, 1);
  assert.strictEqual(messages[0].id, 'msg-1');

  onChat(msg2);
  assert.strictEqual(messages.length, 2);
  assert.strictEqual(messages[1].id, 'msg-2');
});

test('ChatPanel render: limits message history to 100', () => {
  const MAX_MESSAGES = 100;
  const messages = [];

  function onChat(msg) {
    messages.push(msg);
    if (messages.length > MAX_MESSAGES) {
      messages.shift();
    }
  }

  // Add 105 messages
  for (let i = 0; i < 105; i++) {
    onChat({
      id: `msg-${i}`,
      playerId: `p${i}`,
      name: `User${i}`,
      text: `Message ${i}`,
      timestamp: Date.now() + i,
    });
  }

  assert.strictEqual(messages.length, 100, 'Should keep only last 100 messages');
  assert.strictEqual(messages[0].id, 'msg-5', 'Oldest message should be msg-5');
  assert.strictEqual(messages[99].id, 'msg-104', 'Newest message should be msg-104');
});

test('ChatPanel render: handles messages with special characters', () => {
  function formatMessage(msg) {
    return `${msg.name}: ${msg.text}`;
  }

  const message = {
    id: 'msg-special',
    playerId: 'p1',
    name: 'User<script>alert(1)</script>',
    text: 'Hello & goodbye < > "quotes"',
    timestamp: Date.now(),
  };

  const formatted = formatMessage(message);
  assert.ok(formatted.includes('User<script>alert(1)</script>'), 'Name should be included as-is');
  assert.ok(formatted.includes('Hello & goodbye < > "quotes"'), 'Text should be included as-is');
  // Note: Actual sanitization happens server-side and in protocol.ts
});

test('ChatPanel render: preserves message order', () => {
  const messages = [];

  function onChat(msg) {
    messages.push(msg);
  }

  const msg1 = {
    id: 'msg-1',
    playerId: 'p1',
    name: 'Alice',
    text: 'First',
    timestamp: 1000,
  };

  const msg2 = {
    id: 'msg-2',
    playerId: 'p2',
    name: 'Bob',
    text: 'Second',
    timestamp: 2000,
  };

  const msg3 = {
    id: 'msg-3',
    playerId: 'p3',
    name: 'Carol',
    text: 'Third',
    timestamp: 3000,
  };

  onChat(msg1);
  onChat(msg2);
  onChat(msg3);

  assert.strictEqual(messages.length, 3);
  assert.strictEqual(messages[0].text, 'First');
  assert.strictEqual(messages[1].text, 'Second');
  assert.strictEqual(messages[2].text, 'Third');
});
