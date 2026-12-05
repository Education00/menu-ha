(() => {
  const region = document.getElementById("lower");
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function addDeckNavigation(cards) {
    const items = [...cards.children];
    const pagination = document.createElement('div');
    pagination.className = 'lc-deck-dots';
    pagination.setAttribute('role', 'group');
    pagination.setAttribute('aria-label', 'Chọn ảnh trong game');
    const dots = items.map((item, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', 'Hiện ảnh ' + (index + 1));
      button.addEventListener('click', () => {
        cards.scrollBy({
          left: item.getBoundingClientRect().left - cards.getBoundingClientRect().left,
          behavior: reduced ? 'instant' : 'smooth',
        });
      });
      return button;
    });
    function updateDots() {
      const left = cards.getBoundingClientRect().left;
      const distances = items.map(item => Math.abs(item.getBoundingClientRect().left - left));
      const current = distances.indexOf(Math.min(...distances));
      dots.forEach((button, index) => button.setAttribute('aria-current', String(index === current)));
    }
    cards.addEventListener('scroll', updateDots, {passive:true});
    pagination.append(...dots);
    cards.after(pagination);
    updateDots();
  }

  const mobileClip = matchMedia('(max-width:767px)');

  function setupClip(stage, onVisible) {
    const video = stage.querySelector('video');
    const toggle = stage.querySelector('.lc-clip-toggle');
    let near = false;
    let visible = false;
    let enabled = !reduced;
    let source = '';
    let localUrl = '';
    let request;
    let blocked = false;
    let streamFailed = false;
    video.muted = video.defaultMuted = video.playsInline = true;

    // Retry on a trusted gesture only while an on-screen clip needs permission.
    function setBlocked(value) {
      if (value === blocked) return;
      blocked = value;
      if (blocked && visible && enabled) {
        document.addEventListener('touchend', retryOnGesture, {passive:true});
        document.addEventListener('click', retryOnGesture);
      } else {
        document.removeEventListener('touchend', retryOnGesture);
        document.removeEventListener('click', retryOnGesture);
      }
    }

    function showPlaying(playing) {
      video.classList.toggle('lc-playing', playing);
      toggle.toggleAttribute('data-playing', playing);
      toggle.classList.toggle('lc-needs-tap', blocked && !playing);
      toggle.setAttribute('aria-label', playing ? 'Dừng video nền' : 'Phát video nền');
    }

    function syncPlayback() {
      const active = visible && !document.hidden && enabled;
      video.autoplay = active && !blocked;
      if (!active) {
        if (!video.paused) video.pause();
        return;
      }
      if (!video.hasAttribute('src') || blocked || !video.paused) return;
      const current = video.src;
      video.play().catch(error => {
        if (current !== video.src || error.name === 'AbortError' || !visible || !enabled) return;
        setBlocked(true);
        video.autoplay = false;
        showPlaying(false);
      });
    }

    async function prepare(priority = 'auto', ahead = false) {
      if (!enabled) return;
      const mp4 = mobileClip.matches ? video.dataset.square : video.dataset.wide;
      const playlist = mobileClip.matches && !streamFailed && video.canPlayType('application/vnd.apple.mpegurl')
        ? video.dataset.mobileStream : null;
      if (ahead && source && (source === mp4 || source === playlist)) return;
      // Keep a prefetched clip ready in memory. A fast swipe can start the native stream immediately.
      const keepBuffer = source === mp4 && (localUrl || !visible);
      const path = playlist && !ahead && !keepBuffer ? playlist : mp4;
      if (source === path) return;
      if (request) request.abort();
      if (localUrl) URL.revokeObjectURL(localUrl);
      source = path;
      localUrl = '';
      setBlocked(false);
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      showPlaying(false);
      if (path === playlist) {
        video.src = path;
        video.load();
        syncPlayback();
        return;
      }
      const controller = new AbortController();
      request = controller;
      try {
        // A local blob also supports seeking on hosts that return whole files for range requests.
        const response = await fetch(path, {signal:controller.signal, priority});
        if (!response.ok) throw new Error('Video request failed');
        const data = await response.blob();
        if (controller.signal.aborted) return;
        localUrl = URL.createObjectURL(data.type === 'video/mp4' ? data : data.slice(0, data.size, 'video/mp4'));
        video.src = localUrl;
      } catch {
        if (controller.signal.aborted) return;
        video.src = path;
      }
      syncPlayback();
    }

    video.addEventListener('playing', () => {
      setBlocked(false);
      showPlaying(true);
    });
    video.addEventListener('pause', () => showPlaying(false));
    video.addEventListener('error', () => {
      if (!video.hasAttribute('src')) return;
      if (source === video.dataset.mobileStream) {
        streamFailed = true;
        source = '';
        prepare();
        return;
      }
      if (localUrl && video.src === localUrl) {
        URL.revokeObjectURL(localUrl);
        localUrl = '';
        video.src = source;
        setBlocked(false);
        syncPlayback();
        return;
      }
      setBlocked(true);
      showPlaying(false);
      toggle.setAttribute('aria-label', 'Thử phát lại video');
    });
    toggle.addEventListener('click', () => {
      if (!video.paused && !video.error) {
        enabled = false;
        video.pause();
        video.currentTime = 0;
        showPlaying(false);
        return;
      }
      enabled = true;
      visible = true;
      setBlocked(false);
      if (video.error) { source = ''; streamFailed = false; }
      if (!source) prepare();
      else syncPlayback();
    });
    const preload = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      if (near && enabled) prepare();
    }, {rootMargin:'600px 0px'});
    const playback = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || !visible) setBlocked(false);
      visible = entry.isIntersecting;
      if (visible && enabled) prepare();
      syncPlayback();
      if (visible && enabled) onVisible();
    });
    preload.observe(stage);
    playback.observe(stage);
    mobileClip.addEventListener('change', () => {
      if (near || source) prepare();
    });
    document.addEventListener('visibilitychange', syncPlayback);
    function retryOnGesture(event) {
      if (!event.isTrusted || !visible || !enabled || !blocked || event.target.closest?.('.lc-clip-toggle')) return;
      setBlocked(false);
      syncPlayback();
    }
    function release() {
      if (visible || !source) return;
      request?.abort();
      request = null;
      video.autoplay = false;
      if (video.hasAttribute('src')) {
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
      if (localUrl) URL.revokeObjectURL(localUrl);
      source = localUrl = '';
      setBlocked(false);
      showPlaying(false);
    }
    return {warm:(ahead = false) => prepare('low', ahead), release};
  }

  function setupExternalStage(stage, onVisible) {
    const game = gameSections.get(stage.parentElement.id);
    const footage = stage.querySelector('.lc-feature-footage');
    const button = stage.querySelector('.lc-clip-toggle');
    let enabled = !reduced;
    let visible = false;
    let frame = null;
    function stop() {
      if (!frame) return;
      frame.remove();
      frame = null;
      button?.removeAttribute('data-playing');
      button?.setAttribute('aria-label', 'Phát video nền');
    }
    function sync() {
      if (game.demo.type !== 'youtube' || !enabled || !visible || document.hidden) {
        stop();
        return;
      }
      if (frame) return;
      frame = document.createElement('iframe');
      frame.className = 'feature-trailer';
      frame.title = game.title;
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden','true');
      frame.allow = 'autoplay; encrypted-media';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      const src = new URL(game.demo.src);
      src.search = new URLSearchParams({autoplay:1,mute:1,playsinline:1,controls:0,loop:1,playlist:src.pathname.split('/').pop()});
      frame.src = src;
      footage.append(frame);
      button.setAttribute('data-playing','');
      button.setAttribute('aria-label','Dừng video nền');
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
      if (visible) onVisible();
    }, {threshold:.25});
    observer.observe(stage);
    button?.addEventListener('click', () => {
      enabled = !frame;
      sync();
    });
    document.addEventListener('visibilitychange', sync);
    return {
      warm() { footage.querySelector('img').loading = 'eager'; },
      release() { if (!visible) stop(); }
    };
  }

  function setupClipScroll(stages) {
    if (reduced) return;
    const clips = stages.map(stage => ({
      stage,
      info:stage.parentElement.querySelector('.lc-feature-info'),
      media:stage.querySelector('.lc-feature-media'),
      toggle:stage.querySelector('.lc-clip-toggle,.web-play')
    }));
    const finePointer = matchMedia('(hover:hover) and (pointer:fine)');
    const clamp = value => Math.min(1, Math.max(0, value));
    let frame = 0;
    const nearby = new Set();
    const byStage = new Map(clips.map(clip => [clip.stage, clip]));
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const clip = byStage.get(entry.target);
        if (entry.isIntersecting) nearby.add(clip);
        else nearby.delete(clip);
      });
      schedule();
    }, {rootMargin:'100% 0px'});
    stages.forEach(stage => observer.observe(stage));
    function draw() {
      frame = 0;
      const active = [...nearby];
      const positions = active.map(({stage, info}) => {
        const top = stage.getBoundingClientRect().top;
        const distance = Math.max(1, info.getBoundingClientRect().top - top);
        return [clamp(-top / distance), clamp(-top / Math.max(1, window.innerHeight))];
      });
      active.forEach((clip, i) => {
        const [progress, zoom] = positions[i];
        if (progress === clip.progress && zoom === clip.zoom) return;
        clip.progress = progress;
        clip.zoom = zoom;
        const style = clip.media.style;
        style.setProperty('--clip-scale', 1 + .1 * zoom);
        if (finePointer.matches) {
          style.setProperty('--clip-clear', -100 * progress + '%');
          style.setProperty('--clip-mid', 70 - 170 * progress + '%');
          style.setProperty('--clip-black', 100 - 80 * progress + '%');
          style.setProperty('--clip-blur', 50 * clamp(2 * progress - 1) + 'px');
          clip.media.classList.toggle('is-blurring', progress > .5);
        } else {
          style.setProperty('--clip-fade', 1 - progress);
        }
        style.setProperty('--clip-control-opacity', 1 - clamp((progress - .7) / .1));
        clip.toggle.inert = progress >= .8;
      });
    }
    function schedule() {
      if (nearby.size && !frame) frame = requestAnimationFrame(draw);
    }
    window.addEventListener('scroll', schedule, {passive:true});
    window.addEventListener('resize', schedule);
    window.addEventListener('load', schedule);
    draw();
  }

  function libraryControls() {
    const library = region.querySelector('.lc-library');
    const toggle = library.querySelector('button');
    const visibility = new IntersectionObserver(([entry]) => {
      library.classList.toggle('reel-in-view', entry.isIntersecting);
    });
    visibility.observe(library);
    function setPaused(value) {
      library.classList.toggle('lc-paused', value);
      toggle.textContent = value ? '▶' : 'Ⅱ';
      toggle.setAttribute('aria-label', value ? 'Tiếp tục chuyển động' : 'Tạm dừng chuyển động');
    }
    setPaused(reduced);
    toggle.addEventListener('click', () => setPaused(!library.classList.contains('lc-paused')));
  }
  region.querySelectorAll('.lc-cards').forEach(addDeckNavigation);
  const stages = [...region.querySelectorAll('.lc-feature-stage')];
  const players = [];
  stages.forEach((stage, index) => {
    const setup = stage.querySelector('video') ? setupClip : setupExternalStage;
    players.push(setup(stage, () => {
      players[index + 1]?.warm(true);
      players.forEach((player, i) => {
        if (Math.abs(i - index) > 1) player.release();
      });
    }));
  });
  const initialIndex = stages.findIndex(stage => stage.closest('.lc-feature').id === location.hash.slice(1));
  if (initialIndex >= 0) players[initialIndex].warm();
  else if (!location.hash || location.hash === '#main') players[0]?.warm();
  setupClipScroll(stages);
  libraryControls();
})();
