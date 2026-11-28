/**
 * WishMagic Viral & Speed Engine (Part 56)
 * ========================================
 * Shared Cloudflare Workers + Node/Express module for:
 *  1. Group Wish / Multi-Friend Signing Board validation, tokens & moderation
 *  2. Digital Shagun / Gift Envelope sanitization & safe URL / UPI validation
 *  3. Edge & HTTP Cache-Control headers for fast public catalog & asset delivery
 */

export const ALLOWED_GROUP_CARD_COLORS = ['pink', 'rose', 'purple', 'amber', 'emerald', 'sky', 'indigo'];
export const ALLOWED_GROUP_EMOJIS = ['🎉', '💖', '❤️', '🎂', '🥳', '🥹', '✨', '🔥', '🙏', '🤗', '💐', '🥂', '🎁'];
export const ALLOWED_GIFT_TYPES = ['voucher', 'link', 'shagun'];

function getCrypto() {
  if (typeof globalThis !== 'undefined' && globalThis.crypto) return globalThis.crypto;
  throw new Error('WebCrypto API unavailable');
}

export function cleanText(str, maxLen = 400) {
  return String(str || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, maxLen);
}

/**
 * Generates an unguessable URL-safe invite token for Group Wish signing links.
 */
export function generateGroupInviteToken() {
  const bytes = new Uint8Array(12);
  getCrypto().getRandomValues(bytes);
  return 'grp_' + Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Validates and sanitizes an optional HTTP(S) URL for gift links or signer photos.
 * Rejects javascript:, data:, vbscript:, file:, etc.
 */
export function sanitizeSafeHttpUrl(rawUrl, maxLen = 600) {
  const str = String(rawUrl || '').trim();
  if (!str) return '';
  if (str.length > maxLen) return '';
  // Allow relative platform media paths like /uploads/... or /api/media/...
  if (str.startsWith('/') && !str.startsWith('//')) {
    return /^\/[a-zA-Z0-9_\-./%?=&]+$/.test(str) ? str : '';
  }
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch (_) {
    return '';
  }
}

/**
 * Validates a UPI VPA handle (e.g., name@okaxis, priya.123@ybl).
 */
export function sanitizeUpiId(rawUpi) {
  const cleaned = String(rawUpi || '').trim().toLowerCase();
  if (!cleaned) return '';
  if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,32}$/.test(cleaned)) return '';
  return cleaned;
}

/**
 * Validates a friend's Group Wish Signing Board submission.
 */
export function validateGroupSignaturePayload(body = {}) {
  const signerName = cleanText(body.signerName || body.name || '', 60);
  const signerRelation = cleanText(body.signerRelation || body.relation || '', 40);
  const message = cleanText(body.message || body.note || '', 450);
  const rawEmoji = String(body.emoji || '🎉').trim();
  const emoji = ALLOWED_GROUP_EMOJIS.includes(rawEmoji) ? rawEmoji : '🎉';
  const rawColor = String(body.cardColor || body.card_color || 'rose').trim().toLowerCase();
  const cardColor = ALLOWED_GROUP_CARD_COLORS.includes(rawColor) ? rawColor : 'rose';
  const rawPhoto = String(body.photoUrl || body.photo_url || '').trim();
  let photoUrl = '';
  if (rawPhoto) {
    // Allow safe https URLs or compact compressed data:image/webp|jpeg|png URLs (<= 400 KB base64)
    if (/^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/i.test(rawPhoto) && rawPhoto.length <= 550000) {
      photoUrl = rawPhoto;
    } else {
      photoUrl = sanitizeSafeHttpUrl(rawPhoto, 800);
    }
  }

  if (!signerName || signerName.length < 1) {
    return { valid: false, error: 'Please enter your name to sign this Group Wish.' };
  }
  if (!message || message.length < 2) {
    return { valid: false, error: 'Please write a short wish message (at least 2 characters).' };
  }

  return {
    valid: true,
    data: {
      signerName,
      signerRelation,
      message,
      emoji,
      photoUrl,
      cardColor
    }
  };
}

/**
 * Normalizes a database/file signature row to a consistent client object.
 */
export function normalizeGroupSignatureRecord(row = {}) {
  return {
    id: row.id || '',
    wishId: row.wishId || row.wish_id || '',
    signerName: row.signerName || row.signer_name || 'Friend',
    signerRelation: row.signerRelation || row.signer_relation || '',
    message: row.message || '',
    emoji: row.emoji || '🎉',
    photoUrl: row.photoUrl || row.photo_url || '',
    cardColor: row.cardColor || row.card_color || 'rose',
    status: row.status || 'approved',
    createdAt: row.createdAt || row.created_at || ''
  };
}

/**
 * Validates and normalizes Digital Shagun / Gift Envelope configuration saved by creator.
 */
export function validateAndNormalizeGiftEnvelope(rawInput) {
  if (!rawInput) return { enabled: false };
  let obj = rawInput;
  if (typeof rawInput === 'string') {
    try { obj = JSON.parse(rawInput); } catch (_) { return { enabled: false }; }
  }
  if (!obj || typeof obj !== 'object' || !obj.enabled) {
    return { enabled: false };
  }

  const rawType = String(obj.type || 'voucher').trim().toLowerCase();
  const type = ALLOWED_GIFT_TYPES.includes(rawType) ? rawType : 'voucher';
  const title = cleanText(obj.title || 'A Special Surprise Gift for You! 🎁', 90);
  const brand = cleanText(obj.brand || '', 50);
  const amountLabel = cleanText(obj.amountLabel || obj.amount || '', 40);
  const voucherCode = cleanText(obj.voucherCode || obj.code || '', 80);
  const giftUrl = sanitizeSafeHttpUrl(obj.giftUrl || obj.url || '', 600);
  const upiId = sanitizeUpiId(obj.upiId || obj.upi || '');
  const note = cleanText(obj.note || obj.message || '', 300);

  // Require at least one meaningful reveal item when enabled
  const hasPayload = Boolean(voucherCode || giftUrl || upiId || amountLabel || note);
  if (!hasPayload) {
    return { enabled: false };
  }

  return {
    enabled: true,
    type,
    title,
    brand,
    amountLabel,
    amount: amountLabel,
    voucherCode,
    code: voucherCode,
    giftUrl,
    url: giftUrl,
    upiId,
    note
  };
}

/**
 * Builds Cache-Control header string for fast edge/browser caching without breaking mutations.
 */
export function buildPublicCacheControl({ maxAge = 60, sMaxAge = 300, staleWhileRevalidate = 600, immutable = false } = {}) {
  const parts = ['public', `max-age=${maxAge}`];
  if (sMaxAge > 0) parts.push(`s-maxage=${sMaxAge}`);
  if (staleWhileRevalidate > 0) parts.push(`stale-while-revalidate=${staleWhileRevalidate}`);
  if (immutable) parts.push('immutable');
  return parts.join(', ');
}
