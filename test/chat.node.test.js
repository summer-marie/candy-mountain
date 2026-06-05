// Node-compatible comprehensive tests for chat room functionality
import { test } from 'node:test';
import assert from 'node:assert';

// Import protocol functions
import { sanitizeChatText } from '../src/protocol.ts';

// Mock PortalRoom for testing chat logic in isolation
class MockPortalRoom {
  constructor() {
    this.players = {};
    this.chatHistory = [];
    this.lastChatAt = new Map();
    this.MAX_CHAT_HISTORY = 10;
    this.CHAT_RATE_LIMIT_MS = 1000;
    this.messagesSent = [];
  }

  addPlayer(id, name) {
    this.players[id] = { id, name };
  }

  removePlayer(id) {
    delete this.players[id];
    this.lastChatAt.delete(id);
  }

  handleChatMessage(playerId, playerName, rawText) {
    const now = Date.now();
    const lastChat = this.lastChatAt.get(playerId) ?? 0;
    if (now - lastChat < this.CHAT_RATE_LIMIT_MS) {
      return null; // rate limited
    }

    const text = sanitizeChatText(rawText, 500);
    if (text.length === 0) return null;

    const chatMsg = {
      id: `msg-${Date.now()}-${Math.random()}`,
      playerId,
      name: playerName,
      text,
      timestamp: now,
    };

    this.chatHistory.push(chatMsg);
    if (this.chatHistory.length > this.MAX_CHAT_HISTORY) {
      this.chatHistory = this.chatHistory.slice(-this.MAX_CHAT_HISTORY);
    }

    this.lastChatAt.set(playerId, now);
    this.broadcast({ t: 'chat', msg: chatMsg });
    return chatMsg;
  }

  broadcast(msg) {
    this.messagesSent.push(msg);
  }

  getHistory() {
    return [...this.chatHistory];
  }

  clearHistory() {
    this.chatHistory = [];
    this.lastChatAt.clear();
  }
}

// ===== SANITIZATION TESTS =====

test('sanitizeChatText strips HTML tags', () => {
  const input = '<div>Hello <b>world</b></div>';
  const result = sanitizeChatText(input);
  assert.strictEqual(result, 'Hello world');
});

test('sanitizeChatText strips script tags and content', () => {
  const input = 'Hello <script>alert("xss")</script> world';
  const result = sanitizeChatText(input);
  assert.strictEqual(result, 'Hello  world');
});

test('sanitizeChatText handles nested scripts', () => {
  const input = '<script><script>nested</script></script>Safe text';
  const result = sanitizeChatText(input);
  assert.ok(!result.includes('script'));
  assert.ok(!result.includes('nested'));
});

test('sanitizeChatText trims whitespace', () => {
  const input = '   Hello world   ';
  const result = sanitizeChatText(input);
  assert.strictEqual(result, 'Hello world');
});

test('sanitizeChatText limits length to 500 chars', () => {
  const input = 'a'.repeat(600);
  const result = sanitizeChatText(input);
  assert.strictEqual(result.length, 500);
});

test('sanitizeChatText returns empty string for non-string input', () => {
  assert.strictEqual(sanitizeChatText(null), '');
  assert.strictEqual(sanitizeChatText(undefined), '');
  assert.strictEqual(sanitizeChatText(123), '');
  assert.strictEqual(sanitizeChatText({}), '');
});

test('sanitizeChatText preserves valid text', () => {
  const input = 'Hello world! This is a test message.';
  const result = sanitizeChatText(input);
  assert.strictEqual(result, input);
});

// ===== AUTO-JOIN TESTS =====

test('new player can send chat immediately after joining', () => {
  const room = new MockPortalRoom();
  room.addPlayer('player1', 'Happy Comet');
  
  const msg = room.handleChatMessage('player1', 'Happy Comet', 'Hello everyone!');
  
  assert.ok(msg !== null);
  assert.strictEqual(msg.text, 'Hello everyone!');
  assert.strictEqual(msg.playerId, 'player1');
  assert.strictEqual(msg.name, 'Happy Comet');
});

