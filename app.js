/* COLORBLISS - sitio publico */
(function () {
  'use strict';
  const API = (window.COLORBLISS || {}).api || '';
  const LISTA = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API);
  const $ = function (id) { return document.getElementById(id); };
  const POR_PAGINA = 24, MAX = 50;
  let D = null;                                   // negocio, sitio, productos
  let porId = {}, colorCat = {};
  let f = { q: '', cat: '', orden: 'sugeridos', hay: false, ver: POR_PAGINA };
  let carro = leer('cb_carro', []).filter(function (x) { return x && x.id && x.cant >= 1; });
  let vista = 'carro', enviando = false, hecho = null, cantFicha = 1;
  let form = { nombre: '', telefono: '', entrega: 'tienda', pago: 'Efectivo', cedula: '', direccion: '', barrio: '', ciudad: '', nota: '', acepta: false, intento: '' };

  // ---------- Utilidades ----------
  function leer(k, base) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? base : v; } catch (e) { return base; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function plata(n) { return '$' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function ico(id) { return '<svg class="i" aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }
  function nuevoId() { const a = new Uint8Array(16); crypto.getRandomValues(a); return Array.from(a, function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  let tT;
  function tostada(t) { const e = $('tostada'); e.textContent = t; e.classList.add('on'); clearTimeout(tT); tT = setTimeout(function () { e.classList.remove('on'); }, 2600); }

  async function pedir(accion, datos) {
    const corte = new AbortController(), t = setTimeout(function () { corte.abort(); }, 45000);
    try {
      const op = { redirect: 'follow', credentials: 'omit', signal: corte.signal };
      // text/plain evita la consulta previa del navegador, que Apps Script no responde
      if (accion) { op.method = 'POST'; op.headers = { 'Content-Type': 'text/plain;charset=utf-8' }; op.body = JSON.stringify({ accion: accion, datos: datos }); }
      const j = JSON.parse(await (await fetch(API, op)).text());
      if (!j.ok) { const e = new Error(j.error); e.codigo = j.codigo || 'servidor'; throw e; }
      return j.datos;
    } catch (e) {
      if (e.codigo && typeof e.codigo === 'string') throw e;
      const r = new Error(navigator.onLine === false ? 'No tienes conexión a internet. Revísala y vuelve a intentar.' : 'No hubo respuesta. Revisa tu conexión y vuelve a intentar.');
      r.codigo = 'red'; throw r;
    } finally { clearTimeout(t); }
  }

  function waEnlace(texto) {
    const n = D && D.sitio.whatsapp;
    return n ? 'https://wa.me/57' + n + '?text=' + encodeURIComponent(texto) : '';
  }

  // ---------- Dibujo de producto ----------
  const DIBUJOS = [['cable', /cable/], ['cargador', /cargador|adaptador|cubo|enchufe/], ['audifono', /audifono|auricular|diadema|manos libres|airpod/],
    ['vidrio', /vidrio|templado|mica|protector|hidrogel/], ['funda', /funda|estuche|forro|case|carcasa/], ['bateria', /power|bateria|pila/],
    ['parlante', /parlante|bocina|altavoz|speaker/], ['reloj', /reloj|watch|manilla|pulso/], ['soporte', /soporte|holder|base|tripode/], ['memoria', /memoria|usb|sd\b/], ['luz', /luz|aro|lampara|led/]];
  function dibujo(p) {
    const n = norm(p.nombre), c = norm(p.cat);
    const d = DIBUJOS.find(function (x) { return x[1].test(c); }) || DIBUJOS.find(function (x) { return x[1].test(n); });
    return 'p-' + (d ? d[0] : 'otro');
  }
  function imagen(p) {
    return '<div class="pack-img" style="--c:' + color(p.cat) + '"><svg aria-hidden="true"><use href="#' + dibujo(p) + '"/></svg>'
      + (p.foto ? '<img src="' + esc(p.foto) + '" alt="" loading="lazy" decoding="async" data-foto>' : '') + '</div>';
  }
  function color(cat) { return 'var(--c' + (colorCat[cat] || 0) + ')'; }
  function precio(p) { return p.precio > 0 ? '<span class="precio">' + plata(p.precio) + '</span>' : '<span class="precio sin">Consultar precio</span>'; }
  function hayTxt(p) { return p.hay === 0 ? '<span class="hay">Agotado</span>' : p.hay === 1 ? '<span class="hay pocas">Quedan pocas</span>' : '<span class="hay">Disponible</span>'; }
  function seVende(p) { return p.hay > 0 && p.precio > 0; }

  function pack(p) {
    const c = enCarro(p.id);
    return '<article class="pack' + (p.hay ? '' : ' agotado') + '" style="--c:' + color(p.cat) + '"><div class="pack-cab"></div>' + imagen(p)
      + '<div class="pack-txt"><h3 class="pack-nom"><button type="button" data-hacer="ver" data-id="' + esc(p.id) + '">' + esc(p.nombre) + '</button></h3>'
      + hayTxt(p) + '<div class="pack-pie">' + precio(p)
      + (seVende(p) ? '<button type="button" class="agrega' + (c ? ' en' : '') + '" data-hacer="agregar" data-id="' + esc(p.id) + '" aria-label="Agregar ' + esc(p.nombre) + (c ? ', llevas ' + c.cant : '') + '">' + (c ? c.cant : ico('i-mas')) + '</button>' : '')
      + '</div></div></article>';
  }

  // ---------- Carga ----------
  async function cargar() {
    if (!LISTA) return fallo('Falta conectar la página. Pega la URL de la API en el archivo config.js.', false);
    const g = leer('cb_catalogo', null);
    if (g && g.d && g.d.productos && Date.now() - g.t < 86400000) poner(g.d);       // se ve al instante lo ultimo cargado
    else { $('packs').innerHTML = '<div class="hueso"></div>'.repeat(8); $('colgados').innerHTML = '<div class="hueso"></div>'.repeat(6); }
    try {
      const d = await pedir('');
      guardar('cb_catalogo', { t: Date.now(), d: d });
      $('cat-aviso').hidden = true;
      if (!D || JSON.stringify(d) !== JSON.stringify(D)) poner(d);
    } catch (e) {
      if (D) { $('cat-aviso').textContent = 'No pudimos actualizar el catálogo. Los precios y existencias pueden haber cambiado; los confirmamos al recibir tu pedido.'; $('cat-aviso').hidden = false; }
      else fallo(e.message, true);
    }
  }
  function fallo(t, reintentar) {
    $('cat-cuenta').textContent = '';
    $('colgados').innerHTML = '';
    $('packs').innerHTML = '<div class="vacio">' + ico('i-caja') + '<b>No se cargó el catálogo</b><p>' + esc(t) + '</p>' + (reintentar ? '<button type="button" class="btn" data-hacer="recargar">Volver a intentar</button>' : '') + '</div>';
  }

  function poner(d) {
    D = d; porId = Object.create(null); colorCat = Object.create(null);
    d.productos.forEach(function (p) { porId[p.id] = p; });
    categorias().forEach(function (c, i) { colorCat[c.nombre] = i % 7; });
    document.querySelectorAll('[data-negocio]').forEach(function (e) { e.textContent = d.negocio.nombre; });
    pintarColgados(); pintarFiltros(); pintarCatalogo(); pintarModos(); pintarContacto(); contarCarro();
    if (!d.sitio.envios) form.entrega = 'tienda';
    if ($('dlg-carro').open && vista === 'carro') pintarCarro();
  }

  function categorias() {
    const n = Object.create(null);
    D.productos.forEach(function (p) { if (p.cat) n[p.cat] = (n[p.cat] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return a.localeCompare(b, 'es'); }).map(function (c) { return { nombre: c, n: n[c] }; });
  }
  function puntos(p) { return (p.top ? 8 : 0) + (p.hay ? 4 : 0) + (p.precio ? 2 : 0) + (p.foto ? 1 : 0); }
  function sugeridos(l) { return l.slice().sort(function (a, b) { return puntos(b) - puntos(a) || Number(b.id) - Number(a.id); }); }

  function pintarColgados() {
    // Uno por categoria para que la pared muestre variedad; despues se completa
    const l = sugeridos(D.productos.filter(seVende)), vistas = {}, r = [];
    l.forEach(function (p) { if (r.length < 6 && (p.top || !vistas[p.cat])) { vistas[p.cat] = 1; r.push(p); } });
    l.forEach(function (p) { if (r.length < 6 && r.indexOf(p) < 0) r.push(p); });
    $('colgados').innerHTML = r.map(pack).join('');
  }

  // ---------- Catalogo ----------
  function pintarFiltros() {
    const cs = categorias();
    if (f.cat && !cs.some(function (c) { return c.nombre === f.cat; })) f.cat = '';
    $('cat-sel').innerHTML = '<option value="">Todas</option>' + cs.map(function (c) { return '<option value="' + esc(c.nombre) + '">' + esc(c.nombre) + ' (' + c.n + ')</option>'; }).join('');
    $('cat-sel').value = f.cat;
    $('cat-lista').innerHTML = [{ nombre: '', n: D.productos.length }].concat(cs).map(function (c) {
      return '<button type="button" data-hacer="cat" data-cat="' + esc(c.nombre) + '" aria-pressed="' + (f.cat === c.nombre) + '" style="--c:' + (c.nombre ? color(c.nombre) : 'var(--tinta)') + '"><span>' + (c.nombre ? esc(c.nombre) : 'Todas') + '</span><small>' + c.n + '</small></button>';
    }).join('');
  }
  function filtrados() {
    const pal = norm(f.q).split(/\s+/).filter(Boolean);
    const l = D.productos.filter(function (p) {
      if (f.cat && p.cat !== f.cat) return false;
      if (f.hay && !p.hay) return false;
      const t = norm(p.nombre + ' ' + p.cat);
      return pal.every(function (w) { return t.indexOf(w) >= 0 || (w.length > 4 && w.slice(-1) === 's' && t.indexOf(w.slice(0, -1)) >= 0); });
    });
    if (f.orden === 'nombre') return l.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    if (f.orden === 'sugeridos') return sugeridos(l);
    const s = f.orden === 'barato' ? 1 : -1;
    return l.sort(function (a, b) { return !a.precio - !b.precio || s * (a.precio - b.precio); });
  }
  function pintarCatalogo() {
    if (!D) return;
    const l = filtrados();
    $('cat-cuenta').textContent = plural(l.length, 'producto', 'productos') + (f.cat ? ' en ' + f.cat : '');
    document.querySelectorAll('#cat-lista button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.cat === f.cat); });
    if (!l.length) {
      const filtro = f.q || f.cat || f.hay, wa = f.q ? waEnlace('Hola, busco: ' + f.q) : '';
      $('packs').innerHTML = '<div class="vacio">' + ico('i-buscar') + '<b>' + (filtro ? 'No encontramos productos con esa búsqueda' : 'Todavía no hay productos publicados') + '</b>'
        + (filtro ? '<button type="button" class="btn borde" data-hacer="limpiar">Quitar filtros</button>' : '')
        + (wa ? '<a class="btn wa" href="' + wa + '" target="_blank" rel="noopener">' + ico('i-chat') + 'Preguntar si lo tienen</a>' : '') + '</div>';
      $('mas').innerHTML = ''; return;
    }
    $('packs').innerHTML = l.slice(0, f.ver).map(pack).join('');
    $('mas').innerHTML = l.length > f.ver ? '<button type="button" class="btn borde" data-hacer="mas">Mostrar más productos</button><p class="nota" style="margin-top:10px">Ves ' + f.ver + ' de ' + l.length + '</p>' : '';
  }
  function filtrar(c) { Object.assign(f, { ver: POR_PAGINA }, c); $('q').value = f.q; $('cat-sel').value = f.cat; pintarCatalogo(); }

  // ---------- Ficha ----------
  function verProducto(id) {
    const p = porId[id]; if (!p) return;
    cantFicha = 1;
    const wa = waEnlace('Hola, me interesa este producto: ' + p.nombre);
    $('dp').innerHTML = '<div class="dp"><button type="button" class="cerrar" data-hacer="cerrar" aria-label="Cerrar">' + ico('i-x') + '</button>' + imagen(p)
      + '<div class="dp-txt"><h2 id="dp-nombre">' + esc(p.nombre) + '</h2>' + (p.cat ? '<span class="hay">' + esc(p.cat) + '</span>' : '') + precio(p) + hayTxt(p)
      + (seVende(p) ? '<div class="dp-acc"><div class="cant"><button type="button" data-hacer="ficha-menos" aria-label="Quitar uno">' + ico('i-menos') + '</button><output id="dp-cant" aria-live="polite">1</output><button type="button" data-hacer="ficha-mas" aria-label="Agregar uno">' + ico('i-mas') + '</button></div>'
        + '<button type="button" class="btn" data-hacer="ficha-agregar" data-id="' + esc(p.id) + '">Agregar</button></div>' : '')
      + (wa ? '<a class="btn borde lleno" href="' + wa + '" target="_blank" rel="noopener">' + ico('i-chat') + 'Preguntar por WhatsApp</a>' : '') + '</div></div>';
    abrir('dlg-producto');
  }
  function abrir(id) { const d = $(id); if (!d.open) d.showModal(); }

  // ---------- Carro ----------
  function enCarro(id) { return carro.find(function (x) { return x.id === id; }); }
  function agregar(id, n) {
    const p = porId[id]; if (!p || !seVende(p)) return;
    const c = enCarro(id);
    if (c) c.cant = Math.min(MAX, c.cant + n); else carro.push({ id: id, cant: n });
    cambioCarro(); tostada(p.nombre + ' agregado a tu pedido');
  }
  function cambioCarro() { guardar('cb_carro', carro); form.intento = ''; contarCarro(); repintarBotones(); }
  function contarCarro() {
    const n = carro.reduce(function (s, x) { return s + (porId[x.id] || !D ? x.cant : 0); }, 0);
    $('carro-n').textContent = n; $('carro-n').hidden = !n;
  }
  function repintarBotones() {
    document.querySelectorAll('.agrega').forEach(function (b) {
      const c = enCarro(b.dataset.id);
      b.classList.toggle('en', !!c); b.innerHTML = c ? c.cant : ico('i-mas');
    });
  }
  function lineas() { return carro.map(function (x) { return { p: porId[x.id], cant: x.cant, id: x.id }; }).filter(function (x) { return x.p; }); }
  function total() { return lineas().reduce(function (s, x) { return s + x.cant * x.p.precio; }, 0); }

  function pintarCarro() {
    const c = $('carro-cuerpo');
    $('carro-t').textContent = vista === 'datos' ? 'Tus datos' : vista === 'listo' ? 'Pedido recibido' : 'Tu pedido';
    c.innerHTML = vista === 'datos' ? htmlDatos() : vista === 'listo' ? htmlListo() : htmlCarro();
    c.scrollTop = 0;
  }
  function htmlCarro() {
    const l = lineas();
    if (!l.length) return '<div class="vacio">' + ico('i-bolsa') + '<b>Tu pedido está vacío</b><p>Agrega productos del catálogo para empezar.</p><button type="button" class="btn" data-hacer="ir-catalogo">Ver catálogo</button></div>';
    const malos = l.some(function (x) { return !seVende(x.p); });
    const cerrado = D.sitio.recibePedidos === false;
    return l.map(function (x) {
      const v = seVende(x.p);
      return '<div class="renglon' + (v ? '' : ' mal') + '">' + imagen(x.p) + '<b>' + esc(x.p.nombre) + (v ? '' : ' (agotado)') + '</b><span class="sub">' + plata(x.cant * x.p.precio) + '</span>'
        + '<div class="cant"><button type="button" data-hacer="menos" data-id="' + esc(x.id) + '" aria-label="Quitar uno">' + ico('i-menos') + '</button><output>' + x.cant + '</output><button type="button" data-hacer="mas1" data-id="' + esc(x.id) + '" aria-label="Agregar uno"' + (v && x.cant < MAX ? '' : ' disabled') + '>' + ico('i-mas') + '</button></div>'
        + '<button type="button" class="enlace quitar" data-hacer="quitar" data-id="' + esc(x.id) + '">Quitar</button></div>';
    }).join('')
      + '<div class="pie-dlg"><div class="suma"><span>Total</span><strong>' + plata(total()) + '</strong></div>'
      + (cerrado ? '<p class="aviso" style="margin:0">' + esc(D.sitio.mensajeCerrado || 'En este momento no estamos recibiendo pedidos por la página.') + '</p>'
        : malos ? '<p class="error">Quita los productos agotados para continuar.</p>' : '<p class="nota">No pagas nada ahora. El domicilio, si lo pides, se cobra aparte.</p>')
      + '<button type="button" class="btn lleno" data-hacer="a-datos"' + (malos || cerrado ? ' disabled' : '') + '>Continuar</button></div>';
  }
  function campo(id, rotulo, extra, ayuda) {
    return '<label class="campo">' + rotulo + '<input data-campo="' + id + '" value="' + esc(form[id]) + '" ' + extra + '>' + (ayuda ? '<small>' + ayuda + '</small>' : '') + '</label>';
  }
  function opcion(grupo, valor, texto, icono) {
    return '<label class="opcion"><input type="radio" name="' + grupo + '" value="' + valor + '" data-campo="' + grupo + '"' + (form[grupo] === valor ? ' checked' : '') + '>' + ico(icono) + texto + '</label>';
  }
  function htmlDatos() {
    return '<form id="form-datos" novalidate style="display:contents">'
      + campo('nombre', 'Nombre completo', 'autocomplete="name" maxlength="80"')
      + campo('telefono', 'Teléfono', 'type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="17" placeholder="300 123 4567"', 'Te escribimos a este número para confirmar.')
      + '<fieldset class="opciones"><legend>Entrega</legend>' + opcion('entrega', 'tienda', 'Recojo en la tienda', 'i-tienda') + (D.sitio.envios ? opcion('entrega', 'envio', 'Domicilio', 'i-moto') : '') + '</fieldset>'
      + (form.entrega === 'envio'
        ? campo('cedula', 'Cédula', 'inputmode="numeric" maxlength="15"', 'La transportadora la pide para la guía.') + campo('direccion', 'Dirección', 'autocomplete="street-address" maxlength="160" placeholder="Calle 10 # 5-20, apto 301"')
          + '<div class="par">' + campo('barrio', 'Barrio', 'maxlength="80"') + campo('ciudad', 'Ciudad', 'autocomplete="address-level2" maxlength="80"') + '</div>' : '')
      + '<fieldset class="opciones"><legend>¿Cómo prefieres pagar?</legend>' + opcion('pago', 'Efectivo', 'Efectivo', 'i-pago') + opcion('pago', 'Transferencia', 'Transferencia', 'i-credito') + '</fieldset>'
      + campo('nota', 'Nota (opcional)', 'maxlength="240" placeholder="Color, referencia o modelo del celular"')
      + '<label class="trampa" aria-hidden="true">Empresa<input data-campo="empresa" tabindex="-1" autocomplete="off"></label>'
      + '<label class="marcar"><input type="checkbox" data-campo="acepta"' + (form.acepta ? ' checked' : '') + '><span>Autorizo el uso de mis datos para gestionar este pedido. <button type="button" class="enlace" style="padding:0" data-hacer="datos">Ver cómo se usan</button></span></label>'
      + '<div class="pie-dlg"><div class="suma"><span>' + plural(lineas().reduce(function (s, x) { return s + x.cant; }, 0), 'unidad', 'unidades') + '</span><strong>' + plata(total()) + '</strong></div><p class="error" id="datos-error" role="alert"></p>'
      + '<button type="submit" class="btn lleno" id="btn-enviar">Hacer pedido</button><button type="button" class="enlace" data-hacer="a-carro">Volver a los productos</button></div></form>';
  }
  function htmlListo() {
    const h = hecho, wa = waEnlace('Hola, hice el pedido ' + h.codigo + ' en la página:\n' + h.items.map(function (i) { return '- ' + i.cant + ' x ' + i.nombre; }).join('\n') + '\nTotal: ' + plata(h.total) + '\n' + (h.entrega === 'envio' ? 'Domicilio' : 'Recojo en la tienda') + ', ' + h.pago.toLowerCase());
    return '<div class="listo">' + ico('i-ok') + '<p>Guarda este código para consultar tu pedido</p><span class="codigo">' + esc(h.codigo) + '</span></div>'
      + (h.faltaDireccion ? '<p class="aviso" style="margin:0">Recibimos tu pedido, pero no se guardó la dirección. Envíala por WhatsApp para programar el domicilio.</p>' : '')
      + renglones(h) + '<p class="nota">Revisaremos las existencias y te escribiremos para acordar el pago y la entrega.</p>'
      + '<div class="pie-dlg">' + (wa ? '<a class="btn wa lleno" href="' + wa + '" target="_blank" rel="noopener">' + ico('i-chat') + 'Avisar por WhatsApp</a>' : '') + '<button type="button" class="btn borde lleno" data-hacer="cerrar">Seguir viendo productos</button></div>';
  }
  function renglones(h) {
    return '<ul class="renglones">' + h.items.map(function (i) { return '<li><span>' + i.cant + ' x ' + esc(i.nombre) + '</span><span>' + plata(i.cant * i.precio) + '</span></li>'; }).join('') + '<li class="total"><span>Total</span><span>' + plata(h.total) + '</span></li></ul>';
  }

  function errorDatos(t, c) {
    $('datos-error').textContent = t;
    document.querySelectorAll('#form-datos [aria-invalid]').forEach(function (e) { e.removeAttribute('aria-invalid'); });
    const e = c && document.querySelector('#form-datos [data-campo="' + c + '"]');
    if (e) { e.setAttribute('aria-invalid', 'true'); e.focus(); }
  }
  function tel10(v) { const n = String(v).replace(/\D/g, '').replace(/^57(?=\d{10}$)/, ''); return /^[36]\d{9}$/.test(n) ? n : ''; }
  function revisarDatos() {
    if (form.nombre.trim().length < 3) return ['Escribe tu nombre completo.', 'nombre'];
    if (!tel10(form.telefono)) return ['Escribe un teléfono de 10 números.', 'telefono'];
    if (form.entrega === 'envio') {
      if (!/^\d{5,12}$/.test(form.cedula.replace(/\D/g, ''))) return ['Escribe un número de cédula válido.', 'cedula'];
      if (form.direccion.trim().length < 6) return ['Escribe la dirección completa.', 'direccion'];
      if (form.barrio.trim().length < 2) return ['Escribe el barrio.', 'barrio'];
      if (form.ciudad.trim().length < 3) return ['Escribe la ciudad.', 'ciudad'];
    }
    if (!form.acepta) return ['Marca la autorización de datos para continuar.', 'acepta'];
    return null;
  }
  async function enviarPedido() {
    if (enviando) return;
    const mal = revisarDatos();
    if (mal) return errorDatos(mal[0], mal[1]);
    errorDatos('');
    // El mismo numero de intento se reutiliza si hay que reenviar: asi el pedido no se duplica
    if (!form.intento) form.intento = nuevoId();
    enviando = true;
    const b = $('btn-enviar'); b.disabled = true; b.innerHTML = '<span class="giro"></span>Enviando pedido…';
    try {
      hecho = await pedir('pedido.crear', Object.assign({}, form, { items: lineas().map(function (x) { return { id: x.id, cant: x.cant }; }) }));
      guardar('cb_ultimo', hecho.codigo);
      $('sg-codigo').value = hecho.codigo;
      carro = []; cambioCarro(); form.nota = ''; vista = 'listo'; pintarCarro();
    } catch (e) {
      if ($('btn-enviar')) { $('btn-enviar').disabled = false; $('btn-enviar').textContent = e.codigo === 'red' ? 'Volver a enviar' : 'Hacer pedido'; errorDatos(e.message, e.codigo); }
      else tostada(e.message);
      if (e.codigo === 'items' || e.codigo === 'cerrado') cargar();
    } finally { enviando = false; }
  }

  // ---------- Seguimiento ----------
  async function consultar() {
    const cod = $('sg-codigo').value.trim(), t = tel10($('sg-tel').value), err = $('sg-error'), b = document.querySelector('#form-pedido .btn');
    if (!/^(CB-?)?[0-9A-Z]{8}$/i.test(cod)) { err.textContent = 'El código tiene la forma CB-XXXXXXXX. Está en la confirmación de tu pedido.'; $('sg-codigo').focus(); return; }
    if (!t) { err.textContent = 'Escribe el teléfono con el que hiciste el pedido.'; $('sg-tel').focus(); return; }
    err.textContent = ''; b.disabled = true; b.innerHTML = '<span class="giro"></span>Consultando…';
    try {
      const p = await pedir('pedido.consultar', { codigo: cod, telefono: t });
      const n = p.estado === 'Terminado' ? 3 : p.estado === 'Pendiente' ? 1 : 2, env = p.envio && p.envio.estado === 'Enviado', cancelado = p.estado === 'Cancelado';
      const pasos = [['Pedido recibido', p.fecha], ['En preparación', '']];
      if (p.entrega === 'envio') pasos.push(['Enviado', p.envio && p.envio.guia ? 'Guía ' + p.envio.guia : '']);
      pasos.push([p.entrega === 'envio' ? 'Entregado' : 'Listo y entregado', '']);
      const van = p.entrega === 'envio' ? (n === 3 ? 4 : env ? 3 : n) : n;
      $('sg-res').innerHTML = '<div class="ficha"><div class="sg-cab"><b>' + esc(p.codigo) + '</b><span class="hay">' + (p.entrega === 'envio' ? 'Domicilio' : 'Recoges en la tienda') + '</span></div>' + (cancelado ? '<p class="aviso mal" style="margin:0">Este pedido fue cancelado. Si crees que es un error, escríbenos.</p>' : '<ol class="linea-t">'
        + pasos.map(function (x, i) { return '<li class="' + (i < van ? 'si' : '') + (i < van - 1 ? ' y' : '') + '">' + x[0] + (x[1] ? '<small>' + esc(x[1]) + '</small>' : '') + '</li>'; }).join('') + '</ol>') + renglones(p) + '</div>';
    } catch (e) { err.textContent = e.message; }
    finally { b.disabled = false; b.textContent = 'Consultar pedido'; }
  }

  // ---------- Textos del negocio ----------
  function pintarModos() {
    const s = D.sitio, m = [['i-tienda', 'Recoges en la tienda', D.negocio.direccion || 'Te esperamos en el local.']];
    if (s.envios) m.push(['i-moto', 'Domicilio', 'Enviamos con guía. El costo se confirma según tu ciudad.']);
    m.push(['i-pago', 'Efectivo o transferencia', 'Pagas cuando confirmamos tu pedido.']);
    if (s.credito) m.push(['i-credito', 'Compra a crédito', 'Pagas con abonos. Pregunta las condiciones por WhatsApp.']);
    $('modos').innerHTML = m.map(function (x) { return '<div>' + ico(x[0]) + '<h3>' + x[1] + '</h3><p>' + esc(x[2]) + '</p></div>'; }).join('');
  }
  function pintarContacto() {
    const n = D.negocio, s = D.sitio, r = [], wa = s.whatsapp;
    if (n.direccion) r.push(['Dirección', s.mapa ? '<a href="' + esc(s.mapa) + '" target="_blank" rel="noopener">' + esc(n.direccion) + '</a>' : esc(n.direccion)]);
    if (n.telefono) r.push(['Teléfono', '<a href="tel:' + esc(n.telefono.replace(/[^\d+]/g, '')) + '">' + esc(n.telefono) + '</a>']);
    if (wa) r.push(['WhatsApp', '<a href="https://wa.me/57' + wa + '" target="_blank" rel="noopener">' + wa.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') + '</a>']);
    if (s.horario) r.push(['Horario', esc(s.horario)]);
    $('datos').innerHTML = r.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('');
    $('nosotros').textContent = s.nosotros; $('nosotros').hidden = !s.nosotros;
    $('redes').innerHTML = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok']].filter(function (x) { return /^https:\/\//.test(s[x[0]]); })
      .map(function (x) { return '<a href="' + esc(s[x[0]]) + '" target="_blank" rel="noopener">' + x[1] + '</a>'; }).join('');
    $('form-contacto').hidden = !wa;
  }

  // ---------- Eventos ----------
  function cambiarCant(id, d) {
    const c = enCarro(id); if (!c) return;
    c.cant = Math.min(MAX, c.cant + d);
    if (c.cant < 1) carro = carro.filter(function (x) { return x !== c; });
    const cuerpo = $('carro-cuerpo'), y = cuerpo.scrollTop;
    cambioCarro(); pintarCarro(); cuerpo.scrollTop = y;
    const b = document.querySelector('#carro-cuerpo [data-id="' + CSS.escape(id) + '"][data-hacer="' + (d > 0 ? 'mas1' : 'menos') + '"]'); if (b) b.focus();
  }
  const HACER = {
    'menu': function () { const on = $('menu').classList.toggle('on'); document.querySelector('.btn-menu').setAttribute('aria-expanded', on); },
    'recargar': cargar,
    'cat': function (b) { filtrar({ cat: b.dataset.cat }); },
    'limpiar': function () { $('solo-hay').checked = false; filtrar({ q: '', cat: '', hay: false }); },
    'mas': function () { const n = f.ver; f.ver += POR_PAGINA; pintarCatalogo(); const p = document.querySelectorAll('#packs .pack-nom button')[n]; if (p) p.focus({ preventScroll: true }); },
    'ver': function (b) { verProducto(b.dataset.id); },
    'agregar': function (b) { agregar(b.dataset.id, 1); },
    'ficha-menos': function () { cantFicha = Math.max(1, cantFicha - 1); $('dp-cant').textContent = cantFicha; },
    'ficha-mas': function () { cantFicha = Math.min(MAX, cantFicha + 1); $('dp-cant').textContent = cantFicha; },
    'ficha-agregar': function (b) { agregar(b.dataset.id, cantFicha); $('dlg-producto').close(); },
    'abrir-carro': function () { if (vista !== 'datos' || !lineas().length) vista = 'carro'; if (!D) return tostada('Espera a que cargue el catálogo'); pintarCarro(); abrir('dlg-carro'); },
    'cerrar': function (b) { b.closest('dialog').close(); },
    'menos': function (b) { cambiarCant(b.dataset.id, -1); },
    'mas1': function (b) { cambiarCant(b.dataset.id, 1); },
    'quitar': function (b) { carro = carro.filter(function (x) { return x.id !== b.dataset.id; }); cambioCarro(); pintarCarro(); },
    'ir-catalogo': function () { $('dlg-carro').close(); $('catalogo').scrollIntoView(); },
    'a-datos': function () { vista = 'datos'; pintarCarro(); },
    'a-carro': function () { vista = 'carro'; pintarCarro(); },
    'datos': function () { abrir('dlg-datos'); }
  };
  document.addEventListener('click', function (e) {
    if (e.target.tagName === 'DIALOG') { e.target.close(); return; }
    const b = e.target.closest('[data-hacer]');
    if (b) HACER[b.dataset.hacer](b);
    else if (e.target.closest('#menu a')) { $('menu').classList.remove('on'); document.querySelector('.btn-menu').setAttribute('aria-expanded', false); }
  });
  document.addEventListener('error', function (e) { if (e.target.matches && e.target.matches('img[data-foto]')) e.target.remove(); }, true);
  document.addEventListener('input', function (e) {
    const c = e.target.dataset && e.target.dataset.campo;
    if (!c) return;
    form[c] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (c !== 'empresa') form.intento = '';
    if ($('datos-error')) { $('datos-error').textContent = ''; e.target.removeAttribute('aria-invalid'); }
    if (c === 'entrega') { pintarCarro(); const r = document.querySelector('#form-datos [name="entrega"]:checked'); if (r) r.focus(); }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    const id = e.target.id;
    if (id === 'form-hero') { filtrar({ q: $('q-hero').value.trim(), cat: '' }); $('catalogo').scrollIntoView(); }
    if (id === 'form-datos') enviarPedido();
    if (id === 'form-pedido') consultar();
    if (id === 'form-contacto') {
      const n = $('ct-nombre').value.trim(), t = $('ct-texto').value.trim();
      $('ct-error').textContent = t.length < 4 ? 'Cuéntanos qué necesitas.' : '';
      if (t.length >= 4) window.open(waEnlace('Hola' + (n ? ', soy ' + n : '') + '. ' + t), '_blank', 'noopener');
    }
  });
  let tQ;
  $('q').addEventListener('input', function () { clearTimeout(tQ); tQ = setTimeout(function () { filtrar({ q: $('q').value }); }, 140); });
  $('cat-sel').addEventListener('change', function () { filtrar({ cat: this.value }); });
  $('orden').addEventListener('change', function () { filtrar({ orden: this.value }); });
  $('solo-hay').addEventListener('change', function () { filtrar({ hay: this.checked }); });
  $('dlg-carro').addEventListener('close', function () { if (vista === 'listo') vista = 'carro'; });

  $('sg-codigo').value = leer('cb_ultimo', '') || '';
  contarCarro();
  cargar();
})();
