import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  generateGroupInviteToken,
  sanitizeSafeHttpUrl,
  sanitizeUpiId,
  validateGroupSignaturePayload,
  normalizeGroupSignatureRecord,
  validateAndNormalizeGiftEnvelope,
  buildPublicCacheControl
} from '../src/wish-viral-engine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

test('Part 56 — Speed Upgrades (No PWA) & Viral Features (Group Board, 9:16 Story Card, Hinglish Shayari, Gift Envelope)', async (t) => {
  await t.test('1.1 Edge & HTTP Cache-Control helper builds proper stale-while-revalidate headers', () => {
    const header = buildPublicCacheControl({ maxAge: 60, sMaxAge: 300, swr: 600 });
    assert.equal(header, 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  });

  await t.test('1.2 Group Wish Invite Token & Signature Payload Validation + XSS Safety', () => {
    const tok1 = generateGroupInviteToken();
    const tok2 = generateGroupInviteToken();
    assert.ok(tok1.startsWith('grp_') && tok1.length >= 12);
    assert.notEqual(tok1, tok2, 'Tokens must be unique');

    const ok = validateGroupSignaturePayload({
      signerName: '  Rohan <b>Sharma</b> ',
      signerRelation: 'Best Friend',
      message: 'Happy Birthday bhai! Party hard! <script>alert(1)</script>',
      emoji: '🥳',
      cardColor: 'amber',
      photoUrl: 'https://i.ibb.co/example/pic.webp'
    });
    assert.equal(ok.valid, true);
    assert.ok(!ok.data.signerName.includes('<b>'), 'HTML tags must be stripped from signerName');
    assert.ok(!ok.data.message.includes('<script>'), 'Script tags must be stripped from message');
    assert.equal(ok.data.emoji, '🥳');
    assert.equal(ok.data.cardColor, 'amber');
    assert.equal(ok.data.photoUrl, 'https://i.ibb.co/example/pic.webp');

    // Reject javascript: photoUrl
    const xssPhoto = validateGroupSignaturePayload({
      signerName: 'Rohan',
      message: 'Wishing you the best!',
      photoUrl: 'javascript:alert(1)'
    });
    assert.equal(xssPhoto.valid, true);
    assert.equal(xssPhoto.data.photoUrl, '', 'Unsafe javascript: photoUrl must be blanked');

    // Reject too short message (< 2 chars)
    const bad = validateGroupSignaturePayload({ signerName: 'A', message: '!' });
    assert.equal(bad.valid, false);

    // Normalize DB record
    const norm = normalizeGroupSignatureRecord({
      id: 'gsig_1',
      wish_id: 'wm_1',
      signer_name: 'Ananya',
      signer_relation: 'Sister',
      message: 'Love you!',
      emoji: '💖',
      photo_url: '',
      card_color: 'pink',
      created_at: '2026-11-27T10:00:00Z'
    });
    assert.equal(norm.signerName, 'Ananya');
    assert.equal(norm.signerRelation, 'Sister');
    assert.equal(norm.cardColor, 'pink');
  });

  await t.test('1.3 Digital Shagun / Gift Envelope sanitization (blocks javascript:, validates https & UPI)', () => {
    assert.equal(sanitizeSafeHttpUrl('https://amazon.in/gc/123'), 'https://amazon.in/gc/123');
    assert.equal(sanitizeSafeHttpUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeSafeHttpUrl('data:text/html,<h1>x</h1>'), '');

    assert.equal(sanitizeUpiId('aarav.sharma@okaxis'), 'aarav.sharma@okaxis');
    assert.equal(sanitizeUpiId('not-a-upi-id'), '');

    const voucher = validateAndNormalizeGiftEnvelope({
      enabled: true,
      type: 'voucher',
      title: 'Birthday Treat 🎁',
      brand: 'Zomato',
      code: 'ZOMATO-500-LIVE',
      amount: '₹500',
      note: 'Order your favorite cake!'
    });
    assert.equal(voucher.enabled, true);
    assert.equal(voucher.type, 'voucher');
    assert.equal(voucher.voucherCode, 'ZOMATO-500-LIVE');
    assert.equal(voucher.code, 'ZOMATO-500-LIVE');
    assert.equal(voucher.amountLabel, '₹500');
    assert.equal(voucher.amount, '₹500');

    const unsafeLink = validateAndNormalizeGiftEnvelope({
      enabled: true,
      type: 'link',
      url: 'javascript:evil()'
    });
    assert.equal(unsafeLink.enabled, false, 'Envelope with only an unsafe javascript: URL must be disabled');
    assert.ok(!unsafeLink.url && !unsafeLink.giftUrl, 'Unsafe gift URL must be stripped');

    const shagun = validateAndNormalizeGiftEnvelope({
      enabled: true,
      type: 'shagun',
      brand: 'Shagun',
      amount: '₹501',
      upiId: 'priya@ybl',
      note: 'Khush raho!'
    });
    assert.equal(shagun.enabled, true);
    assert.equal(shagun.type, 'shagun');
    assert.equal(shagun.upiId, 'priya@ybl');
  });

  await t.test('2.1 Database migration 0042 & d1_setup.sql schema parity', () => {
    const migPath = path.join(ROOT, 'migrations', '0042_part56_group_wishes_and_gift_envelope.sql');
    assert.ok(fs.existsSync(migPath), 'Migration 0042 must exist');
    const migSql = fs.readFileSync(migPath, 'utf8');
    assert.ok(migSql.includes('group_wish_enabled'), 'Migration must add group_wish_enabled');
    assert.ok(migSql.includes('group_invite_token'), 'Migration must add group_invite_token');
    assert.ok(migSql.includes('gift_envelope_json'), 'Migration must add gift_envelope_json');
    assert.ok(migSql.includes('CREATE TABLE IF NOT EXISTS wish_group_signatures'), 'Migration must create wish_group_signatures');

    const d1Setup = fs.readFileSync(path.join(ROOT, 'd1_setup.sql'), 'utf8');
    assert.ok(d1Setup.includes('wish_group_signatures'), 'd1_setup.sql must include wish_group_signatures');
    assert.ok(d1Setup.includes('0042_part56_group_wishes_and_gift_envelope.sql'), 'd1_setup.sql must register migration 0042');
  });

  await t.test('2.2 Backend parity in server.js & src/worker.js (Edge Cache, Group Board APIs, Gift Envelope)', () => {
    const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
    const workerSrc = fs.readFileSync(path.join(ROOT, 'src/worker.js'), 'utf8');

    for (const [label, src] of [['server.js', serverSrc], ['src/worker.js', workerSrc]]) {
      assert.ok(src.includes('wish-viral-engine.js'), `${label} must import wish-viral-engine.js`);
      assert.ok(src.includes('buildPublicCacheControl'), `${label} must set Edge Cache-Control on public /api/templates`);
      assert.ok(src.includes('/group-signatures'), `${label} must expose Group Wish Signing Board endpoints`);
      assert.ok(src.includes('gift_envelope_json'), `${label} must persist gift_envelope_json`);
      assert.ok(src.includes('group_invite_token'), `${label} must persist group_invite_token`);
    }
  });

  await t.test('3.1 Frontend Performance, Hinglish Shayari Library, 9:16 Story Card & UI Wiring', () => {
    const perfJs = fs.readFileSync(path.join(ROOT, 'public/js/wish-performance.js'), 'utf8');
    assert.ok(perfJs.includes('WishImageOptimizer') && perfJs.includes('image/webp'), 'Must include browser-side WebP optimizer');
    assert.ok(perfJs.includes('WishPrefetcher') && perfJs.includes('touchstart'), 'Must include hover/touchstart prefetcher');
    assert.ok(perfJs.includes('WishLazyLoader'), 'Must include lazy script loader');

    const msgJs = fs.readFileSync(path.join(ROOT, 'public/js/wish-message-templates.js'), 'utf8');
    assert.ok(msgJs.includes('WishMessageLibrary') && msgJs.includes('hinglish') && msgJs.includes('shayari'), 'Must include Hinglish & Shayari ready-made wish picker');

    const storyJs = fs.readFileSync(path.join(ROOT, 'public/js/story-card-generator.js'), 'utf8');
    assert.ok(storyJs.includes('WishStoryCard') && storyJs.includes('1080') && storyJs.includes('1920'), 'Must render 1080x1920 9:16 vertical story card');

    const custHtml = fs.readFileSync(path.join(ROOT, 'public/customize.html'), 'utf8');
    assert.ok(custHtml.includes('id="btn-open-wish-message-picker"'), 'customize.html must have Ready Wish / Shayari picker button');
    assert.ok(custHtml.includes('id="group-wish-toggle"'), 'customize.html must have Group Wish Board toggle');
    assert.ok(custHtml.includes('id="gift-envelope-toggle"'), 'customize.html must have Digital Gift Envelope toggle');
    assert.ok(custHtml.includes('id="wish-slug-input"'), 'customize.html already has Custom Vanity URL input');

    const wishHtml = fs.readFileSync(path.join(ROOT, 'public/wish.html'), 'utf8');
    assert.ok(wishHtml.includes('id="btn-floating-story-card"'), 'wish.html must have Story Card download button');
    assert.ok(wishHtml.includes('id="wish-gift-envelope-container"'), 'wish.html must have Gift Envelope container');
    assert.ok(wishHtml.includes('id="wish-group-board-container"'), 'wish.html must have Group Wish Board container');

    const shareJs = fs.readFileSync(path.join(ROOT, 'public/js/share-system.js'), 'utf8');
    assert.ok(shareJs.includes('downloadStoryCardForActiveWish'), 'share-system.js must include Story Card download');
    assert.ok(shareJs.includes('Group Wish Friend Invite Link'), 'share-system.js must show Friend Invite Link when group wish enabled');

    const myWishesJs = fs.readFileSync(path.join(ROOT, 'public/js/my-wishes.js'), 'utf8');
    assert.ok(myWishesJs.includes('downloadMyWishStoryCard'), 'my-wishes.js must include Story Card quick action');
    assert.ok(myWishesJs.includes('copyGroupInviteLink'), 'my-wishes.js must include Copy Friend Invite action');
  });

  await t.test('3.2 Strict No-PWA Compliance Check (no manifest.json or Service Worker added)', () => {
    assert.equal(fs.existsSync(path.join(ROOT, 'public/manifest.json')), false, 'Must NOT add PWA manifest.json');
    assert.equal(fs.existsSync(path.join(ROOT, 'public/sw.js')), false, 'Must NOT add PWA service worker sw.js');
    const perfJs = fs.readFileSync(path.join(ROOT, 'public/js/wish-performance.js'), 'utf8');
    assert.ok(!perfJs.includes('serviceWorker.register'), 'Must NOT register a Service Worker');
  });
});
