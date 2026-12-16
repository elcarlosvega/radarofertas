/* Radar Ofertas MX - indice y paginas de categoria. Lo publica categorias.py
   junto con las paginas; no se edita en assets/. Mismos parametros de URL que
   la portada: ?q= &tienda= &orden= */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var B = window.RadarBusqueda;
  function tokens(t) { return B ? B.tokeniza(t) : String(t).toLowerCase().split(/\s+/); }
  function coincide(tk, q) { return B ? B.coincide(tk, q) : tk.join(' ').indexOf(q.toLowerCase()) >= 0; }

  /* ---- indice: filtra las categorias ya escritas en la pagina ---- */
  var hub = $('hubq');
  if (hub) {
    var cats = [].map.call(document.querySelectorAll('.fam .card'), function (a) {
      return { a: a, tk: tokens(a.getAttribute('data-b') || a.textContent) };
    });
    var filtraHub = function () {
      var q = hub.value.trim(), n = 0;
      cats.forEach(function (c) { var ok = !q || coincide(c.tk, q); c.a.hidden = !ok; if (ok) n++; });
      [].forEach.call(document.querySelectorAll('.fam'), function (f) { f.hidden = !f.querySelector('.card:not([hidden])'); });
      $('hubsaltos').hidden = !!q;
      $('hubn').textContent = q ? (n + (n === 1 ? ' categoría' : ' categorías') + ' para “' + q + '”') : '';
      $('hubvac').hidden = !!n;
      $('hubprod').href = '/?q=' + encodeURIComponent(q);
    };
    hub.addEventListener('input', filtraHub);
    if (hub.value) filtraHub();      // el navegador repone el texto al volver atras
    return;
  }

  /* ---- categoria: la lista completa baja solo cuando hace falta ---- */
  var grid = $('catgrid'); if (!grid) return;
  var PASO = Number(grid.getAttribute('data-paso')), TOTAL = Number(grid.getAttribute('data-total'));
  var q = '', tienda = '', orden = 'score', ver = PASO, lista = null, pide = null, turno = 0;
  var inicial = grid.innerHTML, conteo = $('catn').textContent, ORDENES = ['score', 'pct', 'amount', 'price'];
  var botones = [].slice.call(document.querySelectorAll('#cattiendas button'));
  var money = function (v) { v = Number(v || 0); var d = Number.isInteger(v) ? 0 : 2;
    return '$' + v.toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  function datos() {
    if (lista) return Promise.resolve(lista);
    if (!pide) pide = fetch(grid.getAttribute('data-src')).then(function (r) {
      if (!r.ok) throw new Error(r.status); return r.json();
    }).then(function (j) {
      lista = j.ofertas.map(function (o) { o.tk = tokens([o.n, o.b, (j.tiendas[o.s] || {}).n].join(' ')); o.t = j.tiendas[o.s] || {}; return o; });
      return lista;
    }).catch(function (e) { pide = null; throw e; });
    return pide;
  }
  /* mismo marcado que micrositios._card_x() */
  function tarjeta(o) {
    return '<a class="card xcard" href="' + esc(o.u) + '"><span class="bpct">-' + o.p + '%</span>' +
      '<div class="imgb">' + (/^https:\/\//.test(o.i) ? '<img loading="lazy" width="200" height="200" src="' + esc(o.i) + '" alt="">' : '') + '</div>' +
      '<div class="cb"><span class="xst" style="--a:' + esc(o.t.c) + '">' + esc(o.t.n) + '</span>' +
      '<div class="nm">' + esc(o.n) + '</div><div class="pr"><span class="pn2">' + money(o.a) + '</span>' +
      '<span class="po2">' + money(o.o) + '</span></div><div class="sv2">Ahorras ' + money(o.d) + '</div></div></a>';
  }
  function aviso(texto, boton, alPulsar) {
    grid.innerHTML = '<div class="cvac"></div>';
    var c = grid.firstChild, b = document.createElement('button');
    c.textContent = texto; b.type = 'button'; b.textContent = boton; b.addEventListener('click', alPulsar); c.appendChild(b);
    $('catmas').hidden = true;
  }
  function limpia() { q = ''; tienda = ''; orden = 'score'; ver = PASO; $('catq').value = ''; $('catorden').value = 'score'; cambia(); }
  function aUrl() {
    var p = new URLSearchParams(location.search);
    [['q', q], ['tienda', tienda], ['orden', orden === 'score' ? '' : orden]].forEach(function (x) { if (x[1]) p.set(x[0], x[1]); else p.delete(x[0]); });
    var s = p.toString();
    try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) {}
  }
  function pinta() {
    var mio = ++turno;
    botones.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-t') === tienda ? 'true' : 'false'); });
    if (!q && !tienda && orden === 'score' && ver === PASO) {      // la vista que ya venia en la pagina
      grid.innerHTML = inicial; $('catn').textContent = conteo; $('catmas').hidden = TOTAL <= PASO; return Promise.resolve();
    }
    if (!lista) $('catn').textContent = 'Cargando las ' + TOTAL.toLocaleString('es-MX') + ' ofertas…';
    return datos().then(function (l) {
      if (mio !== turno) return;
      var v = l.filter(function (o) { return (!tienda || o.s === tienda) && (!q || coincide(o.tk, q)); });
      if (orden !== 'score') v.sort({ pct: function (a, b) { return b.p - a.p; }, amount: function (a, b) { return b.d - a.d; },
        price: function (a, b) { return a.a - b.a; } }[orden]);
      var n = Math.min(ver, v.length), donde = (q ? ' para “' + q + '”' : '') + (tienda ? ' en ' + l.filter(function (o) { return o.s === tienda; })[0].t.n : '');
      $('catn').textContent = v.length ? ('Mostrando ' + n.toLocaleString('es-MX') + ' de ' + v.length.toLocaleString('es-MX') + (v.length === 1 ? ' oferta' : ' ofertas') + donde) : ('Sin resultados' + donde);
      if (!v.length) { aviso('Ninguna oferta de esta categoría coincide.', 'Quitar filtros', limpia); return; }
      grid.innerHTML = v.slice(0, n).map(tarjeta).join('');
      $('catmas').hidden = n >= v.length;
    }).catch(function () {
      if (mio !== turno) return;
      $('catn').textContent = 'No se pudo cargar la lista completa.';
      aviso('No se pudo cargar la lista completa. Revisa tu conexión.', 'Reintentar', pinta);
    });
  }
  function cambia() { aUrl(); return pinta(); }
  var espera = 0;
  $('catq').addEventListener('input', function (e) { clearTimeout(espera);
    espera = setTimeout(function () { q = e.target.value.trim(); ver = PASO; cambia(); }, 180); });
  $('catorden').addEventListener('change', function (e) { orden = e.target.value; ver = PASO; cambia(); });
  botones.forEach(function (b) { b.addEventListener('click', function () { tienda = b.getAttribute('data-t'); ver = PASO; cambia(); }); });
  $('catmas').addEventListener('click', function () {
    var antes = grid.children.length; ver += PASO;
    pinta().then(function () { var s = grid.children[antes]; if (s && s.focus) s.focus({ preventScroll: true }); });
  });
  var p = new URLSearchParams(location.search), t0 = p.get('tienda') || '';
  q = (p.get('q') || '').trim(); orden = ORDENES.indexOf(p.get('orden')) >= 0 ? p.get('orden') : 'score';
  tienda = botones.some(function (b) { return b.getAttribute('data-t') === t0; }) ? t0 : '';
  $('catq').value = q; $('catorden').value = orden;
  if (q || tienda || orden !== 'score') pinta();
})();
