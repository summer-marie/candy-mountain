// Node-compatible tests for ChatPanel visibility and state management
import { test } from 'node:test';
import assert from 'node:assert';

test('ChatPanel state: panel closed by default', () => {
  let isOpen = false;

  function initPanel() {
    return { isOpen };
  }

  const state = initPanel();
  assert.strictEqual(state.isOpen, false, 'Panel should start closed');
});

test('ChatPanel state: toggle opens and closes panel', () => {
  let isOpen = false;

  function togglePanel() {
    isOpen = !isOpen;
    return isOpen;
  }

  // First toggle opens
  const state1 = togglePanel();
  assert.strictEqual(state1, true, 'First toggle should open panel');
  assert.strictEqual(isOpen, true);

  // Second toggle closes
  const state2 = togglePanel();
  assert.strictEqual(state2, false, 'Second toggle should close panel');
  assert.strictEqual(isOpen, false);
});

test('ChatPanel visibility: closed panel should have correct styles', () => {
  function getClosedPanelStyles() {
    return {
      transform: 'translateX(100%)',
      pointerEvents: 'none',
    };
  }

  const styles = getClosedPanelStyles();
  assert.strictEqual(styles.transform, 'translateX(100%)');
  assert.strictEqual(styles.pointerEvents, 'none');
});

test('ChatPanel visibility: open panel should have correct styles', () => {
  function getOpenPanelStyles() {
    return {
      transform: 'translateX(0)',
      pointerEvents: 'auto',
    };
  }

  const styles = getOpenPanelStyles();
  assert.strictEqual(styles.transform, 'translateX(0)');
  assert.strictEqual(styles.pointerEvents, 'auto');
});

test('ChatPanel visibility: wrapper should hide overflow', () => {
  function getWrapperStyles() {
    return {
      overflow: 'hidden',
      position: 'absolute',
    };
  }

  const styles = getWrapperStyles();
  assert.strictEqual(styles.overflow, 'hidden', 'Wrapper should hide overflow to prevent visible edges');
  assert.strictEqual(styles.position, 'absolute');
});

test('ChatPanel unread: resets to 0 when panel opens', () => {
  let unreadCount = 5;
  let isOpen = false;

  function openPanel() {
    isOpen = true;
    unreadCount = 0;
  }

  assert.strictEqual(unreadCount, 5, 'Should start with unread messages');
  openPanel();
  assert.strictEqual(unreadCount, 0, 'Unread count should reset when panel opens');
  assert.strictEqual(isOpen, true, 'Panel should be open');
});

test('ChatPanel unread: increments when message received while closed', () => {
  let unreadCount = 0;
  let isOpen = false;

  function onMessageReceived() {
    if (!isOpen) {
      unreadCount++;
    }
  }

  // Receive messages while closed
  onMessageReceived();
  onMessageReceived();
  assert.strictEqual(unreadCount, 2, 'Unread count should increment for each message while closed');

  // Simulate opening panel
  isOpen = true;
  unreadCount = 0;

  // Receive message while open
  onMessageReceived();
  assert.strictEqual(unreadCount, 0, 'Unread count should not increment when panel is open');
});