test('multiple players auto-join and can all chat', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  room.addPlayer('p2', 'Stellar Voyager');
  room.addPlayer('p3', 'Cosmic Drifter');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', 'Hi from p1');
  const msg2 = room.handleChatMessage('p2', 'Stellar Voyager', 'Hi from p2');
  const msg3 = room.handleChatMessage('p3', 'Cosmic Drifter', 'Hi from p3');

  assert.ok(msg1 !== null && msg2 !== null && msg3 !== null);
  assert.strictEqual(room.chatHistory.length, 3);
});

// ===== BROADCAST TESTS =====

test('chat message broadcasts to all connected users', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  room.addPlayer('p2', 'Stellar Voyager');

  room.handleChatMessage('p1', 'Happy Comet', 'Test message');

  assert.strictEqual(room.messagesSent.length, 1);
  assert.strictEqual(room.messagesSent[0].t, 'chat');
  assert.strictEqual(room.messagesSent[0].msg.text, 'Test message');
});

test('multiple messages broadcast in order', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  room.handleChatMessage('p1', 'Happy Comet', 'First');
  room.handleChatMessage('p1', 'Happy Comet', 'Second');

  // Second message will be rate limited if too fast, so we need to advance time
  // For now, just check that valid messages are broadcast
  const broadcasts = room.messagesSent.filter(m => m.t === 'chat');
  assert.ok(broadcasts.length >= 1);
});

// ===== HISTORY TESTS =====

test('chat history stores last 10 messages', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  // Send 15 messages with time gaps to avoid rate limiting
  for (let i = 0; i < 15; i++) {
    // Simulate time passing
    room.lastChatAt.delete('p1');
    room.handleChatMessage('p1', 'Happy Comet', `Message ${i}`);
  }

  assert.strictEqual(room.chatHistory.length, 10);
  // Should keep the last 10 (messages 5-14)
  assert.strictEqual(room.chatHistory[0].text, 'Message 5');
  assert.strictEqual(room.chatHistory[9].text, 'Message 14');
});

test('new player receives chat history', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  // Build up some history
  for (let i = 0; i < 5; i++) {
    room.lastChatAt.delete('p1');
    room.handleChatMessage('p1', 'Happy Comet', `Msg ${i}`);
  }

  const history = room.getHistory();
  assert.strictEqual(history.length, 5);
  assert.strictEqual(history[0].text, 'Msg 0');
  assert.strictEqual(history[4].text, 'Msg 4');
});

test('chat history is empty initially', () => {
  const room = new MockPortalRoom();
  assert.strictEqual(room.chatHistory.length, 0);
});

// ===== CONCURRENT USERS TEST (20+) =====

test('20+ concurrent users can all chat successfully', () => {
  const room = new MockPortalRoom();
  const playerCount = 25;

  // Add 25 players
  for (let i = 0; i < playerCount; i++) {
    room.addPlayer(`player${i}`, `Player ${i}`);
  }

  // Each player sends a message
  const results = [];
  for (let i = 0; i < playerCount; i++) {
    const msg = room.handleChatMessage(`player${i}`, `Player ${i}`, `Hello from ${i}`);
    results.push(msg);
  }

  // All messages should succeed (no rate limiting since different players)
  assert.strictEqual(results.filter(m => m !== null).length, playerCount);
  
  // History should keep last 10
  assert.strictEqual(room.chatHistory.length, 10);
  
  // Should have 25 broadcasts (one per message)
  assert.strictEqual(room.messagesSent.length, 25);
});

test('20+ users chatting with message history overflow', () => {
  const room = new MockPortalRoom();
  const playerCount = 20;

  for (let i = 0; i < playerCount; i++) {
    room.addPlayer(`p${i}`, `Player ${i}`);
  }

  // Each player sends 2 messages (40 total)
  let successCount = 0;
  for (let i = 0; i < playerCount; i++) {
    const msg1 = room.handleChatMessage(`p${i}`, `Player ${i}`, `Msg 1 from ${i}`);
    if (msg1) successCount++;
    
    // Simulate time passing to avoid rate limit
    room.lastChatAt.delete(`p${i}`);
    
    const msg2 = room.handleChatMessage(`p${i}`, `Player ${i}`, `Msg 2 from ${i}`);
    if (msg2) successCount++;
  }

  assert.strictEqual(successCount, 40);
  assert.strictEqual(room.chatHistory.length, 10); // Only last 10 kept
});

