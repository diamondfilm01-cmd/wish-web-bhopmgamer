/**
 * WishMagic Ready-Made Wish & Shayari Picker Library (Part 56)
 * ============================================================
 * Curated Hinglish, Emotional, Funny, Romantic, Short & Shayari wishes
 * with automatic {name} personalization and 1-tap insert into any customizer message field.
 */
(function () {
  'use strict';

  const WISH_MESSAGE_CATALOG = [
    // --- BIRTHDAY ---
    { id: 'bday_h1', occasion: 'birthday', tone: 'hinglish', title: 'Dil Se Birthday', text: 'Happy Birthday {name}! 🎂 Bhagwan kare tumhari life hamesha khushiyon, kamyabi aur unlimited smiles se bhari rahe. Stay blessed & keep shining always! ✨' },
    { id: 'bday_h2', occasion: 'birthday', tone: 'hinglish', title: 'Special Din', text: 'Janamdin ki dher saari shubhkamnayein {name}! 🎉 Aaj ka din tumhara hai — khul kar enjoy karo, cake khao aur apni har khwahish poori hote dekho. ❤️' },
    { id: 'bday_e1', occasion: 'birthday', tone: 'emotional', title: 'Grateful For You', text: 'Happy Birthday, dearest {name}. 🥹 Having you in my life is one of the greatest gifts I could ever ask for. Thank you for every smile, every late-night talk, and every memory we share. Wishing you a year as warm and wonderful as your heart! 💛' },
    { id: 'bday_f1', occasion: 'birthday', tone: 'funny', title: 'Party Kab Hai?', text: 'Happy Birthday {name}! 🥳 Ek saal aur bade ho gaye par akal abhi bhi wahi hai 😂 Chalo koi nahi, aaj treat tumhari taraf se pakki hai — cake aur party ready rakhna! 🍕🎂' },
    { id: 'bday_s1', occasion: 'birthday', tone: 'shayari', title: 'Birthday Shayari', text: 'Har raah aasaan ho, har raah par khushiyan hon,\nHar din khoobsurat ho, aisa hi poora jeevan ho,\nYahi har din meri dua hai {name},\nAisa hi tumhara har janamdin ho! 🌙✨' },
    { id: 'bday_sh1', occasion: 'birthday', tone: 'short', title: 'Short & Sweet', text: 'Happy Birthday {name}! ✨ Wishing you endless joy, good health, and magical moments all year long. 🎂❤️' },

    // --- BEST FRIEND ---
    { id: 'bf_h1', occasion: 'best_friend', tone: 'hinglish', title: 'Partner In Crime', text: 'Happy Birthday mere sabse best partner-in-crime {name}! 🔥 Tere bina life bilkul boring hoti. Chahe kitne bhi saal beet jayein, hamari dosti aur bakwaas dono kabhi kam nahi honi chahiye! 🫂🎉' },
    { id: 'bf_f1', occasion: 'best_friend', tone: 'funny', title: 'Bestie Roast', text: 'Happy Birthday {name}! 😂 Tu mera wo dost hai jiske paas mere saare raaz hain, isliye tujhe wish karna meri majboori aur khushi dono hai. Party dede warna purani photos viral kar dunga! 📸🥳' },
    { id: 'bf_e1', occasion: 'best_friend', tone: 'emotional', title: 'Chosen Family', text: 'To my forever best friend {name} — thank you for standing by me through every high and low without ever judging. You are not just a friend, you are family. Always cheering for your happiness! 🥹❤️' },
    { id: 'bf_s1', occasion: 'best_friend', tone: 'shayari', title: 'Dosti Shayari', text: 'Dosti aisi ho ki dhadkan me bas jaye,\nSaans bhi loon to khushboo mere yaar ki aaye,\n{name}, tera saath meri zindagi ki sabse khoobsurat daulat hai! 🌟🫂' },

    // --- ROMANTIC / PARTNER ---
    { id: 'rom_h1', occasion: 'romantic', tone: 'romantic', title: 'Dil Ki Baat', text: 'Happy Birthday meri jaan {name}! ❤️ Jab se tum meri zindagi me aaye ho, har din kisi festival se kam nahi lagta. Tumhari muskaan meri sabse badi khushi hai — hamesha aise hi mere saath rehna. 🌹✨' },
    { id: 'rom_e1', occasion: 'romantic', tone: 'emotional', title: 'My Safe Place', text: 'Dearest {name}, you are my favorite notification, my calmest place, and my biggest blessing. On your special day, I just want you to know how deeply you are loved — today and every single tomorrow. 🥹❤️' },
    { id: 'rom_s1', occasion: 'romantic', tone: 'shayari', title: 'Ishq Shayari', text: 'Chand se bhi pyari hai muskaan tumhari,\nHar khushi se badhkar hai khushi tumhari,\nBas yahi dua hai rab se aaj {name},\nHamesha salamat rahe zindagi aur hasi tumhari! 🌙❤️' },
    { id: 'rom_sh1', occasion: 'romantic', tone: 'short', title: 'Pure Love', text: 'Every day with you is my favorite day, {name}. Here’s to forever more memories together! ❤️✨' },

    // --- ANNIVERSARY ---
    { id: 'ann_h1', occasion: 'anniversary', tone: 'hinglish', title: 'Saath Hamesha', text: 'Happy Anniversary {name}! 🥂 Ek aur khoobsurat saal saath bitane ke liye thank you. Har guzarte saal ke saath hamara pyaar aur bharosa aur gehra hota jaye — yahi dua hai! ❤️✨' },
    { id: 'ann_e1', occasion: 'anniversary', tone: 'emotional', title: 'Forever & Always', text: 'Happy Anniversary, {name}. 🥹 Looking back at everything we’ve built together fills my heart with gratitude. Through every laugh and every storm, I would choose you all over again in every lifetime. 💍❤️' },
    { id: 'ann_s1', occasion: 'anniversary', tone: 'shayari', title: 'Anniversary Shayari', text: 'Saath tera ho to har safar haseen lagta hai,\nHaath me haath ho to har khwaab yakeen lagta hai,\nMubarak ho yeh pyara sa din {name},\nTere saath har pal jannat ke kareeb lagta hai! 💫❤️' },

    // --- PARENTS / FAMILY ---
    { id: 'fam_h1', occasion: 'parents', tone: 'emotional', title: 'Maa / Papa Gratitude', text: 'Happy Birthday {name}! 🙏 Aapke aashirwad, pyaar aur support ke bina main aaj kuch bhi nahi hota. Bhagwan aapko hamesha acchi sehat, lambi umar aur dher saari khushiyan de! ❤️🌼' },
    { id: 'fam_sh1', occasion: 'parents', tone: 'hinglish', title: 'Family Blessing', text: 'Aap hamare ghar ki sabse badi shaan aur taqat hain {name}. Hamesha khush rahiye aur muskurate rahiye! 💐✨' },

    // --- SIBLING (BROTHER / SISTER) ---
    { id: 'sib_f1', occasion: 'sibling', tone: 'funny', title: 'Tom & Jerry Bond', text: 'Happy Birthday {name}! 😂 Roz ladte hain, ek doosre ko irritate karte hain, par sach bolun to tere bina ghar bilkul soona lagta hai. Aaj thoda kam tang karunga — Happy Birthday! 🎂🔥' },
    { id: 'sib_e1', occasion: 'sibling', tone: 'emotional', title: 'Forever Protector', text: 'Dear {name}, thank you for always having my back even when we argue over tiny things. Lucky to have a sibling like you in my corner forever! 🫂💛' },

    // --- FESTIVAL / CONGRATULATIONS ---
    { id: 'fest_h1', occasion: 'festival', tone: 'hinglish', title: 'Festive Wishes', text: 'Wishing you and your family a joyous, bright, and prosperous celebration, {name}! ✨ May every corner of your home glow with happiness, peace, and warmth. 🪔🎉' },
    { id: 'fest_c1', occasion: 'festival', tone: 'short', title: 'Congratulations', text: 'Huge Congratulations {name}! 🎉 Your hard work and dedication truly paid off — so proud of you! Onwards and upwards! 🚀✨' }
  ];

  const OCCASIONS = [
    { id: 'all', label: 'All' },
    { id: 'birthday', label: '🎂 Birthday' },
    { id: 'best_friend', label: '🫂 Best Friend' },
    { id: 'romantic', label: '❤️ Romantic' },
    { id: 'anniversary', label: '💍 Anniversary' },
    { id: 'parents', label: '🌼 Parents' },
    { id: 'sibling', label: '🔥 Sibling' },
    { id: 'festival', label: '✨ Festival' }
  ];

  const TONES = [
    { id: 'all', label: 'All Vibes' },
    { id: 'hinglish', label: 'Hinglish ✨' },
    { id: 'emotional', label: 'Emotional 🥹' },
    { id: 'funny', label: 'Funny 😂' },
    { id: 'romantic', label: 'Romantic ❤️' },
    { id: 'shayari', label: 'Shayari 🌙' },
    { id: 'short', label: 'Short ⚡' }
  ];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatWithRecipient(text, recipientName) {
    const cleanName = String(recipientName || '').trim() || 'Dear';
    return String(text || '').replace(/\{name\}/gi, cleanName);
  }

  const WishMessageLibrary = {
    catalog: WISH_MESSAGE_CATALOG,

    getMessages({ occasion = 'all', tone = 'all', query = '', recipientName = '' } = {}) {
      const q = String(query || '').toLowerCase().trim();
      return WISH_MESSAGE_CATALOG.filter((m) => {
        if (occasion !== 'all' && m.occasion !== occasion) return false;
        if (tone !== 'all' && m.tone !== tone) return false;
        if (q && !(m.title.toLowerCase().includes(q) || m.text.toLowerCase().includes(q))) return false;
        return true;
      }).map((m) => ({
        ...m,
        renderedText: formatWithRecipient(m.text, recipientName)
      }));
    },

    openPickerModal(options = {}) {
      const existing = document.getElementById('wm-message-picker-modal');
      if (existing) existing.remove();

      const rawRecipient = options.recipientName
        || (typeof window.currentCustomData === 'object' && (window.currentCustomData.recipient_name || window.currentCustomData.recipientName))
        || document.getElementById('input-recipient-name')?.value
        || '';

      const catGuess = String(options.category || options.relationship || '').toLowerCase();
      let activeOccasion = 'all';
      if (catGuess.includes('friend') || catGuess.includes('bro')) activeOccasion = 'best_friend';
      else if (catGuess.includes('love') || catGuess.includes('girlfriend') || catGuess.includes('boyfriend') || catGuess.includes('crush') || catGuess.includes('wife') || catGuess.includes('husband')) activeOccasion = 'romantic';
      else if (catGuess.includes('anniv')) activeOccasion = 'anniversary';
      else if (catGuess.includes('mother') || catGuess.includes('father') || catGuess.includes('parent')) activeOccasion = 'parents';
      else if (catGuess.includes('sister') || catGuess.includes('brother')) activeOccasion = 'sibling';
      else if (catGuess.includes('birth')) activeOccasion = 'birthday';

      let activeTone = 'all';
      let searchQuery = '';

      const overlay = document.createElement('div');
      overlay.id = 'wm-message-picker-modal';
      overlay.className = 'fixed inset-0 z-[1000] bg-slate-950/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4';
      overlay.innerHTML = `
        <div class="w-full max-w-2xl bg-white rounded-3xl border border-purple-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
          <div class="px-5 py-4 bg-gradient-to-r from-purple-700 via-pink-600 to-rose-500 text-white flex items-center justify-between gap-3">
            <div>
              <h3 class="font-extrabold text-base sm:text-lg flex items-center gap-2">✨ Ready-Made Wishes &amp; Shayari</h3>
              <p class="text-[11px] text-white/85">1-tap insert with automatic name personalization${rawRecipient ? ` for <b>${escapeHtml(rawRecipient)}</b>` : ''}</p>
            </div>
            <button type="button" id="wm-msg-picker-close" class="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold flex items-center justify-center cursor-pointer">✕</button>
          </div>
          <div class="p-4 border-b border-slate-100 space-y-2.5 bg-slate-50/70">
            <input id="wm-msg-picker-search" type="text" placeholder="Search Hinglish, shayari, funny, birthday..." class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-pink-400" />
            <div id="wm-msg-occasion-bar" class="flex items-center gap-1.5 overflow-x-auto pb-0.5"></div>
            <div id="wm-msg-tone-bar" class="flex items-center gap-1.5 overflow-x-auto pb-0.5"></div>
          </div>
          <div id="wm-msg-picker-list" class="p-4 overflow-y-auto space-y-2.5 flex-1 bg-white"></div>
        </div>
      `;

      const closeModal = () => overlay.remove();
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeModal(); });
      document.body.appendChild(overlay);
      overlay.querySelector('#wm-msg-picker-close')?.addEventListener('click', closeModal);

      const renderBarsAndList = () => {
        const occBar = overlay.querySelector('#wm-msg-occasion-bar');
        const toneBar = overlay.querySelector('#wm-msg-tone-bar');
        const listEl = overlay.querySelector('#wm-msg-picker-list');
        if (!occBar || !toneBar || !listEl) return;

        occBar.innerHTML = OCCASIONS.map((o) => `
          <button type="button" data-occ="${o.id}" class="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
            activeOccasion === o.id ? 'bg-purple-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-purple-50'
          }">${o.label}</button>
        `).join('');

        toneBar.innerHTML = TONES.map((t) => `
          <button type="button" data-tone="${t.id}" class="shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
            activeTone === t.id ? 'bg-pink-600 text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200 hover:bg-pink-50'
          }">${t.label}</button>
        `).join('');

        occBar.querySelectorAll('button').forEach((btn) => {
          btn.addEventListener('click', () => { activeOccasion = btn.dataset.occ; renderBarsAndList(); });
        });
        toneBar.querySelectorAll('button').forEach((btn) => {
          btn.addEventListener('click', () => { activeTone = btn.dataset.tone; renderBarsAndList(); });
        });

        const items = this.getMessages({ occasion: activeOccasion, tone: activeTone, query: searchQuery, recipientName: rawRecipient });
        if (items.length === 0) {
          listEl.innerHTML = `<div class="py-10 text-center text-xs text-slate-400 font-medium">No matching wishes found. Try clearing a filter!</div>`;
          return;
        }
        listEl.innerHTML = items.map((item) => `
          <div class="p-3.5 rounded-2xl border border-slate-200 hover:border-pink-300 bg-slate-50/40 hover:bg-pink-50/30 transition flex flex-col gap-2">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="font-extrabold text-xs text-slate-900">${escapeHtml(item.title)}</span>
                <span class="px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 text-[10px] font-bold uppercase">${escapeHtml(item.tone)}</span>
              </div>
              <button type="button" data-use-id="${item.id}" class="px-3 py-1 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:brightness-110 text-white text-[11px] font-bold cursor-pointer shadow-xs">Use This ✨</button>
            </div>
            <p class="text-xs sm:text-[13px] text-slate-700 whitespace-pre-line leading-relaxed">${escapeHtml(item.renderedText)}</p>
          </div>
        `).join('');

        listEl.querySelectorAll('[data-use-id]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const chosen = items.find((i) => i.id === btn.dataset.useId);
            if (!chosen) return;
            if (typeof options.onSelect === 'function') {
              options.onSelect(chosen.renderedText, chosen);
            } else if (options.targetInputId) {
              const el = document.getElementById(options.targetInputId);
              if (el) {
                el.value = chosen.renderedText;
                el.dispatchEvent(new Event('input', { bubbles: true }));
                el.dispatchEvent(new Event('change', { bubbles: true }));
              }
            }
            closeModal();
          });
        });
      };

      overlay.querySelector('#wm-msg-picker-search')?.addEventListener('input', (e) => {
        searchQuery = e.target.value || '';
        renderBarsAndList();
      });

      renderBarsAndList();
    }
  };

  if (typeof window !== 'undefined') {
    window.WishMessageLibrary = WishMessageLibrary;
  }
})();
