(() => {
  const picker = document.getElementById('site-language');
  const root = document.documentElement;
  const original = new WeakMap();
  const attributes = ['aria-label', 'placeholder', 'alt', 'title', 'content'];
  const options = {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:attributes};
  let language = 'vi';
  try { language = localStorage.getItem('site-language') === 'en' ? 'en' : 'vi'; } catch {}

  function localize(node, key, current) {
    const saved = original.get(node)?.get(key);
    const source = saved && current === saved.translated ? saved.source : current;
    const translated = language === 'en' ? englishCopy(source) : source;
    if (current !== translated) {
      if (!original.has(node)) original.set(node, new Map());
      original.get(node).set(key, {source, translated});
      if (key === 'text') node.data = translated;
      else node.setAttribute(key, translated);
    }
  }

  function localizeTree(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      if (node.data.trim() && !node.parentElement?.closest('script,style,svg,[translate="no"]')) localize(node, 'text', node.data);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches('script,style,svg,[translate="no"]')) return;
    for (const key of attributes) {
      if (node.hasAttribute(key) && (key !== 'content' || node.matches('meta[name="description"]'))) {
        localize(node, key, node.getAttribute(key));
      }
    }
    for (let child = node.firstChild; child; child = child.nextSibling) localizeTree(child);
  }

  const observer = new MutationObserver(records => {
    observer.disconnect();
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach(localizeTree);
      else if (record.type === 'characterData') localizeTree(record.target);
      else {
        const value = record.target.getAttribute(record.attributeName);
        if (value !== null) localize(record.target, record.attributeName, value);
      }
    }
    observer.observe(root, options);
  });

  function apply() {
    observer.disconnect();
    root.lang = language;
    picker.value = language;
    localizeTree(root);
    if (language === 'en') observer.observe(root, options);
  }
  picker.addEventListener('change', () => {
    language = picker.value;
    try { localStorage.setItem('site-language', language); } catch {}
    apply();
  });
  if (language === 'en') apply();
  else picker.value = language;
})();
