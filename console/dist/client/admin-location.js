if (location.pathname !== '/') history.replaceState(null, '', '/?admin' + location.hash);
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
