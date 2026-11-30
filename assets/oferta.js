/* Radar Ofertas MX - comportamiento de la ficha de oferta (assets/oferta.js).

   Lo publica micrositios.py junto con oferta.css. Vive en un archivo aparte
   para que corregirlo no obligue a reescribir decenas de miles de fichas.

   Cada ficha trae sus datos en <script type="application/json" id="rx-datos">
   y marca con data-rx cada lugar donde aparece un dato de la oferta:
     p precio · o precio de lista · a ahorro · a-frase "Ahorras $X" · pct "25%" · pct-neg "-25%"
     pct-w ancho de la barra · fecha ultima verificacion
     cta / cta-s texto del boton · ss rotulo de la barra fija · verif rotulo
   Entre corridas la ficha se compara con el deals.json de su tienda y
   TODOS esos lugares se actualizan a la vez, desde la misma version de la
   oferta. Antes solo se corregia #pnew y la barra fija, la tabla y el ahorro
   se quedaban con el precio viejo (auditoria 14-nov-2026, hallazgo 02).

   Estados de vigencia (contrato comun con portada y tiendas):
     verificada  la oferta esta en un feed de menos de `horas` horas
     pendiente   la oferta esta, pero el feed es viejo: no se promete nada
     expirada    la oferta ya no esta en el feed
     error       no se pudo leer el feed: no es prueba de nada */
