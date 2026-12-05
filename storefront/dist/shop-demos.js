const demoDialog = document.querySelector('.demo-dialog');
const demoStage = demoDialog.querySelector('.demo-stage');
const demoCredit = demoDialog.querySelector('.demo-links span');
const demoSource = demoDialog.querySelector('.demo-links a');

function clearDemoPlayer() {
  const video = demoStage.querySelector('video');
  if (video) {
    video.pause();
    video.removeAttribute('src');
    video.load();
  }
  demoStage.replaceChildren();
}

document.addEventListener('click', event => {
  const trigger = event.target.closest('a[data-demo]');
  if (!trigger || !demoDialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const game = libraryGames.get(trigger.dataset.demo);
  const media = game.demo;
  if (media.type === 'web') return;
  event.preventDefault();
  clearDemoPlayer();
  demoDialog.querySelector('h2').textContent = game.title;
  demoCredit.textContent = 'Demo · ' + game.title;
  demoSource.href = media.url;
  demoSource.textContent = media.type === 'youtube' ? 'Xem trên YouTube ↗' :
    media.url.startsWith('assets/') ? 'Mở video riêng ↗' : 'Xem bản gốc ↗';
  demoDialog.showModal();
  if (media.type === 'youtube') {
    const player = document.createElement('iframe');
    player.title = game.title;
    player.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
    player.allowFullscreen = true;
    player.referrerPolicy = 'strict-origin-when-cross-origin';
    player.src = media.src + '?autoplay=1&playsinline=1&rel=0';
    demoStage.append(player);
  } else {
    const video = document.createElement('video');
    video.controls = video.playsInline = true;
    video.setAttribute('aria-label', game.title);
    video.src = media.src;
    video.poster = game.art;
    video.addEventListener('error', () => {
      if (demoStage.contains(video)) demoCredit.textContent = 'Video chưa tải được. Hãy mở bản gốc.';
    }, {once:true});
    demoStage.append(video);
    video.play().catch(() => {});
  }
});
demoDialog.addEventListener('click', event => {
  if (event.target === demoDialog) demoDialog.close();
});
demoDialog.addEventListener('close', clearDemoPlayer);
