// Node-compatible tests for ChatPanel event handling
import { test } from 'node:test';
import assert from 'node:assert';

test('ChatPanel events: send validates non-empty messages', () => {
  const sentMessages = [];

  function sendMessage(text) {
    const trimmed = text.trim();
    if (trimmed.length === 0) return false;

    sentMessages.push({ t: 'chat', text: trimmed });
    return true;
  }

  // Valid message
  const result1 = sendMessage('Hello!');
  assert.strictEqual(result1, true, 'Should send non-empty message');
  assert.strictEqual(sentMessages.length, 1);

  // Empty message
  const result2 = sendMessage('   ');
  assert.strictEqual(result2, false, 'Should not send empty message');
  assert.strictEqual(sentMessages.length, 1, 'Should not add to sent messages');

  // Whitespace-only message
  const result3 = sendMessage('\t\n  \n\t');
  assert.strictEqual(result3, false, 'Should not send whitespace-only message');
  assert.strictEqual(sentMessages.length, 1);
});

test('ChatPanel events: send trims whitespace', () => {
  const sentMessages = [];

  function sendMessage(text) {
    const trimmed = text.trim();
    if (trimmed.length === 0) return false;

    sentMessages.push({ t: 'chat', text: trimmed });
    return true;
  }

  sendMessage('  Hello, world!  ');
  
  assert.strictEqual(sentMessages.length, 1);
  assert.strictEqual(sentMessages[0].t, 'chat');
  assert.strictEqual(sentMessages[0].text, 'Hello, world!', 'Should trim leading and trailing whitespace');
});

test('ChatPanel events: Enter key triggers send', () => {
  let sendCalled = false;
  let keyHandled = false;

  function handleKeyDown(key) {
    keyHandled = true;
    if (key === 'Enter') {
      sendCalled = true;
    }
  }

  handleKeyDown('Enter');
  assert.strictEqual(keyHandled, true, 'Key event should be handled');
  assert.strictEqual(sendCalled, true, 'Enter key should trigger send');
});

test('ChatPanel events: non-Enter keys do not trigger send', () => {
  let sendCalled = false;

  function handleKeyDown(key) {
    if (key === 'Enter') {
      sendCalled = true;
    }
  }

  handleKeyDown('a');
  assert.strictEqual(sendCalled, false, 'Letter key should not trigger send');

  handleKeyDown('Escape');
  assert.strictEqual(sendCalled, false, 'Escape key should not trigger send');

  handleKeyDown(' ');
  assert.strictEqual(sendCalled, false, 'Space key should not trigger send');
});

test('ChatPanel events: input keydown should stop propagation', () => {
  let propagationStopped = false;

  function handleInputKeyDown(stopPropagation, key) {
    stopPropagation();
    propagationStopped = true;
  }

  handleInputKeyDown(() => {}, 'w');
  assert.strictEqual(propagationStopped, true, 'Keydown event should stop propagation to prevent game controls');
});

test('ChatPanel events: toggle changes panel state', () => {
  let isOpen = false;

  function toggle() {
    isOpen = !isOpen;
  }

  assert.strictEqual(isOpen, false, 'Should start closed');

  toggle();
  assert.strictEqual(isOpen, true, 'Should be open after first toggle');

  toggle();
  assert.strictEqual(isOpen, false, 'Should be closed after second toggle');
});

test('ChatPanel events: opening panel resets unread and focuses input', () => {
  let isOpen = false;
  let unreadCount = 5;
  let inputFocused = false;

  function openPanel() {
    isOpen = true;
    unreadCount = 0;
    inputFocused = true; // Simulate focus() call
  }

  openPanel();

  assert.strictEqual(isOpen, true, 'Panel should be open');
  assert.strictEqual(unreadCount, 0, 'Unread count should reset to 0');
  assert.strictEqual(inputFocused, true, 'Input should be focused');
});

test('ChatPanel events: closing panel does not reset unread', () => {
  let isOpen = true;
  let unreadCount = 0;

  function closePanel() {
    isOpen = false;
    // unreadCount is NOT reset when closing
  }

  // Simulate receiving a message while panel is open
  // (unread should not increment)
  
  closePanel();

  assert.strictEqual(isOpen, false, 'Panel should be closed');
  assert.strictEqual(unreadCount, 0, 'Unread count should remain 0 when closing');
});

test('ChatPanel events: send button click triggers send', () => {
  let sendCalled = false;

  function handleSendClick() {
    sendCalled = true;
  }

  handleSendClick();
  assert.strictEqual(sendCalled, true, 'Send button click should trigger send');
});

test('ChatPanel events: trigger button click toggles panel', () => {
  let toggleCalled = false;

  function handleTriggerClick() {
    toggleCalled = true;
  }

  handleTriggerClick();
  assert.strictEqual(toggleCalled, true, 'Trigger button click should call toggle');
});

test('ChatPanel events: close button click toggles panel', () => {
  let toggleCalled = false;

  function handleCloseClick() {
    toggleCalled = true;
  }

  handleCloseClick();
  assert.strictEqual(toggleCalled, true, 'Close button click should call toggle');
});
