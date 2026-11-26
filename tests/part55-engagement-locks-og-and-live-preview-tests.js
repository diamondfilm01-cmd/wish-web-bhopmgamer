import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_REACTION_EMOJIS,
  isSocialCrawlerUserAgent,
  hashWishPasscode,
  verifyWishPasscode,
  createWishUnlockToken,
  verifyWishUnlockToken,
  processWishPrivacyLock,
  stripSecretPinFromCustomData,
  evaluateWishAccessLock,
  buildWishSocialPreviewMeta,
  validateReactionPayload,
  summarizeWishReactions
} from '../src/wish-engagement-engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('Part 55 — Dynamic OG Preview, Reactions, View Analytics, PIN/Midnight Locks & Desktop Sticky Live Preview', async (t) => {
  await t.test('1.1 Dynamic WhatsApp/Social OpenGraph Meta Tags (unlocked + privacy-aware locked)', () => {
    const unlockedMeta = buildWishSocialPreviewMeta({
      wish: { id: 'wm_1', slug: 'happy-birthday-aarav', recipientName: 'Aarav', buyerName: 'Priya' },
      customData: { recipient_name: 'Aarav', sender_name: 'Priya', cover_photo: 'https://i.ibb.co/example/aarav.jpg' },
      template: { category: 'Birthday', thumbnail: '/assets/tpl.webp' },
      origin: 'https://wishmagic.live',
      lockState: { locked: false, lockType: null }
    });
    assert.ok(unlockedMeta.metaHtml.includes('property="og:title"'), 'Must include og:title');
    assert.ok(unlockedMeta.metaHtml.includes('Aarav'), 'Must personalize with recipient name');
    assert.ok(unlockedMeta.metaHtml.includes('https://i.ibb.co/example/aarav.jpg'), 'Must use safe HTTPS cover photo when unlocked');
    assert.ok(unlockedMeta.metaHtml.includes('name="twitter:card" content="summary_large_image"'), 'Must include Twitter card');

    const pinLockedMeta = buildWishSocialPreviewMeta({
      wish: { id: 'wm_2', slug: 'secret-wish', recipientName: 'Riya', buyerName: 'Kabir' },
      customData: { recipient_name: 'Riya', sender_name: 'Kabir', cover_photo: 'https://i.ibb.co/private/photo.jpg' },
      template: { category: 'Anniversary', thumbnail: '/assets/file_ab2082.webp' },
      origin: 'https://wishmagic.live',
      lockState: { locked: true, lockType: 'pin' }
    });
    assert.ok(!pinLockedMeta.metaHtml.includes('private/photo.jpg'), 'Locked wish must NEVER leak private cover photo in OG image');
    assert.ok(pinLockedMeta.metaHtml.includes('Private Surprise for Riya'), 'PIN locked OG title must reflect privacy lock');
    assert.ok(pinLockedMeta.metaHtml.includes('noindex, nofollow'), 'Locked wish must be noindex');

    const cdLockedMeta = buildWishSocialPreviewMeta({
      wish: { id: 'wm_3', slug: 'midnight-wish', recipientName: 'Ananya', buyerName: 'Dev' },
      customData: { recipient_name: 'Ananya', sender_name: 'Dev', cover_photo: 'data:image/png;base64,AAAA' },
      template: { category: 'Birthday' },
      origin: 'https://wishmagic.live',
      lockState: { locked: true, lockType: 'countdown' }
    });
    assert.ok(!cdLockedMeta.metaHtml.includes('data:image'), 'OG image must NEVER leak data: URIs');
    assert.ok(cdLockedMeta.metaHtml.includes('Counting Down'), 'Countdown locked OG title must reflect countdown');
  });

  await t.test('1.2 Recipient Emoji Reactions & Thank-You Reply validation + summarization', () => {
    const valid = validateReactionPayload({ emoji: '🥹', replyName: 'Priya', replyMessage: 'Thank you so much! Best birthday ever!' });
    assert.equal(valid.ok, true);
    assert.equal(valid.emoji, '🥹');
    assert.equal(valid.replyName, 'Priya');

    const invalid = validateReactionPayload({ emoji: '💩', replyMessage: 'bad' });
    assert.equal(invalid.ok, false);
    assert.equal(invalid.code, 'INVALID_EMOJI');

    const summary = summarizeWishReactions([
      { id: 'r1', emoji: '❤️', reply_name: 'Aarav', reply_message: 'Loved it!', created_at: '2026-11-25T10:00:00Z' },
      { id: 'r2', emoji: '🥹', reply_name: 'Aarav', reply_message: 'So emotional', created_at: '2026-11-25T10:05:00Z' },
      { id: 'r3', emoji: '❤️', reply_name: 'Mom', reply_message: '', created_at: '2026-11-25T10:02:00Z' }
    ]);
    assert.equal(summary.totalReactions, 3);
    assert.equal(summary.emojiCounts['❤️'], 2);
    assert.equal(summary.emojiCounts['🥹'], 1);
    assert.equal(summary.latestReactions[0].id, 'r2');
  });

  await t.test('1.3 Creator View Analytics bot filtering', () => {
    assert.equal(isSocialCrawlerUserAgent('WhatsApp/2.23.20.0'), true);
    assert.equal(isSocialCrawlerUserAgent('TelegramBot (like TwitterBot)'), true);
    assert.equal(isSocialCrawlerUserAgent('facebookexternalhit/1.1'), true);
    assert.equal(isSocialCrawlerUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'), false);
  });

  await t.test('2.1 Secret Passcode / PIN Lock hashing, verification, HMAC token & zero plaintext leakage', async () => {
    const { hash, salt } = await hashWishPasscode('1402');
    assert.ok(hash.length === 64 && salt.length === 32);
    assert.equal(await verifyWishPasscode('1402', salt, hash), true);
    assert.equal(await verifyWishPasscode('9999', salt, hash), false);

    const token = await createWishUnlockToken('wm_secret_1', 'test-secret');
    assert.equal(await verifyWishUnlockToken(token, 'wm_secret_1', 'test-secret'), true);
    assert.equal(await verifyWishUnlockToken(token, 'wm_other', 'test-secret'), false);
    assert.equal(await verifyWishUnlockToken(token + 'x', 'wm_secret_1', 'test-secret'), false);

    const lockRes = await processWishPrivacyLock({ pinEnabled: true, pin: '2511', pinHint: 'Our Anniversary' }, null);
    assert.equal(lockRes.ok, true);
    assert.ok(lockRes.lockPinHash && lockRes.lockPinSalt);
    assert.equal(lockRes.publicLockMeta.pinEnabled, true);
    assert.equal(lockRes.publicLockMeta.pinHint, 'Our Anniversary');

    const cleaned = stripSecretPinFromCustomData({ recipient_name: 'Riya', pin: '2511', passcode: '2511', lockPin: '2511' }, lockRes.publicLockMeta);
    assert.equal(cleaned.pin, undefined);
    assert.equal(cleaned.passcode, undefined);
    assert.equal(cleaned.lockPin, undefined);
    assert.equal(cleaned.surpriseLock.pinEnabled, true);
    assert.equal(cleaned.surpriseLock.pin, undefined);
  });

  await t.test('2.2 Scheduled Midnight Unlock & Combined Countdown + PIN Precedence', () => {
    const nowMs = Date.parse('2026-11-25T18:00:00.000Z');
    const futureUnlock = '2026-11-25T18:30:00.000Z';
    const pastUnlock = '2026-11-25T17:30:00.000Z';

    const wishBoth = { lock_pin_hash: 'abc123', lock_pin_hint: 'Birth year', unlock_at: futureUnlock };
    const beforeUnlock = evaluateWishAccessLock(wishBoth, {}, { isOwner: false, hasValidUnlockToken: false, nowMs });
    assert.equal(beforeUnlock.locked, true);
    assert.equal(beforeUnlock.lockType, 'countdown');
    assert.equal(beforeUnlock.pinRequired, true);

    const afterUnlock = evaluateWishAccessLock({ ...wishBoth, unlock_at: pastUnlock }, {}, { isOwner: false, hasValidUnlockToken: false, nowMs });
    assert.equal(afterUnlock.locked, true);
    assert.equal(afterUnlock.lockType, 'pin');
    assert.equal(afterUnlock.pinHint, 'Birth year');

    const afterPinToken = evaluateWishAccessLock({ ...wishBoth, unlock_at: pastUnlock }, {}, { isOwner: false, hasValidUnlockToken: true, nowMs });
    assert.equal(afterPinToken.locked, false);

    const ownerPreview = evaluateWishAccessLock(wishBoth, {}, { isOwner: true, hasValidUnlockToken: false, nowMs });
    assert.equal(ownerPreview.locked, false);
  });

  await t.test('3. Backend Parity (server.js + src/worker.js) & Frontend Wiring Verification', () => {
    const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
    const workerSrc = fs.readFileSync(path.join(ROOT, 'src/worker.js'), 'utf8');
    const customizeHtml = fs.readFileSync(path.join(ROOT, 'public/customize.html'), 'utf8');
    const customizeJs = fs.readFileSync(path.join(ROOT, 'public/js/customize-engine.js'), 'utf8');
    const wishHtml = fs.readFileSync(path.join(ROOT, 'public/wish.html'), 'utf8');
    const wishJs = fs.readFileSync(path.join(ROOT, 'public/js/wish-renderer.js'), 'utf8');
    const myWishesHtml = fs.readFileSync(path.join(ROOT, 'public/my-wishes.html'), 'utf8');
    const myWishesJs = fs.readFileSync(path.join(ROOT, 'public/js/my-wishes.js'), 'utf8');
    const tailwindCss = fs.readFileSync(path.join(ROOT, 'public/css/tailwind.min.css'), 'utf8');

    // Backend parity checks
    for (const [name, content] of [['server.js', serverSrc], ['src/worker.js', workerSrc]]) {
      assert.ok(content.includes('buildWishSocialPreviewMeta'), `${name} must use buildWishSocialPreviewMeta`);
      assert.ok(content.includes('evaluateWishAccessLock'), `${name} must use evaluateWishAccessLock`);
      assert.ok(content.includes('processWishPrivacyLock'), `${name} must use processWishPrivacyLock`);
      assert.ok(content.includes('/unlock'), `${name} must expose PIN unlock endpoint`);
      assert.ok(content.includes('/reactions'), `${name} must expose reactions endpoints`);
      assert.ok(content.includes('/engagement'), `${name} must expose view duration engagement endpoint`);
    }

    // Desktop sticky live preview & lock controls in customize.html / customize-engine.js
    assert.ok(customizeHtml.includes('overflow-x: clip !important'), 'customize.html must override overflow-x:hidden so sticky works');
    assert.ok(customizeHtml.includes('id="live-sync-status-pill"'), 'customize.html must include live sync indicator');
    assert.ok(customizeHtml.includes('id="surprise-privacy-lock-card"'), 'customize.html must include PIN & Midnight Unlock card');
    assert.ok(customizeHtml.includes('id="sandbox-lock-preview-overlay"'), 'customize.html must include live lock preview overlay');
    assert.ok(customizeJs.includes('__flashLiveSyncIndicator'), 'customize-engine.js must flash live sync on edits');
    assert.ok(customizeJs.includes('__validatePrivacyLockBeforePublish'), 'customize-engine.js must validate locks before publishing');

    // Recipient lock screens, reactions & duration beacon in wish.html / wish-renderer.js
    assert.ok(wishHtml.includes('id="wish-lock-screen"'), 'wish.html must include lock screen container');
    assert.ok(wishHtml.includes('id="wm-reaction-modal"'), 'wish.html must include reaction modal');
    assert.ok(wishJs.includes('WishEngagementUI'), 'wish-renderer.js must expose WishEngagementUI');
    assert.ok(wishJs.includes('/engagement'), 'wish-renderer.js must send view duration beacon');

    // Creator analytics & insights modal in my-wishes.html / my-wishes.js
    assert.ok(myWishesHtml.includes('id="wish-insights-modal"'), 'my-wishes.html must include creator insights modal');
    assert.ok(myWishesJs.includes('openWishInsightsModal'), 'my-wishes.js must open creator insights modal');
    assert.ok(myWishesJs.includes('buildEngagementAnalyticsHTML'), 'my-wishes.js must render creator view analytics on cards');

    // CSS utilities present
    assert.ok(tailwindCss.includes('max-w-\\[1440px\\]'), 'tailwind.min.css must include max-w-[1440px]');
    assert.ok(tailwindCss.includes('grid-cols-7'), 'tailwind.min.css must include grid-cols-7');
  });
});