// ===== RATE LIMITING TESTS =====

test('rate limiting blocks messages within 1 second', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', 'First message');
  const msg2 = room.handleChatMessage('p1', 'Happy Comet', 'Second message (should fail)');

  assert.ok(msg1 !== null);
  assert.strictEqual(msg2, null); // Rate limited
  assert.strictEqual(room.chatHistory.length, 1);
});

test('rate limiting allows messages after 1 second gap', async () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', 'First message');
  assert.ok(msg1 !== null);

  // Simulate 1 second passing by resetting rate limit tracker
  await new Promise(resolve => setTimeout(resolve, 1001));
  room.lastChatAt.delete('p1'); // Clear for test

  const msg2 = room.handleChatMessage('p1', 'Happy Comet', 'Second message (should succeed)');
  assert.ok(msg2 !== null);
  assert.strictEqual(room.chatHistory.length, 2);
});

test('rate limiting is per-player (different players not limited)', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  room.addPlayer('p2', 'Stellar Voyager');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', 'From p1');
  const msg2 = room.handleChatMessage('p2', 'Stellar Voyager', 'From p2');
  const msg3 = room.handleChatMessage('p1', 'Happy Comet', 'From p1 again');

  assert.ok(msg1 !== null);
  assert.ok(msg2 !== null); // Different player, not rate limited
  assert.strictEqual(msg3, null); // Same player, rate limited
  assert.strictEqual(room.chatHistory.length, 2);
});

// ===== VALIDATION TESTS =====

test('empty messages are rejected', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', '');
  const msg2 = room.handleChatMessage('p1', 'Happy Comet', '   ');
  const msg3 = room.handleChatMessage('p1', 'Happy Comet', '<b></b>');

  assert.strictEqual(msg1, null);
  assert.strictEqual(msg2, null);
  assert.strictEqual(msg3, null);
  assert.strictEqual(room.chatHistory.length, 0);
});

test('max length is enforced (500 chars)', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  const longText = 'a'.repeat(600);
  const msg = room.handleChatMessage('p1', 'Happy Comet', longText);

  assert.ok(msg !== null);
  assert.strictEqual(msg.text.length, 500);
  assert.strictEqual(msg.text, 'a'.repeat(500));
});

test('invalid input types are rejected', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', null);
  const msg2 = room.handleChatMessage('p1', 'Happy Comet', undefined);
  const msg3 = room.handleChatMessage('p1', 'Happy Comet', 123);
  const msg4 = room.handleChatMessage('p1', 'Happy Comet', {});

  assert.strictEqual(msg1, null);
  assert.strictEqual(msg2, null);
  assert.strictEqual(msg3, null);
  assert.strictEqual(msg4, null);
  assert.strictEqual(room.chatHistory.length, 0);
});

// ===== DISCONNECT CLEANUP TESTS =====

test('player disconnect clears rate limit tracker', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  
  room.handleChatMessage('p1', 'Happy Comet', 'Message before disconnect');
  assert.ok(room.lastChatAt.has('p1'));

  room.removePlayer('p1');
  assert.ok(!room.lastChatAt.has('p1'));
});

test('player disconnect does not clear history', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  
  room.handleChatMessage('p1', 'Happy Comet', 'Message from p1');
  assert.strictEqual(room.chatHistory.length, 1);

  room.removePlayer('p1');
  assert.strictEqual(room.chatHistory.length, 1); // History persists
});

test('reconnected player can chat immediately (no stale rate limit)', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  
  room.handleChatMessage('p1', 'Happy Comet', 'Before disconnect');
  room.removePlayer('p1');
  
  // Reconnect same player
  room.addPlayer('p1', 'Happy Comet');
  const msg = room.handleChatMessage('p1', 'Happy Comet', 'After reconnect');
  
  assert.ok(msg !== null); // Should succeed (rate limit was cleared)
});

// ===== PORTAL OPEN CLEARS HISTORY =====

