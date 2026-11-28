(function(window2) {
  "use strict";
  let currentWishData = null;
  let currentRawWish = null;
  let currentTemplate = null;
  let isSoundtrackPlaying = false;
  let activeAudioElement = null;
  let webAudioSynth = null;
  let countdownTimerInterval = null;
  let midnightTransitionTimeout = null;
  let simulatedStatusOverride = null;
  let candleBlown = false;
  let envelopeOpened = false;
  function extractCustomDataObject(wishObj) {
    if (!wishObj) return {};
    let cd = {};
    if (wishObj.customData && typeof wishObj.customData === "object") {
      cd = { ...wishObj.customData };
    } else if (typeof wishObj.customData === "string") {
      try {
        cd = JSON.parse(wishObj.customData);
      } catch (e) {
      }
    } else if (wishObj.custom_data && typeof wishObj.custom_data === "object") {
      cd = { ...wishObj.custom_data };
    } else if (typeof wishObj.custom_data === "string") {
      try {
        cd = JSON.parse(wishObj.custom_data);
      } catch (e) {
      }
    }
    const recipient = cd.recipient_name || cd.recipientName || wishObj.recipientName || wishObj.recipient_name || "Someone Special";
    const sender = cd.sender_name || cd.senderName || wishObj.buyerName || wishObj.buyer_name || "";
    const date = cd.event_date || cd.eventDate || cd.dob || cd.birth_date || wishObj.eventDate || wishObj.event_date || "";
    const message = cd.custom_message || cd.customMessage || cd.message || wishObj.customMessage || "";
    return {
      ...cd,
      recipient_name: recipient,
      recipientName: recipient,
      sender_name: sender,
      senderName: sender,
      event_date: date,
      eventDate: date,
      custom_message: message,
      customMessage: message,
      templateId: wishObj.templateId || wishObj.template_id || cd.templateId || "tpl_glitter_birthday"
    };
  }
  document.addEventListener("DOMContentLoaded", async () => {
    const pathParts = window2.location.pathname.split("/").filter(Boolean);
    let wishId = null;
    if ((pathParts[0] === "w" || pathParts[0] === "wish") && pathParts[1]) {
      wishId = decodeURIComponent(pathParts[1]);
    } else {
      const urlParams = new URLSearchParams(window2.location.search);
      wishId = urlParams.get("id");
    }
    if (window2.location.search.includes("preview=true") || window2.name === "wish-preview-frame") {
      window2.addEventListener("message", (event) => {
        if (event.data && (event.data.type === "WISHMAGIC_INIT" || event.data.type === "WISHMAGIC_LIVE_UPDATE")) {
          const payload = event.data.payload || {};
          currentWishData = extractCustomDataObject(payload);
          renderWishLifecycleRouter(currentWishData, currentTemplate);
        }
      });
    }
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && currentWishData) {
        console.log("[WishLifecycle] Tab resumed, re-evaluating lifecycle boundary status...");
        renderWishLifecycleRouter(currentWishData, currentTemplate);
      }
    });
    if (window2.__SSR_WISH_DATA__ && window2.__SSR_WISH_DATA__.wish) {
      currentRawWish = window2.__SSR_WISH_DATA__.wish;
      currentTemplate = window2.__SSR_WISH_DATA__.template || null;
      window2.currentRawWish = currentRawWish;
      window2.currentTemplate = currentTemplate;
      currentWishData = extractCustomDataObject(currentRawWish);
      renderWishLifecycleRouter(currentWishData, currentTemplate);
      return;
    }
    if (!wishId) {
      console.log("No wish ID specified, displaying fallback celebration demo");
      loadDemoCelebrationWish();
      return;
    }
    try {
      let res = await fetch(`/api/public/wishes/${encodeURIComponent(wishId)}`);
      if (!res.ok) {
        res = await fetch(`/api/wishes/${encodeURIComponent(wishId)}`, { credentials: "include" });
      }
      const result = await res.json();
      if (!result.success || !result.wish) {
        showErrorScreen();
        return;
      }
      currentRawWish = result.wish;
      const wish = result.wish;
      const template = result.template;
      const customData = extractCustomDataObject(wish);
      if (!template && wish.templateId) {
        try {
          const tRes = await fetch(`/api/templates/${encodeURIComponent(wish.templateId)}`);
          const tResult = await tRes.json();
          if (tResult.success && tResult.template) {
            currentTemplate = tResult.template;
          }
        } catch (e) {
        }
      } else {
        currentTemplate = template;
      }
      window2.currentRawWish = currentRawWish;
      window2.currentTemplate = currentTemplate;
      renderWishLifecycleRouter(customData, currentTemplate);
    } catch (err) {
      console.error("Error loading wish experience:", err);
      showErrorScreen();
    }
  });
  function showErrorScreen() {
    const loadingScreen = document.getElementById("wish-loading-screen");
    const errorScreen = document.getElementById("wish-error-screen");
    if (loadingScreen) loadingScreen.classList.add("hidden");
    if (errorScreen) errorScreen.classList.remove("hidden");
  }
  function isCreatorPreviewMode() {
    const urlParams = new URLSearchParams(window2.location.search);
    return urlParams.get("preview") === "true" || urlParams.get("preview") === "1" || urlParams.get("creatorPreview") === "1" || urlParams.get("creatorPreview") === "true" || urlParams.get("creator_preview") === "1" || urlParams.get("creator_preview") === "true" || urlParams.get("mode") === "creator-preview" || window2.name === "wish-preview-frame" || window2.WISHMAGIC_PREVIEW_MODE === true;
  }
  function loadDemoCelebrationWish() {
    const demoData = {
      recipient_name: "Kritika",
      sender_name: "Ankit",
      custom_message: "May this year bring you boundless happiness, thrilling adventures, and every dream you whisper to the stars! You make every day brighter and more joyful.",
      event_date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
      cover_photo: "/assets/file_ab2082.webp",
      photos: [
        { id: "p1", url: "/assets/file_ab2082.webp", name: "Golden Hour Laughs", caption: "Sunsets & Unstoppable Smiles" },
        { id: "p2", url: "https://images.unsplash.com/photo-1513151233558-d860c5398176?w=800&auto=format&fit=crop&q=80", name: "Celebration Sparks", caption: "Midnight Confetti Magic" }
      ],
      music: {
        enabled: true,
        name: "Celebration Acoustic Strings",
        trackId: "celebration-strings"
      },
      voice_note: {
        enabled: false
      },
      themeConfig: {
        preset: "magical",
        colors: {
          primary: "#ec4899",
          secondary: "#a855f7",
          accent: "#fbbf24",
          background: "#0d0417",
          surface: "#1e0b36",
          text: "#ffffff"
        }
      },
      sections: [
        { id: "hero", name: "Hero Surprise", enabled: true, order: 0 },
        { id: "message", name: "Heartfelt Letter", enabled: true, order: 1 },
        { id: "gallery", name: "Photo Keepsakes", enabled: true, order: 2 },
        { id: "memories", name: "Memories Reel", enabled: true, order: 3 },
        { id: "countdown", name: "Countdown", enabled: true, order: 4 },
        { id: "finale", name: "Celebration Finale", enabled: true, order: 5 }
      ]
    };
    renderWishLifecycleRouter(demoData, {
      id: "tpl_glitter_birthday",
      name: "Glitter Birthday Bash 3D"
    });
  }
  function renderWishLifecycleRouter(customData, template) {
    currentWishData = customData;
    currentTemplate = template;
    const eventDate = customData.event_date || customData.eventDate || "";
    const isCreatorPreview = isCreatorPreviewMode();
    let status = "active";
    if (window2.WishLifecycle && typeof window2.WishLifecycle.getWishStatus === "function") {
      status = window2.WishLifecycle.getWishStatus(customData);
    }
    if (simulatedStatusOverride && isCreatorPreview) {
      status = simulatedStatusOverride;
    }
    if (countdownTimerInterval) {
      clearInterval(countdownTimerInterval);
      countdownTimerInterval = null;
    }
    if (midnightTransitionTimeout) {
      clearTimeout(midnightTransitionTimeout);
      midnightTransitionTimeout = null;
    }
    applyRecipientTheme(customData);
    renderCreatorPreviewToolbar(status, isCreatorPreview);
    if (!isCreatorPreview && currentRawWish && currentRawWish.locked) {
      if (window2.WishEngagementUI && typeof window2.WishEngagementUI.renderLockScreen === "function") {
        window2.WishEngagementUI.renderLockScreen(currentRawWish);
        const loadingScreen = document.getElementById("wish-loading-screen");
        if (loadingScreen) loadingScreen.classList.add("hidden");
        return;
      }
    } else if (window2.WishEngagementUI && typeof window2.WishEngagementUI.hideLockScreen === "function") {
      window2.WishEngagementUI.hideLockScreen();
      if (!isCreatorPreview && currentRawWish && (currentRawWish.slug || currentRawWish.id)) {
        window2.WishEngagementUI.mountForUnlockedWish(currentRawWish, customData);
      }
    }
    const sanitizedData = window2.WishLifecycle ? window2.WishLifecycle.sanitizeWishDataForStatus(customData, status, isCreatorPreview) : customData;
    if (status === "upcoming" && !isCreatorPreview) {
      renderUpcomingExperience(sanitizedData, template, eventDate);
    } else if ((status === "expired" || sanitizedData.is_expired || sanitizedData.redirect_to_home) && !isCreatorPreview) {
      window2.location.replace("/");
      return;
    } else {
      renderActiveWishStoryExperience(sanitizedData, template, eventDate, isCreatorPreview);
    }
    const wishObj = currentRawWish || { customData: sanitizedData, tier: sanitizedData.tier || "free" };
    updateWatermarkPolicy(wishObj);
    revealExperienceContainer();
  }
  function applyRecipientTheme(customData) {
    if (!customData) return;
    const themeConfig = customData.themeConfig || {};
    const themeKey = customData.theme || themeConfig.preset || "magical";
    let resolvedConfig = themeConfig;
    if (window2.WishThemeEngine && typeof window2.WishThemeEngine.createThemeConfig === "function") {
      resolvedConfig = window2.WishThemeEngine.createThemeConfig(themeKey, themeConfig);
    }
    if (window2.WishThemeEngine && typeof window2.WishThemeEngine.generateThemeCSS === "function") {
      let themeStyleTag = document.getElementById("wishmagic-theme-styles");
      if (!themeStyleTag) {
        themeStyleTag = document.createElement("style");
        themeStyleTag.id = "wishmagic-theme-styles";
        document.head.appendChild(themeStyleTag);
      }
      themeStyleTag.textContent = window2.WishThemeEngine.generateThemeCSS(resolvedConfig);
    }
    if (window2.WishAnimationEngine && typeof window2.WishAnimationEngine.init === "function") {
      const animConfig = {
        entrance: customData.entranceAnimation || customData.pageEntrance || resolvedConfig.effects && resolvedConfig.effects.entrance || "fade-up",
        sectionTransition: customData.sectionTransition || customData.sectionReveal || resolvedConfig.effects && resolvedConfig.effects.sectionTransition || "slide",
        textReveal: customData.textReveal || resolvedConfig.effects && resolvedConfig.effects.textReveal || "fade",
        imageReveal: customData.imageReveal || resolvedConfig.effects && resolvedConfig.effects.imageReveal || "fade",
        particleType: customData.effects && customData.effects.particleType || resolvedConfig.effects && resolvedConfig.effects.particleType || "sparkles",
        intensity: customData.effects && customData.effects.intensity || resolvedConfig.effects && resolvedConfig.effects.intensity || "soft",
        primaryColor: customData.colors && customData.colors.primary || resolvedConfig.colors && resolvedConfig.colors.primary || "#ec4899",
        accentColor: customData.colors && customData.colors.accent || resolvedConfig.colors && resolvedConfig.colors.accent || "#fbbf24",
        secondaryColor: customData.colors && customData.colors.secondary || resolvedConfig.colors && resolvedConfig.colors.secondary || "#8b5cf6",
        interactiveBursts: customData.interactiveBursts !== false
      };
      window2.WishAnimationEngine.init(document, animConfig);
    }
  }
  function updateWatermarkPolicy(wish) {
    const footer = document.getElementById("wish-recipient-footer");
    if (!footer) return;
    let showWatermark = true;
    if (window2.WishFeatureAccess && typeof window2.WishFeatureAccess.shouldShowWatermark === "function") {
      showWatermark = window2.WishFeatureAccess.shouldShowWatermark(wish, window2.WishAuth && typeof window2.WishAuth.getCurrentUser === "function" ? window2.WishAuth.getCurrentUser() : null);
    } else {
      showWatermark = !(wish && (wish.tier === "vip" || wish.price > 0 || wish.customData && wish.customData.watermarkRemoved));
    }
    if (!showWatermark) {
      footer.style.display = "none";
      footer.classList.add("hidden");
    } else {
      footer.style.display = "block";
      footer.classList.remove("hidden");
    }
  }
  function revealExperienceContainer() {
    const loadingScreen = document.getElementById("wish-loading-screen");
    const container = document.getElementById("wish-experience-container");
    setTimeout(() => {
      if (loadingScreen) {
        loadingScreen.classList.add("opacity-0", "pointer-events-none");
        setTimeout(() => loadingScreen.classList.add("hidden"), 700);
      }
      if (container) {
        container.classList.remove("opacity-0");
        container.classList.add("opacity-100");
      }
    }, 350);
  }
  function renderCreatorPreviewToolbar(currentStatus, isCreatorPreview) {
    let bar = document.getElementById("creator-preview-lifecycle-bar");
    if (!isCreatorPreview) {
      if (bar) bar.remove();
      return;
    }
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "creator-preview-lifecycle-bar";
      bar.className = "fixed top-3 left-3 sm:left-6 z-50 flex items-center gap-2 pointer-events-auto";
      document.body.appendChild(bar);
    }
    const statusColors = {
      upcoming: "bg-purple-600 text-white",
      active: "bg-emerald-600 text-white",
      expired: "bg-rose-600 text-white"
    };
    bar.innerHTML = `
      <div class="flex items-center gap-2 p-1.5 sm:px-3 sm:py-1.5 rounded-full bg-black/80 backdrop-blur-xl border border-white/25 shadow-2xl text-xs text-white">
        <span class="text-xs">\u{1F441}\uFE0F</span>
        <span class="font-bold hidden md:inline">Creator Preview</span>
        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${statusColors[currentStatus] || "bg-purple-600"}">
          ${currentStatus}
        </span>
        
        <div class="h-3 w-[1px] bg-white/20 mx-0.5 hidden sm:block"></div>

        <!-- Simulation Switcher for Testing Part 7 -->
        <div class="flex items-center gap-1">
          <button onclick="WishRenderer.simulateLifecycleStatus('upcoming')" class="px-2 py-0.5 rounded-full text-[10px] font-bold ${currentStatus === "upcoming" ? "bg-purple-500 text-white" : "bg-white/10 hover:bg-white/20 text-white/80"}" title="Test Upcoming State">
            Upcoming
          </button>
          <button onclick="WishRenderer.simulateLifecycleStatus('active')" class="px-2 py-0.5 rounded-full text-[10px] font-bold ${currentStatus === "active" ? "bg-emerald-500 text-white" : "bg-white/10 hover:bg-white/20 text-white/80"}" title="Test Active State">
            Active
          </button>
          <button onclick="WishRenderer.simulateLifecycleStatus('expired')" class="px-2 py-0.5 rounded-full text-[10px] font-bold ${currentStatus === "expired" ? "bg-rose-500 text-white" : "bg-white/10 hover:bg-white/20 text-white/80"}" title="Test Expired State">
            Expired
          </button>
          ${simulatedStatusOverride ? `
            <button onclick="WishRenderer.simulateLifecycleStatus(null)" class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-black hover:bg-amber-300" title="Reset to Real Clock Time">
              \u21BA Real
            </button>
          ` : ""}
        </div>
      </div>
    `;
  }
  function renderUpcomingExperience(customData, template, eventDate) {
    const recipient = customData.recipient_name || customData.recipientName || "Someone Special";
    const formattedDate = window2.WishLifecycle ? window2.WishLifecycle.formatISTDate(eventDate) : eventDate;
    const musicPill = document.getElementById("floating-music-pill");
    if (musicPill) musicPill.classList.add("hidden");
    document.title = `\u2728 Something Special Is Waiting For ${recipient} | WishMagic`;
    const storyFlow = document.getElementById("wish-story-flow");
    if (!storyFlow) return;
    storyFlow.innerHTML = `
      <section class="w-full max-w-xl px-4 sm:px-6 py-12 flex flex-col items-center text-center my-auto">
        <!-- Occasion Pill -->
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-900/60 border border-purple-400/40 text-xs font-semibold text-purple-200 mb-6 backdrop-blur-xl shadow-xl animate-bounce-soft">
          <span>\u2728 Upcoming Celebration</span>
          <span class="text-amber-300">\u2726</span>
          <span>Unlocks ${escapeHTML(formattedDate)}</span>
        </div>

        <!-- Centerpiece Lock Icon / Envelope -->
        <div class="relative w-28 h-28 sm:w-32 sm:h-32 mb-6 flex items-center justify-center">
          <div class="absolute inset-0 rounded-full bg-gradient-to-tr from-purple-500/30 via-pink-500/30 to-amber-400/20 blur-2xl animate-pulse"></div>
          <div class="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/25 shadow-2xl flex items-center justify-center text-5xl">
            \u{1F381}
          </div>
        </div>

        <!-- Headline -->
        <h1 class="text-3xl sm:text-4xl md:text-5xl font-black font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-purple-200 via-pink-200 to-amber-200 mb-3">
          Something Special Is Waiting For <span class="text-pink-400 font-serifAccent italic">${escapeHTML(recipient)}</span>
        </h1>

        <p class="text-xs sm:text-sm text-purple-200/80 max-w-md mx-auto mb-8 font-medium leading-relaxed">
          A personalized celebration surprise has been prepared with immense love. It will automatically unlock when the celebration date begins (00:00 IST)!
        </p>

        <!-- Live Digital Countdown Card -->
        <div class="w-full rounded-3xl bg-white/10 backdrop-blur-2xl p-6 sm:p-8 border border-white/20 shadow-2xl mb-8">
          <span class="text-xs uppercase font-extrabold tracking-widest text-amber-300 block mb-4">Unlocking In</span>
          
          <div class="grid grid-cols-4 gap-2 sm:gap-4 max-w-sm mx-auto mb-2">
            <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
              <span id="upcoming-clock-days" class="text-2xl sm:text-3xl font-black font-display text-pink-300 block">00</span>
              <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Days</span>
            </div>
            <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
              <span id="upcoming-clock-hours" class="text-2xl sm:text-3xl font-black font-display text-purple-300 block">00</span>
              <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Hours</span>
            </div>
            <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
              <span id="upcoming-clock-mins" class="text-2xl sm:text-3xl font-black font-display text-cyan-300 block">00</span>
              <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Mins</span>
            </div>
            <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
              <span id="upcoming-clock-secs" class="text-2xl sm:text-3xl font-black font-display text-amber-300 block">00</span>
              <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Secs</span>
            </div>
          </div>

          <p class="text-[11px] text-white/50 font-mono mt-3">Target Date: ${escapeHTML(formattedDate)} \u2022 Asia/Kolkata (IST)</p>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-sm mb-6">
          <button onclick="WishRenderer.unwrapNow()" class="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-pink-500 via-purple-600 to-amber-400 hover:opacity-95 text-white font-extrabold text-sm shadow-xl shadow-pink-500/25 transition active:scale-95 cursor-pointer flex items-center justify-center gap-2">
            <span>\u2728 Unwrap Surprise Now</span>
            <span class="text-xs font-mono">\u2192</span>
          </button>
        </div>

        <div class="p-4 rounded-2xl bg-white/5 border border-white/10 max-w-sm text-xs text-white/70">
          \u{1F4A1} Tap <strong>Unwrap Surprise Now</strong> to open the full personalized celebration website instantly, or wait for midnight to unlock!
        </div>
      </section>
    `;
    setupUpcomingCountdown(eventDate);
  }
  function unwrapNow() {
    triggerConfettiBurst(120);
    renderActiveWishStoryExperience(currentWishData, currentTemplate, currentWishData.event_date || "", isCreatorPreviewMode());
    revealExperienceContainer();
  }
  function setupUpcomingCountdown(eventDate) {
    if (!window2.WishLifecycle) return;
    const { startMs } = window2.WishLifecycle.getSpecialDateBoundaries(eventDate);
    function tick() {
      const { days, hours, minutes, seconds, isDone } = window2.WishLifecycle.getCountdownTo(startMs);
      const dEl = document.getElementById("upcoming-clock-days");
      const hEl = document.getElementById("upcoming-clock-hours");
      const mEl = document.getElementById("upcoming-clock-mins");
      const sEl = document.getElementById("upcoming-clock-secs");
      if (dEl) dEl.textContent = days;
      if (hEl) hEl.textContent = hours;
      if (mEl) mEl.textContent = minutes;
      if (sEl) sEl.textContent = seconds;
      if (isDone) {
        if (countdownTimerInterval) clearInterval(countdownTimerInterval);
        triggerConfettiBurst(120);
        setTimeout(() => {
          renderWishLifecycleRouter(currentWishData, currentTemplate);
        }, 1e3);
      }
    }
    tick();
    countdownTimerInterval = setInterval(tick, 1e3);
  }
  function renderExpiredExperience(customData, template, eventDate) {
    const recipient = customData.recipient_name || customData.recipientName || "Someone Special";
    const formattedDate = window2.WishLifecycle ? window2.WishLifecycle.formatISTDate(eventDate) : eventDate;
    const musicPill = document.getElementById("floating-music-pill");
    if (musicPill) musicPill.classList.add("hidden");
    document.title = `\u{1F319} Wish Ended for ${recipient} | WishMagic`;
    const storyFlow = document.getElementById("wish-story-flow");
    if (!storyFlow) return;
    storyFlow.innerHTML = `
      <section class="w-full max-w-xl px-4 sm:px-6 py-16 flex flex-col items-center text-center my-auto">
        <!-- Occasion Pill -->
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-950/60 border border-rose-500/40 text-xs font-semibold text-rose-300 mb-6 backdrop-blur-xl shadow-xl">
          <span>\u{1F319} Celebration Concluded</span>
          <span class="text-rose-400">\u2726</span>
          <span>Celebrated on ${escapeHTML(formattedDate)}</span>
        </div>

        <!-- Centerpiece Starlight Icon -->
        <div class="relative w-28 h-28 mb-6 flex items-center justify-center">
          <div class="absolute inset-0 rounded-full bg-rose-600/20 blur-2xl"></div>
          <div class="relative w-24 h-24 rounded-full bg-white/10 backdrop-blur-2xl border border-white/20 shadow-2xl flex items-center justify-center text-5xl">
            \u2728
          </div>
        </div>

        <!-- Headline -->
        <h1 class="text-3xl sm:text-4xl md:text-5xl font-black font-display tracking-tight text-white mb-3">
          This Wish Has Ended
        </h1>

        <p class="text-sm sm:text-base text-purple-200/85 max-w-md mx-auto mb-6 font-medium leading-relaxed">
          Some moments are meant to be remembered forever. This special wish was available for <strong class="text-pink-300">${escapeHTML(recipient)}</strong> on <strong class="text-white">${escapeHTML(formattedDate)}</strong> and has completed its celebration period.
        </p>

        <div class="p-6 rounded-3xl bg-white/5 backdrop-blur-xl border border-white/15 max-w-md text-xs text-white/70 space-y-2 mb-8">
          <p class="font-serifAccent italic text-sm text-pink-200">"Memories made with love shine brightest in the heart."</p>
          <p class="text-[11px] text-white/50">Private media and greetings are safely locked to preserve intimacy and privacy.</p>
        </div>

        <a href="/" class="px-6 py-3 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-bold transition shadow-lg">
          Create a New Wish For Someone Special \u2728
        </a>
      </section>
    `;
  }
  function renderActiveWishStoryExperience(customData, template, eventDate, isCreatorPreview) {
    let normalized = customData;
    if (window2.WishContentNormalizer && typeof window2.WishContentNormalizer.normalizeWishContent === "function") {
      normalized = window2.WishContentNormalizer.normalizeWishContent(customData, template);
    }
    let mediaState = null;
    if (window2.WishMediaSystem && typeof window2.WishMediaSystem.normalizeMediaState === "function") {
      mediaState = window2.WishMediaSystem.normalizeMediaState(normalized);
    } else {
      mediaState = {
        coverPhoto: normalized.cover_photo || (normalized.photos && normalized.photos[0] ? normalized.photos[0].url : null),
        photos: normalized.photos || [],
        music: normalized.music || { enabled: true, name: "Celebration Soundtrack" },
        voiceNote: normalized.voice_note || { enabled: false },
        galleryLayout: normalized.galleryLayout || "grid"
      };
    }
    const recipientName = normalized.recipient_name || normalized.recipientName || "Someone Special";
    const senderName = normalized.sender_name || normalized.senderName || "A Cherished Friend";
    const message = normalized.custom_message || normalized.customMessage || "May your day sparkle with joy!";
    document.title = `${recipientName}'s Celebration \u2728 A Special Gift from ${senderName}`;
    setupSoundtrackAudio(mediaState.music);
    const storyFlow = document.getElementById("wish-story-flow");
    if (!storyFlow) return;
    storyFlow.innerHTML = "";
    const RENDERER_FOLDER_MAP = {
      "tpl_glitter_birthday": "tpl_glitter_birthday",
      "glitter-birthday-blast": "tpl_glitter_birthday",
      "glitter-birthday-bash-3d": "tpl_glitter_birthday",
      "tpl_romantic_starlight": "tpl_romantic_scrapbook",
      "romantic-starlight": "tpl_romantic_scrapbook",
      "tpl_romantic_scrapbook": "tpl_romantic_scrapbook",
      "tpl_golden_elegance": "tpl_golden_anniversary",
      "golden-elegance-anniversary": "tpl_golden_anniversary",
      "tpl_golden_anniversary": "tpl_golden_anniversary",
      "tpl_neon_party": "tpl_cosmic_aurora",
      "neon-night-celebration": "tpl_cosmic_aurora",
      "tpl_cosmic_aurora": "tpl_cosmic_aurora",
      "tpl_parents_tribute": "tpl_parents_tribute",
      "dearest-parents-tribute": "tpl_parents_tribute",
      "tpl_midnight_countdown": "tpl_midnight_countdown",
      "midnight-celebration-countdown": "tpl_midnight_countdown",
      "tpl_friendship_chronicles": "tpl_friendship_chronicles",
      "forever-friends-funhouse": "tpl_friendship_chronicles",
      "tpl_festive_lights": "tpl_golden_anniversary",
      "royal-festival-celebration": "tpl_golden_anniversary"
    };
    const isVersionLikeId = (val) => {
      const s = String(val || "").trim();
      return s.startsWith("ver_") || s.startsWith("tv_");
    };
    const realTplId = (template && template.templateId && !isVersionLikeId(template.templateId) ? template.templateId : "") || (currentRawWish && currentRawWish.templateId && !isVersionLikeId(currentRawWish.templateId) ? currentRawWish.templateId : "") || (normalized.templateId && !isVersionLikeId(normalized.templateId) ? normalized.templateId : "") || (template && template.id && !isVersionLikeId(template.id) ? template.id : "") || "tpl_glitter_birthday";
    const realVerId = (template && template.currentVersionId && String(template.currentVersionId).startsWith("ver_") ? template.currentVersionId : "") || (currentRawWish && currentRawWish.templateVersionId && String(currentRawWish.templateVersionId).startsWith("ver_") ? currentRawWish.templateVersionId : "") || (normalized.templateVersionId && String(normalized.templateVersionId).startsWith("ver_") ? normalized.templateVersionId : "") || (normalized.template_version_id && String(normalized.template_version_id).startsWith("ver_") ? normalized.template_version_id : "") || (template && template.id && String(template.id).startsWith("ver_") ? template.id : "") || "";
    const rawFolderCands = [
      template && template.folder,
      template && template.slug,
      realTplId,
      template && !isVersionLikeId(template.id) ? template.id : ""
    ].map((v) => String(v || "").trim().replace(/^\/+/, "").replace(/^(?:templates-store|templates)\/+/, "").replace(/\/+$/, "")).filter((v) => v && !isVersionLikeId(v));
    let cleanFolder = rawFolderCands[0] || realTplId || "tpl_glitter_birthday";
    for (const c of rawFolderCands) {
      if (RENDERER_FOLDER_MAP[c.toLowerCase()]) {
        cleanFolder = RENDERER_FOLDER_MAP[c.toLowerCase()];
        break;
      }
    }
    const entryFile = template && (template.entryFile || template.entry_file) || "index.html";
    const candidatePreviewUrl = template && template.previewUrl || normalized.previewUrl || "";
    let baseRuntimeUrl = "";
    if (candidatePreviewUrl && String(candidatePreviewUrl).includes("/versions/ver_")) {
      baseRuntimeUrl = candidatePreviewUrl;
    } else if (realVerId && String(realVerId).startsWith("ver_") && realTplId) {
      baseRuntimeUrl = `/api/templates/${encodeURIComponent(realTplId)}/versions/${encodeURIComponent(realVerId)}/preview/${entryFile}`;
    } else {
      baseRuntimeUrl = `/templates-store/${cleanFolder}/${entryFile}`;
    }
    const relSlug = String(
      normalized.relationshipSlug || normalized.relationship || currentRawWish && currentRawWish.effectiveConfig && currentRawWish.effectiveConfig.relationshipSlug || ""
    ).trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const declaredVarId = String(
      normalized.declaredVariantId || normalized.variantSlug || normalized.variantId || normalized.variant || relSlug || ""
    ).trim();
    let customRuntimeUrl = baseRuntimeUrl;
    if (declaredVarId || relSlug) {
      const sep = customRuntimeUrl.includes("?") ? "&" : "?";
      const qParts = [];
      if (declaredVarId) qParts.push(`variant=${encodeURIComponent(declaredVarId)}`);
      if (relSlug) qParts.push(`rel=${encodeURIComponent(relSlug)}`);
      customRuntimeUrl = `${customRuntimeUrl}${sep}${qParts.join("&")}`;
    }
    const wishEffCfg = currentRawWish && currentRawWish.effectiveConfig || template && {
      visibilityMap: template.visibilityMap || {},
      disabledIds: Array.isArray(template.disabledIds) ? template.disabledIds : []
    } || {};
    const wishDisabledSet = new Set(Array.isArray(wishEffCfg.disabledIds) ? wishEffCfg.disabledIds : []);
    if (wishEffCfg.visibilityMap && typeof wishEffCfg.visibilityMap === "object") {
      Object.entries(wishEffCfg.visibilityMap).forEach(([k, v]) => {
        if (v === false) wishDisabledSet.add(k);
      });
    }
    const renderFallbackStorySections = () => {
      const orderedSections = getOrderedSections(normalized, template).filter((sec) => sec && !wishDisabledSet.has(sec.id));
      orderedSections.forEach((sec) => {
        if (!sec.enabled || wishDisabledSet.has(sec.id)) return;
        const secWrapper = document.createElement("section");
        secWrapper.id = `section-${sec.id}`;
        secWrapper.className = "w-full max-w-2xl px-4 sm:px-6 py-6 sm:py-8 flex flex-col items-center transition-all duration-500";
        switch (sec.id) {
          case "hero":
            secWrapper.innerHTML = buildHeroSectionHTML(normalized, template, mediaState);
            break;
          case "message":
          case "special_message":
            secWrapper.innerHTML = buildMessageSectionHTML(normalized, recipientName, senderName, message);
            break;
          case "gallery":
          case "photo_gallery":
            secWrapper.innerHTML = buildGallerySectionHTML(mediaState, sec.layout || normalized.gallery_layout || "polaroid");
            break;
          case "memories":
            if (mediaState.photos && mediaState.photos.length > 0) {
              secWrapper.innerHTML = buildMemoriesSectionHTML(mediaState);
            } else {
              return;
            }
            break;
          case "voice":
          case "voice_note":
            if (mediaState.voiceNote && mediaState.voiceNote.enabled && (mediaState.voiceNote.src || mediaState.voiceNote.url)) {
              secWrapper.innerHTML = buildVoiceNoteSectionHTML(mediaState.voiceNote, senderName);
            } else {
              return;
            }
            break;
          case "countdown":
            if (eventDate) {
              secWrapper.innerHTML = buildCountdownSectionHTML(eventDate, recipientName);
            } else {
              return;
            }
            break;
          case "timeline":
            if (normalized.timeline && Array.isArray(normalized.timeline) && normalized.timeline.length > 0) {
              secWrapper.innerHTML = buildTimelineSectionHTML(normalized.timeline);
            } else {
              return;
            }
            break;
          case "open_when":
            if (normalized.open_when_cards && Array.isArray(normalized.open_when_cards) && normalized.open_when_cards.length > 0) {
              secWrapper.innerHTML = buildOpenWhenSectionHTML(normalized.open_when_cards, senderName);
            } else {
              return;
            }
            break;
          case "secret_message":
            if (normalized.secret_message && (normalized.secret_message.secretText || normalized.secret_message.title)) {
              secWrapper.innerHTML = buildSecretMessageSectionHTML(normalized.secret_message, recipientName);
            } else {
              return;
            }
            break;
          case "finale":
          case "final_surprise":
            secWrapper.innerHTML = buildFinaleSectionHTML(recipientName, senderName, normalized.finale);
            break;
          default:
            if (isCreatorPreview) {
              console.info(`[WishRenderer] Note: Custom section "${sec.id}" rendered using default wrapper`);
            }
            break;
        }
        if (secWrapper.innerHTML && secWrapper.innerHTML.trim().length > 0) {
          storyFlow.appendChild(secWrapper);
        }
      });
    };
    storyFlow.className = "w-full min-h-screen flex flex-col items-center p-0 m-0";
    const customStage = document.createElement("section");
    customStage.id = "section-custom-template-runtime";
    customStage.className = "w-full min-h-screen flex flex-col items-center p-0 m-0";
    customStage.innerHTML = `
      <div class="w-full min-h-screen overflow-hidden bg-black/20">
        <iframe id="wish-custom-template-iframe" src="${customRuntimeUrl}" class="w-full min-h-screen h-screen border-0 bg-transparent" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads allow-popups-to-escape-sandbox" title="Celebration Experience"></iframe>
      </div>
    `;
    storyFlow.appendChild(customStage);
    const customIframe = customStage.querySelector("#wish-custom-template-iframe");
    if (customIframe) {
      const buildEffectiveIframePayload = () => {
        const tplFields = template && (template.fields || template.detectedFields) || [];
        const effCfg = currentRawWish && currentRawWish.effectiveConfig || template && {
          visibilityMap: template.visibilityMap || {},
          disabledIds: Array.isArray(template.disabledIds) ? template.disabledIds : [],
          sections: Array.isArray(template.sections) ? template.sections : [],
          actions: Array.isArray(template.actions) ? template.actions : []
        } || {};
        const custHiddenSecs = Array.isArray(normalized._hiddenSections) ? normalized._hiddenSections : Array.isArray(normalized.hiddenSections) ? normalized.hiddenSections : [];
        const custHiddenFields = Array.isArray(normalized._hiddenFields) ? normalized._hiddenFields : Array.isArray(normalized.hiddenFields) ? normalized.hiddenFields : [];
        const custDisabledFromSecs = Array.isArray(normalized.sections) ? normalized.sections.filter((s) => s && s.id && s.enabled === false).map((s) => s.id) : [];
        const mergedDisabled = Array.from(/* @__PURE__ */ new Set([
          ...Array.isArray(effCfg.disabledIds) ? effCfg.disabledIds : [],
          ...custHiddenSecs,
          ...custDisabledFromSecs
        ]));
        let manifestVarMessages = {};
        let manifestVarAssets = {};
        try {
          const mf = template && template.manifest || {};
          const mfVars = mf.variants || {};
          let matchedMfVar = null;
          if (Array.isArray(mfVars)) {
            matchedMfVar = mfVars.find((v) => v && (String(v.id || "").toLowerCase() === declaredVarId.toLowerCase() || String(v.relationship || v.relationshipSlug || "").toLowerCase() === relSlug));
          } else if (mfVars && typeof mfVars === "object") {
            matchedMfVar = mfVars[declaredVarId] || mfVars[relSlug] || Object.values(mfVars).find((v) => v && (String(v.id || "").toLowerCase() === declaredVarId.toLowerCase() || String(v.relationship || v.relationshipSlug || "").toLowerCase() === relSlug));
          }
          if (matchedMfVar) {
            if (matchedMfVar.messages && typeof matchedMfVar.messages === "object") manifestVarMessages = matchedMfVar.messages;
            if (matchedMfVar.assets && typeof matchedMfVar.assets === "object") manifestVarAssets = matchedMfVar.assets;
          }
        } catch (_) {
        }
        const mergedMessages = {
          ...manifestVarMessages,
          ...normalized.messages && typeof normalized.messages === "object" ? normalized.messages : {}
        };
        const mergedAssets = {
          ...manifestVarAssets,
          ...normalized.assets && typeof normalized.assets === "object" ? normalized.assets : {}
        };
        const effectivePayload = {
          ...manifestVarMessages,
          ...normalized,
          recipient_name: recipientName,
          recipientName,
          sender_name: senderName,
          senderName,
          message: message || normalized.message || manifestVarMessages.message || manifestVarMessages.special_message || "",
          special_message: normalized.special_message || message || manifestVarMessages.special_message || manifestVarMessages.message || "",
          relationship: normalized.relationship || relSlug || "",
          relationshipSlug: relSlug || normalized.relationship || "",
          variant: declaredVarId || relSlug || "",
          variantId: declaredVarId || normalized.variantId || relSlug || "",
          declaredVariantId: declaredVarId || relSlug || "",
          messages: mergedMessages,
          assets: mergedAssets,
          _hiddenSections: custHiddenSecs,
          hiddenSections: custHiddenSecs,
          _hiddenFields: custHiddenFields,
          hiddenFields: custHiddenFields,
          visibilityMap: effCfg.visibilityMap || {},
          disabledIds: mergedDisabled,
          sections: Array.isArray(normalized.sections) && normalized.sections.length > 0 ? normalized.sections : Array.isArray(effCfg.sections) ? effCfg.sections : [],
          actions: Array.isArray(effCfg.actions) ? effCfg.actions : []
        };
        tplFields.forEach((tf) => {
          const fKey = tf && (tf.key || tf.id);
          if (fKey && tf.defaultValue !== void 0 && tf.defaultValue !== null && String(tf.defaultValue) !== "") {
            if (effectivePayload[fKey] === void 0 || effectivePayload[fKey] === null || String(effectivePayload[fKey]).trim() === "") {
              effectivePayload[fKey] = tf.defaultValue;
            }
          }
        });
        const activeCover = mediaState.coverPhoto || normalized.cover_photo || normalized.photo_1;
        if (activeCover) {
          effectivePayload.cover_photo = activeCover;
          effectivePayload.photo_1 = activeCover;
        }
        if (Array.isArray(mediaState.photos)) {
          mediaState.photos.forEach((ph, idx) => {
            const pUrl = ph && (ph.displayUrl || ph.url || ph.src);
            if (pUrl) {
              effectivePayload[`photo_${idx + 1}`] = pUrl;
            }
          });
        }
        if (mediaState.music && mediaState.music.src) {
          effectivePayload.bg_music = mediaState.music.src;
          effectivePayload.music_url = mediaState.music.src;
        }
        return effectivePayload;
      };
      const hydrateCustomIframe = () => {
        try {
          const effectivePayload = buildEffectiveIframePayload();
          const win = customIframe.contentWindow;
          const doc = customIframe.contentDocument || win && win.document;
          if (win) {
            win.__WISH_DATA__ = effectivePayload;
            win.WISH_DATA = effectivePayload;
            win.postMessage({ type: "WISHMAGIC_INIT", payload: effectivePayload }, "*");
            win.postMessage({ type: "WISHMAGIC_LIVE_UPDATE", payload: effectivePayload }, "*");
            win.postMessage({
              type: "WM_VARIANT_CHANGE",
              variantId: effectivePayload.declaredVariantId || effectivePayload.variantId,
              relationship: effectivePayload.relationshipSlug || effectivePayload.relationship,
              payload: effectivePayload
            }, "*");
          }
          if (doc) {
            if (doc.body && (effectivePayload.relationshipSlug || effectivePayload.declaredVariantId)) {
              doc.body.setAttribute("data-wm-relationship", effectivePayload.relationshipSlug || effectivePayload.declaredVariantId);
              doc.body.setAttribute("data-wm-active-variant", effectivePayload.declaredVariantId || effectivePayload.relationshipSlug);
            }
            if (win && win.WishMagicTemplate && typeof win.WishMagicTemplate.applyData === "function") {
              try {
                win.WishMagicTemplate.applyData(effectivePayload, doc);
              } catch (_) {
              }
            } else if (window2.WishMagicTemplate && typeof window2.WishMagicTemplate.applyData === "function") {
              try {
                window2.WishMagicTemplate.applyData(effectivePayload, doc);
              } catch (_) {
              }
            }
            if (window2.WishMagicTemplate && typeof window2.WishMagicTemplate.removeDisabledContentFromDom === "function") {
              window2.WishMagicTemplate.removeDisabledContentFromDom(doc, effectivePayload);
            }
            if (window2.WishMagicTemplate && typeof window2.WishMagicTemplate.applyActionsToDom === "function") {
              window2.WishMagicTemplate.applyActionsToDom(doc, effectivePayload.actions, effectivePayload);
            }
            Object.keys(effectivePayload).forEach((k) => {
              const v = effectivePayload[k];
              if (v === void 0 || v === null || typeof v === "object" || String(v).trim() === "") return;
              doc.querySelectorAll(`[data-wm="${k}"], [data-wm-field="${k}"], [data-field="${k}"], [data-wish="${k}"]`).forEach((el) => {
                if (!el.hasAttribute("data-wm-original-text") && !["IMG", "AUDIO", "VIDEO"].includes(el.tagName)) {
                  el.setAttribute("data-wm-original-text", el.textContent || "");
                }
                if (el.tagName === "IMG") el.src = v;
                else if (el.tagName === "AUDIO" || el.tagName === "VIDEO") {
                  el.src = v;
                  const s = el.querySelector("source");
                  if (s) s.src = v;
                  try {
                    el.load();
                  } catch (_) {
                  }
                } else {
                  el.textContent = v;
                }
              });
            });
            if (win && typeof win.CustomEvent === "function") {
              try {
                win.dispatchEvent(new win.CustomEvent("wishmagic:data-updated", { detail: effectivePayload }));
              } catch (_) {
              }
            }
          }
        } catch (_) {
        }
      };
      customIframe.onload = () => {
        hydrateCustomIframe();
        setTimeout(hydrateCustomIframe, 150);
        setTimeout(hydrateCustomIframe, 600);
      };
      customIframe.onerror = () => {
        customStage.remove();
        renderFallbackStorySections();
      };
      window2.addEventListener("message", (ev) => {
        if (!ev || !ev.data || typeof ev.data !== "object") return;
        if (ev.data.type === "WISHMAGIC_READY" || ev.data.type === "WM_TEMPLATE_READY") {
          hydrateCustomIframe();
        }
      });
    } else {
      renderFallbackStorySections();
    }
    initInteractiveComponents(customData, eventDate);
    triggerConfettiBurst(60);
    if (!isCreatorPreview && eventDate && window2.WishLifecycle) {
      const { endMs } = window2.WishLifecycle.getSpecialDateBoundaries(eventDate);
      const nowMs = Date.now();
      const msUntilExpiry = endMs - nowMs;
      if (msUntilExpiry > 0) {
        midnightTransitionTimeout = setTimeout(() => {
          console.log("[WishLifecycle] Midnight crossed in Asia/Kolkata! Transitioning wish to EXPIRED state in real time.");
          renderWishLifecycleRouter(currentWishData, currentTemplate);
        }, msUntilExpiry);
      }
    }
  }
  function applyRecipientTheme(customData) {
    if (window2.WishThemeEngine) {
      let themeConfig = customData.themeConfig || customData.theme || "magical";
      if (typeof themeConfig === "string" && window2.WishThemeEngine.presets[themeConfig]) {
        themeConfig = JSON.parse(JSON.stringify(window2.WishThemeEngine.presets[themeConfig]));
      } else if (typeof themeConfig === "object") {
        themeConfig = JSON.parse(JSON.stringify(themeConfig));
      } else {
        themeConfig = JSON.parse(JSON.stringify(window2.WishThemeEngine.presets.magical));
      }
      if (customData.colors) themeConfig.colors = { ...themeConfig.colors, ...customData.colors };
      if (customData.typography) themeConfig.typography = { ...themeConfig.typography, ...customData.typography };
      if (customData.surfaces) themeConfig.surfaces = { ...themeConfig.surfaces, ...customData.surfaces };
      if (customData.buttons) themeConfig.buttons = { ...themeConfig.buttons, ...customData.buttons };
      if (customData.effects) themeConfig.effects = { ...themeConfig.effects, ...customData.effects };
      window2.WishThemeEngine.applyThemeToDocument(document, themeConfig);
    }
  }
  function getOrderedSections(customData) {
    const defaultSections = [
      { id: "hero", name: "Hero Surprise", enabled: true, order: 0 },
      { id: "message", name: "Personal Letter", enabled: true, order: 1 },
      { id: "gallery", name: "Photo Gallery", enabled: true, order: 2 },
      { id: "memories", name: "Cherished Memories", enabled: true, order: 3 },
      { id: "voice", name: "Voice Dedication", enabled: true, order: 4 },
      { id: "countdown", name: "Celebration Countdown", enabled: true, order: 5 },
      { id: "finale", name: "Celebration Finale", enabled: true, order: 6 }
    ];
    if (!customData.sections || !Array.isArray(customData.sections) || customData.sections.length === 0) {
      return defaultSections;
    }
    const map = /* @__PURE__ */ new Map();
    defaultSections.forEach((s) => map.set(s.id, { ...s }));
    customData.sections.forEach((s) => {
      if (map.has(s.id)) {
        map.set(s.id, {
          ...map.get(s.id),
          enabled: s.enabled !== false,
          order: typeof s.order === "number" ? s.order : map.get(s.id).order
        });
      } else {
        map.set(s.id, {
          id: s.id,
          name: s.name || s.id,
          enabled: s.enabled !== false,
          order: typeof s.order === "number" ? s.order : 99
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.order - b.order);
  }
  function buildHeroSectionHTML(customData, template, mediaState) {
    const templateId = template && template.id || customData.templateId || "tpl_glitter_birthday";
    const recipient = customData.recipient_name || customData.recipientName || "Special Person";
    const eventDate = customData.event_date || customData.eventDate || "Today";
    const formattedDate = window2.WishLifecycle ? window2.WishLifecycle.formatISTDate(eventDate) : eventDate;
    const coverPhoto = mediaState.coverPhoto || "/assets/file_ab2082.webp";
    const customMessage = customData.custom_message || customData.customMessage || "";
    if (templateId === "tpl_glitter_birthday" || templateId.includes("birthday")) {
      return `
        <div class="w-full flex flex-col items-center text-center pt-4 sm:pt-8">
          <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 text-xs font-semibold text-pink-300 mb-6 shadow-xl animate-bounce-soft">
            <span>\u{1F382} Birthday Celebration</span>
            <span class="text-amber-300">\u2726</span>
            <span>${escapeHTML(formattedDate)}</span>
          </div>

          <h1 class="text-4xl sm:text-5xl md:text-6xl font-black font-display tracking-tight leading-tight text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-purple-200 to-amber-200 mb-3">
            Happy Birthday,<br/>
            <span class="text-pink-400 font-serifAccent italic">${escapeHTML(recipient)}</span>! \u2728
          </h1>

          <p class="text-sm sm:text-base text-purple-200/90 max-w-md mx-auto mb-6 font-medium leading-relaxed whitespace-pre-line">
            ${escapeHTML(customMessage || "A universe of wishes, joy, and sparkling dreams unfolds specially for you today.")}
          </p>

          <div class="relative w-64 h-64 sm:w-72 sm:h-72 my-4 flex items-center justify-center cursor-pointer group" id="cake-interactive-box" onclick="WishRenderer.blowCandle()">
            <div class="absolute inset-0 rounded-full bg-gradient-to-tr from-pink-500/25 to-amber-400/25 blur-3xl group-hover:scale-110 transition duration-500"></div>

            <div class="relative z-10 p-6 rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 shadow-2xl flex flex-col items-center animate-float-cake group-hover:scale-105 transition-transform duration-300">
              <div class="relative mb-2" id="candle-flame-box">
                <div class="w-4 h-7 rounded-full bg-gradient-to-t from-amber-500 via-yellow-300 to-white candle-flame shadow-lg"></div>
                <div class="w-1 h-3 bg-neutral-300 mx-auto rounded-b"></div>
              </div>

              <div class="text-6xl sm:text-7xl mb-2 filter drop-shadow-[0_12px_24px_rgba(236,72,153,0.5)]">
                \u{1F382}
              </div>

              <span class="text-xs font-bold uppercase tracking-wider text-pink-300 text-center" id="candle-hint-text">
                Tap Cake to Blow Candle & Make a Wish \u2728
              </span>
            </div>
          </div>

          <button onclick="WishRenderer.scrollToNextSection('hero')" class="mt-6 inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white text-xs sm:text-sm font-extrabold shadow-xl hover:scale-105 active:scale-95 transition-all">
            <span>Open Your Surprise</span>
            <span>\u{1F496}</span>
          </button>
        </div>
      `;
    }
    if (templateId === "tpl_romantic_scrapbook" || templateId.includes("romance") || templateId.includes("love")) {
      return `
        <div class="w-full flex flex-col items-center text-center pt-4 sm:pt-8">
          <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-950/60 border border-rose-500/30 text-xs font-semibold text-rose-300 mb-6 shadow-xl backdrop-blur-md">
            <span>\u{1F339} Sealed With Everlasting Love</span>
            <span class="text-amber-400">\u2726</span>
            <span>${escapeHTML(formattedDate)}</span>
          </div>

          <div id="sealed-envelope-block" class="w-full flex flex-col items-center transition-all duration-500">
            <div class="relative w-44 h-44 my-4 cursor-pointer group" onclick="WishRenderer.openEnvelope()">
              <div class="w-44 h-44 rounded-full bg-rose-500/15 border-2 border-rose-400/40 flex items-center justify-center text-7xl shadow-2xl group-hover:scale-105 transition-transform duration-300">
                \u{1F48C}
              </div>
              <div class="absolute bottom-2 right-4 w-12 h-12 rounded-full bg-gradient-to-tr from-amber-500 to-amber-300 text-amber-950 flex items-center justify-center text-lg font-black shadow-xl border-2 border-rose-950 animate-bounce">
                \u2728
              </div>
            </div>

            <h1 class="text-3xl sm:text-4xl md:text-5xl font-serifAccent font-bold italic text-rose-200 mb-2">
              A Letter For <span class="text-rose-400">${escapeHTML(recipient)}</span>
            </h1>
            <p class="text-xs sm:text-sm text-rose-300/80 max-w-sm mb-6 leading-relaxed whitespace-pre-line">
              ${escapeHTML(customMessage || "Every heartbeat carries a quiet song meant only for you.")}
            </p>

            <button onclick="WishRenderer.openEnvelope()" class="px-8 py-3.5 rounded-full bg-gradient-to-r from-rose-500 via-pink-600 to-amber-500 text-white text-xs sm:text-sm font-bold shadow-xl shadow-rose-900/40 hover:scale-105 active:scale-95 transition-all">
              Break The Wax Seal & Read Letter \u{1F496}
            </button>
          </div>
        </div>
      `;
    }
    if (templateId === "tpl_midnight_countdown" || templateId.includes("countdown")) {
      return `
        <div class="w-full flex flex-col items-center text-center pt-4 sm:pt-8">
          <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-cyan-950/70 border border-cyan-400/30 text-xs font-semibold text-cyan-300 mb-6 backdrop-blur-md">
            <span class="w-2 h-2 rounded-full bg-cyan-400 animate-ping"></span>
            <span>Celebration Sky</span>
            <span class="text-cyan-400">\u2726</span>
            <span>${escapeHTML(formattedDate)}</span>
          </div>

          <h1 class="text-4xl sm:text-5xl font-black font-display text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-indigo-200 to-pink-300 mb-3 tracking-tight">
            Celebrate With <span class="text-cyan-400">${escapeHTML(recipient)}</span>! \u{1F386}
          </h1>

          <p class="text-xs sm:text-sm text-cyan-200/80 max-w-sm mx-auto mb-8 font-medium whitespace-pre-line">
            ${escapeHTML(customMessage || "A universe of heartfelt wishes and fireworks sparks specially for you today.")}
          </p>

          <div class="flex items-center gap-3 mb-6">
            <button onclick="WishRenderer.launchFireworks()" class="px-6 py-3 rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-600 text-white text-xs sm:text-sm font-extrabold shadow-xl hover:scale-105 active:scale-95 transition flex items-center gap-2">
              <span class="text-lg">\u{1F386}</span>
              <span>Launch Celebration Fireworks</span>
            </button>
          </div>

          <button onclick="WishRenderer.scrollToNextSection('hero')" class="inline-flex items-center gap-2 text-xs font-bold text-cyan-300/80 hover:text-cyan-200">
            <span>Read Special Dedication</span>
            <span>\u2193</span>
          </button>
        </div>
      `;
    }
    if (templateId === "tpl_friendship_chronicles" || templateId.includes("friend")) {
      return `
        <div class="w-full flex flex-col items-center text-center pt-4 sm:pt-8">
          <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-900/60 border border-purple-400/30 text-xs font-semibold text-purple-200 mb-6 backdrop-blur-md">
            <span>\u{1F388} Certified Bestie Celebration</span>
            <span class="text-pink-400">\u2726</span>
            <span>${escapeHTML(formattedDate)}</span>
          </div>

          <h1 class="text-4xl sm:text-5xl font-black font-display text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-purple-200 to-amber-200 mb-3 tracking-tight">
            Cheers to <span class="text-pink-400">${escapeHTML(recipient)}</span>! \u{1F355}
          </h1>

          <p class="text-xs sm:text-sm text-purple-200/90 max-w-md mx-auto mb-6 font-medium whitespace-pre-line">
            ${escapeHTML(customMessage || "From late-night banter to unforgettable adventures \u2014 here's celebrating the realest friend in the universe!")}
          </p>

          <div class="relative w-64 h-64 sm:w-72 sm:h-72 mx-auto my-4 cursor-pointer group" onclick="WishRenderer.triggerConfettiBurst(80)">
            <div class="absolute inset-0 bg-white/10 rounded-3xl border border-white/20 transform rotate-6 shadow-xl"></div>
            <div class="relative z-10 w-full h-full bg-white text-purple-950 p-4 rounded-3xl shadow-2xl flex flex-col justify-between transform -rotate-2 group-hover:rotate-0 transition duration-300">
              <div class="w-full h-44 rounded-2xl overflow-hidden bg-purple-100">
                <img src="${coverPhoto}" alt="${escapeHTML(recipient)}" class="w-full h-full object-cover"/>
              </div>
              <div class="text-center font-display font-bold text-xs text-purple-800 tracking-wide mt-2">
                Partner in Crime Forever \u2728 (Tap for Confetti!)
              </div>
            </div>
          </div>

          <button onclick="WishRenderer.scrollToNextSection('hero')" class="mt-4 px-6 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition">
            See Your Surprises \u2193
          </button>
        </div>
      `;
    }
    if (templateId === "tpl_golden_anniversary" || templateId.includes("anniversary") || templateId.includes("gold")) {
      return `
        <div class="w-full flex flex-col items-center text-center pt-4 sm:pt-8">
          <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-950/60 border border-amber-400/30 text-xs font-semibold text-amber-300 mb-6 shadow-xl backdrop-blur-md">
            <span>\u{1F451} Golden Jubilee Keepsake</span>
            <span class="text-amber-400">\u2726</span>
            <span>${escapeHTML(formattedDate)}</span>
          </div>

          <h1 class="text-3xl sm:text-4xl md:text-5xl font-serifAccent font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-300 mb-3 tracking-tight">
            Honoring <span class="text-amber-400">${escapeHTML(recipient)}</span> \u{1F451}
          </h1>

          <p class="text-xs sm:text-sm text-amber-200/80 max-w-md mx-auto mb-6 font-medium leading-relaxed whitespace-pre-line">
            ${escapeHTML(customMessage || "A celebration of endless devotion, gentle wisdom, and beautiful memories that blossom across years.")}
          </p>

          <div class="p-4 rounded-3xl bg-amber-950/40 backdrop-blur-xl border-2 border-amber-400/40 shadow-2xl max-w-sm mx-auto mb-6">
            <div class="aspect-[4/3] rounded-2xl overflow-hidden bg-black/50 mb-3 border border-amber-500/30">
              <img src="${coverPhoto}" alt="${escapeHTML(recipient)}" class="w-full h-full object-cover"/>
            </div>
            <div class="text-xs font-serifAccent italic text-amber-200 text-center">
              \u2726 A Lifetime of Beautiful Moments \u2726
            </div>
          </div>

          <button onclick="WishRenderer.scrollToNextSection('hero')" class="px-6 py-2.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-400 text-amber-950 text-xs font-bold shadow-lg hover:scale-105 active:scale-95 transition">
            Read Golden Tribute \u2193
          </button>
        </div>
      `;
    }
    if (templateId === "tpl_parents_tribute" || templateId.includes("parent") || templateId.includes("tribute")) {
      return `
        <div class="w-full flex flex-col items-center text-center pt-4 sm:pt-8">
          <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-950/60 border border-rose-400/30 text-xs font-semibold text-rose-300 mb-6 shadow-xl backdrop-blur-md">
            <span>\u{1F338} Heartfelt Tribute & Blessing</span>
            <span class="text-amber-400">\u2726</span>
            <span>${escapeHTML(formattedDate)}</span>
          </div>

          <h1 class="text-3xl sm:text-4xl md:text-5xl font-serifAccent font-bold text-transparent bg-clip-text bg-gradient-to-r from-rose-200 via-pink-100 to-amber-200 mb-3 tracking-tight">
            Dearest <span class="text-rose-400">${escapeHTML(recipient)}</span> \u{1F338}
          </h1>

          <p class="text-xs sm:text-sm text-rose-200/80 max-w-md mx-auto mb-6 font-medium leading-relaxed whitespace-pre-line">
            ${escapeHTML(customMessage || "For all the quiet sacrifices, unconditional warmth, and love that sheltered us through every storm.")}
          </p>

          <div class="p-4 rounded-3xl bg-white/10 backdrop-blur-xl border border-rose-300/30 shadow-2xl max-w-sm mx-auto mb-6">
            <div class="aspect-[4/3] rounded-2xl overflow-hidden bg-black/40 mb-3 border border-rose-400/20">
              <img src="${coverPhoto}" alt="${escapeHTML(recipient)}" class="w-full h-full object-cover"/>
            </div>
            <div class="text-xs font-serifAccent italic text-rose-200 text-center">
              \u2726 Wrapped In Gratitude & Everlasting Love \u2726
            </div>
          </div>

          <button onclick="WishRenderer.scrollToNextSection('hero')" class="px-6 py-2.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-600 text-white text-xs font-bold shadow-lg hover:scale-105 active:scale-95 transition">
            Read Loving Tribute \u2193
          </button>
        </div>
      `;
    }
    return `
      <div class="w-full flex flex-col items-center text-center pt-4 sm:pt-8">
        <div class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 text-xs font-semibold text-pink-300 mb-6 shadow-xl">
          <span>\u2728 Special Celebration</span>
          <span class="text-amber-400">\u2726</span>
          <span>${escapeHTML(formattedDate)}</span>
        </div>

        <h1 class="text-4xl sm:text-5xl font-black font-display tracking-tight text-white mb-3">
          For Someone Special: <span class="text-pink-400">${escapeHTML(recipient)}</span>
        </h1>

        ${customMessage ? `<p class="text-sm sm:text-base text-purple-200/90 max-w-md mx-auto mb-6 font-medium leading-relaxed whitespace-pre-line">${escapeHTML(customMessage)}</p>` : ""}

        <div class="w-48 h-48 sm:w-56 sm:h-56 rounded-3xl overflow-hidden border-2 border-white/20 shadow-2xl my-4">
          <img src="${coverPhoto}" alt="${escapeHTML(recipient)}" class="w-full h-full object-cover"/>
        </div>

        <button onclick="WishRenderer.scrollToNextSection('hero')" class="mt-4 px-6 py-3 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs sm:text-sm font-extrabold shadow-xl hover:scale-105 active:scale-95 transition">
          Open Your Surprise \u{1F496}
        </button>
      </div>
    `;
  }
  function buildMessageSectionHTML(customData, recipient, sender, message) {
    const formattedMessage = message || "Wishing you the happiest celebration filled with laughter, boundless joy, and unforgettable moments!";
    return `
      <div class="w-full rounded-3xl bg-white/10 dark:bg-neutral-900/60 backdrop-blur-2xl p-6 sm:p-8 border border-white/20 shadow-2xl text-left relative overflow-hidden">
        <div class="absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-pink-500/20 blur-2xl pointer-events-none"></div>

        <div class="flex items-center justify-between border-b border-white/15 pb-3 mb-5">
          <div class="flex items-center gap-2">
            <span class="text-pink-400 text-lg">\u{1F48C}</span>
            <span class="text-xs font-bold uppercase tracking-wider text-pink-300">Personal Dedication</span>
          </div>
          <span class="text-[11px] text-white/50 font-mono">Special Message</span>
        </div>

        <h3 class="text-xl sm:text-2xl font-serifAccent font-bold italic text-white mb-4">
          Dear <span class="text-pink-300">${escapeHTML(recipient)}</span>,
        </h3>

        <div class="text-sm sm:text-base text-white/90 leading-relaxed font-sans font-normal whitespace-pre-line mb-6 pl-1">
          ${escapeHTML(formattedMessage)}
        </div>

        <div class="pt-4 border-t border-white/15 flex items-center justify-between text-xs sm:text-sm">
          <span class="text-purple-300/80 font-serifAccent italic">Always with warm affection,</span>
          <span class="font-extrabold text-white tracking-wide">\u2014 ${escapeHTML(sender)}</span>
        </div>
      </div>
    `;
  }
  function buildGallerySectionHTML(mediaState) {
    const photos = mediaState.photos || [];
    if (photos.length === 0) return "";
    const layout = mediaState.galleryLayout || "grid";
    return `
      <div class="w-full flex flex-col items-center">
        <div class="flex items-center justify-between w-full mb-4 px-2">
          <div class="flex items-center gap-2">
            <span class="text-xl">\u{1F4F8}</span>
            <div>
              <h3 class="text-base font-bold text-white">Time-Capsule Keepsake Gallery</h3>
              <p class="text-[11px] text-purple-300">${photos.length} Cherished Photos \u2022 Tap to View Fullscreen</p>
            </div>
          </div>
        </div>

        <div class="w-full">
          ${renderGalleryLayoutContent(photos, layout)}
        </div>
      </div>
    `;
  }
  function renderGalleryLayoutContent(photos, layout) {
    if (layout === "polaroid") {
      return `
        <div class="flex flex-wrap items-center justify-center gap-4 py-2">
          ${photos.map((p, idx) => {
        const tilt = (idx % 2 === 0 ? -1 : 1) * (idx % 3 + 2);
        return `
              <div onclick="WishRenderer.openLightbox(${idx})" class="relative p-2.5 pb-6 bg-white rounded-sm shadow-2xl transition-all duration-300 hover:scale-105 hover:z-20 cursor-pointer text-neutral-900 group" style="transform: rotate(${tilt}deg); width: 140px;">
                <div class="absolute -top-2 left-1/2 -translate-x-1/2 w-10 h-3 bg-amber-200/80 border border-amber-300/50 shadow-xs" style="transform: rotate(${-tilt * 1.5}deg);"></div>
                <div class="aspect-square w-full overflow-hidden bg-neutral-900 rounded-xs mb-1.5">
                  <img src="${p.src || p.url}" alt="${escapeHTML(p.name || "Memory")}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
                </div>
                <p class="text-[9px] font-mono text-center truncate px-1 font-bold text-neutral-800">${escapeHTML(p.name || `#0${idx + 1}`)}</p>
              </div>
            `;
      }).join("")}
        </div>
      `;
    }
    if (layout === "carousel") {
      return `
        <div class="relative overflow-hidden rounded-3xl bg-black/40 backdrop-blur-xl border border-white/20 p-3 shadow-2xl">
          <div class="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-thin snap-x snap-mandatory">
            ${photos.map((p, idx) => `
              <div onclick="WishRenderer.openLightbox(${idx})" class="snap-center flex-shrink-0 w-44 sm:w-52 aspect-[3/4] rounded-2xl overflow-hidden relative group border border-white/10 cursor-pointer">
                <img src="${p.src || p.url}" alt="${escapeHTML(p.name || "Memory")}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
                <div class="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/80 to-transparent">
                  <span class="text-[10px] text-white font-bold block truncate">${escapeHTML(p.name || `Memory #${idx + 1}`)}</span>
                </div>
              </div>
            `).join("")}
          </div>
          <div class="text-center mt-1">
            <span class="text-[10px] text-white/50">Swipe horizontally \u2194 to browse memories</span>
          </div>
        </div>
      `;
    }
    if (layout === "masonry") {
      return `
        <div class="columns-2 sm:columns-3 gap-3 space-y-3">
          ${photos.map((p, idx) => {
        const aspectClass = idx % 3 === 0 ? "aspect-[3/4]" : idx % 2 === 0 ? "aspect-square" : "aspect-[4/5]";
        return `
              <div onclick="WishRenderer.openLightbox(${idx})" class="break-inside-avoid relative rounded-2xl overflow-hidden border border-white/20 group cursor-pointer shadow-xl ${aspectClass}">
                <img src="${p.src || p.url}" alt="${escapeHTML(p.name || "Memory")}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
                <div class="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5">
                  <span class="text-[10px] font-bold text-white truncate">${escapeHTML(p.name || `Memory #${idx + 1}`)}</span>
                </div>
              </div>
            `;
      }).join("")}
        </div>
      `;
    }
    return `
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
        ${photos.map((p, idx) => `
          <div onclick="WishRenderer.openLightbox(${idx})" class="group relative aspect-square rounded-2xl overflow-hidden border border-white/20 bg-neutral-950 cursor-pointer shadow-xl" title="Click to view full photo">
            <img src="${p.src || p.url}" alt="${escapeHTML(p.name || "Memory")}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
            <div class="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-between">
              <span class="text-[10px] text-white/80 font-mono font-bold">#0${idx + 1}</span>
              ${p.isCover ? `<span class="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-400 text-black">Cover</span>` : ""}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }
  function buildMemoriesSectionHTML(mediaState) {
    const photos = mediaState.photos || [];
    if (photos.length === 0) return "";
    return `
      <div class="w-full flex flex-col items-center">
        <div class="text-center mb-6">
          <span class="text-xs uppercase font-extrabold tracking-widest text-amber-300">Golden Keepsakes</span>
          <h3 class="text-xl sm:text-2xl font-bold font-display text-white mt-1">Cherished Moments</h3>
        </div>

        <div class="w-full space-y-4">
          ${photos.slice(0, 4).map((p, idx) => `
            <div class="flex items-center gap-4 p-3.5 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 shadow-xl hover:bg-white/15 transition">
              <div onclick="WishRenderer.openLightbox(${idx})" class="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden flex-shrink-0 border border-white/20 cursor-pointer">
                <img src="${p.src || p.url}" alt="${escapeHTML(p.name || "Memory")}" class="w-full h-full object-cover"/>
              </div>
              <div class="flex-1 min-w-0 text-left">
                <span class="text-[10px] font-mono uppercase text-pink-300 font-bold">Memory #0${idx + 1}</span>
                <h4 class="text-sm sm:text-base font-bold text-white truncate mt-0.5">${escapeHTML(p.name || `Special Moment ${idx + 1}`)}</h4>
                <p class="text-xs text-white/70 line-clamp-2 mt-1">${escapeHTML(p.caption || "A treasured second frozen forever in warmth and joy.")}</p>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }
  function buildVoiceNoteSectionHTML(voiceNote, sender) {
    const audioUrl = voiceNote.src || voiceNote.url || "";
    return `
      <div class="w-full rounded-3xl bg-gradient-to-br from-pink-950/40 via-purple-950/40 to-neutral-900/60 backdrop-blur-2xl p-6 border border-pink-500/30 shadow-2xl relative overflow-hidden">
        <div class="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-4 w-full sm:w-auto">
            <div class="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-2xl shadow-lg shadow-pink-500/30 flex-shrink-0">
              \u{1F399}\uFE0F
            </div>
            <div class="text-left min-w-0">
              <span class="text-[10px] font-bold uppercase tracking-wider text-pink-300">Spoken Heartfelt Message</span>
              <h4 class="text-base font-bold text-white truncate">Voice Note From ${escapeHTML(sender)}</h4>
              <p class="text-xs text-white/60">Turn up your device volume for best listening \u{1F3A7}</p>
            </div>
          </div>

          <div class="flex items-center gap-3 w-full sm:w-auto justify-end">
            <div id="voice-waveform" class="flex items-end gap-0.5 h-6 w-20">
              <span class="w-1 bg-pink-400 rounded-full h-2"></span>
              <span class="w-1 bg-purple-400 rounded-full h-4"></span>
              <span class="w-1 bg-pink-300 rounded-full h-5"></span>
              <span class="w-1 bg-purple-300 rounded-full h-3"></span>
              <span class="w-1 bg-amber-300 rounded-full h-6"></span>
              <span class="w-1 bg-pink-400 rounded-full h-4"></span>
              <span class="w-1 bg-purple-400 rounded-full h-2"></span>
            </div>

            <button id="btn-play-voice-note" onclick="WishRenderer.toggleVoiceNotePlayback('${escapeHTML(audioUrl)}')" class="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-xl hover:scale-105 active:scale-95 transition-all">
              <span id="voice-play-icon" class="material-symbols-outlined text-xl">play_arrow</span>
            </button>
          </div>
        </div>

        <audio id="wish-voice-audio-element" src="${escapeHTML(audioUrl)}" preload="metadata" class="hidden"></audio>
      </div>
    `;
  }
  function buildCountdownSectionHTML(eventDate, recipient) {
    const formattedDate = window2.WishLifecycle ? window2.WishLifecycle.formatISTDate(eventDate) : eventDate;
    return `
      <div class="w-full rounded-3xl bg-white/10 backdrop-blur-2xl p-6 sm:p-8 border border-white/20 shadow-2xl text-center">
        <span class="text-xs font-bold uppercase tracking-widest text-amber-300">Celebration Day Pulse</span>
        <h3 class="text-xl sm:text-2xl font-bold font-display text-white mt-1 mb-6">
          Special Day Tracker \u2728
        </h3>

        <div id="wish-countdown-grid" class="grid grid-cols-4 gap-2 sm:gap-4 max-w-sm mx-auto mb-4">
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <span id="countdown-days" class="text-2xl sm:text-3xl font-black font-display text-pink-300 block">00</span>
            <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Days</span>
          </div>
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <span id="countdown-hours" class="text-2xl sm:text-3xl font-black font-display text-purple-300 block">00</span>
            <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Hours</span>
          </div>
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <span id="countdown-mins" class="text-2xl sm:text-3xl font-black font-display text-cyan-300 block">00</span>
            <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Mins</span>
          </div>
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <span id="countdown-secs" class="text-2xl sm:text-3xl font-black font-display text-amber-300 block">00</span>
            <span class="text-[9px] uppercase font-bold text-white/60 tracking-wider">Secs</span>
          </div>
        </div>

        <p id="countdown-status-note" class="text-xs text-white/60 font-medium">
          Celebrating on ${escapeHTML(formattedDate)} (Asia/Kolkata)
        </p>
      </div>
    `;
  }
  function buildTimelineSectionHTML(timeline) {
    return `
      <div class="w-full text-center">
        <span class="text-xs uppercase font-extrabold tracking-widest text-pink-300">The Journey Together</span>
        <h3 class="text-xl sm:text-2xl font-bold font-display text-white mt-1 mb-6">Our Story Timeline</h3>

        <div class="relative border-l-2 border-pink-500/40 ml-4 sm:ml-8 space-y-4 text-left pl-6">
          ${timeline.map((item, idx) => `
            <div class="relative group p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 transition cursor-pointer wm-accordion-item" onclick="WishInteractionEngine.toggleTimelineItem(this)">
              <span class="absolute -left-[31px] top-4 w-4 h-4 rounded-full bg-pink-500 border-2 border-white shadow"></span>
              <div class="flex items-center justify-between gap-2">
                <div>
                  <span class="text-[10px] font-mono uppercase text-amber-300 font-bold">${escapeHTML(item.date || `Milestone ${idx + 1}`)}</span>
                  <h4 class="text-sm sm:text-base font-bold text-white mt-0.5">${escapeHTML(item.title || "Special Milestone")}</h4>
                </div>
                <button type="button" aria-expanded="false" class="text-xs text-pink-300 group-hover:text-white font-bold px-2 py-1 rounded-lg bg-white/10" aria-label="Toggle details">
                  <span>\u25BC</span>
                </button>
              </div>
              <div class="wm-accordion-content pt-2">
                <p class="text-xs text-white/80 leading-relaxed">${escapeHTML(item.description || "")}</p>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }
  function buildOpenWhenSectionHTML(cards, sender) {
    return `
      <div class="w-full text-center">
        <span class="text-xs uppercase font-extrabold tracking-widest text-amber-300">Surprise Envelopes</span>
        <h3 class="text-xl sm:text-2xl font-bold font-display text-white mt-1 mb-2">"Open When..." Letters</h3>
        <p class="text-xs text-white/70 max-w-md mx-auto mb-6">Tap any envelope below to unseal a handwritten surprise message from ${escapeHTML(sender)}.</p>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-left">
          ${cards.map((c, idx) => `
            <div onclick="WishRenderer.openEnvelopeCard('${escapeHTML(c.id || idx)}', '${escapeHTML(c.title)}', '${escapeHTML(c.message)}', '${escapeHTML(c.color || "#ec4899")}', '${escapeHTML(c.image || "")}')" class="group relative p-5 rounded-3xl bg-gradient-to-br from-white/10 to-white/5 backdrop-blur-xl border border-white/20 hover:border-pink-400/80 shadow-xl transition-all duration-300 hover:-translate-y-1 cursor-pointer overflow-hidden" role="button" tabindex="0" aria-label="Open letter: ${escapeHTML(c.title)}">
              <div class="absolute -right-4 -bottom-4 w-16 h-16 rounded-full opacity-20 group-hover:opacity-40 transition-opacity blur-lg" style="background-color: ${escapeHTML(c.color || "#ec4899")};"></div>
              <div class="flex items-center gap-3 mb-2">
                <div class="w-10 h-10 rounded-2xl flex items-center justify-center text-xl shadow-md border border-white/20" style="background: linear-gradient(135deg, ${escapeHTML(c.color || "#ec4899")} 0%, #3b0764 100%);">
                  \u{1F48C}
                </div>
                <span class="text-[10px] font-mono uppercase tracking-wider text-pink-300 font-bold">Envelope #${idx + 1}</span>
              </div>
              <h4 class="text-sm font-bold text-white group-hover:text-pink-200 transition-colors leading-snug">
                ${escapeHTML(c.title || "Open When You Need Love")}
              </h4>
              <div class="mt-3 flex items-center gap-1 text-[11px] text-amber-300 font-semibold group-hover:translate-x-1 transition-transform">
                <span>Tap to Unseal Letter</span>
                <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }
  function buildSecretMessageSectionHTML(secretConfig, recipient) {
    const title = secretConfig.title || "A Secret Surprise Just For You \u{1F92B}";
    const text = secretConfig.secretText || "May every wish in your heart come true!";
    const hint = secretConfig.hint || "Tap the glowing wax seal to reveal!";
    const hasPassword = Boolean(secretConfig.password && secretConfig.password.trim());
    if (window2.WishInteractionEngine && typeof window2.WishInteractionEngine.configureSecretVault === "function") {
      window2.WishInteractionEngine.configureSecretVault({
        password: secretConfig.password || "",
        secretText: text,
        hint
      });
    }
    return `
      <div class="w-full rounded-3xl bg-gradient-to-br from-purple-950/70 via-indigo-950/60 to-black/80 backdrop-blur-2xl p-6 sm:p-8 border border-purple-500/40 shadow-2xl text-center relative overflow-hidden">
        <div class="relative z-10">
          <span class="text-xs uppercase font-extrabold tracking-widest text-pink-300">Confidential Dedication</span>
          <h3 class="text-xl sm:text-2xl font-bold font-display text-white mt-1 mb-2">${escapeHTML(title)}</h3>
          ${hint ? `<p class="text-xs text-purple-200/70 mb-4 font-medium italic">Hint: "${escapeHTML(hint)}"</p>` : ""}

          <!-- Interactive Vault Area -->
          <div id="wm-secret-vault-box" class="relative max-w-md mx-auto min-h-[140px] rounded-2xl p-6 bg-white/5 border border-purple-400/30 flex items-center justify-center transition-all duration-500">
            <!-- Sealed State -->
            <div id="wm-vault-sealed-state" class="flex flex-col items-center gap-3 w-full py-2">
              <div class="w-16 h-16 rounded-full bg-gradient-to-tr from-rose-500 via-purple-600 to-amber-400 flex items-center justify-center text-3xl shadow-[0_0_25px_rgba(244,63,94,0.6)] animate-pulse">
                \u{1F510}
              </div>

              ${hasPassword ? `
                <div class="w-full max-w-xs space-y-2">
                  <div class="flex items-center gap-2">
                    <input type="password" id="wm-vault-pass-input" placeholder="Enter key code..." class="flex-1 px-3 py-2 rounded-xl bg-white/10 border border-purple-300/40 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-400 text-center font-mono tracking-widest"/>
                    <button onclick="WishRenderer.attemptVaultPasswordUnlock(document.getElementById('wm-vault-pass-input').value)" class="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-bold shadow-md hover:brightness-110 active:scale-95 transition cursor-pointer">
                      Unlock
                    </button>
                  </div>
                  <p id="wm-vault-error-msg" class="text-[11px] text-rose-300 font-bold hidden"></p>
                </div>
              ` : `
                <button onclick="WishRenderer.unlockSecretVaultDirectly()" class="px-5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-white transition active:scale-95 cursor-pointer shadow-md">
                  Tap to Break Wax Seal & Reveal \u2728
                </button>
              `}
            </div>

            <!-- Revealed State -->
            <div id="wm-vault-revealed-state" class="hidden flex flex-col items-center text-center animate-fade-in py-2">
              <span class="text-2xl mb-2">\u{1F48C}</span>
              <p id="wm-vault-secret-content" class="text-sm sm:text-base font-serif font-medium text-pink-100 leading-relaxed italic">
                "${escapeHTML(text)}"
              </p>
              <span class="text-[10px] text-amber-300 uppercase font-mono font-bold mt-3 tracking-wider">
                \u2726 Unlocked for ${escapeHTML(recipient)} \u2726
              </span>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  function buildFinaleSectionHTML(recipient, sender, finaleConfig = {}) {
    const title = finaleConfig.title || "May All Your Wishes Come True!";
    const msg = finaleConfig.message || `Sent with boundless affection from ${sender} for ${recipient}.`;
    const btnText = finaleConfig.buttonText || "Celebrate Again \u{1F38A}";
    return `
      <div class="w-full rounded-3xl bg-gradient-to-tr from-pink-900/40 via-purple-900/40 to-indigo-950/40 backdrop-blur-2xl p-6 sm:p-8 border border-white/20 shadow-2xl text-center flex flex-col items-center">
        <!-- Step 1: One Last Thing... -->
        <div id="wm-finale-step-1" class="flex flex-col items-center w-full">
          <div class="text-4xl sm:text-5xl mb-3 animate-bounce-soft">\u{1F381}</div>
          <span class="text-xs uppercase font-extrabold tracking-widest text-amber-300">Before You Go</span>
          <h3 class="text-2xl sm:text-3xl font-black font-display text-white mt-1 mb-3">
            One Last Surprise...
          </h3>
          <p class="text-xs sm:text-sm text-purple-200/80 max-w-md mb-6 leading-relaxed">
            There is one final blessing prepared with love from ${escapeHTML(sender)}.
          </p>
          <button onclick="WishRenderer.advanceFinalSurpriseStep(2)" class="px-8 py-3 rounded-full bg-gradient-to-r from-pink-500 via-purple-600 to-amber-400 text-white text-xs sm:text-sm font-extrabold shadow-xl hover:scale-105 active:scale-95 transition cursor-pointer flex items-center gap-2">
            <span>Unwrap Finale</span>
            <span>\u2728</span>
          </button>
        </div>

        <!-- Step 2: Emotional Message & Photo Spotlight -->
        <div id="wm-finale-step-2" class="hidden flex flex-col items-center w-full animate-fade-in">
          <div class="text-4xl sm:text-5xl mb-3">\u{1F496}</div>
          <h3 class="text-2xl sm:text-3xl font-black font-display text-white mb-2">
            ${escapeHTML(title)}
          </h3>
          <p class="text-xs sm:text-sm text-purple-200/90 max-w-md mb-6 leading-relaxed font-serif italic text-base">
            "${escapeHTML(msg)}"
          </p>
          <button onclick="WishRenderer.advanceFinalSurpriseStep(3)" class="px-8 py-3 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs sm:text-sm font-extrabold shadow-xl hover:scale-105 active:scale-95 transition cursor-pointer flex items-center gap-2">
            <span>Celebrate All Together!</span>
            <span>\u{1F389}</span>
          </button>
        </div>

        <!-- Step 3: Full Celebration Climax -->
        <div id="wm-finale-step-3" class="hidden flex flex-col items-center w-full animate-fade-in">
          <div class="text-5xl sm:text-6xl mb-3 animate-bounce">\u{1F38A}</div>
          <h3 class="text-2xl sm:text-3xl font-black font-display text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-amber-200 to-white mb-2">
            Wishes Showered With Love!
          </h3>
          <p class="text-xs sm:text-sm text-purple-200/80 max-w-md mb-6 leading-relaxed">
            May joy follow you at every step and warmth surround your journey today and always.
          </p>
          <div class="flex items-center gap-3">
            <button onclick="WishRenderer.triggerConfettiBurst(120)" class="px-6 py-3 rounded-full bg-gradient-to-r from-pink-500 via-purple-600 to-amber-400 text-white text-xs sm:text-sm font-extrabold shadow-xl hover:scale-105 active:scale-95 transition flex items-center gap-2 cursor-pointer">
              <span>${escapeHTML(btnText)}</span>
            </button>
            <button onclick="WishRenderer.replaySurprise()" class="px-4 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer" title="Replay from Beginning">
              <span class="material-symbols-outlined text-sm">replay</span>
              <span>Replay</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }
  function initInteractiveComponents(customData, eventDate) {
    if (eventDate) {
      updateActiveCountdownClock(eventDate);
      if (countdownTimerInterval) clearInterval(countdownTimerInterval);
      countdownTimerInterval = setInterval(() => updateActiveCountdownClock(eventDate), 1e3);
    }
    const voiceAudio = document.getElementById("wish-voice-audio-element");
    if (voiceAudio) {
      voiceAudio.addEventListener("ended", () => {
        const icon = document.getElementById("voice-play-icon");
        const waveform = document.getElementById("voice-waveform");
        if (icon) icon.textContent = "play_arrow";
        if (waveform) {
          waveform.querySelectorAll("span").forEach((s) => s.classList.remove("animate-pulse"));
        }
      });
    }
    const startAudioOnFirstInteraction = () => {
      if (!isSoundtrackPlaying && currentWishData && currentWishData.music && currentWishData.music.enabled !== false) {
        startSoundtrackPlayback();
      }
      document.removeEventListener("click", startAudioOnFirstInteraction);
      document.removeEventListener("touchstart", startAudioOnFirstInteraction);
    };
    document.addEventListener("click", startAudioOnFirstInteraction, { once: true });
    document.addEventListener("touchstart", startAudioOnFirstInteraction, { once: true });
  }
  function updateActiveCountdownClock(eventDateStr) {
    const daysEl = document.getElementById("countdown-days");
    const hoursEl = document.getElementById("countdown-hours");
    const minsEl = document.getElementById("countdown-mins");
    const secsEl = document.getElementById("countdown-secs");
    const noteEl = document.getElementById("countdown-status-note");
    if (!daysEl || !hoursEl || !minsEl || !secsEl) return;
    if (!window2.WishLifecycle) return;
    const { endMs } = window2.WishLifecycle.getSpecialDateBoundaries(eventDateStr);
    const { hours, minutes, seconds, isDone } = window2.WishLifecycle.getCountdownTo(endMs);
    daysEl.textContent = "00";
    hoursEl.textContent = hours;
    minsEl.textContent = minutes;
    secsEl.textContent = seconds;
    if (noteEl) {
      noteEl.innerHTML = '<span class="text-amber-300 font-bold">\u{1F389} Celebration Active Today! Time left in celebration day (IST):</span>';
    }
  }
  function setupSoundtrackAudio(musicConfig) {
    const pill = document.getElementById("floating-music-pill");
    const label = document.getElementById("soundtrack-label");
    if (!musicConfig || musicConfig.enabled === false) {
      if (pill) pill.classList.add("hidden");
      return;
    }
    if (pill) pill.classList.remove("hidden");
    if (label && musicConfig.name) {
      label.textContent = musicConfig.name;
    }
    attemptAutoplay();
  }
  function attemptAutoplay() {
    startSoundtrackPlayback().catch(() => {
      const label = document.getElementById("soundtrack-label");
      if (label) label.textContent = "Tap to Play Music \u{1F3B5}";
    });
  }
  async function startSoundtrackPlayback() {
    const music = currentWishData && (currentWishData.music || currentWishData.media && currentWishData.media.music);
    const icon = document.getElementById("soundtrack-icon");
    const label = document.getElementById("soundtrack-label");
    const bars = document.getElementById("soundtrack-bars");
    const defaultTrackMap = {
      "celebration-strings": "/audio/celebration-strings.mp3",
      "trk_bgm_strings": "/audio/celebration-strings.mp3",
      "mus_celebration_strings": "/audio/celebration-strings.mp3",
      "celestial-waltz": "/audio/romantic-piano.mp3",
      "romantic-midnight-piano": "/audio/romantic-piano.mp3",
      "trk_bgm_celebration": "/audio/romantic-piano.mp3",
      "mus_romantic_piano": "/audio/romantic-piano.mp3",
      "midnight-stardust": "/audio/golden-nostalgia.mp3",
      "acoustic-harmony": "/audio/celebration-strings.mp3",
      "upbeat-ukulele": "/audio/celebration-strings.mp3",
      "peaceful-piano": "/audio/golden-nostalgia.mp3",
      "golden-nostalgia": "/audio/golden-nostalgia.mp3",
      "trk_bgm_ambient": "/audio/golden-nostalgia.mp3",
      "mus_golden_elegance": "/audio/golden-nostalgia.mp3"
    };
    let audioUrl = music && (music.src || music.url || music.streamUrl);
    if (!audioUrl && music && music.trackId && defaultTrackMap[music.trackId]) {
      audioUrl = defaultTrackMap[music.trackId];
    }
    if (!audioUrl && music && (music.trackId || music.id)) {
      const tid = String(music.trackId || music.id);
      if (tid.startsWith("mus_") || tid.startsWith("trk_") || tid.includes("/")) {
        audioUrl = `/api/media/stream?id=${encodeURIComponent(tid)}`;
      }
    }
    if (!audioUrl && music && music.enabled !== false) {
      console.warn("[WishRenderer] No valid audio URL found for soundtrack. Skipping playback to avoid hardcoded fallback.");
      audioUrl = null;
    }
    if (audioUrl) {
      if (!activeAudioElement) {
        activeAudioElement = new Audio(audioUrl);
        activeAudioElement.loop = true;
        activeAudioElement.volume = 0.5;
      } else if (activeAudioElement.src !== audioUrl && !activeAudioElement.src.endsWith(audioUrl)) {
        activeAudioElement.src = audioUrl;
      }
      await activeAudioElement.play();
      isSoundtrackPlaying = true;
    } else {
      playSynthMelody();
      isSoundtrackPlaying = true;
    }
    if (icon) icon.textContent = "\u23F8\uFE0F";
    if (label) label.textContent = music && music.name ? music.name : "Soundtrack";
    if (bars) {
      bars.classList.remove("hidden");
      bars.classList.add("flex");
    }
  }
  function stopSoundtrackPlayback() {
    if (activeAudioElement) {
      try {
        activeAudioElement.pause();
      } catch (e) {
      }
    }
    if (webAudioSynth) {
      try {
        webAudioSynth.close();
      } catch (e) {
      }
      webAudioSynth = null;
    }
    isSoundtrackPlaying = false;
    const icon = document.getElementById("soundtrack-icon");
    const label = document.getElementById("soundtrack-label");
    const bars = document.getElementById("soundtrack-bars");
    if (icon) icon.textContent = "\u{1F3B5}";
    if (label) label.textContent = "Play Soundtrack";
    if (bars) {
      bars.classList.remove("flex");
      bars.classList.add("hidden");
    }
  }
  function toggleSoundtrackPlayback() {
    if (isSoundtrackPlaying) {
      stopSoundtrackPlayback();
    } else {
      startSoundtrackPlayback().catch((err) => console.warn("Playback error:", err));
    }
  }
  function playSynthMelody() {
    if (webAudioSynth) return;
    try {
      let playNextNote = function() {
        if (!isSoundtrackPlaying || !webAudioSynth) return;
        const osc = webAudioSynth.createOscillator();
        const gain = webAudioSynth.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(melody[noteIdx % melody.length], webAudioSynth.currentTime);
        gain.gain.setValueAtTime(0.08, webAudioSynth.currentTime);
        gain.gain.exponentialRampToValueAtTime(1e-3, webAudioSynth.currentTime + 0.65);
        osc.connect(gain);
        gain.connect(webAudioSynth.destination);
        osc.start();
        osc.stop(webAudioSynth.currentTime + 0.7);
        noteIdx++;
        setTimeout(playNextNote, 420);
      };
      const AudioCtx = window2.AudioContext || window2.webkitAudioContext;
      webAudioSynth = new AudioCtx();
      const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25];
      let noteIdx = 0;
      playNextNote();
    } catch (e) {
      console.warn("Web Audio not allowed:", e);
    }
  }
  function blowCandle() {
    if (candleBlown) return;
    candleBlown = true;
    triggerConfettiBurst(90);
    const flameBox = document.getElementById("candle-flame-box");
    const hintText = document.getElementById("candle-hint-text");
    if (flameBox) flameBox.innerHTML = '<span class="text-xs text-purple-200">\u{1F4A8}\u2728</span>';
    if (hintText) {
      hintText.innerHTML = "\u{1F389} Your Wish Is Granted! May All Dreams Come True!";
      hintText.className = "text-xs font-black uppercase tracking-wider text-amber-300 text-center animate-pulse";
    }
    if (!isSoundtrackPlaying) {
      startSoundtrackPlayback().catch(() => {
      });
    }
    setTimeout(() => scrollToNextSection("hero"), 1500);
  }
  function openEnvelope() {
    if (envelopeOpened) return;
    envelopeOpened = true;
    triggerConfettiBurst(100, ["#f43f5e", "#fb7185", "#fde047", "#ffffff"]);
    const block = document.getElementById("sealed-envelope-block");
    if (block) {
      block.innerHTML = `
        <div class="p-6 rounded-3xl bg-white/10 backdrop-blur-2xl border border-rose-300/30 shadow-2xl text-center animate-bounce-soft">
          <span class="text-4xl">\u{1F48C}\u2728</span>
          <h3 class="text-xl font-serifAccent font-bold italic text-rose-200 mt-2 mb-1">Wax Seal Broken & Letter Unfolded</h3>
          <p class="text-xs text-rose-300">Scroll down to read your heartfelt letter below \u{1F496}</p>
        </div>
      `;
    }
    if (!isSoundtrackPlaying) {
      startSoundtrackPlayback().catch(() => {
      });
    }
    setTimeout(() => scrollToNextSection("hero"), 800);
  }
  function launchFireworks() {
    if (typeof confetti === "function") {
      const end = Date.now() + 2500;
      const colors = ["#06b6d4", "#6366f1", "#ec4899", "#fde047"];
      (function frame() {
        confetti({ particleCount: 6, angle: 60, spread: 60, origin: { x: 0 }, colors });
        confetti({ particleCount: 6, angle: 120, spread: 60, origin: { x: 1 }, colors });
        if (Date.now() < end) requestAnimationFrame(frame);
      })();
    }
  }
  function triggerConfettiBurst(particleCount = 80, colors = null) {
    if (typeof confetti === "function") {
      const config = { particleCount, spread: 75, origin: { y: 0.6 } };
      if (colors) config.colors = colors;
      confetti(config);
    }
  }
  function scrollToNextSection(currentSectionId) {
    const current = document.getElementById(`section-${currentSectionId}`);
    if (current && current.nextElementSibling) {
      current.nextElementSibling.scrollIntoView({ behavior: "smooth" });
    } else {
      const msgSec = document.getElementById("section-message");
      if (msgSec) msgSec.scrollIntoView({ behavior: "smooth" });
    }
  }
  function replaySurprise() {
    candleBlown = false;
    envelopeOpened = false;
    window2.scrollTo({ top: 0, behavior: "smooth" });
    triggerConfettiBurst(60);
  }
  function toggleVoiceNotePlayback(audioUrl) {
    const audio = document.getElementById("wish-voice-audio-element");
    const icon = document.getElementById("voice-play-icon");
    const waveform = document.getElementById("voice-waveform");
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      if (icon) icon.textContent = "play_arrow";
      if (waveform) waveform.querySelectorAll("span").forEach((s) => s.classList.remove("animate-pulse"));
    } else {
      audio.play().then(() => {
        if (icon) icon.textContent = "pause";
        if (waveform) waveform.querySelectorAll("span").forEach((s) => s.classList.add("animate-pulse"));
      }).catch((err) => console.warn("Voice play blocked:", err));
    }
  }
  function openLightbox(photoIndex) {
    const photos = currentWishData.photos || currentWishData.media && currentWishData.media.photos || [];
    if (window2.WishInteractionEngine && typeof window2.WishInteractionEngine.openLightbox === "function") {
      window2.WishInteractionEngine.openLightbox(photos, photoIndex);
    } else if (window2.WishMediaSystem && window2.WishMediaSystem.lightbox) {
      window2.WishMediaSystem.lightbox.open(photos, photoIndex);
    }
  }
  function simulateLifecycleStatus(statusOverride) {
    simulatedStatusOverride = statusOverride;
    renderWishLifecycleRouter(currentWishData, currentTemplate);
  }
  function escapeHTML(str) {
    if (!str) return "";
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
  function openEnvelopeCard(cardId, title, message, color, image = "") {
    if (window2.WishInteractionEngine && typeof window2.WishInteractionEngine.openEnvelopeCard === "function") {
      window2.WishInteractionEngine.openEnvelopeCard({ id: cardId, title, message, color, image });
      return;
    }
    let modal = document.getElementById("open-when-letter-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "open-when-letter-modal";
      modal.className = "fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-fade-in";
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div class="relative w-full max-w-lg rounded-3xl bg-[#14052b] border border-white/20 p-6 sm:p-8 text-white shadow-2xl overflow-hidden animate-scale-up">
        <div class="absolute -top-16 -right-16 w-36 h-36 rounded-full blur-3xl opacity-40" style="background-color: ${escapeHTML(color || "#ec4899")};"></div>

        <button onclick="WishRenderer.closeEnvelopeModal()" class="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition">
          \u2715
        </button>

        <div class="flex items-center gap-3 mb-4">
          <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-lg border border-white/20" style="background: linear-gradient(135deg, ${escapeHTML(color || "#ec4899")} 0%, #3b0764 100%);">
            \u2709\uFE0F
          </div>
          <div>
            <span class="text-[10px] uppercase font-mono tracking-widest text-pink-300 font-bold">Unsealed Letter</span>
            <h3 class="text-base sm:text-lg font-bold text-white leading-tight">${escapeHTML(title)}</h3>
          </div>
        </div>

        <div class="p-5 rounded-2xl bg-white/5 border border-white/10 my-4">
          <p class="text-sm sm:text-base font-serif italic text-purple-100 leading-relaxed">
            "${escapeHTML(message)}"
          </p>
        </div>

        <div class="flex justify-end pt-2">
          <button onclick="WishRenderer.closeEnvelopeModal()" class="px-5 py-2 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white text-xs font-bold shadow-md hover:brightness-110 active:scale-95 transition">
            Close Letter \u{1F496}
          </button>
        </div>
      </div>
    `;
    modal.classList.remove("hidden");
    triggerConfettiBurst(40);
  }
  function closeEnvelopeModal() {
    const modal = document.getElementById("open-when-letter-modal");
    if (modal) modal.classList.add("hidden");
    if (window2.WishInteractionEngine && typeof window2.WishInteractionEngine.closeActiveModal === "function") {
      window2.WishInteractionEngine.closeActiveModal();
    }
  }
  function unlockSecretVaultDirectly() {
    if (window2.WishInteractionEngine && typeof window2.WishInteractionEngine.unlockSecretVaultDirectly === "function") {
      window2.WishInteractionEngine.unlockSecretVaultDirectly();
    } else {
      revealSecretMessage();
    }
  }
  function attemptVaultPasswordUnlock(pwd) {
    if (window2.WishInteractionEngine && typeof window2.WishInteractionEngine.attemptVaultPasswordUnlock === "function") {
      window2.WishInteractionEngine.attemptVaultPasswordUnlock(pwd);
    }
  }
  function advanceFinalSurpriseStep(step) {
    if (window2.WishInteractionEngine && typeof window2.WishInteractionEngine.advanceFinalSurpriseStep === "function") {
      window2.WishInteractionEngine.advanceFinalSurpriseStep(step);
    }
  }
  function revealSecretMessage() {
    const sealed = document.getElementById("wm-vault-sealed-state") || document.getElementById("secret-sealed-state");
    const revealed = document.getElementById("wm-vault-revealed-state") || document.getElementById("secret-revealed-state");
    const box = document.getElementById("wm-secret-vault-box") || document.getElementById("secret-message-box");
    if (sealed) sealed.classList.add("hidden");
    if (revealed) revealed.classList.remove("hidden");
    if (box) {
      box.classList.add("border-pink-500", "bg-pink-950/20", "shadow-[0_0_30px_rgba(236,72,153,0.3)]");
    }
    triggerConfettiBurst(50);
  }
  // ============================================================================
  // PART 54: PRIVACY LOCK SCREENS (COUNTDOWN + PIN), REACTIONS & VIEW ANALYTICS
  // ============================================================================
  const EMOJIS = ["❤️", "🥹", "🎉", "🔥", "🙏", "😍", "🎂"];
  let activeLockTimer = null;
  let selectedReactionEmoji = "❤️";
  let reactionCountsMap = {};
  let activeUnlockToken = "";
  let durationTrackerStartedFor = null;
  let visibleStartMs = null;
  let accumulatedVisibleMs = 0;
  let sentInitialSessionFlag = false;
  let engagementFlushInterval = null;

  function escapeUiHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getStoredUnlockToken(wishId) {
    if (!wishId) return "";
    try {
      return sessionStorage.getItem("wm_unlock_" + wishId) || "";
    } catch (_) {
      return "";
    }
  }

  function storeUnlockToken(wishId, token) {
    if (!wishId || !token) return;
    activeUnlockToken = token;
    try {
      sessionStorage.setItem("wm_unlock_" + wishId, token);
    } catch (_) {}
  }

  async function refetchUnlockedWish(slugOrId, token) {
    const headers = { Accept: "application/json" };
    if (token) headers["x-wish-unlock-token"] = token;
    const res = await fetch(`/api/public/wishes/${encodeURIComponent(slugOrId)}`, { headers, credentials: "include" });
    const data = await res.json().catch(() => ({}));
    if (data && data.success && data.wish) {
      currentRawWish = data.wish;
      currentTemplate = data.template || currentTemplate;
      window2.currentRawWish = currentRawWish;
      window2.currentTemplate = currentTemplate;
      const cd = extractCustomDataObject(currentRawWish);
      renderWishLifecycleRouter(cd, currentTemplate);
      return true;
    }
    return false;
  }

  function hideLockScreen() {
    if (activeLockTimer) {
      clearInterval(activeLockTimer);
      activeLockTimer = null;
    }
    const lockEl = document.getElementById("wish-lock-screen");
    if (lockEl) {
      lockEl.classList.add("hidden");
      lockEl.innerHTML = "";
    }
    const pill = document.getElementById("floating-music-pill");
    if (pill) pill.classList.remove("hidden");
  }

  function renderLockScreen(wish) {
    if (activeLockTimer) {
      clearInterval(activeLockTimer);
      activeLockTimer = null;
    }
    const lockEl = document.getElementById("wish-lock-screen");
    if (!lockEl) return;
    const pill = document.getElementById("floating-music-pill");
    if (pill) pill.classList.add("hidden");
    const fabWrap = document.getElementById("wm-reaction-fab-wrap");
    if (fabWrap) fabWrap.classList.add("hidden");
    const inlineBar = document.getElementById("wm-inline-reaction-bar");
    if (inlineBar) inlineBar.classList.add("hidden");

    const slugOrId = wish.slug || wish.id;
    const recipient = escapeUiHtml(wish.recipientName || (wish.customData && wish.customData.recipient_name) || "Someone Special");
    const sender = escapeUiHtml(wish.buyerName || (wish.customData && wish.customData.sender_name) || "Someone Who Loves You");

    // If PIN locked and we already have a stored token in this browser session, try auto-unlocking seamlessly
    if (wish.lockType === "pin") {
      const savedToken = getStoredUnlockToken(wish.id);
      if (savedToken && !wish._autoUnlockTried) {
        wish._autoUnlockTried = true;
        refetchUnlockedWish(slugOrId, savedToken).then((ok) => {
          if (!ok || (currentRawWish && currentRawWish.locked)) {
            renderPinLockCard(lockEl, wish, recipient, sender);
          }
        }).catch(() => renderPinLockCard(lockEl, wish, recipient, sender));
        return;
      }
      renderPinLockCard(lockEl, wish, recipient, sender);
      return;
    }

    // Scheduled Midnight Unlock Countdown Screen
    const unlockAtMs = wish.unlockAt ? new Date(wish.unlockAt).getTime() : 0;
    const serverNowMs = wish.serverNow ? new Date(wish.serverNow).getTime() : Date.now();
    const clockOffsetMs = Number.isFinite(serverNowMs) ? (serverNowMs - Date.now()) : 0;
    const formattedUnlock = unlockAtMs
      ? new Date(unlockAtMs).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })
      : "";

    lockEl.classList.remove("hidden");
    lockEl.innerHTML = `
      <div class="relative w-full max-w-md rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-6 sm:p-8 text-center shadow-2xl space-y-5">
        <div class="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-indigo-500 via-purple-600 to-pink-500 flex items-center justify-center text-4xl shadow-2xl shadow-purple-500/40 animate-pulse">
          ⏳
        </div>
        <div>
          <span class="inline-block px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-[10px] font-black uppercase tracking-widest text-indigo-200">
            Scheduled Surprise Reveal
          </span>
          <h1 class="text-2xl sm:text-3xl font-display font-black text-white mt-3 leading-tight">
            A Special Surprise for ${recipient}
          </h1>
          <p class="text-xs sm:text-sm text-purple-200/80 mt-1.5">
            Crafted with love by <strong class="text-pink-300">${sender}</strong>
          </p>
        </div>

        <div class="grid grid-cols-4 gap-2 sm:gap-3" id="wm-lock-countdown-grid">
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <div class="text-2xl sm:text-3xl font-display font-black text-white" id="wm-cd-days">00</div>
            <div class="text-[10px] font-bold text-purple-300 uppercase mt-0.5">Days</div>
          </div>
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <div class="text-2xl sm:text-3xl font-display font-black text-pink-300" id="wm-cd-hours">00</div>
            <div class="text-[10px] font-bold text-purple-300 uppercase mt-0.5">Hours</div>
          </div>
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <div class="text-2xl sm:text-3xl font-display font-black text-purple-300" id="wm-cd-mins">00</div>
            <div class="text-[10px] font-bold text-purple-300 uppercase mt-0.5">Mins</div>
          </div>
          <div class="p-3 rounded-2xl bg-black/40 border border-white/15">
            <div class="text-2xl sm:text-3xl font-display font-black text-amber-300" id="wm-cd-secs">00</div>
            <div class="text-[10px] font-bold text-purple-300 uppercase mt-0.5">Secs</div>
          </div>
        </div>

        <div class="px-4 py-2.5 rounded-2xl bg-pink-500/15 border border-pink-400/30 text-xs sm:text-sm font-bold text-pink-100" id="wm-cd-status-line">
          Your surprise unlocks soon 🔒
        </div>
        ${formattedUnlock ? `<p class="text-[11px] text-purple-200/70">Unlocks on ${escapeUiHtml(formattedUnlock)}</p>` : ""}
      </div>
    `;

    let unlockingTriggered = false;
    const tick = () => {
      const nowServerApprox = Date.now() + clockOffsetMs;
      const diff = Math.max(0, unlockAtMs - nowServerApprox);
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      const pad = (n) => String(n).padStart(2, "0");

      const elD = document.getElementById("wm-cd-days");
      const elH = document.getElementById("wm-cd-hours");
      const elM = document.getElementById("wm-cd-mins");
      const elS = document.getElementById("wm-cd-secs");
      const line = document.getElementById("wm-cd-status-line");
      if (elD) elD.textContent = pad(d);
      if (elH) elH.textContent = pad(h);
      if (elM) elM.textContent = pad(m);
      if (elS) elS.textContent = pad(s);
      if (line) {
        line.textContent = diff > 0
          ? `Your surprise unlocks in ${d > 0 ? d + "d " : ""}${pad(h)}h ${pad(m)}m ${pad(s)}s 🔒`
          : "✨ Unlocking your surprise now...";
      }
      if (diff <= 0 && !unlockingTriggered) {
        unlockingTriggered = true;
        if (activeLockTimer) {
          clearInterval(activeLockTimer);
          activeLockTimer = null;
        }
        setTimeout(() => {
          refetchUnlockedWish(slugOrId, getStoredUnlockToken(wish.id)).then(() => {
            if (typeof window2.confetti === "function") {
              window2.confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
            }
          });
        }, 500);
      }
    };
    tick();
    activeLockTimer = setInterval(tick, 1000);
  }

  function renderPinLockCard(lockEl, wish, recipient, sender) {
    const hint = escapeUiHtml(wish.pinHint || "");
    const slugOrId = wish.slug || wish.id;
    lockEl.classList.remove("hidden");
    lockEl.innerHTML = `
      <div id="wm-pin-lock-card" class="relative w-full max-w-md rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-6 sm:p-8 text-center shadow-2xl space-y-5">
        <div class="w-20 h-20 mx-auto rounded-3xl bg-gradient-to-tr from-pink-500 via-rose-500 to-purple-600 flex items-center justify-center text-4xl shadow-2xl shadow-pink-500/40">
          🔐
        </div>
        <div>
          <span class="inline-block px-3 py-1 rounded-full bg-pink-500/20 border border-pink-400/30 text-[10px] font-black uppercase tracking-widest text-pink-200">
            Private Passcode Protected
          </span>
          <h1 class="text-2xl sm:text-3xl font-display font-black text-white mt-3 leading-tight">
            Private Surprise for ${recipient}
          </h1>
          <p class="text-xs sm:text-sm text-purple-200/80 mt-1.5">
            Sent with love by <strong class="text-pink-300">${sender}</strong>
          </p>
        </div>

        ${hint ? `
          <div class="px-4 py-2.5 rounded-2xl bg-amber-400/15 border border-amber-300/35 text-amber-100 text-xs sm:text-sm font-semibold">
            💡 Hint: ${hint}
          </div>
        ` : ""}

        <form id="wm-pin-unlock-form" class="space-y-3">
          <div class="relative flex items-center">
            <input type="password" id="wm-pin-unlock-input" maxlength="20" autocomplete="off" placeholder="Enter Secret PIN / Answer" class="w-full text-center tracking-widest px-4 py-3.5 pr-11 rounded-2xl bg-black/40 border-2 border-white/20 focus:border-pink-400 text-white placeholder-purple-300/60 font-bold text-base focus:outline-none transition"/>
            <button type="button" id="wm-pin-eye-btn" class="absolute right-3 text-purple-200 hover:text-white text-base cursor-pointer" aria-label="Toggle visibility">👁️</button>
          </div>
          <div id="wm-pin-unlock-error" class="hidden p-2.5 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-100 text-xs font-bold"></div>
          <button type="submit" id="wm-pin-unlock-submit" class="w-full py-3.5 rounded-2xl bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 hover:brightness-110 active:scale-95 text-white font-extrabold text-sm shadow-xl shadow-pink-500/30 transition cursor-pointer">
            Unlock My Surprise ✨
          </button>
        </form>
      </div>
    `;

    const inputEl = document.getElementById("wm-pin-unlock-input");
    const eyeBtn = document.getElementById("wm-pin-eye-btn");
    const formEl = document.getElementById("wm-pin-unlock-form");
    const errEl = document.getElementById("wm-pin-unlock-error");
    const submitBtn = document.getElementById("wm-pin-unlock-submit");
    const cardEl = document.getElementById("wm-pin-lock-card");

    if (eyeBtn && inputEl) {
      eyeBtn.onclick = () => {
        inputEl.type = inputEl.type === "password" ? "text" : "password";
      };
    }
    if (inputEl) setTimeout(() => inputEl.focus(), 100);

    if (formEl) {
      formEl.onsubmit = async (e) => {
        e.preventDefault();
        const pin = inputEl ? inputEl.value.trim() : "";
        if (!pin) {
          if (errEl) {
            errEl.textContent = "Please enter the secret passcode.";
            errEl.classList.remove("hidden");
          }
          return;
        }
        if (errEl) errEl.classList.add("hidden");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Verifying...";
        }
        try {
          const res = await fetch(`/api/public/wishes/${encodeURIComponent(slugOrId)}/unlock`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            credentials: "include",
            body: JSON.stringify({ pin })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.success || !data.wish) {
            if (cardEl) {
              cardEl.classList.remove("wm-shake-error");
              void cardEl.offsetWidth;
              cardEl.classList.add("wm-shake-error");
            }
            if (errEl) {
              errEl.textContent = (data && data.error && data.error.message) || data.message || "Incorrect passcode. Please try again.";
              errEl.classList.remove("hidden");
            }
            return;
          }
          if (data.unlockToken) storeUnlockToken(data.wish.id || wish.id, data.unlockToken);
          currentRawWish = data.wish;
          currentTemplate = data.template || currentTemplate;
          window2.currentRawWish = currentRawWish;
          window2.currentTemplate = currentTemplate;
          hideLockScreen();
          renderWishLifecycleRouter(extractCustomDataObject(currentRawWish), currentTemplate);
          if (typeof window2.confetti === "function") {
            window2.confetti({ particleCount: 100, spread: 85, origin: { y: 0.6 } });
          }
        } catch (_) {
          if (errEl) {
            errEl.textContent = "Network error while verifying passcode. Please try again.";
            errEl.classList.remove("hidden");
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Unlock My Surprise ✨";
          }
        }
      };
    }
  }

  function renderReactionEmojiButtons() {
    const picker = document.getElementById("wm-reaction-emoji-picker");
    if (picker) {
      picker.innerHTML = EMOJIS.map((em) => {
        const count = reactionCountsMap[em] || 0;
        const isSel = em === selectedReactionEmoji;
        return `
          <button type="button" data-emoji="${em}" onclick="window.WishEngagementUI.selectEmoji('${em}')" class="flex flex-col items-center justify-center py-2 px-1 rounded-2xl border transition cursor-pointer ${isSel ? "bg-pink-500/30 border-pink-400 scale-105 shadow-md" : "bg-white/5 border-white/15 hover:bg-white/15"}">
            <span class="text-xl leading-none">${em}</span>
            <span class="text-[10px] font-bold text-purple-200 mt-1">${count > 0 ? count : ""}</span>
          </button>
        `;
      }).join("");
    }
    const inlineRow = document.getElementById("wm-inline-emoji-row");
    if (inlineRow) {
      inlineRow.innerHTML = EMOJIS.map((em) => {
        const count = reactionCountsMap[em] || 0;
        return `
          <button type="button" onclick="window.WishEngagementUI.quickReact('${em}')" class="px-3 py-1.5 rounded-full bg-white/10 hover:bg-pink-500/30 border border-white/20 text-white text-sm font-bold flex items-center gap-1 transition active:scale-95 cursor-pointer">
            <span>${em}</span>
            ${count > 0 ? `<span class="text-[11px] text-pink-200">${count}</span>` : ""}
          </button>
        `;
      }).join("");
    }
  }

  function updateFabReactionCount(total) {
    const badge = document.getElementById("wm-reaction-fab-count");
    if (!badge) return;
    if (total > 0) {
      badge.textContent = String(total);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  function startViewDurationBeacon(slugOrId) {
    if (!slugOrId || durationTrackerStartedFor === slugOrId) return;
    durationTrackerStartedFor = slugOrId;
    visibleStartMs = document.visibilityState === "visible" ? Date.now() : null;
    accumulatedVisibleMs = 0;
    sentInitialSessionFlag = false;

    const flush = (useBeacon = false) => {
      if (visibleStartMs !== null) {
        accumulatedVisibleMs += Math.max(0, Date.now() - visibleStartMs);
        visibleStartMs = document.visibilityState === "visible" ? Date.now() : null;
      }
      const secs = Math.floor(accumulatedVisibleMs / 1000);
      if (secs < 1) return;
      accumulatedVisibleMs -= secs * 1000;
      const payloadObj = { durationSeconds: secs, isNewSession: !sentInitialSessionFlag };
      sentInitialSessionFlag = true;
      const url = `/api/public/wishes/${encodeURIComponent(slugOrId)}/engagement`;
      try {
        if (useBeacon && navigator.sendBeacon) {
          const blob = new Blob([JSON.stringify(payloadObj)], { type: "application/json" });
          navigator.sendBeacon(url, blob);
        } else {
          fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            keepalive: true,
            body: JSON.stringify(payloadObj)
          }).catch(() => {});
        }
      } catch (_) {}
    };

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        flush(true);
      } else {
        visibleStartMs = Date.now();
      }
    });
    window2.addEventListener("pagehide", () => flush(true));
    if (engagementFlushInterval) clearInterval(engagementFlushInterval);
    engagementFlushInterval = setInterval(() => {
      if (document.visibilityState === "visible") flush(false);
    }, 20000);
  }

  function mountForUnlockedWish(wish, customData) {
    const slugOrId = wish.slug || wish.id;
    if (!slugOrId) return;
    const fabWrap = document.getElementById("wm-reaction-fab-wrap");
    if (fabWrap) fabWrap.classList.remove("hidden");
    const inlineBar = document.getElementById("wm-inline-reaction-bar");
    if (inlineBar) inlineBar.classList.remove("hidden");
    renderReactionEmojiButtons();

    const sender = (customData && (customData.sender_name || customData.senderName)) || wish.buyerName || "your sender";
    const recipient = (customData && (customData.recipient_name || customData.recipientName)) || wish.recipientName || "";
    const sub = document.getElementById("wm-reaction-modal-subtitle");
    if (sub) sub.textContent = `${sender} will be notified immediately when you react!`;
    const nameInput = document.getElementById("wm-reaction-name-input");
    if (nameInput && !nameInput.value && recipient && recipient !== "Someone Special") {
      nameInput.value = recipient;
    }

    // Load current emoji reaction counts
    fetch(`/api/public/wishes/${encodeURIComponent(slugOrId)}/reactions`, { headers: { Accept: "application/json" } })
      .then((r) => r.json())
      .then((data) => {
        if (data && data.success) {
          reactionCountsMap = data.emojiCounts || {};
          updateFabReactionCount(Number(data.totalReactions || 0));
          renderReactionEmojiButtons();
        }
      })
      .catch(() => {});

    startViewDurationBeacon(slugOrId);
    if (window2.WishViralUI && typeof window2.WishViralUI.mountForUnlockedWish === "function") {
      window2.WishViralUI.mountForUnlockedWish(wish, customData);
    }
  }

  window2.WishEngagementUI = {
    renderLockScreen,
    hideLockScreen,
    mountForUnlockedWish,
    openModal() {
      const modal = document.getElementById("wm-reaction-modal");
      if (!modal) return;
      renderReactionEmojiButtons();
      const fb = document.getElementById("wm-reaction-feedback");
      if (fb) fb.classList.add("hidden");
      modal.classList.remove("hidden");
    },
    closeModal() {
      const modal = document.getElementById("wm-reaction-modal");
      if (modal) modal.classList.add("hidden");
    },
    selectEmoji(em) {
      selectedReactionEmoji = em;
      renderReactionEmojiButtons();
    },
    quickReact(em) {
      selectedReactionEmoji = em;
      this.openModal();
    },
    async submitReaction() {
      if (!currentRawWish) return;
      const slugOrId = currentRawWish.slug || currentRawWish.id;
      const nameInput = document.getElementById("wm-reaction-name-input");
      const msgInput = document.getElementById("wm-reaction-msg-input");
      const fb = document.getElementById("wm-reaction-feedback");
      const btn = document.getElementById("wm-reaction-submit-btn");

      const replyName = nameInput ? nameInput.value.trim() : "";
      const replyMessage = msgInput ? msgInput.value.trim() : "";
      const token = activeUnlockToken || getStoredUnlockToken(currentRawWish.id);

      if (btn) {
        btn.disabled = true;
        btn.textContent = "Sending...";
      }
      try {
        const headers = { "Content-Type": "application/json", Accept: "application/json" };
        if (token) headers["x-wish-unlock-token"] = token;
        const res = await fetch(`/api/public/wishes/${encodeURIComponent(slugOrId)}/reactions`, {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({
            emoji: selectedReactionEmoji,
            replyName,
            replyMessage,
            ...(token ? { unlockToken: token } : {})
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          if (fb) {
            fb.className = "p-2.5 rounded-xl text-xs font-semibold text-center bg-rose-500/25 border border-rose-400/40 text-rose-100";
            fb.textContent = (data && data.error && data.error.message) || data.message || "Could not send reaction right now.";
            fb.classList.remove("hidden");
          }
          return;
        }
        if (data.summary) {
          reactionCountsMap = data.summary.emojiCounts || {};
          updateFabReactionCount(Number(data.summary.totalReactions || 0));
          renderReactionEmojiButtons();
        }
        if (msgInput) msgInput.value = "";
        if (fb) {
          fb.className = "p-2.5 rounded-xl text-xs font-semibold text-center bg-emerald-500/25 border border-emerald-400/40 text-emerald-100";
          fb.textContent = `Sent ${selectedReactionEmoji} Thank-You to ${(currentRawWish.buyerName || "your sender")}! 💖`;
          fb.classList.remove("hidden");
        }
        if (typeof window2.confetti === "function") {
          window2.confetti({ particleCount: 70, spread: 70, origin: { y: 0.7 } });
        }
      } catch (_) {
        if (fb) {
          fb.className = "p-2.5 rounded-xl text-xs font-semibold text-center bg-rose-500/25 border border-rose-400/40 text-rose-100";
          fb.textContent = "Network error. Please try again.";
          fb.classList.remove("hidden");
        }
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Send Reaction & Thank You 💌";
        }
      }
    }
  };

  window2.WishRenderer = {
    blowCandle,
    openEnvelope,
    openEnvelopeCard,
    closeEnvelopeModal,
    revealSecretMessage,
    unlockSecretVaultDirectly,
    attemptVaultPasswordUnlock,
    advanceFinalSurpriseStep,
    launchFireworks,
    triggerConfettiBurst,
    scrollToNextSection,
    replaySurprise,
    toggleVoiceNotePlayback,
    openLightbox,
    unwrapNow,
    simulateLifecycleStatus
  };
  window2.toggleSoundtrackPlayback = toggleSoundtrackPlayback;

  // ===========================================================================
  // PART 56: STORY CARD DOWNLOAD, DIGITAL GIFT ENVELOPE & GROUP SIGNING BOARD
  // ===========================================================================
  const GROUP_EMOJIS = ["🎉", "💖", "🎂", "🥳", "✨", "🙏", "🤗", "💐"];
  const GROUP_CARD_COLORS = [
    { id: "pink", bg: "from-pink-500/20 to-rose-500/15 border-pink-400/35" },
    { id: "purple", bg: "from-purple-500/20 to-indigo-500/15 border-purple-400/35" },
    { id: "amber", bg: "from-amber-500/20 to-orange-500/15 border-amber-400/35" },
    { id: "emerald", bg: "from-emerald-500/20 to-teal-500/15 border-emerald-400/35" },
    { id: "sky", bg: "from-sky-500/20 to-blue-500/15 border-sky-400/35" }
  ];
  let _groupBoardWish = null;
  let _groupBoardSignatures = [];
  let _groupSelectedEmoji = "🎉";
  let _groupSelectedColor = "pink";
  let _groupPendingPhotoDataUrl = "";
  let _groupFormOpen = false;
  let _giftUnsealed = false;

  function escViral(str) {
    return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function safeGiftHref(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!/^https?:\/\//i.test(s)) return "";
    try {
      const u = new URL(s);
      if (u.protocol === "https:" || u.protocol === "http:") return u.href;
    } catch (_) {}
    return "";
  }

  function renderGiftEnvelopeSection(wish, customData) {
    const container = document.getElementById("wish-gift-envelope-container");
    if (!container) return;
    const ge = (wish && wish.giftEnvelope) || (customData && customData.giftEnvelope) || null;
    if (!ge || !ge.enabled) {
      container.classList.add("hidden");
      container.innerHTML = "";
      return;
    }
    const sender = (customData && (customData.sender_name || customData.senderName)) || (wish && wish.buyerName) || "Someone Special";
    const giftCode = ge.voucherCode || ge.code || "";
    const giftAmount = ge.amountLabel || ge.amount || "";
    const safeUrl = safeGiftHref(ge.giftUrl || ge.url || "");
    container.classList.remove("hidden");

    if (!_giftUnsealed) {
      container.innerHTML = `
        <div id="wm-gift-envelope-card" class="rounded-3xl bg-gradient-to-br from-amber-500/20 via-rose-500/20 to-purple-600/25 backdrop-blur-2xl border border-amber-300/40 p-6 sm:p-7 text-center shadow-2xl space-y-4">
          <div class="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-amber-400 via-pink-500 to-rose-500 flex items-center justify-center text-3xl shadow-xl shadow-amber-500/30 animate-bounce">
            🧧
          </div>
          <div>
            <span class="inline-block px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-[10px] font-black uppercase tracking-widest text-amber-200">
              Wax-Sealed Digital Gift Envelope
            </span>
            <h3 class="text-xl sm:text-2xl font-display font-black text-white mt-2">
              ${escViral(ge.title || "A Special Gift For You 🎁")}
            </h3>
            <p class="text-xs sm:text-sm text-amber-100/80 mt-1">
              ${escViral(sender)} tucked a surprise gift envelope inside this wish!
            </p>
          </div>
          <button type="button" id="wm-gift-unseal-btn" onclick="window.WishViralUI.unsealGiftEnvelope()" class="px-6 py-3 rounded-full bg-gradient-to-r from-amber-400 via-pink-500 to-rose-500 hover:brightness-110 active:scale-95 text-white font-extrabold text-xs sm:text-sm shadow-xl shadow-amber-500/30 transition cursor-pointer">
            🎁 Tap to Unseal Your Gift ✨
          </button>
        </div>
      `;
      return;
    }

    let payloadBlock = "";
    if (ge.type === "voucher" && giftCode) {
      payloadBlock = `
        <div class="p-4 rounded-2xl bg-black/45 border border-amber-300/40 space-y-2">
          ${ge.brand ? `<div class="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">${escViral(ge.brand)}${giftAmount ? ` · ${escViral(giftAmount)}` : ""}</div>` : (giftAmount ? `<div class="text-lg font-black text-amber-300">${escViral(giftAmount)}</div>` : "")}
          <div class="flex items-center justify-between gap-2 bg-white/10 rounded-xl px-3.5 py-2.5 border border-white/15">
            <code id="wm-gift-code-value" class="font-mono font-black text-base sm:text-lg tracking-wider text-amber-200 select-all break-all">${escViral(giftCode)}</code>
            <button type="button" onclick="window.WishViralUI.copyText('${escViral(giftCode).replace(/'/g, "\\'")}', this)" class="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex-shrink-0 transition cursor-pointer">Copy</button>
          </div>
        </div>
      `;
    } else if (ge.type === "link" && safeUrl) {
      payloadBlock = `
        <div class="p-4 rounded-2xl bg-black/40 border border-amber-300/40 space-y-3">
          ${ge.brand || giftAmount ? `<div class="text-sm font-black text-amber-200">${escViral([ge.brand, giftAmount].filter(Boolean).join(" · "))}</div>` : ""}
          <a href="${escViral(safeUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 hover:brightness-110 text-slate-950 font-black text-xs sm:text-sm shadow-lg transition">
            <span>🎁 Claim Your Gift Now</span>
            <span>↗</span>
          </a>
        </div>
      `;
    } else {
      payloadBlock = `
        <div class="p-4 rounded-2xl bg-black/40 border border-amber-300/40 space-y-2">
          ${ge.brand ? `<div class="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">${escViral(ge.brand)}</div>` : ""}
          ${giftAmount ? `<div class="text-3xl font-display font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-100 to-pink-200">${escViral(giftAmount)}</div>` : ""}
          ${ge.upiId ? `
            <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-mono text-amber-100">
              <span>UPI: ${escViral(ge.upiId)}</span>
              <button type="button" onclick="window.WishViralUI.copyText('${escViral(ge.upiId).replace(/'/g, "\\'")}', this)" class="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-bold text-[10px] cursor-pointer">Copy</button>
            </div>
          ` : ""}
        </div>
      `;
    }

    container.innerHTML = `
      <div id="wm-gift-envelope-card" class="rounded-3xl bg-gradient-to-br from-amber-500/25 via-rose-500/20 to-purple-700/30 backdrop-blur-2xl border-2 border-amber-300/50 p-6 sm:p-7 text-center shadow-2xl space-y-4">
        <div class="flex items-center justify-center gap-2">
          <span class="text-2xl">🎉</span>
          <span class="px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-[10px] font-black uppercase tracking-widest text-emerald-200">Gift Unsealed!</span>
          <span class="text-2xl">🎁</span>
        </div>
        <h3 class="text-xl sm:text-2xl font-display font-black text-white">${escViral(ge.title || "A Special Gift For You 🎁")}</h3>
        ${payloadBlock}
        ${ge.note ? `<p class="text-xs sm:text-sm text-amber-100/90 italic leading-relaxed">"${escViral(ge.note)}"</p>` : ""}
        <p class="text-[11px] text-purple-200/75 font-semibold">— With love from ${escViral(sender)} 💖</p>
      </div>
    `;
  }

  function renderGroupWishBoardDOM() {
    const container = document.getElementById("wish-group-board-container");
    if (!container || !_groupBoardWish) return;
    const wish = _groupBoardWish;
    const canSign = Boolean(wish.groupWishEnabled);
    if (!canSign && _groupBoardSignatures.length === 0) {
      container.classList.add("hidden");
      container.innerHTML = "";
      return;
    }

    const recipient = (wish.customData && (wish.customData.recipient_name || wish.customData.recipientName)) || wish.recipientName || "Someone Special";
    const urlParams = new URLSearchParams(window2.location.search || "");
    const hasInviteParam = Boolean(urlParams.get("invite"));
    const inviteUrl = wish.groupInviteToken ? `${window2.location.origin}/w/${encodeURIComponent(wish.slug || wish.id)}?invite=${encodeURIComponent(wish.groupInviteToken)}` : "";

    const cardsHtml = _groupBoardSignatures.length > 0
      ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          ${_groupBoardSignatures.map((sig) => {
            const colorObj = GROUP_CARD_COLORS.find((c) => c.id === sig.cardColor) || GROUP_CARD_COLORS[0];
            const dateStr = sig.createdAt ? new Date(sig.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
            return `
              <article class="rounded-2xl bg-gradient-to-br ${colorObj.bg} backdrop-blur-xl border p-4 shadow-lg flex flex-col gap-2.5 relative">
                <div class="flex items-start justify-between gap-2">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center text-lg flex-shrink-0">${escViral(sig.emoji || "🎉")}</span>
                    <div class="min-w-0">
                      <div class="text-sm font-extrabold text-white truncate">${escViral(sig.signerName)}</div>
                      <div class="text-[10px] font-semibold text-purple-200/80">${escViral(sig.signerRelation || "Friend")}${dateStr ? ` · ${escViral(dateStr)}` : ""}</div>
                    </div>
                  </div>
                  ${wish.isOwner ? `<button type="button" onclick="window.WishViralUI.deleteGroupSignature('${escViral(sig.id)}')" class="p-1.5 rounded-lg bg-black/30 hover:bg-rose-500/40 text-white/75 hover:text-white text-[11px] cursor-pointer" title="Remove signature">🗑️</button>` : ""}
                </div>
                ${sig.photoUrl ? `<div class="w-full h-36 rounded-xl overflow-hidden border border-white/15 bg-black/30"><img src="${escViral(sig.photoUrl)}" alt="${escViral(sig.signerName)}" class="w-full h-full object-cover" loading="lazy"/></div>` : ""}
                <p class="text-xs sm:text-sm text-white/95 leading-relaxed whitespace-pre-line">${escViral(sig.message)}</p>
              </article>
            `;
          }).join("")}
        </div>`
      : `<div class="p-5 rounded-2xl bg-white/5 border border-white/15 text-xs text-purple-200/80 text-center">
          No friend wishes yet — be the first to sign ${escViral(recipient)}'s surprise board! ✨
        </div>`;

    const formHtml = (canSign && _groupFormOpen) ? `
      <form id="wm-group-sign-form" onsubmit="window.WishViralUI.submitGroupSignature(event)" class="p-4 sm:p-5 rounded-2xl bg-black/45 border border-pink-400/35 text-left space-y-3">
        <div class="flex items-center justify-between">
          <h4 class="text-sm font-extrabold text-white">✍️ Add Your Wish for ${escViral(recipient)}</h4>
          <button type="button" onclick="window.WishViralUI.toggleGroupSignForm(false)" class="text-xs text-purple-300 hover:text-white cursor-pointer">✕ Close</button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label class="text-[11px] font-bold text-purple-200 block mb-1">Your Name *</label>
            <input type="text" id="wm-gs-name" required maxlength="60" placeholder="e.g. Rohan" class="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-purple-300/60 text-xs font-semibold focus:outline-none focus:border-pink-400"/>
          </div>
          <div>
            <label class="text-[11px] font-bold text-purple-200 block mb-1">Relation (Optional)</label>
            <input type="text" id="wm-gs-relation" maxlength="40" placeholder="e.g. Best Friend, Sister, Colleague" class="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white placeholder-purple-300/60 text-xs font-semibold focus:outline-none focus:border-pink-400"/>
          </div>
        </div>

        <div>
          <label class="text-[11px] font-bold text-purple-200 block mb-1">Pick Emoji</label>
          <div class="flex flex-wrap gap-1.5">
            ${GROUP_EMOJIS.map((em) => `<button type="button" onclick="window.WishViralUI.selectGroupEmoji('${em}')" class="w-8 h-8 rounded-xl border text-base flex items-center justify-center cursor-pointer transition ${_groupSelectedEmoji === em ? "bg-pink-500/40 border-pink-400 scale-110" : "bg-white/10 border-white/15 hover:bg-white/20"}">${em}</button>`).join("")}
          </div>
        </div>

        <div>
          <label class="text-[11px] font-bold text-purple-200 block mb-1">Your Wish Message *</label>
          <textarea id="wm-gs-message" required rows="3" maxlength="500" placeholder="Write your birthday wish, memory, or funny note..." class="w-full px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white placeholder-purple-300/60 text-xs sm:text-sm focus:outline-none focus:border-pink-400 resize-none"></textarea>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2">
          <label class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-bold text-purple-100 cursor-pointer">
            <span>📸 Add Photo (Optional)</span>
            <input type="file" id="wm-gs-photo" accept="image/*" class="hidden" onchange="window.WishViralUI.handleGroupPhotoSelect(this)"/>
          </label>
          <span id="wm-gs-photo-status" class="text-[11px] text-emerald-300 font-semibold">${_groupPendingPhotoDataUrl ? "✅ Photo ready (WebP compressed)" : ""}</span>
        </div>

        <div id="wm-gs-feedback" class="hidden p-2.5 rounded-xl text-xs font-semibold text-center"></div>

        <button type="submit" id="wm-gs-submit-btn" class="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 hover:brightness-110 active:scale-95 text-white font-extrabold text-xs sm:text-sm shadow-lg transition cursor-pointer">
          Post My Wish to Board 🎉
        </button>
      </form>
    ` : "";

    container.classList.remove("hidden");
    container.innerHTML = `
      <div class="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-5 sm:p-6 shadow-2xl space-y-4">
        ${hasInviteParam && canSign ? `
          <div class="p-3 rounded-2xl bg-gradient-to-r from-pink-500/25 to-purple-600/25 border border-pink-400/40 text-xs font-bold text-pink-100 text-center">
            🎉 You were invited to sign ${escViral(recipient)}'s Group Wish Board! Drop your wish below — no sign-in needed.
          </div>
        ` : ""}
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="text-left">
            <div class="flex items-center gap-2">
              <span class="text-xl">👥</span>
              <h3 class="text-lg sm:text-xl font-display font-black text-white">Friends &amp; Family Wish Board</h3>
              <span class="px-2 py-0.5 rounded-full bg-pink-500/25 border border-pink-400/40 text-[11px] font-extrabold text-pink-200">${_groupBoardSignatures.length}</span>
            </div>
            <p class="text-[11px] text-purple-200/75 mt-0.5">Heartfelt wishes signed by loved ones for ${escViral(recipient)}</p>
          </div>
          <div class="flex items-center gap-2 flex-wrap">
            ${inviteUrl ? `<button type="button" onclick="window.WishViralUI.copyText('${escViral(inviteUrl).replace(/'/g, "\\'")}', this)" class="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs cursor-pointer transition">🔗 Copy Friend Invite</button>` : ""}
            ${canSign ? `<button type="button" onclick="window.WishViralUI.toggleGroupSignForm()" class="px-4 py-2 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 hover:brightness-110 text-white font-extrabold text-xs shadow-lg cursor-pointer transition">✍️ Add Your Wish</button>` : ""}
          </div>
        </div>
        ${formHtml}
        ${cardsHtml}
      </div>
    `;
  }

  window2.WishViralUI = {
    async mountForUnlockedWish(wish, customData) {
      _giftUnsealed = false;
      renderGiftEnvelopeSection(wish, customData);

      const slugOrId = wish && (wish.slug || wish.id);
      if (!slugOrId) return;
      _groupBoardWish = {
        ...wish,
        customData: customData || wish.customData || {},
        groupWishEnabled: Boolean(wish.groupWishEnabled || (customData && customData.groupWishEnabled))
      };

      const urlParams = new URLSearchParams(window2.location.search || "");
      const invite = (urlParams.get("invite") || "").trim();
      if (invite && _groupBoardWish.groupWishEnabled) {
        _groupFormOpen = true;
      }

      try {
        const res = await fetch(`/api/wishes/${encodeURIComponent(slugOrId)}/group-signatures${invite ? `?invite=${encodeURIComponent(invite)}` : ""}`, {
          headers: { Accept: "application/json" }
        });
        const data = await res.json().catch(() => ({}));
        if (data && data.success) {
          _groupBoardSignatures = Array.isArray(data.signatures) ? data.signatures : [];
          if (typeof data.groupWishEnabled === "boolean") {
            _groupBoardWish.groupWishEnabled = data.groupWishEnabled;
          }
        }
      } catch (_) {}

      renderGroupWishBoardDOM();
      if (invite && _groupBoardWish.groupWishEnabled) {
        setTimeout(() => {
          const el = document.getElementById("wish-group-board-container");
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 700);
      }
    },

    unsealGiftEnvelope() {
      _giftUnsealed = true;
      if (typeof window2.confetti === "function") {
        window2.confetti({ particleCount: 95, spread: 80, origin: { y: 0.65 } });
      }
      renderGiftEnvelopeSection(currentRawWish, extractCustomDataObject(currentRawWish || {}));
    },

    async copyText(text, btnEl) {
      try {
        if (navigator.clipboard && window2.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        if (btnEl) {
          const prev = btnEl.textContent;
          btnEl.textContent = "Copied! ✓";
          setTimeout(() => { btnEl.textContent = prev; }, 2000);
        }
      } catch (_) {}
    },

    async downloadStoryCard(btnEl) {
      if (!window2.WishStoryCard || !currentRawWish) return;
      const origHtml = btnEl ? btnEl.innerHTML : "";
      if (btnEl) {
        btnEl.disabled = true;
        btnEl.innerHTML = `<span class="text-xs">⏳</span><span class="text-[11px] font-bold text-white/90 hidden sm:inline">Creating...</span>`;
      }
      try {
        await window2.WishStoryCard.downloadStoryCard(currentRawWish);
        if (window2.WishToast) {
          window2.WishToast.show({ title: "Story Card Ready! 📲", message: "9:16 HD PNG saved for WhatsApp Status & Instagram Story.", type: "success" });
        }
      } catch (err) {
        console.warn("[WishViralUI] Story card error:", err);
      } finally {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.innerHTML = origHtml;
        }
      }
    },

    toggleGroupSignForm(forceState) {
      _groupFormOpen = typeof forceState === "boolean" ? forceState : !_groupFormOpen;
      renderGroupWishBoardDOM();
      if (_groupFormOpen) {
        setTimeout(() => document.getElementById("wm-gs-name")?.focus(), 100);
      }
    },

    selectGroupEmoji(em) {
      _groupSelectedEmoji = em;
      const nameVal = document.getElementById("wm-gs-name")?.value || "";
      const relVal = document.getElementById("wm-gs-relation")?.value || "";
      const msgVal = document.getElementById("wm-gs-message")?.value || "";
      renderGroupWishBoardDOM();
      if (document.getElementById("wm-gs-name")) document.getElementById("wm-gs-name").value = nameVal;
      if (document.getElementById("wm-gs-relation")) document.getElementById("wm-gs-relation").value = relVal;
      if (document.getElementById("wm-gs-message")) document.getElementById("wm-gs-message").value = msgVal;
    },

    async handleGroupPhotoSelect(input) {
      if (!input || !input.files || !input.files[0]) return;
      const statusEl = document.getElementById("wm-gs-photo-status");
      if (statusEl) statusEl.textContent = "⏳ Compressing photo...";
      try {
        if (window2.WishImageOptimizer && typeof window2.WishImageOptimizer.fileToCompressedDataUrl === "function") {
          const res = await window2.WishImageOptimizer.fileToCompressedDataUrl(input.files[0], { maxDimension: 900, quality: 0.78 });
          _groupPendingPhotoDataUrl = res.dataUrl || "";
          if (statusEl) statusEl.textContent = res.compressed ? `✅ Ready (${res.summary})` : "✅ Photo ready";
        } else {
          const reader = new FileReader();
          reader.onload = () => {
            _groupPendingPhotoDataUrl = String(reader.result || "");
            if (statusEl) statusEl.textContent = "✅ Photo ready";
          };
          reader.readAsDataURL(input.files[0]);
        }
      } catch (_) {
        if (statusEl) statusEl.textContent = "⚠️ Could not read photo";
      }
    },

    async submitGroupSignature(event) {
      if (event) event.preventDefault();
      if (!_groupBoardWish) return;
      const slugOrId = _groupBoardWish.slug || _groupBoardWish.id;
      const nameVal = (document.getElementById("wm-gs-name")?.value || "").trim();
      const relVal = (document.getElementById("wm-gs-relation")?.value || "").trim();
      const msgVal = (document.getElementById("wm-gs-message")?.value || "").trim();
      const fb = document.getElementById("wm-gs-feedback");
      const btn = document.getElementById("wm-gs-submit-btn");

      if (!nameVal || !msgVal) {
        if (fb) {
          fb.className = "p-2.5 rounded-xl text-xs font-semibold text-center bg-rose-500/25 border border-rose-400/40 text-rose-100";
          fb.textContent = "Please enter your name and wish message.";
          fb.classList.remove("hidden");
        }
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = "Posting wish..."; }
      try {
        const res = await fetch(`/api/wishes/${encodeURIComponent(slugOrId)}/group-signatures`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          credentials: "include",
          body: JSON.stringify({
            signerName: nameVal,
            signerRelation: relVal || "Friend",
            message: msgVal,
            emoji: _groupSelectedEmoji,
            cardColor: _groupSelectedColor,
            photoUrl: _groupPendingPhotoDataUrl
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
          if (fb) {
            fb.className = "p-2.5 rounded-xl text-xs font-semibold text-center bg-rose-500/25 border border-rose-400/40 text-rose-100";
            fb.textContent = (data && data.error && data.error.message) || data.message || "Could not post your wish.";
            fb.classList.remove("hidden");
          }
          return;
        }
        if (data.signature) {
          _groupBoardSignatures = [data.signature, ..._groupBoardSignatures];
        }
        _groupPendingPhotoDataUrl = "";
        _groupFormOpen = false;
        renderGroupWishBoardDOM();
        if (typeof window2.confetti === "function") {
          window2.confetti({ particleCount: 75, spread: 75, origin: { y: 0.7 } });
        }
      } catch (_) {
        if (fb) {
          fb.className = "p-2.5 rounded-xl text-xs font-semibold text-center bg-rose-500/25 border border-rose-400/40 text-rose-100";
          fb.textContent = "Network error. Please try again.";
          fb.classList.remove("hidden");
        }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Post My Wish to Board 🎉"; }
      }
    },

    async deleteGroupSignature(sigId) {
      if (!_groupBoardWish || !sigId) return;
      const slugOrId = _groupBoardWish.slug || _groupBoardWish.id;
      const headers = { Accept: "application/json" };
      try {
        const sess = window2.WishAuth && window2.WishAuth.getSession ? window2.WishAuth.getSession() : null;
        if (sess && sess.token) headers.Authorization = `Bearer ${sess.token}`;
      } catch (_) {}
      try {
        const res = await fetch(`/api/wishes/${encodeURIComponent(slugOrId)}/group-signatures/${encodeURIComponent(sigId)}`, {
          method: "DELETE",
          headers,
          credentials: "include"
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          _groupBoardSignatures = _groupBoardSignatures.filter((s) => s.id !== sigId);
          renderGroupWishBoardDOM();
        }
      } catch (_) {}
    }
  };
})(window);
