export async function sendVerifiedMessage(page, { chatId, text }) {
  if (typeof chatId !== 'string' || !/^-?[1-9]\d{0,19}$/.test(chatId) || typeof text !== 'string' || !text.trim() || text.length > 4096) throw new Error('INVALID_SEND_REQUEST');
          await page.goto('https://web.telegram.org/a/#' + chatId, { waitUntil: 'domcontentloaded', timeout: 60000 });
          const verified = chatId => {
            const headers = [...document.querySelectorAll('#MiddleColumn .ChatInfo')].filter(e => e.getClientRects().length);
            return location.origin === 'https://web.telegram.org' && location.pathname === '/a/' && location.hash === '#' + chatId &&
              headers.length === 1 && headers[0].querySelectorAll('.Avatar[data-peer-id]').length === 1 &&
              headers[0].querySelector('.Avatar[data-peer-id]').getAttribute('data-peer-id') === chatId;
          };
          await page.waitForFunction(verified, chatId, { timeout: 30000 }).then(h => h.dispose());
          const input = page.locator('#editable-message-text[contenteditable="true"]');
          await input.waitFor({ state: 'visible', timeout: 10000 });
          if (await input.count() !== 1 || !await input.isEditable() || (await input.innerText()).trim()) throw new Error('SEND_INPUT_UNAVAILABLE');
          if (!await page.evaluate(verified, chatId)) throw new Error('SEND_TARGET_CHANGED');
          await input.fill(text);
          if (!await page.evaluate(verified, chatId)) throw new Error('SEND_TARGET_CHANGED');
          await input.press('Enter');
          // Never retry after Enter: delivery may have happened even if confirmation fails.
          try {
            await page.waitForFunction(() => !document.querySelector('#editable-message-text')?.textContent?.trim(), null, { timeout: 10000 });
            return { chatId, submitted: true, deliveryConfirmed: false };
          } catch { return { chatId, submitted: true, deliveryConfirmed: false }; }
}
