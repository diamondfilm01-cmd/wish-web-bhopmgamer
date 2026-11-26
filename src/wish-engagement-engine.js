/**
 * WishMagic Engagement, Privacy Lock & Social Preview Engine
 * Isomorphic ES Module (Works identically in Cloudflare Workers & Node.js 22+)
 *
 * Covers:
 * 1. Dynamic WhatsApp / Social OpenGraph Preview Cards (privacy-aware, zero data: URI leaks)
 * 2. Recipient Emoji Reactions & Thank-You Replies (validation + summarization)
 * 3. Creator View Analytics (social crawler bot filtering so link previews don't fake views)
 * 4. Secret Passcode / PIN Lock (PBKDF2-SHA256 salted hashing + constant-time verification + HMAC unlock token)
 * 5. Scheduled Midnight Unlock / Countdown Lock (authoritative server-side clock enforcement)
 */

export const ALLOWED_REACTION_EMOJIS = ['❤️', '🥹', '🎉', '🔥', '🙏', '😍', '🎂'];

const SOCIAL_CRAWLER_REGEX = /(whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|discordbot|slackbot|linkedinbot|pinterest|googlebot|bingbot|applebot|embedly|quora link preview|vkshare|skypeuripreview|preview|crawler|spider|bot\b)/i;

const textEncoder = new TextEncoder();