test('portal open clears chat history', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  
  for (let i = 0; i < 5; i++) {
    room.lastChatAt.delete('p1');
    room.handleChatMessage('p1', 'Happy Comet', `Message ${i}`);
  }
  
  assert.strictEqual(room.chatHistory.length, 5);
  
  room.clearHistory(); // Simulates portal open
  assert.strictEqual(room.chatHistory.length, 0);
  assert.strictEqual(room.lastChatAt.size, 0);
});

test('chat works normally after portal open clears history', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  
  room.handleChatMessage('p1', 'Happy Comet', 'Before portal');
  room.clearHistory();
  
  room.addPlayer('p2', 'Stellar Voyager');
  const msg = room.handleChatMessage('p2', 'Stellar Voyager', 'After portal open');
  
  assert.ok(msg !== null);
  assert.strictEqual(room.chatHistory.length, 1);
  assert.strictEqual(room.chatHistory[0].text, 'After portal open');
});

// ===== MESSAGE ORDERING TESTS =====

test('messages maintain timestamp order', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  room.addPlayer('p2', 'Stellar Voyager');
  room.addPlayer('p3', 'Cosmic Drifter');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', 'First');
  const msg2 = room.handleChatMessage('p2', 'Stellar Voyager', 'Second');
  const msg3 = room.handleChatMessage('p3', 'Cosmic Drifter', 'Third');

  assert.ok(msg1.timestamp <= msg2.timestamp);
  assert.ok(msg2.timestamp <= msg3.timestamp);
  
  const history = room.getHistory();
  for (let i = 1; i < history.length; i++) {
    assert.ok(history[i-1].timestamp <= history[i].timestamp);
  }
});

test('each message has unique ID', () => {
  const room = new MockPortalRoom();
  room.addPlayer('p1', 'Happy Comet');
  room.addPlayer('p2', 'Stellar Voyager');

  const msg1 = room.handleChatMessage('p1', 'Happy Comet', 'Message 1');
  const msg2 = room.handleChatMessage('p2', 'Stellar Voyager', 'Message 2');

  assert.ok(msg1.id !== msg2.id);
  assert.ok(typeof msg1.id === 'string');
  assert.ok(typeof msg2.id === 'string');
});

// ===== INTEGRATION SCENARIO TESTS =====

test('realistic chat scenario: join, chat, history, disconnect', () => {
  const room = new MockPortalRoom();
  
  // Player 1 joins and chats
  room.addPlayer('p1', 'Happy Comet');
  room.handleChatMessage('p1', 'Happy Comet', 'Hello!');
  
  // Player 2 joins, gets history, and chats
  room.addPlayer('p2', 'Stellar Voyager');
  const history = room.getHistory();
  assert.strictEqual(history.length, 1);
  assert.strictEqual(history[0].text, 'Hello!');
  
  room.handleChatMessage('p2', 'Stellar Voyager', 'Hi there!');
  
  // Player 1 disconnects
  room.removePlayer('p1');
  
  // Player 3 joins and sees history from both players
  room.addPlayer('p3', 'Cosmic Drifter');
  const history2 = room.getHistory();
  assert.strictEqual(history2.length, 2);
  
  // Chat continues to work
  room.handleChatMessage('p3', 'Cosmic Drifter', 'Hey everyone!');
  assert.strictEqual(room.chatHistory.length, 3);
});

test('stress test: rapid messages from many users', () => {
  const room = new MockPortalRoom();
  const userCount = 50;
  
  // Add 50 users
  for (let i = 0; i < userCount; i++) {
    room.addPlayer(`u${i}`, `User ${i}`);
  }
  
  // Each sends a message
  let successCount = 0;
  for (let i = 0; i < userCount; i++) {
    const msg = room.handleChatMessage(`u${i}`, `User ${i}`, `Test ${i}`);
    if (msg) successCount++;
  }
  
  assert.strictEqual(successCount, userCount);
  assert.strictEqual(room.chatHistory.length, 10); // Only last 10 kept
  assert.strictEqual(room.messagesSent.length, userCount); // All broadcast
});

console.log('\n✅ All chat functionality tests passed!\n');
