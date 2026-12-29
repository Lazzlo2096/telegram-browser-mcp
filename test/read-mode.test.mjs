import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntimeConfig, readerPolicy, canRead, mcpEntryEnvironment } from '../src/runtime-config.mjs';

test('default mode permits valid numeric chat IDs without an allowlist', () => {
  const policy = readerPolicy(loadRuntimeConfig({}));
  assert.equal(policy.readMode, 'all');
  assert.equal(canRead(policy, '123'), true);
  assert.equal(canRead(policy, '-100123'), true);
  assert.equal(canRead(policy, '*'), false);
});

test('allowlist mode requires explicit IDs and rejects other chats', () => {
  assert.throws(() => readerPolicy(loadRuntimeConfig({ TG_READ_MODE: 'allowlist' })), /READ_NOT_AUTHORIZED/);
  const policy = readerPolicy(loadRuntimeConfig({ TG_READ_MODE: 'allowlist', TG_READ_ALLOWED_CHAT_IDS: '123' }));
  assert.equal(canRead(policy, '123'), true);
  assert.equal(canRead(policy, '456'), false);
  assert.throws(() => loadRuntimeConfig({ TG_READ_MODE: 'invalid' }), /INVALID_CONFIGURATION/);
});

test('configured MCP entries retain the selected read mode', () => {
  const env = mcpEntryEnvironment({ env: { TG_READ_MODE: 'allowlist' } }, {});
  assert.equal(loadRuntimeConfig(env).readMode, 'allowlist');
});
