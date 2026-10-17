// Applique le thème AVANT le premier affichage (évite un flash blanc/noir). Fichier externe car la
// CSP du site interdit les scripts en ligne. Défaut : blanc ; le choix « sombre » vient de Paramètres.
(function () {
  var theme = 'light';
  try {
    var stored = localStorage.getItem('assistflow_theme');
    if (stored === 'dark' || stored === 'light') theme = stored;
  } catch (e) {
    // stockage indisponible (navigation privée...) : on garde le blanc
  }
  document.documentElement.setAttribute('data-theme', theme);
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0A0A0A' : '#FFFFFF');
})();