(function () {
  'use strict';
  var nodo = document.getElementById('rx-datos');
  if (!nodo) return;
  var C;
  try { C = JSON.parse(nodo.textContent || '{}'); } catch (e) { return; }
  var ID = String(C.id), TIENDA = String(C.tienda || ''), CORTO = String(C.corto || '');
  var YA = C.ya || [], YO = C.yo || {};

  function todos(k) { return document.querySelectorAll('[data-rx="' + k + '"]'); }
  function pon(k, t) {
    var n = todos(k);
    for (var i = 0; i < n.length; i++) { if (n[i].textContent !== t) n[i].textContent = t; }
  }
  function mny(v) {
    v = Number(v || 0);
    var dec = Math.abs(v - Math.round(v)) < 0.005 ? 0 : 2;
    return '$' + v.toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  }
  function esc2(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function slug(t) {
    t = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    t = t.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (t.length > 70) { t = t.slice(0, 70); var i = t.lastIndexOf('-'); if (i >= 0) t = t.slice(0, i); }
    return t || 'oferta';
  }
  /* Ruta de la ficha de otra oferta: manda la ruta publicada (x.page) y solo
     si no viene se arma con el nombre. Misma regla que micrositios.deal_path. */
  function ruta(x) {
    var p = x && x.page;
    if (typeof p === 'string' && /^\/oferta\/[a-z]+\/[A-Za-z0-9][A-Za-z0-9_\-]*\/$/.test(p)) return p;
    return ['/oferta', TIENDA, slug(x.name) + '-' + x.id, ''].join('/');
  }

  /* Una sola operacion pone precio, lista, ahorro, porcentaje y fecha. */
  function aplicar(d, fecha) {
    var p = Number(d.price_new || 0), o = Number(d.price_old || 0);
    var a = d.amount != null ? Number(d.amount) : Math.max(0, o - p);
    var pct = Math.round(d.pct != null ? Number(d.pct) : (o > 0 ? a / o * 100 : 0));
    pon('p', mny(p)); pon('o', mny(o)); pon('a', mny(a));
    pon('a-frase', 'Ahorras ' + mny(a));
    pon('pct', pct + '%'); pon('pct-neg', '-' + pct + '%');
    var w = todos('pct-w');
    for (var i = 0; i < w.length; i++) w[i].style.width = Math.max(0, Math.min(pct, 100)) + '%';
    if (fecha) pon('fecha', fecha);
    return Math.abs(p - Number(YO.p || 0)) >= 0.005;
  }

  function estado(tipo, textoNota) {
    var prod = document.getElementById('producto');
    var ex = document.getElementById('expired');
    var nota = document.getElementById('rxnota');
    var viva = tipo === 'verificada';
    if (ex) ex.className = 'expired' + (tipo === 'expirada' ? ' on' : '');
    if (prod) prod.className = 'product' + (tipo === 'expirada' ? ' off' : '');
    pon('cta', viva ? 'Ver oferta en' : 'Ver precio actual en');
    pon('cta-s', viva ? 'Ver oferta' : 'Ver precio actual');
    pon('ss', viva ? 'antes' : 'último precio visto · antes');
    pon('verif', viva ? 'Precio verificado el' : 'Último precio visto el');
    if (nota) {
      nota.textContent = textoNota || '';
      nota.hidden = !textoNota;
    }
    document.documentElement.setAttribute('data-vigencia', tipo);
    var m = document.querySelector('meta[name="robots"]');
    if (tipo === 'expirada' && m) m.setAttribute('content', 'noindex,follow');
  }

  fetch('/' + TIENDA + '/deals.json?_=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      var live = (data && data.deals) || [], d = null, i;
      for (i = 0; i < live.length; i++) { if (String(live[i].id) === ID) { d = live[i]; break; } }
      var gen = Number((data && data.generated_at) || 0);
      var fecha = (data && data.generated_at_str) || '';
      var viejo = !gen || (Date.now() / 1000 - gen) > Number(C.horas || 6) * 3600;
      if (!d) { estado('expirada', ''); return; }
      var cambio = aplicar(d, fecha);
      var aviso = cambio
        ? 'El precio cambió desde que se generó esta página: ahora es ' + mny(d.price_new) +
          ' (antes mostraba ' + mny(YO.p) + '). La comparación con otras ofertas se recalcula en la próxima actualización.'
        : '';
      if (viejo) {
        estado('pendiente', 'El radar no ha podido actualizar ' + CORTO +
          (fecha ? ' desde el ' + fecha : '') +
          '. El precio mostrado es el último que vimos y puede haber cambiado: confírmalo en la tienda.');
      } else {
        estado('verificada', aviso);
      }

      /* "Bajo hoy" sale del deals.json vivo, no del HTML: si se horneara en la
         pagina habria que reescribir miles de archivos cada madrugada. */
      var f = document.getElementById('hfoot');
      if (f && !viejo && d.h_ayer && d.price_new) {
        var dif = Number(d.h_ayer) - Number(d.price_new), txt = '';
        if (dif > 0.5) txt = 'Bajó ' + mny(dif) + ' respecto a ayer.';
        else if (dif < -0.5) txt = 'Subió ' + mny(-dif) + ' respecto a ayer.';
        else txt = 'Mismo precio que ayer.';
        var c = document.createElement('span'); c.className = 'hchip'; c.textContent = txt;
        f.parentNode.insertBefore(c, f);
      }
    })
    .catch(function () {
      /* Sin feed no se sabe nada: ni vigente ni agotada. */
      estado('error', 'No pudimos comprobar el precio en este momento. Lo que ves es de la última actualización de esta página' +
        (C.gen_str ? ' (' + C.gen_str + ')' : '') + '; confírmalo en la tienda.');
    });

  /* Una sola fabrica de tarjetas para las dos parrillas dinamicas. */
  function card(h, p, i, n, pn, po, a, t) {
    return '<a class="card" href="' + esc2(h) + '"><span class="bpct">-' + Math.round(p || 0) + '%</span>' +
      '<div class="imgb"><img loading="lazy" src="' + esc2(i) + '" alt="' + esc2(n) + '"></div>' +
      '<div class="cb">' + (t ? '<span class="xst">' + esc2(t) + '</span>' : '') +
      '<div class="nm">' + esc2(n) + '</div>' +
      '<div class="pr"><span class="pn2">' + mny(pn) + '</span>' +
      '<span class="po2">' + mny(po) + '</span></div>' +
      '<div class="sv2">Ahorras ' + mny(a) + '</div></div></a>';
  }
  /* Los descuentos mas fuertes: desde top.json, y solo si el top es reciente,
     para que nunca queden viejos ni apunten a ofertas muertas. */
  fetch('/' + TIENDA + '/top.json?_=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (t) {
      var gen = Number((t && t.generated_at) || 0);
      if (!gen || (Date.now() / 1000 - gen) > Number(C.horas || 6) * 3600) return;
      var ds = ((t && t.deals) || []).filter(function (x) {
        return String(x.id) !== ID && YA.indexOf(String(x.id)) < 0;
      }).slice(0, 5);
      var g = document.getElementById('topgrid'), s = document.getElementById('topsec');
      if (!ds.length || !g || !s) return;
      g.innerHTML = ds.map(function (x) {
        return card(ruta(x), x.pct, x.img, x.name, x.price_new, x.price_old, x.amount, '');
      }).join('');
      s.hidden = false;
    }).catch(function () {});

  /* "Lo que viste antes": historial propio, en el navegador del usuario
     (nunca sale de ahi, no hay backend ni cookie de terceros). */
  try {
    var K = 'rmx_vistos', prev = [];
    try { prev = JSON.parse(localStorage.getItem(K) || '[]') || []; } catch (e) { prev = []; }
    if (!Array.isArray(prev)) prev = [];
    var otros = prev.filter(function (x) { return x && x.id && String(x.id) !== ID; });
    if (otros.length) {
      var gv = document.getElementById('vistosgrid'), sv = document.getElementById('vistossec');
      if (gv && sv) {
        gv.innerHTML = otros.slice(0, 5).map(function (x) {
          return card(x.u, x.d, x.i, x.n, x.p, x.o, x.a, x.t);
        }).join('');
        sv.hidden = false;
      }
    }
    if (YO.id) localStorage.setItem(K, JSON.stringify([YO].concat(otros).slice(0, 12)));
  } catch (e) {}
})();
