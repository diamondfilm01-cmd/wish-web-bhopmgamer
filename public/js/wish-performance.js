/**
 * WishMagic Performance & Speed Helpers (Part 56)
 * ===============================================
 * 1. WishImageOptimizer: Browser-side auto WebP resize & compression before upload (3x-10x faster uploads & wish loads)
 * 2. WishPrefetcher: Hover / touchstart prefetching for template preview & customizer routes
 * 3. WishLazyLoader: On-demand script loader for heavy secondary utilities
 * (No PWA / Service Worker / install prompt — pure web performance!)
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // 1. Browser-Side Auto Image Compression (WebP with JPEG fallback)
  // ---------------------------------------------------------------------------
  const WishImageOptimizer = {
    _supportsWebP: null,

    supportsWebPEncode() {
      if (this._supportsWebP !== null) return this._supportsWebP;
      try {
        const c = document.createElement('canvas');
        c.width = 2;
        c.height = 2;
        this._supportsWebP = c.toDataURL('image/webp').startsWith('data:image/webp');
      } catch (_) {
        this._supportsWebP = false;
      }
      return this._supportsWebP;
    },

    formatBytes(bytes) {
      const n = Number(bytes || 0);
      if (n < 1024) return n + ' B';
      if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
      return (n / (1024 * 1024)).toFixed(1) + ' MB';
    },

    /**
     * Compresses an uploaded image File to crisp WebP (<= maxDim px, quality 0.82).
     * Preserves animated GIFs and tiny (<140 KB) images untouched.
     */
    async compressFileToWebP(file, options = {}) {
      if (!file || !(file instanceof Blob)) {
        return { file, compressed: false, originalBytes: 0, compressedBytes: 0, savedPercent: 0 };
      }
      const mime = String(file.type || '').toLowerCase();
      const origSize = file.size || 0;
      const maxDim = Number(options.maxDimension || 1600);
      const quality = Number(options.quality || 0.82);
      const skipUnderBytes = Number(options.skipUnderBytes || 140 * 1024);

      if (!mime.startsWith('image/') || mime === 'image/gif' || mime === 'image/svg+xml' || origSize <= skipUnderBytes) {
        return { file, compressed: false, originalBytes: origSize, compressedBytes: origSize, savedPercent: 0, format: mime };
      }

      let imgUrl = null;
      try {
        imgUrl = URL.createObjectURL(file);
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = (err) => reject(err);
          el.src = imgUrl;
        });
        URL.revokeObjectURL(imgUrl);
        imgUrl = null;

        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) {
          return { file, compressed: false, originalBytes: origSize, compressedBytes: origSize, savedPercent: 0 };
        }
        if (w > maxDim || h > maxDim) {
          const scale = Math.min(maxDim / w, maxDim / h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return { file, compressed: false, originalBytes: origSize, compressedBytes: origSize, savedPercent: 0 };
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        const targetMime = this.supportsWebPEncode() ? 'image/webp' : 'image/jpeg';
        const targetExt = targetMime === 'image/webp' ? '.webp' : '.jpg';

        const blob = await new Promise((resolve) => canvas.toBlob(resolve, targetMime, quality));
        if (!blob || blob.size >= origSize * 0.95) {
          return { file, compressed: false, originalBytes: origSize, compressedBytes: origSize, savedPercent: 0, format: mime };
        }

        const origName = String(file.name || 'photo').replace(/\.[^/.]+$/, '');
        const compressedFile = new File([blob], origName + targetExt, {
          type: targetMime,
          lastModified: Date.now()
        });
        const savedPercent = Math.max(1, Math.round(((origSize - blob.size) / origSize) * 100));
        const formatLabel = targetMime === 'image/webp' ? 'WebP' : 'JPEG';
        return {
          file: compressedFile,
          blob,
          compressed: true,
          originalBytes: origSize,
          compressedBytes: blob.size,
          savedPercent,
          format: targetMime,
          summary: `${this.formatBytes(origSize)} → ${this.formatBytes(blob.size)} ${formatLabel} (-${savedPercent}%)`
        };
      } catch (_) {
        return { file, compressed: false, originalBytes: origSize, compressedBytes: origSize, savedPercent: 0 };
      } finally {
        if (imgUrl) {
          try { URL.revokeObjectURL(imgUrl); } catch (_) {}
        }
      }
    },

    async fileToCompressedDataUrl(file, options = {}) {
      const res = await this.compressFileToWebP(file, options);
      const target = res.file || file;
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = reject;
        reader.readAsDataURL(target);
      });
      return { ...res, dataUrl };
    }
  };

  // ---------------------------------------------------------------------------
  // 2. Template Card Hover / Touchstart Prefetcher
  // ---------------------------------------------------------------------------
  const _prefetchedUrls = new Set();
  const _prefetchedTemplateApi = new Set();
  const MAX_PREFETCHES = 10;

  const WishPrefetcher = {
    prefetchUrl(href) {
      if (!href || _prefetchedUrls.size >= MAX_PREFETCHES || _prefetchedUrls.has(href)) return;
      try {
        const u = new URL(href, window.location.origin);
        if (u.origin !== window.location.origin) return;
        _prefetchedUrls.add(href);
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = u.href;
        link.as = 'document';
        document.head.appendChild(link);
      } catch (_) {}
    },

    prefetchTemplate(templateId) {
      const cleanId = String(templateId || '').trim();
      if (!cleanId || _prefetchedTemplateApi.size >= MAX_PREFETCHES || _prefetchedTemplateApi.has(cleanId)) return;
      _prefetchedTemplateApi.add(cleanId);
      try {
        fetch(`/api/templates/${encodeURIComponent(cleanId)}`, { priority: 'low' }).catch(() => {});
      } catch (_) {}
    },

    init() {
      if (typeof document === 'undefined' || window.__wmPrefetcherInit) return;
      window.__wmPrefetcherInit = true;
      const handleHint = (ev) => {
        const target = ev.target && ev.target.closest ? ev.target.closest('a[href], .template-card[data-id]') : null;
        if (!target) return;
        const tplId = target.getAttribute('data-id');
        if (tplId) {
          this.prefetchTemplate(tplId);
          return;
        }
        const href = target.getAttribute('href') || '';
        if (href.includes('customize.html') || href.includes('template-preview.html') || href.includes('/templates.html')) {
          this.prefetchUrl(href);
        }
      };
      document.addEventListener('pointerenter', handleHint, { capture: true, passive: true });
      document.addEventListener('touchstart', handleHint, { capture: true, passive: true });
    }
  };

  // ---------------------------------------------------------------------------
  // 3. On-Demand Lazy Script Loader
  // ---------------------------------------------------------------------------
  const _loadedScripts = new Map();
  const WishLazyLoader = {
    loadScriptOnce(src) {
      if (!src) return Promise.resolve(false);
      if (_loadedScripts.has(src)) return _loadedScripts.get(src);
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) {
        const p = Promise.resolve(true);
        _loadedScripts.set(src, p);
        return p;
      }
      const p = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => resolve(true);
        s.onerror = (e) => reject(e);
        document.head.appendChild(s);
      });
      _loadedScripts.set(src, p);
      return p;
    },
    loadScript(src) {
      return this.loadScriptOnce(src);
    }
  };

  if (typeof window !== 'undefined') {
    window.WishImageOptimizer = WishImageOptimizer;
    window.WishPrefetcher = WishPrefetcher;
    window.WishLazyLoader = WishLazyLoader;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => WishPrefetcher.init(), { once: true });
    } else {
      WishPrefetcher.init();
    }
  }
})();
