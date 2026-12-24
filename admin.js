/* COLORBLISS - panel de administracion web */
(function () {
  'use strict';
  const API = (window.COLORBLISS || {}).api || '';
  const $ = function (id) { return document.getElementById(id); };
  const ESTADOS = ['Pendiente', 'En Proceso', 'Enviado', 'Terminado', 'Cancelado'];
  const NOMBRE = { 'Pendiente': 'Pendientes', 'En Proceso': 'En proceso', 'Terminado': 'Terminados', 'Enviado': 'Enviados', 'Cancelado': 'Cancelados' };
  let ses = null, tab = 'pedidos', turno = 0;
  let peds = null, filtro = 'Pendiente', qPed = '', prods = null, qProd = '', verProd = 40, fProd = '', catsOcultas = [], usuarios = [];
  try { ses = JSON.parse(sessionStorage.getItem('cb_ses')); } catch (e) {}

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function plata(n) { return '$' + Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  let tT;
  function tostada(t) { const e = $('tostada'); e.textContent = t; e.classList.add('on'); clearTimeout(tT); tT = setTimeout(function () { e.classList.remove('on'); }, 3200); }
  function recordar(s) { ses = s; try { s ? sessionStorage.setItem('cb_ses', JSON.stringify(s)) : sessionStorage.removeItem('cb_ses'); } catch (e) {} }

  async function pedir(accion, datos) {
    const corte = new AbortController(), t = setTimeout(function () { corte.abort(); }, 45000);
    let j;
    try {
      const r = await fetch(API, { method: 'POST', redirect: 'follow', credentials: 'omit', signal: corte.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ accion: accion, datos: datos || {}, token: ses ? ses.token : '' }) });
      j = JSON.parse(await r.text());
    } catch (e) { throw new Error('No hubo respuesta. Revisa tu conexión y vuelve a intentar.'); }
    finally { clearTimeout(t); }
    if (!j.ok) {
      if (j.codigo === 'sesion') { recordar(null); if ($('dlg').open) $('dlg').close(); entrada(j.error); }
      throw new Error(j.error);
    }
    return j.datos;
  }
  async function ocupado(b, fn) {
    const h = b.innerHTML; b.disabled = true; b.innerHTML = '<span class="giro"></span>' + h;
    try { return await fn(); } finally { b.disabled = false; b.innerHTML = h; }
  }
  function campo(id, rotulo, valor, extra, ayuda) { return '<label class="campo">' + rotulo + '<input id="' + id + '" value="' + esc(valor) + '" ' + (extra || '') + '>' + (ayuda ? '<small>' + ayuda + '</small>' : '') + '</label>'; }

  // ---------- Entrada ----------
  function entrada(msg, primero) {
    $('app').innerHTML = '<div class="entrada"><form class="ficha" id="f-' + (primero ? 'primero' : 'entrar') + '" novalidate>'
      + '<span class="logo">COLORBLISS</span>'
      + '<h1>' + (primero ? 'Primer acceso' : 'Administración web') + '</h1>'
      + (primero ? '<p class="nota">Usa el código que mostró instalar() en el registro de ejecución.</p>' + campo('e-codigo', 'Código de instalación', '', 'autocomplete="off"') + campo('e-nombre', 'Tu nombre', '', 'autocomplete="name"') : '')
      + campo('e-usuario', 'Usuario', '', 'autocomplete="username" autocapitalize="none" spellcheck="false"')
      + campo('e-clave', 'Contraseña', '', 'type="password" autocomplete="' + (primero ? 'new-password' : 'current-password') + '"', primero ? 'Mínimo 10 caracteres, con letras y números.' : '')
      + '<p class="error" id="e-error" role="alert">' + esc(msg || '') + '</p>'
      + '<button class="btn lleno" type="submit">' + (primero ? 'Crear administrador' : 'Entrar') + '</button>'
      + '<button type="button" class="enlace" data-a="' + (primero ? 'entrada' : 'primero') + '">' + (primero ? 'Ya tengo usuario' : 'Primer acceso') + '</button></form></div>';
    if (!/\/exec$/.test(API)) $('e-error').textContent = 'Falta pegar la URL de la API en config.js.';
  }

  // ---------- Marco ----------
  function marco() {
    const ts = [['pedidos', 'Pedidos']].concat(ses.rol === 'admin' ? [['productos', 'Productos'], ['sitio', 'Sitio'], ['usuarios', 'Usuarios'], ['actividad', 'Actividad']] : []);
    $('app').innerHTML = '<header class="barra"><div class="ancho barra-in"><a class="logo" href="index.html" title="Ver la página">COLORBLISS</a>'
      + '<nav class="pestanas" aria-label="Secciones">' + ts.map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav>'
      + '<button type="button" class="enlace" data-a="cuenta">' + esc(ses.nombre) + '</button></div></header><main class="ancho cuerpo" id="cuerpo"></main>';
    abrir(tab);
  }
  async function abrir(t) {
    tab = t; const yo = ++turno;
    document.querySelectorAll('.pestanas button').forEach(function (b) { if (b.dataset.t === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('cuerpo').innerHTML = '<p class="cargando" role="status">Cargando…</p>';
    const v = { pedidos: ['pedidos.listar', function (d) { peds = d; pintarPedidos(); }], productos: ['productos.listar', function (d) { prods = d.productos; catsOcultas = d.catsOcultas; verProd = 40; pintarProductos(); }],
      sitio: ['sitio.leer', pintarSitio], usuarios: ['usuarios.listar', function (d) { usuarios = d; pintarUsuarios(); }], actividad: ['actividad.listar', pintarActividad] }[t];
    try { const d = await pedir(v[0]); if (yo === turno) v[1](d); }
    catch (e) { if (yo === turno && $('cuerpo')) $('cuerpo').innerHTML = '<div class="vacio"><b>No se pudo cargar</b><p>' + esc(e.message) + '</p><button type="button" class="btn" data-a="tab" data-t="' + t + '">Volver a intentar</button></div>'; }
  }
  function busca(id, valor, texto) { return '<div class="campo-busca"><svg class="i" aria-hidden="true"><use href="#i-buscar"/></svg><input id="' + id + '" type="search" value="' + esc(valor) + '" placeholder="' + texto + '" aria-label="' + texto + '" autocomplete="off"></div>'; }
  function vacio(t, p) { return '<div class="vacio"><svg class="i" aria-hidden="true"><use href="#i-caja"/></svg><b>' + t + '</b>' + (p ? '<p>' + p + '</p>' : '') + '</div>'; }

  // ---------- Pedidos ----------
  function pintarPedidos() {
    $('cuerpo').innerHTML = '<div class="cab"><h1>Pedidos web</h1>' + busca('q-ped', qPed, 'Código, nombre o teléfono') + '<button type="button" class="btn borde" data-a="tab" data-t="pedidos">Actualizar</button></div><div class="filtro" id="ped-f"></div><div class="lista" id="ped-l"></div>';
    listaPedidos();
  }
  function listaPedidos() {
    const q = norm(qPed);
    const l = peds.pedidos.filter(function (p) { return !q || norm(p.codigo + ' ' + p.nombre + ' ' + p.tel).indexOf(q) >= 0; });
    $('ped-f').innerHTML = ESTADOS.concat('').map(function (e) {
      return '<button type="button" data-a="filtro" data-e="' + e + '" aria-pressed="' + (filtro === e) + '">' + (e ? NOMBRE[e] : 'Todos') + ' <b>' + l.filter(function (p) { return !e || p.estado === e; }).length + '</b></button>';
    }).join('');
    const v = l.filter(function (p) { return !filtro || p.estado === filtro; });
    $('ped-l').innerHTML = !v.length ? vacio(q ? 'No hay pedidos con esa búsqueda' : filtro ? 'No hay pedidos en este estado' : 'Todavía no hay pedidos web', q ? '' : 'Los pedidos nuevos de la página aparecen aquí y en el módulo Pedidos Web de tu sistema.') : v.map(function (p) {
      const wa = 'https://wa.me/57' + p.tel + '?text=' + encodeURIComponent('Hola ' + p.nombre.split(' ')[0] + ', te escribimos de COLORBLISS por tu pedido ' + p.codigo + '.');
      return '<article class="ped' + (p.estado === 'Pendiente' ? ' nuevo' : '') + '"><div><h2>' + esc(p.nombre) + '</h2><p><a href="' + esc(wa) + '" target="_blank" rel="noopener">' + esc(p.tel) + '</a></p><p class="nota">' + esc(p.codigo) + '<br>' + esc(p.fecha) + '</p></div>'
        + '<div><ul>' + p.items.map(function (i) { return '<li>' + i.cant + ' x ' + esc(i.nombre) + '</li>'; }).join('') + '</ul><p class="nota" style="margin-top:6px">' + (p.entrega === 'envio' ? 'Domicilio' : 'Recoge en la tienda') + ', ' + esc(p.pago.toLowerCase()) + (p.nota ? '<br>Nota: ' + esc(p.nota) : '') + '</p>'
        + (p.guia ? '<p class="nota">Guía ' + esc(p.guia) + '</p>' : '') + '</div>'
        + '<div class="der"><strong>' + plata(p.total) + '</strong><select data-ped="' + p.id + '" aria-label="Estado de ' + esc(p.codigo) + '">' + ESTADOS.filter(function (e) { return e !== 'Enviado' || p.entrega === 'envio'; }).map(function (e) { return '<option' + (e === p.estado ? ' selected' : '') + '>' + e + '</option>'; }).join('') + '</select></div></article>';
    }).join('');
  }

  // ---------- Productos ----------
  const FPROD = [['', 'Todos', function () { return true; }], ['sinfoto', 'Sin foto', function (p) { return !p.foto; }], ['destacado', 'Destacados', function (p) { return p.destacado; }], ['oculto', 'Ocultos', function (p) { return !p.visible || catOculta(p); }]];
  function catOculta(p) { return catsOcultas.indexOf(p.cat) >= 0; }
  function pintarProductos() {
    $('cuerpo').innerHTML = '<div class="cab"><h1>Productos</h1>' + busca('q-prod', qProd, 'Buscar producto o categoría') + '<button type="button" class="btn borde" data-a="cats">Categorías</button></div>'
      + '<p class="nota" style="margin:-8px 0 18px">Toca el cuadro de un producto para tomarle fotos o elegir varias de tu galería (hasta 8). Nombre, precio y stock se cambian en el Inventario de tu sistema.</p><div class="filtro" id="prod-f"></div><div id="prod-l"></div>';
    listaProductos();
  }
  function contarProd() {
    if (!$('prod-f')) return;
    const q = norm(qProd), b = prods.filter(function (p) { return !q || norm(p.nombre + ' ' + p.cat).indexOf(q) >= 0; });
    $('prod-f').innerHTML = FPROD.map(function (f) { return '<button type="button" data-a="fprod" data-f="' + f[0] + '" aria-pressed="' + (fProd === f[0]) + '">' + f[1] + ' <b>' + b.filter(f[2]).length + '</b></button>'; }).join('');
  }
  function listaProductos() {
    const q = norm(qProd), b = prods.filter(function (p) { return !q || norm(p.nombre + ' ' + p.cat).indexOf(q) >= 0; });
    contarProd();
    const l = b.filter(FPROD.find(function (f) { return f[0] === fProd; })[2]);
    $('prod-l').innerHTML = !l.length ? vacio(q ? 'No hay productos con esa búsqueda' : fProd === 'sinfoto' ? 'Todos los productos tienen foto' : 'No hay productos aquí') : '<div class="prods">' + l.slice(0, verProd).map(filaProd).join('') + '</div>'
      + (l.length > verProd ? '<div class="mas"><button type="button" class="btn borde" data-a="mas-prod">Mostrar más (' + (l.length - verProd) + ')</button></div>' : '');
  }
  function filaProd(p) {
    const k = function (c, t) { return '<label class="llave"><input type="checkbox" role="switch" data-prod="' + esc(p.id) + '" data-c="' + c + '"' + (p[c] ? ' checked' : '') + ' aria-label="' + t + ': ' + esc(p.nombre) + '">' + t + '</label>'; };
    const n = fotosDe(p).length, cam = '<svg class="i" aria-hidden="true"><use href="#i-camara"/></svg>';
    return '<div class="prod" data-fila="' + esc(p.id) + '">' + (n
      ? '<button type="button" class="foto" data-a="fotos" data-id="' + esc(p.id) + '" aria-label="Fotos de ' + esc(p.nombre) + '">' + cam + '<img src="' + esc(p.foto) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' + (n > 1 ? '<b>' + n + '</b>' : '') + '</button>'
      : '<label class="foto sin">' + cam + '<input type="file" accept="image/*" multiple data-foto="' + esc(p.id) + '" aria-label="Subir fotos: ' + esc(p.nombre) + '"></label>')
      + '<div class="prod-t"><b>' + esc(p.nombre) + '</b><span class="nota">' + esc(p.cat || 'Sin categoría') + (catOculta(p) ? ' (categoría oculta)' : '') + '</span><span>' + (p.precio ? plata(p.precio) : 'Consultar precio') + ', ' + p.stock + ' en stock</span>'
      + (p.foto ? '<button type="button" class="enlace" data-a="fotos" data-id="' + esc(p.id) + '">Agregar o cambiar fotos</button>' : '') + '</div><div class="prod-k">' + k('visible', 'Mostrar') + k('destacado', 'Destacar') + '</div></div>';
  }
  function repintarFila(p) { const f = document.querySelector('[data-fila="' + CSS.escape(p.id) + '"]'); if (f) f.outerHTML = filaProd(p); contarProd(); }
  // Reduce la foto en el telefono antes de enviarla: sube rapido y gasta pocos datos
  function reducir(archivo) {
    return new Promise(function (si, no) {
      const u = URL.createObjectURL(archivo), im = new Image();
      im.onload = function () {
        const k = Math.min(1, 1200 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(u); si(cv.toDataURL('image/jpeg', 0.84).split(',')[1]);
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('Tu teléfono no pudo abrir esa imagen. Prueba con otra foto.')); };
      im.src = u;
    });
  }
  const MAX_FOTOS = 8;
  function fotosDe(p) { return p.fotos || (p.foto ? [p.foto] : []); }
  function ponerFotos(p, l) { p.fotos = l; p.foto = l[0] || ''; repintarFila(p); }
  let subiendo = false;
  async function subirFotos(inp) {
    const p = prods.find(function (x) { return x.id === inp.dataset.foto; }), hay = MAX_FOTOS - fotosDe(p).length;
    const l = Array.from(inp.files), caja = inp.closest('.foto'), van = l.slice(0, hay);
    inp.value = '';
    if (!van.length || subiendo) return;
    subiendo = true; caja.classList.add('sube'); inp.disabled = true;
    let ok = 0, error = l.length > hay ? 'Solo caben ' + MAX_FOTOS + ' fotos por producto.' : '';
    for (let i = 0; i < van.length; i++) {
      if ($('fotos-e')) $('fotos-e').textContent = 'Subiendo ' + (i + 1) + ' de ' + van.length + '…'; else tostada('Subiendo foto ' + (i + 1) + ' de ' + van.length + '…');
      try {
        const d = await pedir('foto.subir', { id: p.id, modo: 'agregar', datos: await reducir(van[i]) });
        if (!d.fotos) { p.fotos = [d.url]; p.foto = d.url; ok++; if (van.length > 1) error = 'Para guardar varias fotos falta actualizar Codigo.gs y publicar una versión nueva.'; break; }
        p.fotos = d.fotos; p.foto = d.fotos[0]; ok++;
      } catch (x) { error = x.message; if (!ses) break; }
    }
    subiendo = false; repintarFila(p);
    if ($('fotos-g') && $('fotos-g').dataset.id === p.id) dialogoFotos(p, error);
    else if (ok && van.length > 1 && $('prod-l')) dialogoFotos(p, error);
    else if (error) tostada(error);
    if (ok && !error) tostada(ok === 1 ? 'Foto guardada' : ok + ' fotos guardadas');
  }
  function dialogoFotos(p, error) {
    const l = fotosDe(p);
    $('dlg-c').innerHTML = '<h2 id="dlg-t" style="font-size:1.4rem">' + esc(p.nombre) + '</h2><p class="nota">La principal es la que sale en el catálogo.</p><div class="fotos" id="fotos-g" data-id="' + esc(p.id) + '">'
      + l.map(function (u, i) { return '<div class="una"><div class="foto"><img src="' + esc(u) + '" alt="Foto ' + (i + 1) + '" referrerpolicy="no-referrer"></div>' + (i ? '<button type="button" class="enlace" data-a="foto-principal" data-u="' + esc(u) + '">Hacer principal</button>' : '<b>Principal</b>') + '<button type="button" class="enlace" data-a="quitar-foto" data-u="' + esc(u) + '" aria-label="Quitar foto ' + (i + 1) + '">Quitar</button></div>'; }).join('')
      + (l.length < MAX_FOTOS ? '<div class="una"><label class="foto sin"><svg class="i" aria-hidden="true"><use href="#i-camara"/></svg><input type="file" accept="image/*" multiple data-foto="' + esc(p.id) + '" aria-label="Agregar fotos"></label><span>Agregar fotos</span></div>' : '')
      + '</div><p class="nota" id="fotos-e" role="status">' + esc(error || l.length + ' de ' + MAX_FOTOS + ' fotos') + '</p><button type="button" class="btn" data-a="cerrar">Listo</button>';
    if (!$('dlg').open) $('dlg').showModal();
  }

  function dialogoCats() {
    const n = {};
    prods.forEach(function (p) { if (p.cat) n[p.cat] = (n[p.cat] || 0) + 1; });
    $('dlg-c').innerHTML = '<h2 id="dlg-t" style="font-size:1.4rem">Categorías en la página</h2><p class="nota">Apaga las que son de uso interno, como reparaciones. No cambia nada en tu inventario.</p><div class="cats">'
      + Object.keys(n).sort(function (x, y) { return x.localeCompare(y, 'es'); }).map(function (c) { return '<label class="llave"><input type="checkbox" role="switch" data-cat="' + esc(c) + '"' + (catsOcultas.indexOf(c) < 0 ? ' checked' : '') + '><span>' + esc(c) + ' <small class="nota">' + n[c] + '</small></span></label>'; }).join('')
      + '</div><button type="button" class="btn" data-a="cerrar">Listo</button>';
    $('dlg').showModal();
  }

  // ---------- Sitio ----------
  function pintarSitio(d) {
    const s = d.sitio, k = d.sistema;
    const llave = function (id, t) { return '<label class="llave"><input type="checkbox" role="switch" id="s-' + id + '"' + (s[id] ? ' checked' : '') + '>' + t + '</label>'; };
    const area = function (id, t, max, ay) { return '<label class="campo">' + t + '<textarea id="s-' + id + '" rows="3" maxlength="' + max + '">' + esc(s[id]) + '</textarea>' + (ay ? '<small>' + ay + '</small>' : '') + '</label>'; };
    $('cuerpo').innerHTML = '<div class="cab"><h1>Datos del sitio</h1></div><form id="f-sitio" class="ajustes" novalidate>'
      + '<div class="ficha"><h2 style="font-size:1.2rem">Ventas</h2>' + llave('recibePedidos', 'Recibir pedidos en la página') + campo('s-mensajeCerrado', 'Mensaje cuando no recibes pedidos', s.mensajeCerrado, 'maxlength="160"')
      + llave('envios', 'Ofrecer domicilio') + llave('credito', 'Anunciar compra a crédito') + campo('s-correoAvisos', 'Correo para avisarte de cada pedido', s.correoAvisos, 'type="email"', 'No se muestra en la página. Déjalo vacío si no quieres avisos.') + '</div>'
      + '<div class="ficha"><h2 style="font-size:1.2rem">Contacto</h2><p class="nota">Se toman de Configuración en tu sistema:<br><b>' + esc(k.nombre || 'Sin nombre') + '</b><br>' + esc(k.direccion || 'Sin dirección') + '<br>' + esc(k.telefono || 'Sin teléfono') + '</p>'
      + campo('s-whatsapp', 'WhatsApp, si es distinto al teléfono', s.whatsapp, 'type="tel" inputmode="numeric"') + area('horario', 'Horario', 240, 'Una línea por cada horario.') + campo('s-mapa', 'Enlace de Google Maps', s.mapa, 'type="url" placeholder="https://"') + '</div>'
      + '<div class="ficha ancha"><h2 style="font-size:1.2rem">Presentación y redes</h2>' + area('nosotros', 'Sobre el negocio', 700)
      + '<div class="ajustes">' + campo('s-instagram', 'Instagram', s.instagram, 'type="url" placeholder="https://"') + campo('s-facebook', 'Facebook', s.facebook, 'type="url" placeholder="https://"') + campo('s-tiktok', 'TikTok', s.tiktok, 'type="url" placeholder="https://"') + '</div></div>'
      + '<div class="ancha"><p class="error" id="s-error" role="alert" style="margin-bottom:10px"></p><button class="btn" type="submit">Guardar cambios</button></div></form>';
  }
  async function guardarSitio(b) {
    const d = {};
    ['recibePedidos', 'envios', 'credito'].forEach(function (k) { d[k] = $('s-' + k).checked; });
    ['mensajeCerrado', 'correoAvisos', 'whatsapp', 'horario', 'mapa', 'nosotros', 'instagram', 'facebook', 'tiktok'].forEach(function (k) { d[k] = $('s-' + k).value.trim(); });
    $('s-error').textContent = '';
    try { await ocupado(b, function () { return pedir('sitio.guardar', d); }); tostada('Cambios guardados'); }
    catch (e) { if ($('s-error')) $('s-error').textContent = e.message; }
  }

  // ---------- Usuarios y actividad ----------
  function rol(r) { return r === 'admin' ? 'Administrador' : 'Operador'; }
  function pintarUsuarios() {
    $('cuerpo').innerHTML = '<div class="cab"><h1>Usuarios</h1><button type="button" class="btn" data-a="usuario">Agregar usuario</button></div><p class="nota" style="margin:-8px 0 18px">El operador solo ve y actualiza pedidos. El administrador puede hacer todo.</p>'
      + '<div class="tabla"><table><thead><tr><th>Nombre</th><th>Usuario</th><th>Permiso</th><th>Acceso</th><th></th></tr></thead><tbody>' + usuarios.map(function (u) {
        return '<tr><td><b>' + esc(u.nombre) + '</b></td><td>' + esc(u.usuario) + '</td><td>' + rol(u.rol) + '</td><td>' + (u.activo ? 'Activo' : 'Desactivado') + '</td><td class="num"><button type="button" class="enlace" data-a="usuario" data-u="' + esc(u.usuario) + '">Editar</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function dialogoUsuario(id) {
    const u = usuarios.find(function (x) { return x.usuario === id; });
    $('dlg-c').innerHTML = '<form id="f-usuario" novalidate style="display:grid;gap:16px" data-nuevo="' + (u ? '' : '1') + '"><h2 id="dlg-t" style="font-size:1.4rem">' + (u ? 'Editar usuario' : 'Agregar usuario') + '</h2>' + campo('u-nombre', 'Nombre', u ? u.nombre : '', 'maxlength="60"')
      + campo('u-usuario', 'Usuario', u ? u.usuario : '', 'autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="30"' + (u ? ' readonly' : ''))
      + '<label class="campo">Permiso<select id="u-rol"><option value="operador">Operador</option><option value="admin"' + (u && u.rol === 'admin' ? ' selected' : '') + '>Administrador</option></select></label>'
      + campo('u-clave', u ? 'Contraseña nueva (opcional)' : 'Contraseña', '', 'type="password" autocomplete="new-password"', 'Mínimo 10 caracteres, con letras y números.')
      + (u ? '<label class="llave"><input type="checkbox" role="switch" id="u-activo"' + (u.activo ? ' checked' : '') + '>Puede entrar</label>' : '')
      + '<p class="error" id="d-error" role="alert"></p><div class="par"><button type="button" class="btn borde" data-a="cerrar">Cancelar</button><button type="submit" class="btn">Guardar</button></div></form>';
    $('dlg').showModal();
  }
  function dialogoCuenta() {
    $('dlg-c').innerHTML = '<form id="f-clave" novalidate style="display:grid;gap:16px"><h2 id="dlg-t" style="font-size:1.4rem">' + esc(ses.nombre) + '</h2><p class="nota">' + rol(ses.rol) + '</p>'
      + campo('c-actual', 'Contraseña actual', '', 'type="password" autocomplete="current-password"') + campo('c-nueva', 'Contraseña nueva', '', 'type="password" autocomplete="new-password"', 'Mínimo 10 caracteres, con letras y números.')
      + '<p class="error" id="d-error" role="alert"></p><button type="submit" class="btn">Cambiar contraseña</button><button type="button" class="btn borde" data-a="salir">Cerrar sesión</button><button type="button" class="enlace" data-a="cerrar">Volver</button></form>';
    $('dlg').showModal();
  }
  function pintarActividad(d) {
    $('cuerpo').innerHTML = '<div class="cab"><h1>Actividad</h1></div>' + (!d.length ? vacio('Sin actividad todavía') : '<div class="tabla"><table><thead><tr><th>Fecha</th><th>Usuario</th><th>Qué hizo</th></tr></thead><tbody>'
      + d.map(function (x) { return '<tr><td style="white-space:nowrap">' + esc(x.fecha) + '</td><td>' + esc(x.usuario) + '</td><td>' + esc(x.que) + '</td></tr>'; }).join('') + '</tbody></table></div><p class="nota" style="margin-top:12px">Se guardan los últimos 50 movimientos.</p>');
  }

  // ---------- Eventos ----------
  document.addEventListener('click', async function (e) {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'tab') abrir(b.dataset.t);
    if (a === 'primero') entrada('', true);
    if (a === 'entrada') entrada();
    if (a === 'filtro') { filtro = b.dataset.e; listaPedidos(); }
    if (a === 'fprod') { fProd = b.dataset.f; verProd = 40; listaProductos(); }
    if (a === 'cats') dialogoCats();
    if (a === 'fotos') dialogoFotos(prods.find(function (x) { return x.id === b.dataset.id; }));
    if ((a === 'quitar-foto' || a === 'foto-principal') && !subiendo) {
      const p = prods.find(function (x) { return x.id === $('fotos-g').dataset.id; }), quita = a === 'quitar-foto';
      if (quita && !confirm('¿Quitar esta foto?')) return;
      try {
        const d = await ocupado(b, function () { return pedir(quita ? 'foto.quitar' : 'foto.principal', { id: p.id, url: b.dataset.u }); });
        ponerFotos(p, d.fotos || []); if ($('dlg').open) dialogoFotos(p);
      } catch (x) { if ($('fotos-e')) $('fotos-e').textContent = x.message; }
    }
    if (a === 'mas-prod') { verProd += 40; listaProductos(); }
    if (a === 'usuario') dialogoUsuario(b.dataset.u);
    if (a === 'cuenta') dialogoCuenta();
    if (a === 'cerrar') $('dlg').close();
    if (a === 'salir') { try { await ocupado(b, function () { return pedir('sesion.salir'); }); } catch (x) {} recordar(null); peds = prods = null; if ($('dlg').open) $('dlg').close(); entrada(); }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'q-ped') { qPed = e.target.value; listaPedidos(); }
    if (e.target.id === 'q-prod') { qProd = e.target.value; verProd = 40; listaProductos(); }
  });
  document.addEventListener('change', async function (e) {
    const t = e.target;
    if (t.dataset.ped) {
      const p = peds.pedidos.find(function (x) { return x.id === Number(t.dataset.ped); }), antes = p.estado;
      t.disabled = true;
      try { await pedir('pedidos.estado', { id: p.id, estado: t.value }); p.estado = t.value; tostada(p.codigo + ' pasó a ' + t.value.toLowerCase()); if ($('ped-l')) listaPedidos(); }
      catch (x) { t.value = antes; t.disabled = false; tostada(x.message); }
    }
    if (t.dataset.foto) return subirFotos(t);
    if (t.dataset.cat) {
      const c = t.dataset.cat, v = t.checked; t.disabled = true;
      try { await pedir('productos.categoria', { cat: c, visible: v }); catsOcultas = catsOcultas.filter(function (x) { return x !== c; }).concat(v ? [] : c); if ($('prod-l')) listaProductos(); }
      catch (x) { t.checked = !v; tostada(x.message); }
      t.disabled = false;
    }
    if (t.dataset.prod) {
      const p = prods.find(function (x) { return x.id === t.dataset.prod; }), c = t.dataset.c, v = t.checked, d = { id: p.id }; d[c] = v;
      t.disabled = true;
      try { await pedir('productos.mostrar', d); p[c] = v; tostada(c === 'visible' ? (v ? 'Se muestra en la página' : 'Ya no se muestra en la página') : (v ? 'Agregado a destacados' : 'Quitado de destacados')); }
      catch (x) { t.checked = !v; tostada(x.message); }
      t.disabled = false;
    }
  });
  document.addEventListener('error', function (e) {
    const t = e.target; if (!t.matches || !t.matches('.foto img')) return;
    const m = !t.dataset.otra && t.src.match(/lh3\.googleusercontent\.com\/d\/([\w-]+)/);
    if (m) { t.dataset.otra = '1'; t.src = 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w400'; } else t.remove();
  }, true);
  document.addEventListener('submit', async function (e) {
    e.preventDefault();
    const id = e.target.id, b = e.target.querySelector('[type=submit]'), v = function (k) { return $(k).value; };
    if (id === 'f-sitio') return guardarSitio(b);
    const err = $(id === 'f-entrar' || id === 'f-primero' ? 'e-error' : 'd-error');
    err.textContent = '';
    try {
      if (id === 'f-entrar') { recordar(await ocupado(b, function () { return pedir('sesion.entrar', { usuario: v('e-usuario'), clave: v('e-clave') }); })); tab = 'pedidos'; marco(); }
      if (id === 'f-primero') { recordar(await ocupado(b, function () { return pedir('sesion.primerAcceso', { codigo: v('e-codigo'), nombre: v('e-nombre'), usuario: v('e-usuario'), clave: v('e-clave') }); })); tab = 'pedidos'; marco(); }
      if (id === 'f-usuario') {
        const nuevo = e.target.dataset.nuevo === '1';
        usuarios = await ocupado(b, function () { return pedir('usuarios.guardar', { nuevo: nuevo, usuario: v('u-usuario'), nombre: v('u-nombre'), rol: v('u-rol'), clave: v('u-clave'), activo: nuevo || $('u-activo').checked }); });
        $('dlg').close(); pintarUsuarios(); tostada('Usuario guardado');
      }
      if (id === 'f-clave') { recordar(await ocupado(b, function () { return pedir('sesion.clave', { actual: v('c-actual'), nueva: v('c-nueva') }); })); $('dlg').close(); tostada('Contraseña cambiada'); }
    } catch (x) { if (err.isConnected) err.textContent = x.message; }
  });

  if (ses && ses.token) marco(); else entrada();
})();
