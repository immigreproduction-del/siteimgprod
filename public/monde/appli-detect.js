// Chargé tout de suite (sans defer) : dans l'appli Windows (Electron, « kafmonde/x.y.z » dans son agent), ou avec
// ?appli pour le banc, la page prend l'interface de l'appli (appli.css, appli.js) avant de se dessiner.
if ((/Electron\//.test(navigator.userAgent) && /kafmonde\//i.test(navigator.userAgent)) || /[?&]appli(=|&|$)/.test(location.search)) document.documentElement.classList.add("kafapp");
