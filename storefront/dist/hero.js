(() => {
  const hero = document.querySelector('.rg-hero');
  if (!hero) return;

  const backdrop = document.querySelector('.rg-backdrop');
  const nav = document.querySelector('.site-nav');
  const track = hero.querySelector('.rg-hero-track');
  const controls = hero.querySelector('.rg-slide-controls');
  const slides = [...hero.querySelectorAll('.rg-slide')];
  const dots = [...hero.querySelectorAll('.rg-slide-dots button')];
  const toggle = hero.querySelector('.rg-slide-toggle');
  let index = -1;
  let visible = false;
  let onScreen = false;
  let scrollFrame = 0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const smallScreen = matchMedia('(max-width: 500px)');
  let paused = reducedMotion.matches;

  function setSlide(next) {
    const target = (next + slides.length) % slides.length;
    if (target === index) dots[target].querySelector('i').replaceWith(document.createElement('i'));
    index = target;
    slides.forEach((slide, i) => {
      const active = i === index;
      slide.inert = !active;
      slide.classList.toggle('is-current', active);
      slide.setAttribute('aria-hidden', String(!active));
      dots[i].setAttribute('aria-current', String(active));
    });
    const {top, bottom} = slides[index].dataset;
    nav.style.setProperty('--hero-top', top);
    backdrop.style.backgroundColor = bottom;
  }

  hero.addEventListener('animationend', event => {
    if (event.animationName === 'hero-progress' && dots[index].contains(event.target)) setSlide(index + 1);
  });

  function syncPlayback() {
    toggle.classList.toggle('is-paused', paused);
    toggle.setAttribute('aria-label', paused ? 'Tiếp tục trình chiếu' : 'Tạm dừng trình chiếu');
    hero.classList.toggle('is-advancing', !paused && visible && !document.hidden);
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    syncPlayback();
  });
  dots.forEach((dot, number) => dot.addEventListener('click', () => setSlide(number)));
  hero.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    setSlide(index + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  let down;
  hero.addEventListener('pointerdown', event => {
    if (event.target.closest('a,button') || event.button !== 0) return;
    down = {x:event.clientX, y:event.clientY};
    hero.setPointerCapture(event.pointerId);
  });
  hero.addEventListener('pointerup', event => {
    if (!down) return;
    const delta = event.clientX - down.x;
    if (Math.abs(delta) > 45 && Math.abs(delta) > Math.abs(event.clientY - down.y)) {
      setSlide(index + (delta < 0 ? 1 : -1));
    }
    down = null;
  });
  hero.addEventListener('pointercancel', () => { down = null; });

  function updateScrollFade() {
    scrollFrame = 0;
    const viewportHeight = window.innerHeight;
    const {bottom, height} = hero.getBoundingClientRect();
    const contentFadeHeight = viewportHeight * (smallScreen.matches ? .45 : .75);
    const backdropStart = height - viewportHeight * .1;
    const backdropEnd = viewportHeight * .25;
    const backdropFadeHeight = Math.max(1, backdropStart - backdropEnd);
    const opacity = reducedMotion.matches ? 1 : clampOpacity(bottom / contentFadeHeight);
    track.style.opacity = controls.style.opacity = opacity;
    backdrop.style.opacity = clampOpacity((bottom - backdropEnd) / backdropFadeHeight);
  }

  function clampOpacity(value) {
    return Math.min(1, Math.max(0, value));
  }
  window.addEventListener('scroll', () => {
    if (onScreen && !scrollFrame) scrollFrame = requestAnimationFrame(updateScrollFade);
  }, {passive:true});
  window.addEventListener('resize', updateScrollFade);
  document.addEventListener('visibilitychange', syncPlayback);
  const viewObserver = new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    visible = entry.intersectionRatio >= .33;
    updateScrollFade();
    syncPlayback();
  }, {threshold:[0, .33]});
  viewObserver.observe(hero);
  setSlide(0);
  updateScrollFade();
  syncPlayback();
})();
