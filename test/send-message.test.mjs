import test from 'node:test';
import assert from 'node:assert/strict';
import { sendVerifiedMessage } from '../src/send-message.mjs';

function fakePage({ checks = [true, true], confirm = true } = {}) {
  const events = [];
  const input = {
    async waitFor() {}, async count() { return 1; }, async isEditable() { return true; },
    async innerText() { return ''; },
    async fill(text) { events.push(['fill', text]); },
    async press(key) { events.push(['press', key]); },
  };
  return {
    events,
    async goto(url) { events.push(['goto', url]); },
    async waitForFunction(fn, arg) {
      if (arg === '123') return { async dispose() {} };
      if (!confirm) throw Error('timeout');
      return { async dispose() {} };
    },
    locator() { return input; },
    async evaluate() { return checks.shift(); },
  };
}

test('submits once after checking the requested chat', async () => {
  const page = fakePage();
  const result = await sendVerifiedMessage(page, { chatId: '123', text: 'hello' });
  assert.deepEqual(page.events, [['goto', 'https://web.telegram.org/a/#123'], ['fill', 'hello'], ['press', 'Enter']]);
  assert.equal(result.submitted, true);
});

test('does not press Enter if the recipient changes', async () => {
  for (const checks of [[false], [true, false]]) {
    const page = fakePage({ checks });
    await assert.rejects(sendVerifiedMessage(page, { chatId: '123', text: 'hello' }), /SEND_TARGET_CHANGED/);
    assert.equal(page.events.some(([action]) => action === 'press'), false);
  }
});

test('does not resubmit when confirmation times out', async () => {
  const page = fakePage({ confirm: false });
  assert.equal((await sendVerifiedMessage(page, { chatId: '123', text: 'hello' })).submitted, true);
  assert.equal(page.events.filter(([action]) => action === 'press').length, 1);
});