let _cachedWebCrypto = null;
async function getWebCrypto() {
  if (globalThis.crypto && globalThis.crypto.subtle && typeof globalThis.crypto.getRandomValues === 'function') {
    return globalThis.crypto;
  }
  if (_cachedWebCrypto) return _cachedWebCrypto;
  const nodeCrypto = await import('node:crypto');
  _cachedWebCrypto = nodeCrypto.webcrypto;
  return _cachedWebCrypto;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  const clean = String(hex || '').trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqualHex(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (!strA || strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

export function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizePlainText(val, maxLen = 200) {
  return String(val || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isSocialCrawlerUserAgent(userAgent) {
  if (!userAgent || typeof userAgent !== 'string') return false;
  return SOCIAL_CRAWLER_REGEX.test(userAgent);
}

/**
 * PBKDF2-SHA256 Passcode Hasher (100,000 iterations, 16-byte random salt)
 */
export async function hashWishPasscode(pin, existingSaltHex = null) {
  const normalizedPin = String(pin || '').trim();
  if (!normalizedPin || normalizedPin.length < 4 || normalizedPin.length > 20) {
    throw new Error('Passcode must be between 4 and 20 characters.');
  }
  const cryptoApi = await getWebCrypto();
  let saltBytes = existingSaltHex ? hexToBytes(existingSaltHex) : null;
  if (!saltBytes || saltBytes.length < 8) {
    saltBytes = new Uint8Array(16);
    cryptoApi.getRandomValues(saltBytes);
  }
  const keyMaterial = await cryptoApi.subtle.importKey(
    'raw',
    textEncoder.encode(normalizedPin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const derivedBits = await cryptoApi.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );
  return {
    hash: bytesToHex(new Uint8Array(derivedBits)),
    salt: bytesToHex(saltBytes)
  };
}

export async function verifyWishPasscode(pin, saltHex, expectedHashHex) {
  const normalizedPin = String(pin || '').trim();
  if (!normalizedPin || !saltHex || !expectedHashHex) return false;
  try {
    const { hash } = await hashWishPasscode(normalizedPin, saltHex);
    return constantTimeEqualHex(hash, expectedHashHex);
  } catch (_) {
    return false;
  }
}

/**
 * Short-lived HMAC-SHA256 unlock token so a recipient who unlocked a PIN wish
 * can also submit reactions/thank-you notes without re-entering the PIN.
 */
export async function createWishUnlockToken(wishId, secret, ttlMs = 6 * 60 * 60 * 1000) {
  const cryptoApi = await getWebCrypto();
  const exp = Date.now() + ttlMs;
  const payload = `${String(wishId || '')}.${exp}`;
  const key = await cryptoApi.subtle.importKey(
    'raw',
    textEncoder.encode(String(secret || 'wishmagic-unlock-fallback-key')),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await cryptoApi.subtle.sign('HMAC', key, textEncoder.encode(payload));
  return `${exp}.${bytesToHex(new Uint8Array(sig))}`;
}

export async function verifyWishUnlockToken(token, wishId, secret) {
  if (!token || typeof token !== 'string' || !wishId) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  const sigHex = parts[1];
  if (!Number.isFinite(exp) || exp < Date.now() || !sigHex) return false;
  try {
    const cryptoApi = await getWebCrypto();
    const payload = `${String(wishId)}.${exp}`;
    const key = await cryptoApi.subtle.importKey(
      'raw',
      textEncoder.encode(String(secret || 'wishmagic-unlock-fallback-key')),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedSig = await cryptoApi.subtle.sign('HMAC', key, textEncoder.encode(payload));
    return constantTimeEqualHex(sigHex, bytesToHex(new Uint8Array(expectedSig)));
  } catch (_) {
    return false;
  }
}

/**
 * Extracts & hashes Privacy Lock (PIN + Scheduled Unlock) from incoming wish payload.
 * Never leaves plaintext PIN inside customData!
 */
export async function processWishPrivacyLock(rawInput, existingWish = null) {
  const lockObj = (rawInput && typeof rawInput === 'object') ? rawInput : {};

  const existingPinHash = String(existingWish?.lock_pin_hash || existingWish?.lockPinHash || '').trim();
  const existingPinSalt = String(existingWish?.lock_pin_salt || existingWish?.lockPinSalt || '').trim();
  const existingPinHint = String(existingWish?.lock_pin_hint || existingWish?.lockPinHint || '').trim();
  const existingUnlockAt = String(existingWish?.unlock_at || existingWish?.unlockAt || '').trim();

  const hasExplicitPinToggle = typeof lockObj.pinEnabled === 'boolean';
  const pinEnabled = hasExplicitPinToggle ? lockObj.pinEnabled : Boolean(existingPinHash);
  const rawPin = sanitizePlainText(lockObj.pin || lockObj.passcode || '', 20);
  const pinHint = lockObj.pinHint !== undefined
    ? sanitizePlainText(lockObj.pinHint, 80)
    : existingPinHint;

  let lockPinHash = '';
  let lockPinSalt = '';
  let finalPinHint = '';

  if (pinEnabled) {
    if (rawPin) {
      if (rawPin.length < 4) {
        return { ok: false, code: 'PIN_TOO_SHORT', message: 'Secret passcode must be at least 4 characters long.' };
      }
      const hashed = await hashWishPasscode(rawPin);
      lockPinHash = hashed.hash;
      lockPinSalt = hashed.salt;
      finalPinHint = pinHint;
    } else if (existingPinHash && existingPinSalt) {
      lockPinHash = existingPinHash;
      lockPinSalt = existingPinSalt;
      finalPinHint = pinHint;
    } else {
      return { ok: false, code: 'PIN_REQUIRED', message: 'Please enter a 4 to 20 character passcode to enable Secret PIN Lock.' };
    }
  }

  const hasExplicitScheduleToggle = typeof lockObj.scheduleEnabled === 'boolean';
  const scheduleEnabled = hasExplicitScheduleToggle ? lockObj.scheduleEnabled : Boolean(existingUnlockAt);
  let unlockAt = '';

  if (scheduleEnabled) {
    const candidateUnlock = String(lockObj.unlockAt || existingUnlockAt || '').trim();
    if (!candidateUnlock) {
      return { ok: false, code: 'UNLOCK_TIME_REQUIRED', message: 'Please choose a scheduled unlock date and time.' };
    }
    const parsedDate = new Date(candidateUnlock);
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, code: 'INVALID_UNLOCK_TIME', message: 'Invalid scheduled unlock date and time format.' };
    }
    unlockAt = parsedDate.toISOString();
  }

  return {
    ok: true,
    lockPinHash,
    lockPinSalt,
    lockPinHint: finalPinHint,
    unlockAt,
    publicLockMeta: {
      pinEnabled: Boolean(lockPinHash),
      pinHint: finalPinHint,
      scheduleEnabled: Boolean(unlockAt),
      unlockAt
    }
  };
}

/**
 * Strips any plaintext PIN/passcode keys from customData while keeping safe public lock metadata.
 */
export function stripSecretPinFromCustomData(customData, publicLockMeta = null) {
  if (!customData || typeof customData !== 'object') return {};
  const clone = { ...customData };
  delete clone.lockPin;
  delete clone.lock_pin;
  delete clone.passcode;
  delete clone.pin;
  if (clone.privacyLock && typeof clone.privacyLock === 'object') {
    const { pin: _p, passcode: _pc, ...safePrivacy } = clone.privacyLock;
    clone.privacyLock = safePrivacy;
  }
  if (publicLockMeta) {
    clone.surpriseLock = {
      pinEnabled: Boolean(publicLockMeta.pinEnabled),
      pinHint: String(publicLockMeta.pinHint || ''),
      scheduleEnabled: Boolean(publicLockMeta.scheduleEnabled),
      unlockAt: String(publicLockMeta.unlockAt || '')
    };
    clone.privacyLock = { ...clone.surpriseLock };
  } else if (clone.surpriseLock && typeof clone.surpriseLock === 'object') {
    const { pin: _p2, passcode: _pc2, ...safeSurprise } = clone.surpriseLock;
    clone.surpriseLock = safeSurprise;
  }
  return clone;
}

/**
 * Authoritatively evaluates whether a public wish is locked by Scheduled Countdown or Secret PIN.
 */
export function evaluateWishAccessLock(wish, customData = {}, options = {}) {
  const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
  const serverNow = new Date(nowMs).toISOString();
  const isOwner = Boolean(options.isOwner);
  const hasValidUnlockToken = Boolean(options.hasValidUnlockToken);

  const lockPinHash = String(wish?.lock_pin_hash || wish?.lockPinHash || '').trim();
  const lockPinHint = String(
    wish?.lock_pin_hint || wish?.lockPinHint ||
    customData?.surpriseLock?.pinHint || customData?.privacyLock?.pinHint || ''
  ).trim();
  const unlockAtRaw = String(
    wish?.unlock_at || wish?.unlockAt ||
    customData?.surpriseLock?.unlockAt || customData?.privacyLock?.unlockAt || ''
  ).trim();

  let unlockAtIso = '';
  let unlockAtMs = 0;
  if (unlockAtRaw) {
    const parsed = new Date(unlockAtRaw);
    if (!Number.isNaN(parsed.getTime())) {
      unlockAtIso = parsed.toISOString();
      unlockAtMs = parsed.getTime();
    }
  }

  const isTimeLocked = Boolean(unlockAtMs > 0 && nowMs < unlockAtMs);
  const isPinLocked = Boolean(lockPinHash);

  if (isOwner) {
    return {
      locked: false,
      lockType: null,
      isTimeLocked,
      isPinLocked,
      pinHint: lockPinHint,
      unlockAt: unlockAtIso,
      serverNow,
      ownerBypassAvailable: Boolean(isTimeLocked || isPinLocked)
    };
  }

  if (isTimeLocked) {
    return {
      locked: true,
      lockType: 'countdown',
      isTimeLocked: true,
      isPinLocked,
      pinRequired: isPinLocked,
      pinHint: '',
      unlockAt: unlockAtIso,
      serverNow
    };
  }

  if (isPinLocked && !hasValidUnlockToken) {
    return {
      locked: true,
      lockType: 'pin',
      isTimeLocked: false,
      isPinLocked: true,
      pinRequired: true,
      pinHint: lockPinHint,
      unlockAt: unlockAtIso,
      serverNow
    };
  }

  return {
    locked: false,
    lockType: null,
    isTimeLocked: false,
    isPinLocked,
    pinHint: lockPinHint,
    unlockAt: unlockAtIso,
    serverNow
  };
}

/**
 * Resolves a safe HTTPS OpenGraph cover image URL (never data: URIs, never private photos when locked).
 */
export function resolveSafeOgImageUrl({ customData = {}, template = null, origin = 'https://wishmagic.live', locked = false }) {
  const candidates = [];

  const pushIfHttpOrRel = (val) => {
    const str = String(val || '').trim();
    if (!str || str.startsWith('data:') || str.startsWith('blob:') || str.startsWith('javascript:')) return;
    candidates.push(str);
  };

  if (!locked) {
    pushIfHttpOrRel(customData.cover_photo);
    pushIfHttpOrRel(customData.photo_1);
    if (Array.isArray(customData.photos) && customData.photos.length > 0) {
      const p0 = customData.photos[0];
      if (typeof p0 === 'string') pushIfHttpOrRel(p0);
      else if (p0 && typeof p0 === 'object') {
        pushIfHttpOrRel(p0.displayUrl || p0.url || p0.src);
      }
    }
  }

  if (template) {
    pushIfHttpOrRel(template.thumbnail);
    if (Array.isArray(template.previewImages) && template.previewImages[0]) {
      pushIfHttpOrRel(template.previewImages[0]);
    }
  }

  pushIfHttpOrRel('/assets/file_ab2082.webp');

  const chosen = candidates[0] || '/assets/file_ab2082.webp';
  if (/^https?:\/\//i.test(chosen)) return chosen;
  const cleanOrigin = String(origin || 'https://wishmagic.live').replace(/\/$/, '');
  return `${cleanOrigin}${chosen.startsWith('/') ? '' : '/'}${chosen}`;
}

/**
 * Builds complete, privacy-aware WhatsApp / OpenGraph / Twitter meta tags for a wish page.
 */
export function buildWishSocialPreviewMeta({ wish, customData = {}, template = null, origin = 'https://wishmagic.live', lockState = null, allowIndexing = true }) {
  const recipientName = sanitizePlainText(
    customData.recipient_name || customData.recipientName || wish?.recipient_name || wish?.recipientName || 'Someone Special',
    80
  ) || 'Someone Special';
  const senderName = sanitizePlainText(
    customData.sender_name || customData.senderName || wish?.buyer_name || wish?.buyerName || 'Someone Who Loves You',
    80
  ) || 'Someone Who Loves You';
  const occasion = sanitizePlainText(
    (template && template.category) || customData.occasion || 'Celebration',
    50
  ) || 'Celebration';

  const isLocked = Boolean(lockState && lockState.locked);
  const lockType = lockState && lockState.lockType;

  let pageTitle = `${recipientName}'s Special ${occasion} Surprise ✨ | WishMagic`;
  let metaDesc = `A personalized ${occasion.toLowerCase()} surprise crafted with love by ${senderName} for ${recipientName}. Tap to open music, photos & cherished memories!`;

  if (isLocked && lockType === 'countdown') {
    pageTitle = `⏳ A Surprise for ${recipientName} is Counting Down! | WishMagic`;
    metaDesc = `${senderName} scheduled a magical ${occasion.toLowerCase()} surprise for ${recipientName}. Tap to watch the live countdown unlock!`;
  } else if (isLocked && lockType === 'pin') {
    pageTitle = `🔒 Private Surprise for ${recipientName} | WishMagic`;
    metaDesc = `${senderName} sent a private passcode-protected surprise just for ${recipientName}. Tap to unlock!`;
  }

  const cleanOrigin = String(origin || 'https://wishmagic.live').replace(/\/$/, '');
  const canonicalUrl = `${cleanOrigin}/w/${encodeURIComponent(wish?.slug || wish?.id || '')}`;
  const coverPhoto = resolveSafeOgImageUrl({ customData, template, origin: cleanOrigin, locked: isLocked });
  const isPrivate = Boolean(
    wish?.is_private || wish?.isPrivate ||
    customData.isPrivate || customData.unlisted ||
    isLocked || !allowIndexing
  );
  const robotsContent = isPrivate ? 'noindex, nofollow' : 'index, follow';

  const safeTitle = escapeHtmlAttr(pageTitle);
  const safeDesc = escapeHtmlAttr(metaDesc);
  const safeUrl = escapeHtmlAttr(canonicalUrl);
  const safeImage = escapeHtmlAttr(coverPhoto);
  const safeRecipient = escapeHtmlAttr(recipientName);

  const metaHtml = `
  <!-- Server-Side Dynamic OpenGraph, WhatsApp & Social Preview Cards -->
  <meta name="description" content="${safeDesc}"/>
  <meta name="robots" content="${robotsContent}"/>
  <link rel="canonical" href="${safeUrl}"/>

  <!-- OpenGraph / WhatsApp / Facebook / Telegram Metadata -->
  <meta property="og:site_name" content="WishMagic"/>
  <meta property="og:type" content="website"/>
  <meta property="og:locale" content="en_IN"/>
  <meta property="og:url" content="${safeUrl}"/>
  <meta property="og:title" content="${safeTitle}"/>
  <meta property="og:description" content="${safeDesc}"/>
  <meta property="og:image" content="${safeImage}"/>
  <meta property="og:image:secure_url" content="${safeImage}"/>
  <meta property="og:image:width" content="1200"/>
  <meta property="og:image:height" content="630"/>
  <meta property="og:image:alt" content="Personalized surprise for ${safeRecipient}"/>

  <!-- Twitter / X Card Metadata -->
  <meta name="twitter:card" content="summary_large_image"/>
  <meta name="twitter:url" content="${safeUrl}"/>
  <meta name="twitter:title" content="${safeTitle}"/>
  <meta name="twitter:description" content="${safeDesc}"/>
  <meta name="twitter:image" content="${safeImage}"/>

  <!-- Schema.org JSON-LD Structured Data -->
  <script type="application/ld+json">
  ${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: pageTitle,
    description: metaDesc,
    url: canonicalUrl,
    image: coverPhoto,
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'All',
    author: {
      '@type': 'Person',
      name: senderName
    }
  }).replace(/</g, '\\u003c')}
  </script>`;

  return {
    pageTitle,
    safeTitle,
    metaDesc,
    canonicalUrl,
    coverPhoto,
    recipientName,
    senderName,
    occasion,
    metaHtml
  };
}

/**
 * Validates incoming recipient reaction & thank-you reply payload.
 */
export function validateReactionPayload(body = {}) {
  const emoji = String(body.emoji || '❤️').trim();
  if (!ALLOWED_REACTION_EMOJIS.includes(emoji)) {
    return {
      ok: false,
      code: 'INVALID_EMOJI',
      message: `Please pick a valid reaction emoji (${ALLOWED_REACTION_EMOJIS.join(' ')}).`
    };
  }
  const replyName = sanitizePlainText(body.replyName || body.name || '', 60);
  const replyMessage = sanitizePlainText(body.replyMessage || body.message || '', 400);
  return {
    ok: true,
    emoji,
    replyName,
    replyMessage
  };
}

/**
 * Summarizes reactions for a wish card on My Wishes dashboard.
 */
export function summarizeWishReactions(reactions = []) {
  const list = Array.isArray(reactions) ? reactions : [];
  const emojiCounts = {};
  for (const r of list) {
    const em = r.emoji || '❤️';
    emojiCounts[em] = (emojiCounts[em] || 0) + 1;
  }
  const sorted = [...list].sort((a, b) => {
    const tA = new Date(a.created_at || a.createdAt || 0).getTime();
    const tB = new Date(b.created_at || b.createdAt || 0).getTime();
    return tB - tA;
  });
  return {
    totalReactions: list.length,
    emojiCounts,
    latestReactions: sorted.slice(0, 5).map((r) => ({
      id: r.id,
      emoji: r.emoji || '❤️',
      replyName: r.reply_name || r.replyName || '',
      replyMessage: r.reply_message || r.replyMessage || '',
      createdAt: r.created_at || r.createdAt || ''
    }))
  };
}
