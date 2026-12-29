import test from 'node:test';
import assert from 'node:assert/strict';
import { loadRuntimeConfig, canWrite, mcpEntryEnvironment } from '../src/runtime-config.mjs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

test('default write mode permits numeric recipients independently of read policy', () => {
  const config = loadRuntimeConfig({ TG_READ_MODE: 'allowlist', TG_READ_ALLOWED_CHAT_IDS: '123' });
  assert.equal(config.writeMode, 'all');
  assert.equal(canWrite(config, '456'), true);
  assert.equal(canWrite(config, '*'), false);
});

test('write allowlist restricts recipients and an empty list denies all', () => {
  const config = loadRuntimeConfig({ TG_WRITE_MODE: 'allowlist', TG_WRITE_ALLOWED_CHAT_IDS: '123,-100456' });
  assert.equal(canWrite(config, '123'), true);
  assert.equal(canWrite(config, '-100456'), true);
  assert.equal(canWrite(config, '456'), false);
  assert.equal(canWrite(loadRuntimeConfig({ TG_WRITE_MODE: 'allowlist' }), '123'), false);
});

test('invalid write settings fail and MCP configuration accepts the new variables', () => {
  assert.throws(() => loadRuntimeConfig({ TG_WRITE_MODE: 'invalid' }), /INVALID_CONFIGURATION/);
  assert.throws(() => loadRuntimeConfig({ TG_WRITE_ALLOWED_CHAT_IDS: '123,,456' }), /WRITE_NOT_AUTHORIZED/);
  const env = mcpEntryEnvironment({ env: { TG_WRITE_MODE: 'allowlist', TG_WRITE_ALLOWED_CHAT_IDS: '123' } }, {});
  assert.equal(canWrite(loadRuntimeConfig(env), '123'), true);
});

test('MCP rejects an unlisted recipient before opening Telegram', async () => {
  const client = new Client({ name: 'write-policy-test', version: '1' });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../src/mcp-server.mjs', import.meta.url))],
    env: { TG_WRITE_MODE: 'allowlist', TG_WRITE_ALLOWED_CHAT_IDS: '123' }, stderr: 'pipe',
  });
  try {
    await client.connect(transport);
    const result = await client.callTool({ name: 'send_message', arguments: { chatId: '456', text: 'test' } });
    assert.equal(result.isError, true);
    assert.equal(result.content[0].text, 'WRITE_NOT_AUTHORIZED');
  } finally { await client.close(); }
});
