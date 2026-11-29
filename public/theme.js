/* 皮肤切换：赛博蓝 / 黑金 / 玄幻紫 */
(function () {
  const KEY = 'dfc_theme';
  const META = { cyber: '#030712', gold: '#090806', xuanhuan: '#090412' };
  const dots = document.querySelectorAll('[data-theme-btn]');

  function apply(name) {
    if (!META[name]) name = 'cyber';
    document.body.setAttribute('data-theme', name);
    dots.forEach((d) => d.classList.toggle('on', d.dataset.themeBtn === name));
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', META[name]);
    try { localStorage.setItem(KEY, name); } catch {}
  }

  dots.forEach((d) => { d.onclick = () => apply(d.dataset.themeBtn); });

  let saved = 'cyber';
  try { saved = localStorage.getItem(KEY) || 'cyber'; } catch {}
  apply(saved);
})();
