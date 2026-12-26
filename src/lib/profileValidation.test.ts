import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProfileInput } from './profileValidation';

test('validates correct name and integer age', () => {
  const result = validateProfileInput('Maya', '29');
  assert.equal(result.valid, true);
  assert.equal(result.parsedAge, 29);
  assert.deepEqual(result.errors, {});
});

test('rejects empty name and invalid age values', () => {
  const empty = validateProfileInput('   ', '');
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.name);
  assert.ok(empty.errors.age);

  const outOfRange = validateProfileInput('Sam', '145');
  assert.equal(outOfRange.valid, false);
  assert.ok(outOfRange.errors.age);

  const decimal = validateProfileInput('Sam', '29.5');
  assert.equal(decimal.valid, false);
  assert.ok(decimal.errors.age);
});
