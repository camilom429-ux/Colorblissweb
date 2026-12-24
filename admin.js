/* COLORBLISS - panel de administracion web */
(function () {
  'use strict';
  const API = (window.COLORBLISS || {}).api || '';
  const $ = function (id) { return document.getElementById(id); };
  const ESTADOS = ['Pendiente', 'En Proceso', 'Enviado', 'Terminado', 'Cancelado'];
  const NOMBRE = { 'Pendiente': 'Pendientes', 'En Proceso': 'En proceso', 'Terminado': 'Terminados', 'Enviado': 'Enviados', 'Cancelado': 'Cancelados' };
  let ses = null, tab = 'pedidos', turno = 0;
  let peds = null, filtro = 'Pendiente', qPed = '', prods = null, qProd = '', verProd = 40, usuarios = [];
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
      + '<span class="marca"><img src="https://i.postimg.cc/dVWPqKjd/colorbliss.png" alt="" width="34" height="34">COLORBLISS</span>'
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
    $('app').innerHTML = '<header class="barra"><div class="ancho barra-in"><a class="marca" href="index.html"><img src="https://i.postimg.cc/dVWPqKjd/colorbliss.png" alt="" width="34" height="34"><span>COLORBLISS</span></a>'
      + '<nav class="pestanas" aria-label="Secciones">' + ts.map(function (t) { return '<button type="button" data-a="tab" data-t="' + t[0] + '"' + (t[0] === tab ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }).join('') + '</nav>'
      + '<button type="button" class="enlace" data-a="cuenta">' + esc(ses.nombre) + '</button></div></header><main class="ancho cuerpo" id="cuerpo"></main>';
    abrir(tab);
  }
  async function abrir(t) {
    tab = t; const yo = ++turno;
    document.querySelectorAll('.pestanas button').forEach(function (b) { if (b.dataset.t === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    $('cuerpo').innerHTML = '<p class="cargando" role="status">Cargando…</p>';
    const v = { pedidos: ['pedidos.listar', function (d) { peds = d; pintarPedidos(); }], productos: ['productos.listar', function (d) { prods = d; verProd = 40; pintarProductos(); }],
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
  function pintarProductos() {
    $('cuerpo').innerHTML = '<div class="cab"><h1>Productos en la página</h1>' + busca('q-prod', qProd, 'Buscar producto o categoría') + '</div><p class="nota" style="margin:-8px 0 18px">Aquí decides qué se ve. Nombre, precio, foto y stock se cambian en el Inventario de tu sistema.</p><div id="prod-l"></div>';
    listaProductos();
  }
  function listaProductos() {
    const q = norm(qProd), l = prods.filter(function (p) { return !q || norm(p.nombre + ' ' + p.cat).indexOf(q) >= 0; });
    $('prod-l').innerHTML = !l.length ? vacio('No hay productos con esa búsqueda') : '<div class="tabla"><table><thead><tr><th>Producto</th><th class="num">Precio</th><th class="num">Stock</th><th>En la página</th><th>Destacado</th></tr></thead><tbody>'
      + l.slice(0, verProd).map(function (p) {
        const k = function (c, t) { return '<label class="llave"><input type="checkbox" role="switch" data-prod="' + esc(p.id) + '" data-c="' + c + '"' + (p[c] ? ' checked' : '') + ' aria-label="' + t + ': ' + esc(p.nombre) + '"></label>'; };
        return '<tr><td><b>' + esc(p.nombre) + '</b><br><span class="nota">' + esc(p.cat || 'Sin categoría') + (p.foto ? '' : ', sin foto') + '</span></td><td class="num">' + (p.precio ? plata(p.precio) : 'Consultar') + '</td><td class="num">' + p.stock + '</td><td>' + k('visible', 'Mostrar') + '</td><td>' + k('destacado', 'Destacar') + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (l.length > verProd ? '<div class="mas"><button type="button" class="btn borde" data-a="mas-prod">Mostrar más (' + (l.length - verProd) + ')</button></div>' : '');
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
    if (t.dataset.prod) {
      const p = prods.find(function (x) { return x.id === t.dataset.prod; }), c = t.dataset.c, v = t.checked, d = { id: p.id }; d[c] = v;
      t.disabled = true;
      try { await pedir('productos.mostrar', d); p[c] = v; tostada(c === 'visible' ? (v ? 'Se muestra en la página' : 'Ya no se muestra en la página') : (v ? 'Agregado a destacados' : 'Quitado de destacados')); }
      catch (x) { t.checked = !v; tostada(x.message); }
      t.disabled = false;
    }
  });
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
