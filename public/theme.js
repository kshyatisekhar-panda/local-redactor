// Runs before the page paints, so a saved light or dark choice never flashes the other theme.
try {
  var t = localStorage.getItem('local-redactor:theme');
  if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t;
} catch (e) {}
