document.addEventListener('DOMContentLoaded', () => {
    // モバイルメニューの開閉
    const menuToggle = document.querySelector('#mobile-menu');
    const navMenu = document.querySelector('.nav-menu');
    const navLinks = document.querySelectorAll('.nav-menu a');

    if (menuToggle && navMenu) {
        function setMenuOpen(open) {
            menuToggle.setAttribute('aria-expanded', String(open));
            menuToggle.classList.toggle('is-active', open);
            navMenu.classList.toggle('active', open);
        }

        menuToggle.addEventListener('click', () => {
            setMenuOpen(!navMenu.classList.contains('active'));
        });

        navLinks.forEach(link => {
            link.addEventListener('click', () => setMenuOpen(false));
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && navMenu.classList.contains('active')) {
                setMenuOpen(false);
                menuToggle.focus();
            }
        });

        window.matchMedia('(max-width: 900px)').addEventListener('change', () => setMenuOpen(false));
    }

    // テーマ切り替え
    const themeToggle = document.querySelector('#theme-toggle');
    const root = document.documentElement;

    try {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) root.setAttribute('data-theme', savedTheme);
    } catch {
        // サイトデータの保存が無効な場合は端末の配色を使う
    }

    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const currentTheme = root.getAttribute('data-theme');
            const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

            let newTheme;
            if (currentTheme === 'dark') {
                newTheme = 'light';
            } else if (currentTheme === 'light') {
                newTheme = 'dark';
            } else {
                newTheme = systemPrefersDark ? 'light' : 'dark';
            }

            root.setAttribute('data-theme', newTheme);
            try {
                localStorage.setItem('theme', newTheme);
            } catch {
                // このページを開いている間だけ適用する
            }
        });
    }

    // 作品ギャラリーの画像拡大表示
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const thumbnails = document.querySelectorAll('.work-thumbnail');

    if (lightbox && lightboxImg && thumbnails.length > 0) {
        thumbnails.forEach(thumb => {
            thumb.addEventListener('click', () => {
                lightboxImg.src = thumb.src;
                lightboxImg.alt = thumb.alt;
                lightbox.classList.add('active');
                document.body.style.overflow = 'hidden';
            });
        });

        lightbox.addEventListener('click', () => {
            lightbox.classList.remove('active');
            document.body.style.overflow = '';
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && lightbox.classList.contains('active')) {
                lightbox.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    // アバターアニメーション（VRChat ページのみ）
    const avatarContainer = document.querySelector('#avatar-container');
    const avatarBase = document.querySelector('#avatar-base');
    const avatarMotion1 = document.querySelector('#avatar-motion-1');
    const avatarMotion2 = document.querySelector('#avatar-motion-2');

    if (avatarContainer && avatarBase && avatarMotion1 && avatarMotion2) {
        const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent) ||
            /iPad|iPhone|iPod/.test(navigator.userAgent);
        const videoDir = isSafari ? './assets/hevc_alpha' : './assets/webm';
        const videoExt = isSafari ? '.mov' : '.webm';

        const randomMotions = [
            `${videoDir}/motion_1${videoExt}`,
            `${videoDir}/motion_2${videoExt}`,
            `${videoDir}/motion_3${videoExt}`,
            `${videoDir}/motion_4${videoExt}`,
            `${videoDir}/motion_5${videoExt}`
        ];

        const actionMotions = [
            `${videoDir}/action_1${videoExt}`,
            `${videoDir}/action_2${videoExt}`,
            `${videoDir}/action_3${videoExt}`,
            `${videoDir}/action_4${videoExt}`,
            `${videoDir}/action_5${videoExt}`
        ];

        let isPlayingMotion = false;
        let randomTimer = null;
        let currentMotionVideo = null;
        const videoCache = new Map();
        let avatarInView = false;

        avatarBase.loop = true;

        async function fetchVideo(src) {
            if (videoCache.has(src)) {
                return videoCache.get(src);
            }
            const response = await fetch(src);
            const blob = await response.blob();
            const blobUrl = URL.createObjectURL(blob);
            videoCache.set(src, blobUrl);
            return blobUrl;
        }

        async function playMotion(src, returnToIdle = true, forcePlay = false) {
            if (isPlayingMotion && !forcePlay) return;

            isPlayingMotion = true;

            if (randomTimer) {
                clearTimeout(randomTimer);
                randomTimer = null;
            }

            const nextMotionVideo = (currentMotionVideo === avatarMotion1) ? avatarMotion2 : avatarMotion1;
            const prevMotionVideo = currentMotionVideo;

            try {
                const blobUrl = await fetchVideo(src);

                nextMotionVideo.src = blobUrl;

                nextMotionVideo.oncanplaythrough = () => {
                    nextMotionVideo.oncanplaythrough = null;

                    avatarBase.style.opacity = '0';

                    nextMotionVideo.classList.add('active');
                    nextMotionVideo.play();

                    if (prevMotionVideo) {
                        prevMotionVideo.classList.remove('active');
                        setTimeout(() => {
                            prevMotionVideo.pause();
                            prevMotionVideo.currentTime = 0;
                        }, 300);
                    }

                    currentMotionVideo = nextMotionVideo;
                };

                nextMotionVideo.onended = () => {
                    nextMotionVideo.classList.remove('active');
                    avatarBase.style.opacity = '1';
                    isPlayingMotion = false;
                    currentMotionVideo = null;
                    if (returnToIdle) {
                        scheduleRandomMotion();
                    }
                };
            } catch (err) {
                console.error('動画読み込みエラー:', err);
                isPlayingMotion = false;
                scheduleRandomMotion();
            }
        }

        function scheduleRandomMotion() {
            if (!avatarInView || document.hidden || isPlayingMotion || randomTimer) return;
            const delay = 5000 + Math.random() * 10000;
            randomTimer = setTimeout(() => {
                randomTimer = null;
                const randomSrc = randomMotions[Math.floor(Math.random() * randomMotions.length)];
                playMotion(randomSrc);
            }, delay);
        }

        // ワールド紹介を見ている間は画面外のアバター動画を読み込まない
        function updateAvatarPlayback() {
            if (avatarInView && !document.hidden) {
                if (!avatarBase.src) avatarBase.src = `${videoDir}/idle${videoExt}`;
                avatarBase.play().catch(() => { });
                scheduleRandomMotion();
            } else {
                clearTimeout(randomTimer);
                randomTimer = null;
                avatarBase.pause();
            }
        }

        const avatarObserver = new IntersectionObserver(([entry]) => {
            avatarInView = entry.isIntersecting;
            updateAvatarPlayback();
        });
        avatarObserver.observe(avatarContainer);
        document.addEventListener('visibilitychange', updateAvatarPlayback);

        avatarContainer.addEventListener('click', () => {
            const randomAction = actionMotions[Math.floor(Math.random() * actionMotions.length)];
            playMotion(randomAction, true, true);
        });
    }

    // ヘッダーのスクロール表示/非表示（モバイル用）
    const header = document.querySelector('.site-header');
    let lastScrollY = window.scrollY;
    let ticking = false;

    function updateHeader() {
        const currentScrollY = window.scrollY;
        const isMobile = window.innerWidth <= 900;

        if (isMobile && currentScrollY > 100 && !navMenu?.classList.contains('active')) {
            if (currentScrollY > lastScrollY) {
                header.classList.add('header-hidden');
            } else {
                header.classList.remove('header-hidden');
            }
        } else {
            header.classList.remove('header-hidden');
        }

        lastScrollY = currentScrollY;
        ticking = false;
    }

    if (header) {
        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(updateHeader);
                ticking = true;
            }
        });
    }
});
