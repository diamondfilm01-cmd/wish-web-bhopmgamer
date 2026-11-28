/**
 * WishMagic 9:16 WhatsApp Status & Instagram Story Card Generator (Part 56)
 * =========================================================================
 * Pure HTML5 Canvas HD (1080x1920) vertical portrait story card renderer.
 * Zero external dependencies — generates a crisp shareable PNG with recipient name,
 * optional photo, heartfelt quote, sender credit, and subtle WishMagic branding.
 */
(function () {
  'use strict';

  const THEMES = {
    birthday: ['#1e1b4b', '#7e22ce', '#ec4899'],
    romantic: ['#4c0519', '#be123c', '#f43f5e'],
    anniversary: ['#2e1065', '#9333ea', '#f59e0b'],
    friendship: ['#0f172a', '#2563eb', '#06b6d4'],
    festival: ['#451a03', '#d97706', '#f43f5e'],
    default: ['#1e1b4b', '#9333ea', '#ec4899']
  };

  function pickTheme(wish) {
    const raw = String(
      wish?.category || wish?.templateCategory || wish?.templateName || wish?.customData?.occasion || ''
    ).toLowerCase();
    if (raw.includes('love') || raw.includes('romant') || raw.includes('valentine') || raw.includes('crush')) return THEMES.romantic;
    if (raw.includes('anniv') || raw.includes('wed')) return THEMES.anniversary;
    if (raw.includes('friend') || raw.includes('bro')) return THEMES.friendship;
    if (raw.includes('diwali') || raw.includes('holi') || raw.includes('fest') || raw.includes('rakhi')) return THEMES.festival;
    if (raw.includes('birth')) return THEMES.birthday;
    return THEMES.default;
  }

  function extractWishDisplayData(wish = {}) {
    const cd = wish.customData || wish.custom_data || {};
    const recipient = String(cd.recipient_name || cd.recipientName || wish.recipientName || wish.recipient_name || 'Someone Special').trim();
    const sender = String(cd.sender_name || cd.senderName || wish.buyerName || wish.buyer_name || 'With Love').trim();
    const occasion = String(cd.occasion || wish.category || wish.templateName || 'Special Celebration').trim();
    const rawMsg = cd.message || cd.personal_message || cd.wishes || cd.wish_message || cd.letter || cd.letter_body || cd.note || cd.subtitle || '';
    const message = String(rawMsg || `Wishing you endless joy, love, and magical moments, ${recipient}!`).replace(/<[^>]*>/g, '').trim();
    const photo = cd.hero_photo || cd.photo_1 || cd.cover_photo || cd.recipient_photo || cd.main_photo || cd.image_1 || wish.thumbnail || '';
    const slug = wish.slug || wish.id || '';
    return { recipient, sender, occasion, message, photo, slug };
  }

  function loadSingleImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 4500);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.src = src;
    });
  }

  async function loadImageCorsSafe(src) {
    if (!src) return null;
    const direct = await loadSingleImage(src);
    if (direct) return direct;
    if (/^https?:\/\//i.test(src) && typeof window !== 'undefined' && window.location) {
      const proxyUrl = `/api/media/safe-img?u=${encodeURIComponent(src)}`;
      return await loadSingleImage(proxyUrl);
    }
    return null;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const word of words) {
      const test = current ? current + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
        if (lines.length >= maxLines - 1) break;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    if (lines.length > maxLines) {
      lines.length = maxLines;
    }
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, '') + '…';
    }
    return lines;
  }

  const WishStoryCard = {
    async renderToBlob(wish = {}) {
      const W = 1080;
      const H = 1920;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      const [c1, c2, c3] = pickTheme(wish);
      const info = extractWishDisplayData(wish);

      // 1. Rich 9:16 Gradient Backdrop
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, c1);
      bg.addColorStop(0.55, c2);
      bg.addColorStop(1, c3);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 2. Soft Luminous Bokeh Orbs
      const orbs = [
        { x: 180, y: 260, r: 280, a: 0.14 },
        { x: 920, y: 520, r: 340, a: 0.12 },
        { x: 220, y: 1520, r: 320, a: 0.15 },
        { x: 880, y: 1680, r: 240, a: 0.12 }
      ];
      for (const orb of orbs) {
        const g = ctx.createRadialGradient(orb.x, orb.y, 10, orb.x, orb.y, orb.r);
        g.addColorStop(0, `rgba(255,255,255,${orb.a})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Decorative Sparkles
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197) % 980) + 50;
        const sy = ((i * 313) % 1780) + 70;
        const sr = (i % 3) + 2;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Outer Frosted Card Frame
      drawRoundedRect(ctx, 72, 130, W - 144, H - 290, 56);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.stroke();

      // 5. Top Occasion Badge
      const badgeText = ('✨ ' + info.occasion.toUpperCase()).slice(0, 32);
      ctx.font = '700 30px system-ui, -apple-system, sans-serif';
      const badgeW = Math.min(760, ctx.measureText(badgeText).width + 80);
      drawRoundedRect(ctx, (W - badgeW) / 2, 210, badgeW, 74, 37);
      ctx.fillStyle = 'rgba(255,255,255,0.20)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, W / 2, 248);

      // 6. Optional Circular Portrait Photo (or Festive Star Emblem)
      const img = await loadImageCorsSafe(info.photo);
      const photoCenterY = 535;
      const photoRadius = 185;
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, photoCenterY, photoRadius + 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(W / 2, photoCenterY, photoRadius, 0, Math.PI * 2);
      ctx.clip();
      if (img) {
        const scale = Math.max((photoRadius * 2) / img.width, (photoRadius * 2) / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, W / 2 - dw / 2, photoCenterY - dh / 2, dw, dh);
      } else {
        const emBg = ctx.createLinearGradient(W / 2 - photoRadius, photoCenterY - photoRadius, W / 2 + photoRadius, photoCenterY + photoRadius);
        emBg.addColorStop(0, '#f472b6');
        emBg.addColorStop(1, '#fbbf24');
        ctx.fillStyle = emBg;
        ctx.fillRect(W / 2 - photoRadius, photoCenterY - photoRadius, photoRadius * 2, photoRadius * 2);
        ctx.font = '700 140px system-ui, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('🎉', W / 2, photoCenterY + 12);
      }
      ctx.restore();

      // 7. Recipient Headline
      ctx.fillStyle = '#fde68a';
      ctx.font = '700 40px system-ui, -apple-system, sans-serif';
      ctx.fillText('A SPECIAL SURPRISE FOR', W / 2, 805);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 84px system-ui, -apple-system, sans-serif';
      const nameLines = wrapLines(ctx, info.recipient, W - 220, 2);
      let cursorY = 895;
      for (const nl of nameLines) {
        ctx.fillText(nl, W / 2, cursorY);
        cursorY += 96;
      }

      // 8. Quote Card Box
      const boxTop = cursorY + 25;
      const boxH = 440;
      drawRoundedRect(ctx, 128, boxTop, W - 256, boxH, 36);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '600 42px system-ui, -apple-system, sans-serif';
      const msgLines = wrapLines(ctx, `"${info.message}"`, W - 340, 6);
      const lineH = 60;
      const totalTextH = msgLines.length * lineH;
      let msgY = boxTop + (boxH - totalTextH) / 2 + 28;
      for (const line of msgLines) {
        ctx.fillText(line, W / 2, msgY);
        msgY += lineH;
      }

      // 9. Sender Credit
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '700 40px system-ui, -apple-system, sans-serif';
      ctx.fillText(`— With Love, ${info.sender} ❤️`, W / 2, boxTop + boxH + 86);

      // 10. Subtle Viral Brand Footer
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = '700 32px system-ui, -apple-system, sans-serif';
      const brandLine = info.slug
        ? `✨ Created on WishMagic • /w/${info.slug}`
        : '✨ Created on WishMagic • wishmagic.live';
      ctx.fillText(brandLine.slice(0, 48), W / 2, H - 82);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.95));
      const safeName = info.recipient.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'celebration';
      return { blob, filename: `wishmagic-story-${safeName}.png` };
    },

    async downloadStoryCard(wish) {
      const { blob, filename } = await this.renderToBlob(wish);
      if (!blob) throw new Error('Could not generate story card.');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return { success: true, filename };
    },

    async shareOrDownloadStoryCard(wish) {
      const { blob, filename } = await this.renderToBlob(wish);
      if (!blob) throw new Error('Could not generate story card.');
      try {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'WishMagic Story Card ✨',
            text: 'Made with WishMagic ✨'
          });
          return { success: true, method: 'share', filename };
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return { success: false, cancelled: true };
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return { success: true, method: 'download', filename };
    }
  };

  if (typeof window !== 'undefined') {
    window.WishStoryCard = WishStoryCard;
  }
})();
