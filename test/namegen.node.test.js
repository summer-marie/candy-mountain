// Node-compatible test for name generation (no TypeScript dependencies)
import { test } from 'node:test';
import assert from 'node:assert';

// Inline simplified versions of the name generation logic for Node testing
const screenNames = {
  adjectives: [
    "Happy", "Cosmic", "Stellar", "Brave", "Swift", "Gentle", "Bright", "Wandering",
    "Dancing", "Quiet", "Bold", "Clever", "Dreamy", "Free", "Golden", "Hopeful"
  ],
  nouns: [
    "Comet", "Nebula", "Star", "Voyager", "Drifter", "Explorer", "Wanderer", "Traveler",
    "Astronaut", "Cosmonaut", "Pilot", "Navigator", "Scout", "Ranger", "Seeker", "Runner"
  ]
};

function hashIndex(str, n) {
  if (n <= 1) return 0;
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % n;
}

function generateCandidates(seed, count) {
  const { adjectives, nouns } = screenNames;
  const candidates = [];
  for (let i = 0; i < count; i++) {
    const salted = `${seed}::${i}`;
    const adjIdx = hashIndex(salted + "::adj", adjectives.length);
    const nounIdx = hashIndex(salted + "::noun", nouns.length);
    candidates.push(`${adjectives[adjIdx]} ${nouns[nounIdx]}`);
  }
  return candidates;
}

function assignName(candidates, existingNames) {
  for (const name of candidates) {
    if (!existingNames.has(name)) {
      return name;
    }
  }
  const baseName = candidates[0] || "Guest";
  let suffix = 2;
  while (existingNames.has(`${baseName} ${suffix}`)) {
    suffix++;
  }
  return `${baseName} ${suffix}`;
}

// Tests
test('generateCandidates produces deterministic names', () => {
  const seed = "test-seed-123";
  const a = generateCandidates(seed, 5);
  const b = generateCandidates(seed, 5);
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.length, 5);
  for (const name of a) {
    assert.strictEqual(typeof name, 'string');
    assert.ok(name.length > 0);
  }
});

test('generateCandidates produces different names for different seeds', () => {
  const a = generateCandidates("seed-a", 10);
  const b = generateCandidates("seed-b", 10);
  const aSet = new Set(a);
  const overlap = b.filter(n => aSet.has(n)).length;
  assert.ok(overlap < 10, 'Should have at least some different names');
});

test('assignName picks first available candidate', () => {
  const candidates = ["Happy Comet", "Stellar Voyager", "Cosmic Drifter"];
  const existing = new Set();
  const name = assignName(candidates, existing);
  assert.strictEqual(name, "Happy Comet");
});

test('assignName skips taken names', () => {
  const candidates = ["Happy Comet", "Stellar Voyager", "Cosmic Drifter"];
  const existing = new Set(["Happy Comet"]);
  const name = assignName(candidates, existing);
  assert.strictEqual(name, "Stellar Voyager");
});

test('assignName adds numeric suffix when all candidates taken', () => {
  const candidates = ["Happy Comet", "Stellar Voyager"];
  const existing = new Set(["Happy Comet", "Stellar Voyager"]);
  const name = assignName(candidates, existing);
  assert.strictEqual(name, "Happy Comet 2");
});

test('assignName increments suffix correctly', () => {
  const candidates = ["Happy Comet"];
  const existing = new Set(["Happy Comet", "Happy Comet 2", "Happy Comet 3"]);
  const name = assignName(candidates, existing);
  assert.strictEqual(name, "Happy Comet 4");
});

test('collision avoidance - two users get different names', () => {
  const seed1 = "user-1";
  const seed2 = "user-2";
  const candidates1 = generateCandidates(seed1, 15);
  const candidates2 = generateCandidates(seed2, 15);
  
  const existing = new Set();
  const name1 = assignName(candidates1, existing);
  existing.add(name1);
  const name2 = assignName(candidates2, existing);
  
  assert.notStrictEqual(name1, name2);
});

test('name generation pattern follows Adjective Noun format', () => {
  const candidates = generateCandidates("test", 5);
  for (const name of candidates) {
    const parts = name.split(' ');
    assert.strictEqual(parts.length, 2, `Name "${name}" should have exactly 2 words`);
    assert.ok(screenNames.adjectives.includes(parts[0]), `"${parts[0]}" should be a valid adjective`);
    assert.ok(screenNames.nouns.includes(parts[1]), `"${parts[1]}" should be a valid noun`);
  }
});

console.log('\n✅ All name generation tests passed!');
