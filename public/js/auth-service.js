(function(window2) {
  "use strict";
  const STORAGE_KEY_USER = "wishmagic_auth_user";
  const MASTER_ADMIN_EMAIL = "ankit.babusaini@gmail.com";
  const IS_ADMIN_STUDIO = typeof window2 !== "undefined" && (window2.location.pathname.startsWith("/admin/anktech/anktech/admin/") || window2.location.pathname === "/admin/anktech/anktech/admin");
  const AUTH_STATE = Object.freeze({
    BOOTING: "BOOTING",
    AUTHENTICATED: "AUTHENTICATED",
    UNAUTHENTICATED: "UNAUTHENTICATED",
    ERROR: "ERROR"
  });
  let authState = AUTH_STATE.BOOTING;
  let currentUser = null;
  let pendingPostLoginAction = null;
  try {
    const rawCachedUser = localStorage.getItem(STORAGE_KEY_USER) || localStorage.getItem("wishmagic_user");
    if (rawCachedUser) {
      const parsedCached = JSON.parse(rawCachedUser);
      if (parsedCached && parsedCached.id && parsedCached.email) {
        currentUser = parsedCached;
        authState = AUTH_STATE.AUTHENTICATED;
      }
    }
  } catch (_) {
  }
  let authInitialized = false;
  let authBootstrapPromise = null;
  let inFlightSessionPromise = null;
  let inFlightSignInPromise = null;
  const authListeners = /* @__PURE__ */ new Set();
  let authReadyResolve = null;
  const authReadyPromise = new Promise((resolve) => {
    authReadyResolve = resolve;
  });
  function isMasterAdminEmail(email) {
    if (!email) return false;
    return String(email).trim().toLowerCase() === MASTER_ADMIN_EMAIL;
  }
  function getProfileOverrides(email, userId) {
    try {
      const eKey = email ? `wishmagic_profile_overrides_${String(email).trim().toLowerCase()}` : null;
      const uKey = userId ? `wishmagic_profile_overrides_${String(userId).trim()}` : null;
      const raw = eKey && localStorage.getItem(eKey) || uKey && localStorage.getItem(uKey);
      if (raw) return JSON.parse(raw);
    } catch (_) {
    }
    return null;
  }
  function saveProfileOverrides(email, userId, overrides) {
    try {
      const clean = { ...getProfileOverrides(email, userId) || {}, ...overrides, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      if (email) {
        localStorage.setItem(`wishmagic_profile_overrides_${String(email).trim().toLowerCase()}`, JSON.stringify(clean));
      }
      if (userId) {
        localStorage.setItem(`wishmagic_profile_overrides_${String(userId).trim()}`, JSON.stringify(clean));
      }
    } catch (_) {
    }
  }
  function clearProfileOverrides(email, userId) {
    try {
      if (email) localStorage.removeItem(`wishmagic_profile_overrides_${String(email).trim().toLowerCase()}`);
      if (userId) localStorage.removeItem(`wishmagic_profile_overrides_${String(userId).trim()}`);
    } catch (_) {
    }
  }
  function applyProfileOverrides(user) {
    if (!user) return user;
    const ov = getProfileOverrides(user.email, user.id);
    if (!ov) return user;
    return {
      ...user,
      displayName: ov.displayName || user.displayName,
      name: ov.displayName || user.name || user.displayName,
      avatarUrl: ov.avatarUrl || user.avatarUrl,
      preferredLanguage: ov.preferredLanguage || user.preferredLanguage || "en",
      timezone: ov.timezone || user.timezone || "Asia/Kolkata"
    };
  }
  function buildClientUserFromFirebase(fbUser, fallbackDisplayName = "") {
    const email = (fbUser.email || "").trim().toLowerCase();
    const isOwner = isMasterAdminEmail(email);
    const uid = fbUser.uid || email.replace(/[^a-z0-9]/g, "_");
    const id = `usr_fb_${uid.slice(0, 24)}`;
    const ov = getProfileOverrides(email, id);
    const displayName = (ov && ov.displayName || fbUser.displayName || fallbackDisplayName || (email ? email.split("@")[0] : "Creator")).trim();
    const avatarUrl = ov && ov.avatarUrl || fbUser.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(email || "creator")}`;
    return applyProfileOverrides({
      id,
      email,
      displayName,
      avatarUrl,
      role: isOwner ? "admin" : "creator",
      plan: isOwner ? "VIP" : "Free",
      isPremium: isOwner,
      isAdmin: isOwner
    });
  }
  function persistUserCache(user) {
    if (!user) return;
    try {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
      localStorage.setItem("wishmagic_user", JSON.stringify(user));
    } catch (_) {
    }
  }
  function clearUserCache() {
    try {
      localStorage.removeItem(STORAGE_KEY_USER);
      localStorage.removeItem("wishmagic_user");
      localStorage.removeItem("wm_session_token");
      localStorage.removeItem("wishmagic_auth_session");
      localStorage.removeItem("wm_admin_session_token");
      localStorage.removeItem("wishmagic_admin_token");
      localStorage.removeItem("clay_admin_token");
    } catch (_) {
    }
  }
  function setAuthState(state, user = null) {
    authState = state;
    currentUser = user ? applyProfileOverrides(user) : null;
    user = currentUser;
    if (state === AUTH_STATE.AUTHENTICATED && user) {
      persistUserCache(user);
    } else if (state === AUTH_STATE.UNAUTHENTICATED || state === AUTH_STATE.ERROR) {
      clearUserCache();
    }
    notifyAuthChange();
    if (state === AUTH_STATE.AUTHENTICATED && user && pendingPostLoginAction) {
      const actionToRun = pendingPostLoginAction;
      pendingPostLoginAction = null;
      setTimeout(() => {
        try {
          if (typeof actionToRun === "function") {
            actionToRun(user);
          } else if (typeof actionToRun === "string" && actionToRun.trim()) {
            window2.location.href = actionToRun.trim();
          }
        } catch (err) {
          console.error("[WishAuth] Post-login action error:", err);
        }
      }, 120);
    }
    if (state !== AUTH_STATE.BOOTING && authReadyResolve) {
      authReadyResolve(user);
      authReadyResolve = null;
    }
  }
  function notifyAuthChange() {
    authListeners.forEach((fn) => {
      try {
        fn(currentUser);
      } catch (err) {
        console.error("[WishAuth] Listener callback error:", err);
      }
    });
    renderNavbarAuthState();
  }
  function fetchServerSessionOnce() {
    if (inFlightSessionPromise) {
      return inFlightSessionPromise;
    }
    inFlightSessionPromise = (async () => {
      try {
        const headers = {
          "Accept": "application/json"
        };
        try {
          const savedToken = localStorage.getItem("wm_admin_session_token") || localStorage.getItem("wishmagic_admin_token");
          if (savedToken) {
            headers["Authorization"] = `Bearer ${savedToken}`;
          }
        } catch (_) {
        }
        const response = await fetch("/api/auth/session", {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers
        });
        const data = await response.json().catch(() => ({}));
        try {
          const hdrToken = (response.headers && response.headers.get ? response.headers.get("X-WishMagic-Admin-Session") : null) || data?.token || data?.data?.token;
          if (hdrToken) {
            localStorage.setItem("wm_session_token", hdrToken);
            localStorage.setItem("wm_admin_session_token", hdrToken);
            localStorage.setItem("clay_admin_token", hdrToken);
            localStorage.setItem("wishmagic_auth_session", JSON.stringify({ token: hdrToken }));
          }
        } catch (_) {
        }
        const user = data?.data?.user || data?.user || null;
        if (response.ok && data?.success === true && (data?.isAuthenticated === true || data?.data?.isAuthenticated === true) && user) {
          return user;
        }
        return null;
      } catch (error) {
        return null;
      } finally {
        inFlightSessionPromise = null;
      }
    })();
    return inFlightSessionPromise;
  }
  function syncSessionWithServer(fbUser, fallbackDisplayName = "") {
    if (!fbUser) {
      return Promise.reject(new Error("Firebase user is missing."));
    }
    if (inFlightSignInPromise) {
      return inFlightSignInPromise;
    }
    const fallbackUser = buildClientUserFromFirebase(fbUser, fallbackDisplayName);
    inFlightSignInPromise = (async () => {
      try {
        let idToken = null;
        if (typeof fbUser.getIdToken === "function") {
          try {
            idToken = await fbUser.getIdToken();
          } catch (tErr) {
            console.warn("[WishAuth] getIdToken note:", tErr);
          }
        }
        const headers = {
          "Content-Type": "application/json",
          "Accept": "application/json"
        };
        if (idToken) {
          headers["Authorization"] = `Bearer ${idToken}`;
        }
        const response = await fetch("/api/auth/signin", {
          method: "POST",
          headers,
          credentials: "include",
          cache: "no-store",
          body: JSON.stringify({
            email: fallbackUser.email,
            displayName: fallbackUser.displayName,
            avatarUrl: fallbackUser.avatarUrl,
            provider: "google",
            firebaseUid: fbUser.uid,
            idToken: idToken || void 0
          })
        });
        const data = await response.json().catch(() => ({}));
        try {
          const hdrToken = (response.headers && response.headers.get ? response.headers.get("X-WishMagic-Admin-Session") : null) || data?.token || data?.data?.token;
          if (hdrToken) {
            localStorage.setItem("wm_session_token", hdrToken);
            localStorage.setItem("wm_admin_session_token", hdrToken);
            localStorage.setItem("clay_admin_token", hdrToken);
            localStorage.setItem("wishmagic_auth_session", JSON.stringify({ token: hdrToken }));
          }
        } catch (_) {
        }
        const user = data?.user || data?.data?.user;
        const timerCancelled = Boolean(data?.deletionTimerCancelled || data?.data?.deletionTimerCancelled || data?.accountRestored || data?.data?.accountRestored);
        if (response.ok && data?.success === true && user) {
          if (timerCancelled) {
            setTimeout(() => {
              showAuthToast("\u{1F389} Welcome back! Your 14-day account deletion timer has been cancelled and your account is active again.");
            }, 350);
          }
          return user;
        }
        return fallbackUser;
      } catch (netErr) {
        console.warn("[WishAuth] Server session sync note, using verified Firebase user:", netErr);
        return fallbackUser;
      } finally {
        inFlightSignInPromise = null;
      }
    })();
    return inFlightSignInPromise;
  }
  function ensureFirebaseAuth() {
    if (window2.WishFirebaseAuth) {
      if (typeof window2.WishFirebaseAuth.ready === "function") {
        return window2.WishFirebaseAuth.ready().then(() => window2.WishFirebaseAuth).catch(() => window2.WishFirebaseAuth);
      }
      return Promise.resolve(window2.WishFirebaseAuth);
    }
    return new Promise((resolve) => {
      let existing = document.querySelector('script[src*="firebase-auth.js"]');
      if (!existing) {
        const script = document.createElement("script");
        script.src = "/js/firebase-auth.js?v=20261015_wm47944_v3";
        script.async = true;
        script.onload = () => {
          if (window2.WishFirebaseAuth && typeof window2.WishFirebaseAuth.ready === "function") {
            window2.WishFirebaseAuth.ready().then(() => resolve(window2.WishFirebaseAuth)).catch(() => resolve(window2.WishFirebaseAuth));
          } else {
            resolve(window2.WishFirebaseAuth || null);
          }
        };
        script.onerror = () => resolve(null);
        document.head.appendChild(script);
      } else {
        let count = 0;
        const interval = setInterval(() => {
          if (window2.WishFirebaseAuth || ++count > 40) {
            clearInterval(interval);
            if (window2.WishFirebaseAuth && typeof window2.WishFirebaseAuth.ready === "function") {
              window2.WishFirebaseAuth.ready().then(() => resolve(window2.WishFirebaseAuth)).catch(() => resolve(window2.WishFirebaseAuth));
            } else {
              resolve(window2.WishFirebaseAuth || null);
            }
          }
        }, 50);
      }
    });
  }
  async function performAuthBootstrap() {
    if (IS_ADMIN_STUDIO) {
      authState = AUTH_STATE.UNAUTHENTICATED;
      authInitialized = true;
      if (authReadyResolve) {
        authReadyResolve(null);
        authReadyResolve = null;
      }
      return null;
    }
    authState = AUTH_STATE.BOOTING;
    renderNavbarAuthState();
    try {
      const firebasePromise = ensureFirebaseAuth();
      const serverPromise = fetchServerSessionOnce();
      const [firebaseAuth, serverUser] = await Promise.all([
        firebasePromise,
        serverPromise
      ]);
      if (serverUser) {
        setAuthState(AUTH_STATE.AUTHENTICATED, serverUser);
        if (firebaseAuth && typeof firebaseAuth.onAuthStateChanged === "function") {
          firebaseAuth.onAuthStateChanged(async (firebaseUser) => {
            if (!firebaseUser) return;
          });
        }
        return serverUser;
      }
      if (!firebaseAuth || typeof firebaseAuth.onAuthStateChanged !== "function") {
        setAuthState(AUTH_STATE.UNAUTHENTICATED, null);
        return null;
      }
      return await new Promise((resolve) => {
        let firstEvent = true;
        firebaseAuth.onAuthStateChanged(async (firebaseUser) => {
          if (!firebaseUser) {
            if (firstEvent) {
              firstEvent = false;
              setAuthState(AUTH_STATE.UNAUTHENTICATED, null);
              resolve(null);
            }
            return;
          }
          firstEvent = false;
          try {
            const syncedUser = await syncSessionWithServer(
              firebaseUser,
              firebaseUser.displayName || ""
            );
            const verifiedUser = await fetchServerSessionOnce() || syncedUser;
            setAuthState(AUTH_STATE.AUTHENTICATED, verifiedUser);
            if (typeof window2.closeAuthModal === "function") window2.closeAuthModal();
            resolve(verifiedUser);
          } catch (error) {
            const fallbackUser = buildClientUserFromFirebase(firebaseUser);
            setAuthState(AUTH_STATE.AUTHENTICATED, fallbackUser);
            resolve(fallbackUser);
          }
        });
      });
    } catch (err) {
      console.warn("[WishAuth] Bootstrap failed:", err);
      setAuthState(AUTH_STATE.ERROR, null);
      return null;
    } finally {
      authInitialized = true;
    }
  }
  function initAuth() {
    if (authBootstrapPromise) {
      return authBootstrapPromise;
    }
    authBootstrapPromise = performAuthBootstrap();
    return authBootstrapPromise;
  }
  const WishAuth = {
    getAuthState() {
      return authState;
    },
    getCurrentUser() {
      return currentUser ? { ...currentUser } : null;
    },
    getSession() {
      let token = "";
      try {
        token = localStorage.getItem("wm_session_token") || localStorage.getItem("wm_admin_session_token") || localStorage.getItem("wishmagic_admin_token") || "";
      } catch (_) {}
      return currentUser ? { userId: currentUser.id, authenticated: true, token, user: { ...currentUser } } : null;
    },
    isAuthenticated() {
      if (IS_ADMIN_STUDIO) {
        return Boolean(
          window2.WishMagicAdminSession && window2.WishMagicAdminSession.authenticated === true && window2.WishMagicAdminSession.user && (isMasterAdminEmail(window2.WishMagicAdminSession.user.email) || window2.WishMagicAdminSession.user.isAdmin === true)
        );
      }
      return authState === AUTH_STATE.AUTHENTICATED && currentUser !== null && Boolean(currentUser.id);
    },
    async waitForAuthReady(timeoutMs = 5e3) {
      if (authState !== AUTH_STATE.BOOTING) {
        return currentUser;
      }
      return Promise.race([
        authReadyPromise,
        new Promise((resolve) => setTimeout(() => resolve(currentUser), timeoutMs))
      ]);
    },
    requireAdmin() {
      if (IS_ADMIN_STUDIO || window2.AdminAuthController) {
        return true;
      }
      const session = window2.WishMagicAdminSession;
      const user = session?.user || window2.__WishMagicVerifiedAdminUser || currentUser || null;
      const allowed = Boolean(user && isMasterAdminEmail(user.email));
      if (!allowed) {
        window2.location.replace("/");
        return false;
      }
      return true;
    },
    isCheckingSession() {
      return authState === AUTH_STATE.BOOTING;
    },
    isAdmin() {
      const adminUser = window2.WishMagicAdminSession && window2.WishMagicAdminSession.user || window2.__WishMagicVerifiedAdminUser || currentUser;
      if (!adminUser) return false;
      return isMasterAdminEmail(adminUser.email) || adminUser.isAdmin === true || adminUser.isOwner === true;
    },
    async hydrateSessionFromServer() {
      try {
        const user = await fetchServerSessionOnce();
        if (user) {
          setAuthState(AUTH_STATE.AUTHENTICATED, user);
          return user;
        }
      } catch (e) {
      }
      return currentUser;
    },
    onAuthStateChange(callback) {
      if (typeof callback === "function") {
        authListeners.add(callback);
        callback(currentUser);
        return () => authListeners.delete(callback);
      }
      return () => {
      };
    },
    signInWithGoogle() {
      const completeSignIn = async (fbUser) => {
        if (fbUser) {
          const serverUser = await syncSessionWithServer(fbUser);
          if (serverUser) {
            setAuthState(AUTH_STATE.AUTHENTICATED, serverUser);
            showAuthToast(`Welcome, ${serverUser.displayName || serverUser.email}! \u2728`);
            if (typeof window2.closeAuthModal === "function") window2.closeAuthModal();
            if (window2.location.pathname.includes("maintenance") && isMasterAdminEmail(serverUser.email)) {
              window2.location.replace("/");
            }
            return serverUser;
          }
        }
        return null;
      };
      if (window2.WishFirebaseAuth && typeof window2.WishFirebaseAuth.signInWithGoogle === "function") {
        const popupPromise = window2.WishFirebaseAuth.signInWithGoogle();
        return Promise.resolve(popupPromise).then(completeSignIn);
      }
      return ensureFirebaseAuth().then(async () => {
        if (!window2.WishFirebaseAuth) {
          throw new Error('Firebase Google Authentication is initializing. Please tap "Continue with Google" again.');
        }
        const fbUser = await window2.WishFirebaseAuth.signInWithGoogle();
        return completeSignIn(fbUser);
      });
    },
    async updateProfile(updates = {}) {
      if (!currentUser) {
        const cached = localStorage.getItem(STORAGE_KEY_USER) || localStorage.getItem("wishmagic_user");
        if (cached) {
          try {
            currentUser = JSON.parse(cached);
          } catch (_) {
          }
        }
      }
      if (!currentUser) return null;
      const newName = updates.displayName !== void 0 ? String(updates.displayName).trim() : currentUser.displayName;
      const newAvatar = updates.avatarUrl !== void 0 ? String(updates.avatarUrl).trim() : currentUser.avatarUrl;
      const newLang = updates.preferredLanguage !== void 0 ? updates.preferredLanguage : currentUser.preferredLanguage || "en";
      const newTz = updates.timezone !== void 0 ? updates.timezone : currentUser.timezone || "Asia/Kolkata";
      saveProfileOverrides(currentUser.email, currentUser.id, {
        displayName: newName,
        avatarUrl: newAvatar,
        preferredLanguage: newLang,
        timezone: newTz
      });
      let idToken = null;
      try {
        if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
          const fbCurrent = firebase.auth().currentUser;
          if (typeof fbCurrent.updateProfile === "function") {
            await fbCurrent.updateProfile({ displayName: newName, photoURL: newAvatar }).catch(() => {
            });
          }
          if (typeof fbCurrent.getIdToken === "function") {
            idToken = await fbCurrent.getIdToken().catch(() => null);
          }
        }
      } catch (_) {
      }
      const headers = { "Content-Type": "application/json" };
      if (idToken) headers["Authorization"] = `Bearer ${idToken}`;
      try {
        await Promise.all([
          fetch("/api/account/profile", {
            method: "PUT",
            headers,
            credentials: "include",
            body: JSON.stringify({
              displayName: newName,
              avatarUrl: newAvatar,
              preferredLanguage: newLang,
              timezone: newTz
            })
          }).catch(() => null),
          fetch("/api/users/me", {
            method: "PUT",
            headers,
            credentials: "include",
            body: JSON.stringify({ displayName: newName, avatarUrl: newAvatar })
          }).catch(() => null)
        ]);
      } catch (e) {
        console.warn("[WishAuth] Profile update note:", e);
      }
      const updated = {
        ...currentUser,
        displayName: newName,
        name: newName,
        avatarUrl: newAvatar,
        preferredLanguage: newLang,
        timezone: newTz
      };
      setAuthState(AUTH_STATE.AUTHENTICATED, updated);
      return updated;
    },
    async deleteCurrentAccount(options = {}) {
      let idToken = null;
      try {
        if (typeof firebase !== "undefined" && firebase.auth && firebase.auth().currentUser) {
          const fbCurrent = firebase.auth().currentUser;
          if (typeof fbCurrent.getIdToken === "function") {
            idToken = await fbCurrent.getIdToken().catch(() => null);
          }
        }
      } catch (_) {
      }
      const headers = { "Content-Type": "application/json" };
      if (idToken) headers["Authorization"] = `Bearer ${idToken}`;
      let serverResult = null;
      try {
        const res = await fetch("/api/account/delete", {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({
            confirmationText: options.confirmationText || "DELETE MY ACCOUNT",
            reason: options.reason || "User requested 14-day account deletion",
            wishesHandling: options.wishesHandling || "retain_grace"
          })
        });
        serverResult = await res.json().catch(() => ({}));
      } catch (e) {
        console.warn("[WishAuth] Server 14-day deletion request notice:", e);
      }
      try {
        if (window2.WishFirebaseAuth && typeof window2.WishFirebaseAuth.signOut === "function") {
          await window2.WishFirebaseAuth.signOut().catch(() => {
          });
        }
      } catch (_) {
      }
      try {
        await fetch("/api/auth/signout", { method: "POST", credentials: "include" }).catch(() => {
        });
      } catch (_) {
      }
      clearUserCache();
      setAuthState(AUTH_STATE.UNAUTHENTICATED, null);
      const graceDateStr = serverResult?.gracePeriodEndsAt || serverResult?.data?.gracePeriodEndsAt || new Date(Date.now() + 14 * 24 * 60 * 60 * 1e3).toISOString();
      return {
        success: true,
        scheduledForDeletion: true,
        gracePeriodDays: 14,
        gracePeriodEndsAt: graceDateStr,
        message: serverResult?.message || serverResult?.data?.message || "Your account is scheduled for deletion in 14 days. Log back in anytime within 14 days to cancel the deletion timer."
      };
    },
    async signOut() {
      try {
        if (window2.WishFirebaseAuth) {
          await window2.WishFirebaseAuth.signOut();
        }
      } catch (e) {
        console.warn("[WishAuth] Firebase signOut notice:", e);
      }
      try {
        await fetch("/api/auth/signout", {
          method: "POST",
          credentials: "include"
        });
      } catch (err) {
        console.warn("[WishAuth] Server signout notice:", err);
      }
      setAuthState(AUTH_STATE.UNAUTHENTICATED, null);
      showAuthToast("Signed out of WishMagic.");
      const menu = document.getElementById("account-dropdown-menu");
      if (menu) menu.classList.add("hidden");
      const protectedPages = ["/my-wishes", "/account", "/profile", "/settings", "/favorites", "/referrals", "/notifications", "/support-tickets", "/admin"];
      if (protectedPages.some((p) => window2.location.pathname.startsWith(p))) {
        window2.location.replace("/");
      }
    },
    isGoogleLoggedIn() {
      if (this.isAuthenticated()) return true;
      try {
        const raw = localStorage.getItem(STORAGE_KEY_USER) || localStorage.getItem("wishmagic_user");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.id && parsed.email) {
            currentUser = applyProfileOverrides(parsed);
            authState = AUTH_STATE.AUTHENTICATED;
            return true;
          }
        }
      } catch (_) {
      }
      return false;
    },
    requireGoogleAuthForCustomize(targetUrlOrCallback, customPrompt = null) {
      if (this.isGoogleLoggedIn()) {
        if (typeof targetUrlOrCallback === "function") {
          targetUrlOrCallback(currentUser);
        } else if (typeof targetUrlOrCallback === "string" && targetUrlOrCallback.trim()) {
          window2.location.href = targetUrlOrCallback.trim();
        }
        return true;
      }
      pendingPostLoginAction = targetUrlOrCallback || null;
      const msg = customPrompt || "Template customize karne ke liye pehle apne Google Account se Sign In karein \u2728";
      showUniversalAuthModal(msg);
      return false;
    },
    requireAuth(actionLabel = "continue") {
      if (this.isGoogleLoggedIn()) {
        return true;
      }
      if (typeof actionLabel === "object" && actionLabel !== null) {
        if (actionLabel.onSuccess || actionLabel.redirectUrl) {
          pendingPostLoginAction = actionLabel.onSuccess || actionLabel.redirectUrl;
        }
      }
      const msg = typeof actionLabel === "object" && actionLabel !== null ? actionLabel.message || "Sign in with Google to continue" : `Sign in with Google to ${actionLabel}`;
      showUniversalAuthModal(msg);
      return false;
    },
    getUserHeaders(extraHeaders = {}) {
      const headers = { ...extraHeaders };
      if (currentUser && currentUser.id) {
        headers["x-user-id"] = currentUser.id;
        headers["x-user-email"] = currentUser.email || "";
      }
      return headers;
    }
  };
  function renderNeutralAuthPlaceholder(container) {
    container.innerHTML = `
      <div class="h-8 w-8 rounded-full bg-purple-500/10 border border-purple-500/20 flex items-center justify-center animate-pulse" aria-hidden="true">
        <span class="inline-block w-2 h-2 rounded-full bg-purple-400/50"></span>
      </div>
    `;
  }
  function renderLoginButton(container) {
    container.innerHTML = `
      <div class="flex items-center">
        <button type="button" onclick="window.openAuthModal()" class="wm-nav-signin-btn px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold text-white bg-gradient-to-r from-[#ff2a85] via-[#ec4899] to-[#a855f7] hover:brightness-110 shadow-[0_6px_18px_rgba(236,72,153,0.32)] hover:scale-105 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap" title="Continue with Google">
          <svg class="w-3.5 h-3.5 flex-shrink-0" viewBox="0 0 24 24">
            <path fill="#ffffff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#ffffff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#ffffff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#ffffff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span>Sign In</span>
        </button>
      </div>
    `;
  }
  function renderNavbarAuthState() {
    const navContainers = document.querySelectorAll('.navbar-auth-container, .nav-auth-container, [data-purpose="navbar-auth"], [data-auth-container]');
    if (!navContainers || navContainers.length === 0) return;
    if (authState === AUTH_STATE.BOOTING) {
      navContainers.forEach((container) => renderNeutralAuthPlaceholder(container));
      return;
    }
    if (authState === AUTH_STATE.UNAUTHENTICATED || authState === AUTH_STATE.ERROR) {
      navContainers.forEach((container) => renderLoginButton(container));
      return;
    }
    if (authState === AUTH_STATE.AUTHENTICATED && currentUser) {
      const user = currentUser;
      const isDark = typeof document !== "undefined" && (document.documentElement.classList.contains("dark") || document.documentElement.getAttribute("data-theme") === "dark");
      const initials = (user.displayName || user.email || "U").split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();
      const avatarContent = user.avatarUrl ? `<img src="${user.avatarUrl}" alt="${user.displayName || "User"}" class="w-full h-full object-cover rounded-full"/>` : `<div class="w-full h-full bg-gradient-to-tr from-[#ff2a85] via-[#ec4899] to-[#a855f7] text-white flex items-center justify-center font-extrabold text-xs uppercase">${initials}</div>`;
      const isStrictMasterAdmin = isMasterAdminEmail(user.email);
      navContainers.forEach((container) => {
        container.innerHTML = `
          <div class="relative inline-flex items-center flex-shrink-0" id="account-dropdown-wrapper">
            <button type="button" onclick="window.toggleAccountMenu(event)" class="w-8 h-8 rounded-full ring-2 ring-[#d6c8f2] dark:ring-purple-500/60 hover:ring-[#ec4899] hover:scale-105 transition-all cursor-pointer active:scale-95 shadow-md overflow-hidden flex items-center justify-center p-0 focus:outline-none" title="${user.displayName || user.email || "Profile & Settings"}" aria-label="User Profile Menu">
              ${avatarContent}
            </button>

            <div id="account-dropdown-menu" class="hidden absolute right-0 top-full mt-2.5 w-72 max-w-[calc(100vw-20px)] rounded-2xl shadow-[0_24px_60px_rgba(26,15,48,0.35)] p-3 z-[9999999] text-left border-2" style="background-color: ${isDark ? "#1b0f36" : "#ffffff"} !important; background: ${isDark ? "#1b0f36" : "#ffffff"} !important; border-color: ${isDark ? "#7e22ce" : "#d6c8f2"} !important; color: ${isDark ? "#f7f4ff" : "#1a0f30"} !important; opacity: 1 !important;">
              
              <!-- User Profile Header Card -->
              <a href="/account.html" class="block px-3.5 py-3 rounded-xl mb-2 border transition cursor-pointer hover:brightness-105 active:scale-98" style="background-color: ${isDark ? "#26154a" : "#f7f3fe"} !important; border-color: ${isDark ? "#6b21a8" : "#e2d6f8"} !important;">
                <div class="flex items-center gap-2.5">
                  <div class="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 border-2 border-[#ec4899]">
                    ${avatarContent}
                  </div>
                  <div class="min-w-0 flex-1">
                    <div class="font-extrabold text-xs truncate" style="color: ${isDark ? "#ffffff" : "#1a0f30"};">${user.displayName || user.name || "Creator Profile"}</div>
                    <div class="text-[11px] font-semibold truncate mt-0.5" style="color: ${isDark ? "#d8b4fe" : "#6d28d9"};">${user.email}</div>
                  </div>
                </div>
                <div class="flex items-center justify-between mt-2.5 pt-2 border-t" style="border-color: ${isDark ? "#4c1d95" : "#e2d6f8"};">
                  <div class="flex items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider" style="background-color: ${user.isPremium || user.plan === "VIP" ? "rgba(245, 158, 11, 0.2)" : "rgba(168, 85, 247, 0.16)"}; color: ${user.isPremium || user.plan === "VIP" ? "#d97706" : isDark ? "#d8b4fe" : "#6d28d9"}; border: 1px solid ${user.isPremium || user.plan === "VIP" ? "rgba(245, 158, 11, 0.45)" : "rgba(168, 85, 247, 0.35)"};">
                      ${user.plan || "Free"} Plan
                    </span>
                    ${isStrictMasterAdmin ? '<span class="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-gradient-to-r from-[#ff2a85] to-[#a855f7] text-white shadow-xs">OWNER</span>' : ""}
                  </div>
                  <span class="text-[10px] font-extrabold text-[#ec4899] flex items-center gap-0.5">Profile \u2192</span>
                </div>
              </a>

              <!-- Menu Items -->
              <div class="py-1 space-y-1">
                ${isStrictMasterAdmin ? `
                  <a href="/admin/anktech/anktech/admin/overview" onclick="window.handleAdminPortalClick(event)" class="px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-between transition border cursor-pointer hover:brightness-105 shadow-sm mb-1" style="background: linear-gradient(90deg, rgba(255,42,133,0.14) 0%, rgba(168,85,247,0.14) 100%) !important; border-color: ${isDark ? "#ec4899" : "#f472b6"} !important; color: ${isDark ? "#fbcfe8" : "#be185d"} !important;">
                    <div class="flex items-center gap-2.5">
                      <svg width="16" height="16" class="w-4 h-4 text-[#ec4899] flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
                      </svg>
                      <span>Admin Panel</span>
                    </div>
                    <span class="px-2 py-0.5 rounded-full text-[9px] font-black bg-gradient-to-r from-[#ff2a85] to-[#a855f7] text-white shadow-xs">STUDIO</span>
                  </a>
                ` : ""}
                <a href="/my-wishes.html" class="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition hover:bg-purple-100/70 dark:hover:bg-purple-900/50" style="color: ${isDark ? "#f7f4ff" : "#1a0f30"};">
                  <svg width="16" height="16" class="w-4 h-4 text-[#ec4899] flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M20 12v8a2 2 0 01-2 2H6a2 2 0 01-2-2v-8m16 0H4m16 0a1 1 0 001-1V9a1 1 0 00-1-1H4a1 1 0 00-1 1v2a1 1 0 001 1m8-4v14m0-14H8.5a2.5 2.5 0 110-5C11 3 12 8 12 8zm0 0h3.5a2.5 2.5 0 100-5C13 3 12 8 12 8z"/>
                  </svg>
                  <span>My Celebration Wishes</span>
                </a>
                <a href="/account.html" class="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2.5 transition hover:bg-purple-100/70" style="color: ${isDark ? "#f7f4ff" : "#1a0f30"};">
                  <svg width="16" height="16" class="w-4 h-4 text-[#8b5cf6] flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                  </svg>
                  <span>Profile &amp; Account Settings</span>
                </a>
              </div>

              <!-- Sign Out -->
              <div class="pt-1.5 mt-1 border-t" style="border-color: ${isDark ? "#4c1d95" : "#e2d6f8"};">
                <button type="button" onclick="WishAuth.signOut()" class="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2.5 transition cursor-pointer hover:bg-rose-50 dark:hover:bg-rose-950/40" style="color: #e11d48;">
                  <svg width="16" height="16" class="w-4 h-4 text-[#e11d48] flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                  </svg>
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        `;
      });
      renderNavbarNotifications();
      return;
    }
    navContainers.forEach((container) => renderLoginButton(container));
    renderNavbarNotifications();
  }

  let _notifPollTimer = null;
  let _cachedNotifs = [];
  let _cachedUnread = 0;

  function escapeNotifHtml(str) {
    return String(str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function formatNotifRelTime(iso) {
    if (!iso) return "Just now";
    try {
      const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1e3));
      if (diffSec < 60) return "Just now";
      const diffMin = Math.floor(diffSec / 60);
      if (diffMin < 60) return `${diffMin}m ago`;
      const diffHr = Math.floor(diffMin / 60);
      if (diffHr < 24) return `${diffHr}h ago`;
      return `${Math.floor(diffHr / 24)}d ago`;
    } catch (_) {
      return "Recently";
    }
  }

  function getNotifHeaders() {
    const headers = { "Accept": "application/json", "Content-Type": "application/json" };
    try {
      const tok = localStorage.getItem("wm_session_token") || localStorage.getItem("wm_admin_session_token") || localStorage.getItem("wishmagic_admin_token") || "";
      if (tok) headers["Authorization"] = `Bearer ${tok}`;
      if (currentUser && currentUser.id) {
        headers["x-user-id"] = currentUser.id;
        headers["x-user-email"] = currentUser.email || "";
      }
    } catch (_) {}
    return headers;
  }

  function renderNavbarNotifications() {
    const containers = document.querySelectorAll('[data-purpose="navbar-notifications"]');
    if (!containers || containers.length === 0) return;
    if (authState !== AUTH_STATE.AUTHENTICATED || !currentUser) {
      containers.forEach((c) => { c.innerHTML = ""; });
      if (_notifPollTimer) {
        clearInterval(_notifPollTimer);
        _notifPollTimer = null;
      }
      return;
    }
    containers.forEach((container) => {
      if (!container.querySelector("#wishmagic-notification-bell-btn")) {
        container.innerHTML = `
          <div class="relative inline-flex items-center" id="wishmagic-notification-wrapper">
            <button type="button" id="wishmagic-notification-bell-btn" onclick="window.toggleNotificationPopover(event)" class="relative w-8 h-8 rounded-full bg-[#f4effc] hover:bg-[#ebe1fa] border border-[#d6c8f2] text-[#4c1d95] flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-xs" title="Replies &amp; Wish Notifications" aria-label="Notifications" aria-expanded="false">
              <svg width="16" height="16" class="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
              </svg>
              <span id="wishmagic-notification-badge" class="hidden absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-gradient-to-r from-[#ff2a85] to-[#ec4899] text-white text-[10px] font-black flex items-center justify-center shadow-sm border border-white leading-none">0</span>
            </button>
            <div id="wishmagic-notification-popover" class="hidden absolute right-0 top-full mt-2.5 w-80 sm:w-96 max-w-[calc(100vw-20px)] rounded-2xl bg-white border-2 border-[#d6c8f2] shadow-[0_24px_60px_rgba(26,15,48,0.28)] z-[9999999] overflow-hidden text-left" onclick="event.stopPropagation()">
              <div class="px-4 py-3 bg-[#f7f3fe] border-b border-[#e2d6f8] flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span class="text-base">💌</span>
                  <div>
                    <div class="text-xs font-extrabold text-[#1a0f30]">Replies &amp; Wish Activity</div>
                    <div class="text-[10px] text-[#6d28d9] font-semibold">Live opens &amp; recipient thank-you notes</div>
                  </div>
                </div>
                <button type="button" onclick="window.markAllNavbarNotificationsRead(event)" class="text-[10px] font-extrabold text-[#ec4899] hover:underline cursor-pointer">
                  Mark all read
                </button>
              </div>
              <div id="wishmagic-notification-list" class="max-h-80 overflow-y-auto divide-y divide-[#f0e9fc]">
                <div class="p-5 text-center text-xs text-slate-500 font-semibold">Loading activity...</div>
              </div>
              <div class="px-4 py-2.5 bg-[#faf8ff] border-t border-[#e2d6f8] flex items-center justify-between">
                <a href="/my-wishes.html" class="text-[11px] font-extrabold text-[#6d28d9] hover:text-[#ec4899] flex items-center gap-1">
                  <span>View All Wishes &amp; Insights</span>
                  <span>→</span>
                </a>
              </div>
            </div>
          </div>
        `;
      }
    });
    window2.refreshNavbarNotifications();
    if (!_notifPollTimer) {
      _notifPollTimer = setInterval(() => {
        if (typeof document !== "undefined" && document.visibilityState === "visible" && authState === AUTH_STATE.AUTHENTICATED) {
          window2.refreshNavbarNotifications();
        }
      }, 30000);
    }
  }

  function updateNotificationDOM() {
    const badges = document.querySelectorAll("#wishmagic-notification-badge");
    badges.forEach((b) => {
      if (_cachedUnread > 0) {
        b.textContent = _cachedUnread > 9 ? "9+" : String(_cachedUnread);
        b.classList.remove("hidden");
      } else {
        b.classList.add("hidden");
      }
    });
    const listEls = document.querySelectorAll("#wishmagic-notification-list");
    listEls.forEach((listEl) => {
      if (!_cachedNotifs || _cachedNotifs.length === 0) {
        listEl.innerHTML = `
          <div class="p-6 text-center space-y-1.5">
            <div class="text-2xl">✨</div>
            <div class="text-xs font-extrabold text-[#1a0f30]">No replies or activity yet</div>
            <p class="text-[11px] text-slate-500">When your recipient opens your wish or sends a ❤️ thank-you note, you'll see it right here!</p>
          </div>
        `;
        return;
      }
      listEl.innerHTML = _cachedNotifs.slice(0, 15).map((n) => {
        const isUnread = !n.readAt && !n.read_at && !n.isRead;
        const type = String(n.type || "");
        const emojiIcon = type === "wish_reaction" ? "❤️" : type === "wish_opened" ? "👀" : n.icon === "lock_open" ? "🔓" : "✨";
        const targetUrl = n.actionUrl || n.action_url || "/my-wishes.html";
        return `
          <div onclick="window.handleNavbarNotificationClick('${escapeNotifHtml(n.id)}', '${escapeNotifHtml(targetUrl)}')" class="px-4 py-3 hover:bg-[#f7f3fe] transition cursor-pointer flex items-start gap-3 ${isUnread ? "bg-pink-50/50" : "bg-white"}">
            <div class="w-8 h-8 rounded-full bg-gradient-to-br from-pink-100 to-purple-100 border border-pink-200 flex items-center justify-center text-sm flex-shrink-0 mt-0.5">
              ${emojiIcon}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold text-[#1a0f30] truncate">${escapeNotifHtml(n.title || "Wish Update")}</span>
                <span class="text-[10px] font-semibold text-purple-600 flex-shrink-0">${formatNotifRelTime(n.createdAt || n.created_at)}</span>
              </div>
              <p class="text-[11px] text-slate-600 mt-0.5 leading-snug break-words">${escapeNotifHtml(n.message || "")}</p>
            </div>
            ${isUnread ? '<span class="w-2 h-2 rounded-full bg-[#ec4899] flex-shrink-0 mt-2"></span>' : ""}
          </div>
        `;
      }).join("");
    });
  }

  window2.refreshNavbarNotifications = async function() {
    if (authState !== AUTH_STATE.AUTHENTICATED || !currentUser) return;
    try {
      const res = await fetch("/api/notifications?limit=15", {
        method: "GET",
        headers: getNotifHeaders(),
        credentials: "include",
        cache: "no-store"
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const payload = data.data || data || {};
      if (Array.isArray(payload.notifications)) {
        _cachedNotifs = payload.notifications;
        _cachedUnread = Number(payload.unreadCount ?? _cachedNotifs.filter((n) => !n.readAt && !n.read_at && !n.isRead).length);
        updateNotificationDOM();
      }
    } catch (_) {}
  };

  function positionMobileHeaderPopover(el) {
    if (!el) return;
    if (window2.innerWidth < 768) {
      const hdr = document.querySelector("header");
      const topPx = hdr ? Math.max(54, Math.round(hdr.getBoundingClientRect().bottom + 6)) : 58;
      el.style.setProperty("top", topPx + "px", "important");
    } else {
      el.style.removeProperty("top");
    }
  }

  window2.toggleNotificationPopover = function(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (typeof window2.closeAllHeaderDropdowns === "function") {
      window2.closeAllHeaderDropdowns("wishmagic-notification-popover");
    } else {
      const menu = document.getElementById("account-dropdown-menu");
      if (menu) menu.classList.add("hidden");
      const mob = document.getElementById("wm-mobile-nav-drawer");
      if (mob) mob.classList.add("hidden");
    }
    const pop = document.getElementById("wishmagic-notification-popover");
    const bellBtn = document.getElementById("wishmagic-notification-bell-btn");
    if (!pop) return;
    const willOpen = pop.classList.contains("hidden");
    if (willOpen) {
      positionMobileHeaderPopover(pop);
      window2.__wmHeaderDropdownOpenScrollY = window2.scrollY || window2.pageYOffset || 0;
      pop.classList.remove("hidden");
      if (bellBtn) bellBtn.setAttribute("aria-expanded", "true");
      window2.refreshNavbarNotifications();
    } else {
      pop.classList.add("hidden");
      if (bellBtn) bellBtn.setAttribute("aria-expanded", "false");
    }
  };

  window2.markAllNavbarNotificationsRead = async function(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    try {
      await fetch("/api/notifications/mark-all-read", {
        method: "POST",
        headers: getNotifHeaders(),
        credentials: "include"
      });
      _cachedNotifs = _cachedNotifs.map((n) => ({ ...n, readAt: new Date().toISOString(), isRead: true }));
      _cachedUnread = 0;
      updateNotificationDOM();
    } catch (_) {}
  };

  window2.handleNavbarNotificationClick = async function(notifId, actionUrl) {
    try {
      if (notifId) {
        fetch(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
          method: "POST",
          headers: getNotifHeaders(),
          credentials: "include"
        }).catch(() => {});
      }
    } catch (_) {}
    const pop = document.getElementById("wishmagic-notification-popover");
    if (pop) pop.classList.add("hidden");
    const bellBtn = document.getElementById("wishmagic-notification-bell-btn");
    if (bellBtn) bellBtn.setAttribute("aria-expanded", "false");
    window2.location.href = actionUrl || "/my-wishes.html";
  };

  window2.handleAdminPortalClick = function(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!currentUser || !isMasterAdminEmail(currentUser.email)) {
      showAuthToast("Admin Panel requires signing in with the authorized owner Google account.");
      return;
    }
    window2.location.href = "/admin/anktech/anktech/admin/overview";
  };
  window2.toggleAccountMenu = function(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (typeof window2.closeAllHeaderDropdowns === "function") {
      window2.closeAllHeaderDropdowns("account-dropdown-menu");
    } else {
      const notif = document.getElementById("wishmagic-notification-popover");
      if (notif) notif.classList.add("hidden");
      const mob = document.getElementById("wm-mobile-nav-drawer");
      if (mob) mob.classList.add("hidden");
    }
    const menu = document.getElementById("account-dropdown-menu");
    if (!menu) return;
    const isHidden = menu.classList.contains("hidden");
    if (isHidden) {
      const isDark = document.documentElement.classList.contains("dark") || document.documentElement.getAttribute("data-theme") === "dark";
      menu.style.setProperty("background-color", isDark ? "#1b0f36" : "#ffffff", "important");
      menu.style.setProperty("background", isDark ? "#1b0f36" : "#ffffff", "important");
      menu.style.setProperty("border-color", isDark ? "#7e22ce" : "#d6c8f2", "important");
      menu.style.setProperty("color", isDark ? "#f7f4ff" : "#1a0f30", "important");
      menu.style.setProperty("opacity", "1", "important");
      menu.style.setProperty("z-index", "9999999", "important");
      positionMobileHeaderPopover(menu);
      window2.__wmHeaderDropdownOpenScrollY = window2.scrollY || window2.pageYOffset || 0;
      menu.classList.remove("hidden");
    } else {
      menu.classList.add("hidden");
    }
  };
  document.addEventListener("click", (e) => {
    const wrapper = document.getElementById("account-dropdown-wrapper");
    const menu = document.getElementById("account-dropdown-menu");
    if (menu && !menu.classList.contains("hidden") && wrapper && !wrapper.contains(e.target)) {
      menu.classList.add("hidden");
    }
    const notifWrap = document.getElementById("wishmagic-notification-wrapper");
    const notifPop = document.getElementById("wishmagic-notification-popover");
    if (notifPop && !notifPop.classList.contains("hidden") && (!notifWrap || !notifWrap.contains(e.target))) {
      notifPop.classList.add("hidden");
      const bellBtn = document.getElementById("wishmagic-notification-bell-btn");
      if (bellBtn) bellBtn.setAttribute("aria-expanded", "false");
    }
  });
  document.addEventListener("DOMContentLoaded", () => {
    initAuth();
    setupGlobalAuthModal();
  });
  function showUniversalAuthModal(promptMessage = null) {
    let modal = document.getElementById("wishmagic-universal-auth-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "wishmagic-universal-auth-modal";
      modal.className = "fixed inset-0 z-[150] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 transition-all duration-300";
      document.body.appendChild(modal);
    }
    renderAuthModalContent(promptMessage);
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    document.body.classList.add("overflow-hidden");
  }
  window2.openAuthModal = showUniversalAuthModal;
  window2._openWishAuthModal = showUniversalAuthModal;
  WishAuth.openAuthModal = showUniversalAuthModal;
  window2.openProfileSettings = function() {
    window2.location.href = "/account.html";
  };
  window2.openAccountSettings = function() {
    window2.location.href = "/account.html";
  };
  WishAuth.openProfileSettings = window2.openProfileSettings;
  WishAuth.openAccountSettings = window2.openAccountSettings;
  function renderAuthModalContent(promptMessage = null) {
    const modal = document.getElementById("wishmagic-universal-auth-modal");
    if (!modal) return;
    const cleanPrompt = promptMessage && promptMessage !== "signin" && promptMessage !== "signup" ? promptMessage : "Continue with your Google account to create, personalize, and manage your magical celebration websites.";
    modal.innerHTML = `
      <div class="wm-modal-card bg-white dark:bg-[#1f123e] rounded-[26px] max-w-md w-full p-6 sm:p-8 shadow-[0_25px_70px_rgba(26,15,48,0.45)] relative border-2 border-[#d6c8f2] dark:border-purple-500/40 text-center overflow-hidden flex flex-col" onclick="event.stopPropagation()">
        <button type="button" class="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#f4effc] dark:bg-purple-900/70 text-[#4c1d95] dark:text-purple-200 hover:bg-[#e9defa] dark:hover:bg-purple-800 flex items-center justify-center font-extrabold transition cursor-pointer z-10" onclick="closeAuthModal()" aria-label="Close">
          \u2715
        </button>

        <div class="flex flex-col items-center">
          <div class="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#a855f7] via-[#ec4899] to-[#f59e0b] text-white flex items-center justify-center mx-auto mb-4 shadow-[0_10px_28px_rgba(236,72,153,0.35)]">
            <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"/>
            </svg>
          </div>

          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#f5f0fd] dark:bg-purple-900/60 border border-[#dfd2f7] dark:border-purple-500/35 text-[11px] font-extrabold text-[#6d28d9] dark:text-purple-200 mb-2">
            <span>\u2728 Official Google Authentication</span>
          </div>

          <h3 class="font-display font-extrabold text-2xl text-[#1a0f30] dark:text-white tracking-tight">
            Welcome to Wish<span class="bg-gradient-to-r from-[#ff2a85] to-[#a855f7] bg-clip-text text-transparent">Magic</span>
          </h3>
          <p class="text-xs sm:text-sm text-[#533f78] dark:text-[#cfc2eb] mt-1.5 mb-5 leading-relaxed font-medium">
            ${cleanPrompt}
          </p>

          <div id="auth-modal-error" class="hidden w-full text-xs font-semibold p-3 rounded-2xl border text-center mb-4"></div>

          <button type="button" id="auth-google-btn" onclick="handleGoogleSignInClick()" class="w-full py-3.5 px-5 rounded-full bg-gradient-to-r from-[#ff2a85] via-[#ec4899] to-[#a855f7] hover:brightness-105 text-white font-extrabold text-sm tracking-wide shadow-[0_10px_28px_rgba(236,72,153,0.38)] flex items-center justify-center gap-3 transition-all active:scale-[0.98] cursor-pointer">
            <span class="w-7 h-7 rounded-full bg-white flex items-center justify-center flex-shrink-0 shadow-xs">
              <svg class="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
            </span>
            <span id="auth-google-btn-text">Continue with Google</span>
          </button>

          <div class="w-full pt-4 mt-5 border-t border-[#e5daf8] dark:border-purple-800/60 text-center">
            <div class="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6e5d8f] dark:text-[#a594c9]">
              <svg width="14" height="14" class="w-3.5 h-3.5 text-[#ec4899] flex-shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
              </svg>
              <span>Secured by Firebase Google Authentication</span>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  window2.closeAuthModal = function() {
    const modal = document.getElementById("wishmagic-universal-auth-modal");
    if (modal) {
      modal.classList.add("hidden");
      modal.classList.remove("flex");
      document.body.classList.remove("overflow-hidden");
    }
    const legacyModal = document.getElementById("auth-modal");
    if (legacyModal) {
      legacyModal.classList.add("hidden");
      legacyModal.classList.remove("flex");
    }
  };
  WishAuth.closeAuthModal = window2.closeAuthModal;
  window2.handleGoogleSignInClick = async function() {
    const signInActionPromise = WishAuth.signInWithGoogle();
    const btn = document.getElementById("auth-google-btn");
    const txt = document.getElementById("auth-google-btn-text");
    const errBox = document.getElementById("auth-modal-error");
    if (errBox) errBox.classList.add("hidden");
    if (btn) {
      btn.disabled = true;
      btn.classList.add("opacity-75");
    }
    if (txt) {
      txt.innerHTML = '<span class="inline-flex items-center gap-2"><span class="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full"></span> Connecting to Google...</span>';
    }
    try {
      const user = await signInActionPromise;
      if (user) {
        closeAuthModal();
        return;
      }
    } catch (err) {
      console.warn("[WishAuth] Google sign-in note:", err.message || err);
      if (errBox) {
        errBox.className = "w-full text-xs font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/60 p-3 rounded-2xl border border-rose-200 dark:border-rose-800/70 text-center mb-4 block";
        errBox.textContent = err.message || 'Google sign-in could not be completed. Please tap "Continue with Google" again.';
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.classList.remove("opacity-75");
      }
      if (txt) {
        txt.textContent = "Continue with Google";
      }
    }
  };
  function showAuthToast(msg) {
    let toast = document.getElementById("wishmagic-auth-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "wishmagic-auth-toast";
      toast.className = "fixed top-6 right-6 z-[200] transform translate-y-[-150%] opacity-0 transition-all duration-300 pointer-events-none px-4 py-2.5 rounded-2xl bg-[#1a0f30] text-white text-xs font-extrabold shadow-2xl border border-[#ec4899]/50 flex items-center gap-2";
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.remove("translate-y-[-150%]", "opacity-0");
    toast.classList.add("translate-y-0", "opacity-100");
    setTimeout(() => {
      toast.classList.remove("translate-y-0", "opacity-100");
      toast.classList.add("translate-y-[-150%]", "opacity-0");
    }, 3200);
  }
  function setupGlobalAuthModal() {
    const legacyOpen = window2.openModal;
    if (legacyOpen) {
      window2.openModal = function(id) {
        if (id === "auth-modal") {
          showUniversalAuthModal();
          return;
        }
        legacyOpen(id);
      };
    }
  }
  setupGlobalAuthModal();
  window2.WishAuth = WishAuth;
  window2.showAuthToast = showAuthToast;
  if (typeof document !== "undefined" && !IS_ADMIN_STUDIO) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        initAuth().catch(() => {
        });
      }, { once: true });
    } else {
      initAuth().catch(() => {
      });
    }
  }
})(window);
