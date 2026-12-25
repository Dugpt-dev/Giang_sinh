(function () {
      'use strict';

      /* ==============================================================
         CẤU HÌNH FIREBASE FIRESTORE (ĐỂ TẤT CẢ MỌI NGƯỜI THẤY CHUNG 1 CÂY)
         Dán thông tin firebaseConfig của bạn vào bên dưới.
         Khi để trống "", trang sẽ tự chạy ở chế độ lưu tạm localStorage.
         ============================================================== */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDNND7AX20QYJTKC6Fs9WsCXU0RPu6SstY",
  authDomain: "giang-700f1.firebaseapp.com",
  projectId: "giang-700f1",
  storageBucket: "giang-700f1.firebasestorage.app",
  messagingSenderId: "299774491162",
  appId: "1:299774491162:web:7ca563ed0b172e9696efa3",
  measurementId: "G-GLX2MVJYW8"
};
      const COLLECTION_NAME = 'wishes_2026';
      let db = null;
      let isRealtime = false;

      const STORAGE_KEY = 'christmas_wish_tree_2026_v2';
      const LIKED_KEY = 'christmas_wish_tree_2026_liked_v2';

      // Predefined organic slots on the SVG pine tree (percentage of 680x740 stage)
      // Slots calibrated for the 4:3 illustrated pine tree (avoiding wooden stool bottom right)
      const TREE_SLOTS = [
        { x: 43, y: 29 },
        { x: 51, y: 28 },
        { x: 57, y: 36 },
        { x: 39, y: 42 },
        { x: 49, y: 40 },
        { x: 60, y: 47 },
        { x: 32, y: 50 },
        { x: 44, y: 52 },
        { x: 53, y: 56 },
        { x: 64, y: 58 },
        { x: 36, y: 63 },
        { x: 47, y: 65 },
        { x: 58, y: 68 },
        { x: 27, y: 69 },
        { x: 39, y: 76 },
        { x: 50, y: 77 },
        { x: 63, y: 78 },
        { x: 30, y: 81 },
        { x: 45, y: 84 },
        { x: 55, y: 85 }
      ];

      // Initially empty tree — collect all wishes submitted by participants
      const DEFAULT_WISHES = [];

      // App State
      let wishes = loadWishes();
      let likedIds = loadLikedIds();
      let selectedTheme = 'red';
      let activeWishId = null;
      let latestCreatedId = null;
      let toastTimer = null;

      // Local MP3 Background Music Player (music.mp3) with Smart Autoplay
      const bgAudio = document.getElementById('bgAudio');
      // Đổi tên file MP3 tại đây nếu file nhạc của bạn có tên khác
      const MUSIC_SRC = 'music/Giang_sinh.mp3';
      if (bgAudio && !bgAudio.getAttribute('src')) bgAudio.src = MUSIC_SRC;
      let isMusicPlaying = false;
      let userMutedMusic = false;

      if (bgAudio) {
        bgAudio.volume = 0.6;
        bgAudio.addEventListener('play', () => {
          isMusicPlaying = true;
          updateMusicUI();
        });
        bgAudio.addEventListener('pause', () => {
          isMusicPlaying = false;
          updateMusicUI();
        });
      }

      function tryAutoPlayMusic() {
        if (!bgAudio || userMutedMusic || isMusicPlaying) return;
        const p = bgAudio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            isMusicPlaying = true;
            updateMusicUI();
          }).catch(() => {
            isMusicPlaying = false;
            updateMusicUI();
          });
        }
      }

      // Auto-start seamlessly on first user interaction anywhere on the page
      ['pointerdown', 'touchstart', 'click', 'keydown'].forEach((evtName) => {
        document.addEventListener(evtName, () => {
          if (!userMutedMusic && !isMusicPlaying) {
            tryAutoPlayMusic();
          }
        }, { once: true, passive: true });
      });

      function setIconName(id, name, cls) {
        const el = document.getElementById(id);
        if (!el) return;
        const fresh = document.createElement('i');
        fresh.id = id;
        fresh.setAttribute('data-lucide', name);
        fresh.className = cls;
        el.replaceWith(fresh);
      }

      function updateMusicUI() {
        const iconName = isMusicPlaying ? 'volume-2' : 'volume-x';
        setIconName('musicIcon', iconName, 'w-4 h-4 text-amber-200');
        setIconName('welcomeMusicIcon', iconName, 'w-4 h-4 text-amber-200');
        document.querySelectorAll('.music-btn-label').forEach(el => {
          el.textContent = isMusicPlaying ? 'Nhạc: Bật' : 'Nhạc: Tắt';
        });
        if (window.lucide) lucide.createIcons();
      }

      function toggleMusic() {
        if (!bgAudio) return;
        if (isMusicPlaying) {
          userMutedMusic = true;
          bgAudio.pause();
          isMusicPlaying = false;
        } else {
          userMutedMusic = false;
          const p = bgAudio.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              isMusicPlaying = true;
              updateMusicUI();
            }).catch(() => {
              showToast('Chưa tìm thấy file music.mp3 cùng thư mục.');
            });
          }
        }
        updateMusicUI();
      }

      function playChimeBurst() {
        if (!userMutedMusic && !isMusicPlaying) {
          tryAutoPlayMusic();
        }
      }

      function loadWishes() {
        try {
          const raw = localStorage.getItem(STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return parsed;
          }
        } catch (e) {}
        return DEFAULT_WISHES.slice();
      }

      function saveWishes() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
        } catch (e) {}
      }

      function loadLikedIds() {
        try {
          const raw = localStorage.getItem(LIKED_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) return new Set(parsed);
          }
        } catch (e) {}
        return new Set();
      }

      function saveLikedIds() {
        try {
          localStorage.setItem(LIKED_KEY, JSON.stringify(Array.from(likedIds)));
        } catch (e) {}
      }

      function hasValidFirebaseConfig() {
        return Boolean(
          FIREBASE_CONFIG &&
          FIREBASE_CONFIG.apiKey &&
          FIREBASE_CONFIG.projectId &&
          window.firebase &&
          typeof window.firebase.initializeApp === 'function'
        );
      }

      function initFirestoreRealtime() {
        if (!hasValidFirebaseConfig()) return;
        try {
          if (!firebase.apps.length) {
            firebase.initializeApp(FIREBASE_CONFIG);
          }
          db = firebase.firestore();
          isRealtime = true;

          db.collection(COLLECTION_NAME)
            .orderBy('createdTs', 'desc')
            .onSnapshot(
              (snapshot) => {
                const cloudWishes = [];
                snapshot.forEach((doc) => {
                  const data = doc.data() || {};
                  cloudWishes.push({
                    id: doc.id,
                    name: data.anonymous ? 'Ẩn danh' : (data.name || 'Bạn'),
                    anonymous: Boolean(data.anonymous),
                    message: String(data.message || ''),
                    theme: data.theme || 'red',
                    likes: Number(data.likes) || 0,
                    createdAt: data.createdAt || '',
                    createdTs: Number(data.createdTs) || 0
                  });
                });
                wishes = cloudWishes;
                renderAll();
              },
              (err) => {
                console.warn('Firestore listener error:', err);
                isRealtime = false;
                showToast('Không kết nối được cơ sở dữ liệu trực tuyến.');
              }
            );
        } catch (err) {
          console.warn('Firebase init error:', err);
          isRealtime = false;
        }
      }

      async function saveNewWish(newWish) {
        if (isRealtime && db) {
          try {
            const docRef = await db.collection(COLLECTION_NAME).add({
              name: newWish.name,
              anonymous: newWish.anonymous,
              message: newWish.message,
              theme: newWish.theme,
              likes: 0,
              createdAt: newWish.createdAt,
              createdTs: Date.now()
            });
            latestCreatedId = docRef.id;
            return true;
          } catch (err) {
            console.warn('Firestore add error:', err);
            showToast('Gửi lời chúc chưa thành công, thử lại nhé.');
            return false;
          }
        }
        wishes.unshift(newWish);
        latestCreatedId = newWish.id;
        saveWishes();
        renderAll();
        return true;
      }

      function syncLikeToFirestore(id, delta) {
        if (!isRealtime || !db) return;
        try {
          db.collection(COLLECTION_NAME).doc(id).update({
            likes: firebase.firestore.FieldValue.increment(delta)
          });
        } catch (err) {
          console.warn('Firestore like error:', err);
        }
      }

      function escapeHTML(str) {
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;');
      }

      function getThemeClass(theme) {
        if (theme === 'green') return 'theme-green';
        if (theme === 'gold') return 'theme-gold';
        if (theme === 'cream') return 'theme-cream';
        return 'theme-red';
      }

      function showToast(msg) {
        const toast = document.getElementById('toast');
        const text = document.getElementById('toastText');
        if (!toast || !text) return;
        text.textContent = msg;
        toast.classList.remove('opacity-0', 'translate-y-3');
        toast.classList.add('opacity-100', 'translate-y-0');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          toast.classList.add('opacity-0', 'translate-y-3');
          toast.classList.remove('opacity-100', 'translate-y-0');
        }, 2600);
      }

      // ===== Ambient Stars =====
      function initStars() {
        const layer = document.getElementById('starsLayer');
        if (!layer) return;
        const count = window.innerWidth < 640 ? 45 : 90;
        const frag = document.createDocumentFragment();
        for (let i = 0; i < count; i++) {
          const dot = document.createElement('span');
          dot.className = 'star-dot';
          const size = (Math.random() * 2.4 + 1).toFixed(1);
          dot.style.width = size + 'px';
          dot.style.height = size + 'px';
          dot.style.left = (Math.random() * 100).toFixed(2) + '%';
          dot.style.top = (Math.random() * 78).toFixed(2) + '%';
          dot.style.setProperty('--dur', (Math.random() * 3.5 + 2).toFixed(1) + 's');
          dot.style.setProperty('--delay', (Math.random() * 4).toFixed(1) + 's');
          frag.appendChild(dot);
        }
        layer.appendChild(frag);
      }

      // ===== Snowfall Canvas =====
      function initSnow() {
        const canvas = document.getElementById('snowCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let width = 0;
        let height = 0;
        let flakes = [];
        let animId = null;

        function resize() {
          width = canvas.width = window.innerWidth;
          height = canvas.height = window.innerHeight;
          const targetCount = Math.min(95, Math.max(38, Math.floor(width / 16)));
          flakes = Array.from({ length: targetCount }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            r: Math.random() * 2.5 + 0.9,
            speedY: Math.random() * 0.75 + 0.35,
            speedX: Math.random() * 0.45 - 0.22,
            alpha: Math.random() * 0.55 + 0.25,
            phase: Math.random() * Math.PI * 2
          }));
        }

        function draw() {
          ctx.clearRect(0, 0, width, height);
          for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            f.phase += 0.012;
            f.y += f.speedY;
            f.x += f.speedX + Math.sin(f.phase) * 0.28;

            if (f.y > height + 8) {
              f.y = -8;
              f.x = Math.random() * width;
            }
            if (f.x > width + 8) f.x = -8;
            if (f.x < -8) f.x = width + 8;

            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 250, 240, ${f.alpha})`;
            ctx.fill();
          }
          animId = requestAnimationFrame(draw);
        }

        resize();
        window.addEventListener('resize', resize);
        if (animId) cancelAnimationFrame(animId);
        animId = requestAnimationFrame(draw);
      }

      // ===== Render Stats & Views =====
      function updateStats() {
        const randomBtn = document.getElementById('randomWishBtn');
        if (randomBtn) {
          randomBtn.classList.toggle('opacity-50', wishes.length === 0);
          randomBtn.classList.toggle('hidden', wishes.length === 0);
        }
      }

      function renderTreeCards() {
        const layer = document.getElementById('wishCardsLayer');
        const emptyHint = document.getElementById('emptyTreeHint');
        layer.innerHTML = '';
        if (emptyHint) {
          emptyHint.classList.toggle('hidden', wishes.length > 0);
        }

        // Show up to TREE_SLOTS.length newest cards directly on the tree canopy
        const displayList = wishes.slice(0, TREE_SLOTS.length);

        displayList.forEach((wish, idx) => {
          const slot = TREE_SLOTS[idx];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'wish-ornament group focus:outline-none';
          if (wish.id === latestCreatedId) btn.classList.add('is-new');
          btn.style.left = slot.x + '%';
          btn.style.top = slot.y + '%';
          btn.style.setProperty('--sway-dur', (3.9 + (idx % 5) * 0.55).toFixed(2) + 's');
          btn.style.setProperty('--sway-delay', ((idx % 4) * 0.4).toFixed(2) + 's');
          btn.style.setProperty('--tilt', idx % 2 === 0 ? '1' : '-1');
          btn.setAttribute('aria-label', `Mở lời chúc từ ${wish.anonymous ? 'Ẩn danh' : wish.name}`);

          const displayName = wish.anonymous ? 'Ẩn danh' : wish.name;
          const heartFilled = likedIds.has(wish.id);

          btn.innerHTML = `
            <div class="flex flex-col items-center">
              <span class="w-[1.5px] h-3.5 sm:h-4 bg-gradient-to-b from-amber-200/90 to-red-300/80 block"></span>
              <div class="wish-ornament-inner xmas-tag ${getThemeClass(wish.theme)} px-2.5 pt-2 pb-1.5 sm:px-3 sm:pt-2.5 sm:pb-2 min-w-[54px] sm:min-w-[74px]">
                <div class="xmas-tag-eyelet"></div>
                <div class="ornament-label flex items-center justify-center gap-1 max-w-[86px] text-[10px] sm:text-[11px] font-semibold leading-tight truncate font-display">
                  <span class="text-[9px] opacity-90">${wish.anonymous ? '✦' : '❄'}</span>
                  <span class="truncate">${escapeHTML(displayName)}</span>
                </div>
                <div class="hidden sm:flex items-center justify-center gap-1 mt-0.5 text-[9px] opacity-85">
                  <span>${heartFilled ? '♥' : '♡'}</span>
                  <span>${wish.likes || 0}</span>
                </div>
              </div>
            </div>
          `;

          btn.addEventListener('click', () => openReadModal(wish.id));
          layer.appendChild(btn);
        });
      }



      function renderAll() {
        updateStats();
        renderTreeCards();
        if (window.lucide) lucide.createIcons();
      }

      // ===== Interactions =====
      function toggleLike(id) {
        const wish = wishes.find(w => w.id === id);
        if (!wish) return;
        let delta = 0;
        if (likedIds.has(id)) {
          likedIds.delete(id);
          wish.likes = Math.max(0, (wish.likes || 1) - 1);
          delta = -1;
        } else {
          likedIds.add(id);
          wish.likes = (wish.likes || 0) + 1;
          delta = 1;
          showToast('Bạn đã thả tim cho lời chúc này ❤️');
        }
        if (isRealtime) {
          syncLikeToFirestore(id, delta);
        } else {
          saveWishes();
        }
        saveLikedIds();
        renderAll();
        if (activeWishId === id) {
          syncReadModalLike(wish);
        }
      }

      function syncReadModalLike(wish) {
        const liked = likedIds.has(wish.id);
        const btn = document.getElementById('readLikeBtn');
        const icon = document.getElementById('readLikeIcon');
        const text = document.getElementById('readLikeText');
        const count = document.getElementById('readLikeCount');
        text.textContent = liked ? 'Đã thả tim' : 'Thả tim';
        count.textContent = wish.likes || 0;
        icon.classList.toggle('fill-red-400', liked);
        icon.classList.toggle('text-red-400', liked);
        btn.classList.remove('heart-pop');
        void btn.offsetWidth;
        if (liked) btn.classList.add('heart-pop');
      }

      function openReadModal(id) {
        const wish = wishes.find(w => w.id === id);
        if (!wish) return;
        activeWishId = id;
        const box = document.getElementById('readCardBox');
        box.className = `relative xmas-card-frame w-full max-w-md rounded-3xl p-7 sm:p-9 transform transition-all duration-200 ${getThemeClass(wish.theme)}`;
        document.getElementById('readModalTitle').textContent = wish.anonymous
          ? 'Gửi từ Một người ẩn danh'
          : `Gửi từ ${wish.name}`;
        document.getElementById('readBadge').innerHTML = wish.anonymous
          ? '✨ Lời chúc ẩn danh'
          : '🎄 Thiệp lời chúc Giáng Sinh';
        document.getElementById('readTime').textContent = wish.createdAt;
        document.getElementById('readMessage').textContent = `“${wish.message}”`;
        syncReadModalLike(wish);

        const modal = document.getElementById('readModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        if (window.lucide) lucide.createIcons();
      }

      function closeReadModal() {
        const modal = document.getElementById('readModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        activeWishId = null;
      }

      function openCreateModal() {
        const modal = document.getElementById('createModal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.getElementById('formError').classList.add('hidden');
        updatePreviewCard();
        if (window.lucide) lucide.createIcons();
      }

      function closeCreateModal() {
        const modal = document.getElementById('createModal');
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }

      function updatePreviewCard() {
        const isAnon = document.getElementById('anonToggle').checked;
        const nameVal = document.getElementById('senderName').value.trim();
        const textVal = document.getElementById('wishText').value.trim();

        const preview = document.getElementById('previewCard');
        preview.className = `xmas-card-frame ${getThemeClass(selectedTheme)} rounded-2xl p-5 shadow-lg transition-all duration-200`;
        document.getElementById('previewSender').textContent = isAnon ? '✨ Ẩn danh' : (nameVal || 'Bạn');
        document.getElementById('previewText').textContent = textVal || 'Lời chúc của bạn sẽ xuất hiện ở đây...';
        document.getElementById('charCount').textContent = `${document.getElementById('wishText').value.length}/260`;
      }

      function copyTextSafe(text, successMsg) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
        } else {
          fallbackCopy(text, successMsg);
        }
      }

      function fallbackCopy(text, successMsg) {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          showToast(successMsg);
        } catch (e) {
          showToast('Không thể sao chép tự động.');
        }
      }

      function formatNow() {
        const d = new Date();
        const pad = n => String(n).padStart(2, '0');
        return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} • ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }

      // ===== Event Wiring =====
      document.getElementById('enterTreeBtn').addEventListener('click', () => {
        const welcome = document.getElementById('welcomeScreen');
        const main = document.getElementById('mainApp');
        welcome.classList.add('opacity-0', 'scale-95', 'pointer-events-none');
        setTimeout(() => {
          welcome.classList.add('hidden');
          main.classList.remove('hidden');
          requestAnimationFrame(() => main.classList.remove('opacity-0'));
        }, 380);
      });

      document.getElementById('backWelcomeBtn').addEventListener('click', () => {
        const welcome = document.getElementById('welcomeScreen');
        const main = document.getElementById('mainApp');
        main.classList.add('opacity-0');
        setTimeout(() => {
          main.classList.add('hidden');
          welcome.classList.remove('hidden', 'pointer-events-none');
          requestAnimationFrame(() => welcome.classList.remove('opacity-0', 'scale-95'));
        }, 280);
      });

     
      document.getElementById('treeBottomCreateBtn').addEventListener('click', openCreateModal);
      document.getElementById('closeCreateModal').addEventListener('click', closeCreateModal);
      document.getElementById('closeReadModal').addEventListener('click', closeReadModal);

      document.getElementById('randomWishBtn').addEventListener('click', () => {
        if (wishes.length === 0) {
          showToast('Chưa có lời chúc nào trên cây.');
          return;
        }
        const pick = wishes[Math.floor(Math.random() * wishes.length)];
        openReadModal(pick.id);
      });


      document.getElementById('readLikeBtn').addEventListener('click', () => {
        if (activeWishId) toggleLike(activeWishId);
      });

      document.getElementById('readShareBtn').addEventListener('click', () => {
        const wish = wishes.find(w => w.id === activeWishId);
        if (!wish) return;
        const from = wish.anonymous ? 'Ẩn danh' : wish.name;
        copyTextSafe(`"${wish.message}" — ${from} (Christmas Wish Tree 2026 🎄)`, 'Đã sao chép lời chúc!');
      });




      // Form controls
      document.getElementById('anonToggle').addEventListener('change', (e) => {
        const wrap = document.getElementById('senderNameWrap');
        wrap.classList.toggle('opacity-45', e.target.checked);
        document.getElementById('senderName').disabled = e.target.checked;
        updatePreviewCard();
      });

      document.getElementById('senderName').addEventListener('input', updatePreviewCard);
      document.getElementById('wishText').addEventListener('input', updatePreviewCard);

      document.querySelectorAll('.idea-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          document.getElementById('wishText').value = chip.getAttribute('data-text');
          updatePreviewCard();
        });
      });

      document.querySelectorAll('.theme-option').forEach(opt => {
        opt.addEventListener('click', () => {
          selectedTheme = opt.getAttribute('data-theme');
          document.querySelectorAll('.theme-option').forEach(o => {
            o.classList.remove('ring-2', 'ring-amber-300', 'ring-offset-2', 'ring-offset-[#081d16]');
          });
          opt.classList.add('ring-2', 'ring-amber-300', 'ring-offset-2', 'ring-offset-[#081d16]');
          updatePreviewCard();
        });
      });

      // Submit new wish
      document.getElementById('wishForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const err = document.getElementById('formError');
        const isAnon = document.getElementById('anonToggle').checked;
        const rawName = document.getElementById('senderName').value.trim();
        const message = document.getElementById('wishText').value.trim();

        if (!isAnon && !rawName) {
          err.textContent = 'Vui lòng nhập tên hoặc bật chế độ gửi ẩn danh nhé.';
          err.classList.remove('hidden');
          return;
        }
        if (message.length < 5) {
          err.textContent = 'Lời chúc hơi ngắn, bạn viết thêm vài chữ nữa nhé.';
          err.classList.remove('hidden');
          return;
        }
        err.classList.add('hidden');

        const newWish = {
          id: 'w_' + Date.now(),
          name: isAnon ? 'Ẩn danh' : rawName,
          anonymous: isAnon,
          message,
          theme: selectedTheme,
          likes: 0,
          createdAt: formatNow()
        };

        const submitBtn = e.target.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        const ok = await saveNewWish(newWish);
        if (submitBtn) submitBtn.disabled = false;
        if (!ok) return;
        closeCreateModal();

        // Reset form
        document.getElementById('wishForm').reset();
        document.getElementById('senderName').disabled = false;
        document.getElementById('senderNameWrap').classList.remove('opacity-45');
        selectedTheme = 'red';
        document.querySelectorAll('.theme-option').forEach(o => {
          o.classList.toggle('ring-2', o.getAttribute('data-theme') === 'red');
          o.classList.toggle('ring-amber-300', o.getAttribute('data-theme') === 'red');
          o.classList.toggle('ring-offset-2', o.getAttribute('data-theme') === 'red');
          o.classList.toggle('ring-offset-[#081d16]', o.getAttribute('data-theme') === 'red');
        });
        updatePreviewCard();

        // Celebratory sparkle & chime
        playChimeBurst();
        if (typeof confetti === 'function') {
          confetti({
            particleCount: 55,
            spread: 68,
            origin: { y: 0.45 },
            colors: ['#f5c75d', '#e03a44', '#fdf8ee', '#2b8460']
          });
        }
        showToast('Tấm thiệp của bạn đã được treo lên cây thông! 🎄');
        setTimeout(() => { latestCreatedId = null; }, 2600);
      });

      // Close modals on backdrop click or Escape
      ['readModal', 'createModal'].forEach(id => {
        document.getElementById(id).addEventListener('click', (e) => {
          if (e.target.id === id) {
            if (id === 'readModal') closeReadModal();
            if (id === 'createModal') closeCreateModal();
          }
        });
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          closeReadModal();
          closeCreateModal();
        }
      });

      // ===== Interactive Snow Globe on Page 1 =====
      const GLOBE_WISHES = [
        'Giáng Sinh này mong bạn luôn ngủ ngon, ăn ngon và lòng nhẹ tênh.',
        'Chúc những điều nhỏ bé bạn đang mong chờ sớm ghé thăm trong năm mới.',
        'Mong bạn luôn có đủ ấm áp để mỉm cười cả vào những ngày se lạnh nhất.',
        'Chúc bạn và gia đình một mùa lễ bình an, khỏe mạnh và thật nhiều tiếng cười.',
        'Cảm ơn vì bạn vẫn đang cố gắng mỗi ngày. Giáng Sinh vui vẻ nhé!',
        'Hy vọng năm 2027 sẽ dịu dàng và mang thật nhiều tin vui đến với bạn.',
        'Chúc trái tim bạn luôn giữ được sự bình yên giữa những ngày bận rộn.',
        'Tối nay ăn một món thật ngon, nghe một bài nhạc vui và nghỉ ngơi nhé!',
        'Mong những người bạn thương yêu đều luôn ở gần và khỏe mạnh bên bạn.',
        'Chúc mọi dự định sắp tới của bạn đều thuận lợi hơn cả mong đợi.',
        'Giáng Sinh an lành! Mong may mắn và những cuộc gặp dễ thương sẽ tìm đến bạn.',
        'Nếu năm qua có lúc hơi chênh vênh, chúc năm tới của bạn sẽ thật vững vàng.'
      ];
      let lastGlobeIdx = -1;
      let globeSwirl = 0;

      function initGlobeSnow() {
        const canvas = document.getElementById('globeSnowCanvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const size = 290;
        canvas.width = size;
        canvas.height = size;
        const flakes = Array.from({ length: 58 }, () => ({
          x: Math.random() * size,
          y: Math.random() * size,
          r: Math.random() * 2.6 + 1,
          vx: (Math.random() - 0.5) * 0.6,
          vy: Math.random() * 0.7 + 0.35,
          a: Math.random() * 0.55 + 0.35
        }));

        function loop() {
          ctx.clearRect(0, 0, size, size);
          if (globeSwirl > 0.02) globeSwirl *= 0.965;
          else globeSwirl = 0;

          for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            if (globeSwirl > 0) {
              const cx = f.x - size / 2;
              const cy = f.y - size / 2;
              f.x += (-cy * 0.024 + (Math.random() - 0.5) * 2.2) * globeSwirl;
              f.y += (cx * 0.024 - 1.2 + (Math.random() - 0.5) * 2.2) * globeSwirl;
            } else {
              f.x += f.vx + Math.sin(f.y * 0.04) * 0.25;
              f.y += f.vy;
            }

            if (f.y > size + 6) { f.y = -4; f.x = Math.random() * size; }
            if (f.y < -8) { f.y = size - 6; }
            if (f.x > size + 6) f.x = -4;
            if (f.x < -6) f.x = size + 4;

            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 252, 242, ${Math.min(1, f.a + globeSwirl * 0.25)})`;
            ctx.fill();
          }
          requestAnimationFrame(loop);
        }
        requestAnimationFrame(loop);
      }

      const snowGlobeBtn = document.getElementById('snowGlobeBtn');
      if (snowGlobeBtn) {
        snowGlobeBtn.addEventListener('click', () => {
          snowGlobeBtn.classList.remove('is-shaking');
          void snowGlobeBtn.offsetWidth;
          snowGlobeBtn.classList.add('is-shaking');
          globeSwirl = 2.6;

          playChimeBurst();
          if (typeof confetti === 'function') {
            const rect = snowGlobeBtn.getBoundingClientRect();
            const originX = (rect.left + rect.width / 2) / window.innerWidth;
            const originY = (rect.top + rect.height / 2) / window.innerHeight;
            confetti({
              particleCount: 42,
              spread: 85,
              startVelocity: 26,
              origin: { x: originX, y: originY },
              colors: ['#ffffff', '#fdf4dc', '#f5c75d', '#e58875']
            });
          }

          let idx = Math.floor(Math.random() * GLOBE_WISHES.length);
          if (idx === lastGlobeIdx) idx = (idx + 1) % GLOBE_WISHES.length;
          lastGlobeIdx = idx;

          const card = document.getElementById('globeWishCard');
          const text = document.getElementById('globeWishText');
          const hint = document.getElementById('globeHint');
          text.textContent = `“${GLOBE_WISHES[idx]}”`;
          card.classList.add('hidden');
          void card.offsetWidth;
          card.classList.remove('hidden');
          if (hint) hint.textContent = 'Lắc tiếp để nhận lời chúc khác';
        });
      }

      // ===== Init =====
      initStars();
      initSnow();
      initGlobeSnow();
      renderAll();
      initFirestoreRealtime();
      updateMusicUI();
      tryAutoPlayMusic();
      if (window.lucide) lucide.createIcons();
    })();
