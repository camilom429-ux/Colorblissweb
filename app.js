/* COLORBLISS - sitio publico */
(function () {
  'use strict';
  const API = (window.COLORBLISS || {}).api || '';
  const LISTA = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(API);
  const $ = function (id) { return document.getElementById(id); };
  const POR_PAGINA = 24, MAX = 50;
  let D = null;                                   // negocio, sitio, productos
  let porId = {}, FAM = [];
  let ruta = { v: '', arg: '' }, donde = {}, porEnlace = true, primera = true;
  let f = { q: '', fam: '', cat: '', orden: 'sugeridos', hay: false, ver: POR_PAGINA };
  let carro = leer('cb_carro', []).filter(function (x) { return x && x.id && x.cant >= 1; });
  let enviando = false, hecho = null, cantFicha = 1;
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

  // ---------- Nombres y familias ----------
  // El inventario guarda los nombres en mayusculas; aqui solo cambia como se leen, no el dato.
  const MARCAS = { iphone: 'iPhone', ipad: 'iPad', ipod: 'iPod', airpods: 'AirPods', samsung: 'Samsung', xiaomi: 'Xiaomi', redmi: 'Redmi', huawei: 'Huawei', motorola: 'Motorola', honor: 'Honor', tecno: 'Tecno', infinix: 'Infinix',
    oppo: 'OPPO', vivo: 'Vivo', realme: 'Realme', nokia: 'Nokia', harvic: 'Harvic', tigo: 'Tigo', movistar: 'Movistar', claro: 'Claro', note: 'Note', plus: 'Plus', ultra: 'Ultra', lite: 'Lite', max: 'Max', pro: 'Pro', magsafe: 'MagSafe', poco: 'Poco', moto: 'Moto' };
  const MENORES = /^(de|del|la|las|el|los|con|sin|para|por|en|a|y|o|al|un|una)$/;
  function bonito(s) {
    let i = 0;
    return String(s == null ? '' : s).replace(/[A-ZÁÉÍÓÚÜÑ]+(?![A-ZÁÉÍÓÚÜÑ\da-záéíóúñ])/g, function (w, k, t) {
      const pri = i++ === 0 && k === 0, m = w.toLowerCase(), pega = /[\da-z.]/i.test(t[k - 1] || '');
      if (pega) return w;
      if (MARCAS[m]) return MARCAS[m];
      if (MENORES.test(m)) return pri ? w[0] + m.slice(1) : m;
      return w.length < 4 ? w : pri ? w[0] + m.slice(1) : m;
    });
  }
  // [clave, nombre, dibujo, color del logo, palabras]. Se mira primero la categoria del inventario y luego el nombre.
  const FAMILIAS = [
    ['forros', 'Forros y estuches', 'funda', 1, /\b(forros?|fundas?|estuches?|case|carcasas?|silicon|silicona)\b/],
    ['audifonos', 'Audífonos', 'audifono', 5, /audifono|auricular|diadema|manos libres|air ?pod/],
    ['cargadores', 'Cargadores', 'cargador', 4, /cargador|adaptador|\bcubo\b|enchufe/],
    ['cables', 'Cables', 'cable', 2, /\bcables?\b/],
    ['power-banks', 'Power banks', 'bateria', 3, /\bpower|bateria|\bpilas?\b/],
    ['parlantes', 'Parlantes', 'parlante', 0, /parlante|bocina|altavoz|speaker|\bradio\b|cabina/],
    ['vidrios', 'Vidrios y protectores', 'vidrio', 6, /vidrio|templado|\bmica\b|protector|hidrogel/],
    ['mugs', 'Mugs y termos', 'taza', 6, /\bmugs?\b|termo|posillo|pocillo|peltre|\bvasos?\b/],
    ['llaveros', 'Llaveros', 'llavero', 3, /llavero/],
    ['juegos', 'Consolas y juguetes', 'juego', 5, /consola|juguete|control|gamepad|joystick/],
    ['computador', 'Computador', 'mouse', 2, /mouse|teclado|\bpad\b/],
    ['tv', 'Televisión', 'tv', 0, /\btv\b|\btdt\b|\bhdmi\b/],
    ['relojes', 'Relojes', 'reloj', 4, /reloj|watch|manilla|pulso/],
    ['memorias', 'Memorias', 'memoria', 1, /memoria|\busb\b|\bsd\b/],
    ['soportes', 'Soportes y trípodes', 'soporte', 3, /soporte|holder|\bbase\b|tripode/],
    ['luces', 'Luces', 'luz', 4, /\bluz\b|\baro\b|lampara|\bled\b/],
    ['otros', 'Más accesorios', 'otro', 0, /$^/]];
  function familia(p) {
    const c = norm(p.cat), n = norm(p.nombre);
    return FAMILIAS.find(function (x) { return x[4].test(c); }) || FAMILIAS.find(function (x) { return x[4].test(n); }) || FAMILIAS[FAMILIAS.length - 1];
  }
  function dib(id) { return '<svg aria-hidden="true"><use href="#p-' + id + '"/></svg>'; }
  function imagen(p, viva) {
    return '<div class="pack-img" style="--c:' + color(p) + '">' + dib(p.fam[2])
      + (p.foto ? '<img src="' + esc(p.foto) + '" alt="' + (viva ? esc(bonito(p.nombre)) : '') + '"' + (viva ? '' : ' loading="lazy"') + ' decoding="async" referrerpolicy="no-referrer" data-foto>' : '') + '</div>';
  }
  function color(p) { return 'var(--c' + p.fam[3] + ')'; }
  function precio(p) { return p.precio > 0 ? '<span class="precio">' + plata(p.precio) + '</span>' : '<span class="precio sin">Consultar precio</span>'; }
  function hayTxt(p) { return p.hay === 0 ? '<span class="hay">Agotado</span>' : p.hay === 1 ? '<span class="hay pocas">Quedan pocas</span>' : '<span class="hay">Disponible</span>'; }
  function seVende(p) { return p.hay > 0 && p.precio > 0; }

  function pack(p) {
    const c = enCarro(p.id);
    return '<article class="pack' + (p.hay ? '' : ' agotado') + '" style="--c:' + color(p) + '"><div class="pack-cab"></div>' + imagen(p)
      + '<div class="pack-txt"><h3 class="pack-nom"><a href="#/producto/' + encodeURIComponent(p.id) + '">' + esc(bonito(p.nombre)) + '</a></h3>'
      + hayTxt(p) + '<div class="pack-pie">' + precio(p)
      + (seVende(p) ? '<button type="button" class="agrega' + (c ? ' en' : '') + '" data-hacer="agregar" data-id="' + esc(p.id) + '" aria-label="Agregar ' + esc(bonito(p.nombre)) + (c ? ', llevas ' + c.cant : '') + '">' + (c ? c.cant : ico('i-mas')) + '</button>' : '')
      + '</div></div></article>';
  }

  // ---------- Carga ----------
  async function cargar() {
    if (!LISTA) return fallo('Falta conectar la página. Pega la URL de la API en el archivo config.js.', false);
    const g = leer('cb_catalogo', null);
    if (g && g.d && g.d.productos && Date.now() - g.t < 86400000) poner(g.d);       // se ve al instante lo ultimo cargado
    else { $('packs').innerHTML = $('destacados').innerHTML = '<div class="hueso"></div>'.repeat(8); }
    try {
      const d = await pedir('');
      const crudo = D ? JSON.stringify(leer('cb_catalogo', {}).d) : '';
      guardar('cb_catalogo', { t: Date.now(), d: d });
      $('cat-aviso').hidden = true;
      if (!D || JSON.stringify(d) !== crudo) poner(d);
    } catch (e) {
      if (D) { $('cat-aviso').textContent = 'No pudimos actualizar el catálogo. Los precios y existencias pueden haber cambiado; los confirmamos al recibir tu pedido.'; $('cat-aviso').hidden = false; }
      else fallo(e.message, true);
    }
  }
  function fallo(t, reintentar) {
    $('cat-cuenta').textContent = '';
    const h = '<div class="vacio">' + ico('i-caja') + '<b>No se cargó el catálogo</b><p>' + esc(t) + '</p>' + (reintentar ? '<button type="button" class="btn" data-hacer="recargar">Volver a intentar</button>' : '') + '</div>';
    $('packs').innerHTML = $('destacados').innerHTML = h;
    if (ruta.v === 'producto' || ruta.v === 'finalizar') $('v-' + ruta.v).innerHTML = h;
  }

  function poner(d) {
    D = d; porId = Object.create(null);
    const n = {};
    d.productos.forEach(function (p) { porId[p.id] = p; p.fam = familia(p); p.txt = norm(p.nombre + ' ' + p.cat + ' ' + p.fam[1]); n[p.fam[0]] = (n[p.fam[0]] || 0) + 1; });
    FAM = FAMILIAS.filter(function (x) { return n[x[0]]; }).map(function (x) { return { k: x[0], nombre: x[1], dib: x[2], c: x[3], n: n[x[0]] }; })
      .sort(function (a, b) { return (a.k === 'otros') - (b.k === 'otros') || b.n - a.n; });
    document.querySelectorAll('[data-negocio]').forEach(function (e) { e.textContent = d.negocio.nombre; });
    pintarInicio(); pintarModos(); pintarContacto(); contarCarro();
    if (!d.sitio.envios) form.entrega = 'tienda';
    if ($('dlg-carro').open) pintarCarro();
    // Si alguien ya esta escribiendo sus datos no se le redibuja el formulario
    if (ruta.v !== 'finalizar' || !$('form-datos')) mostrar();
  }

  function subcats(fam) {
    const n = Object.create(null);
    D.productos.forEach(function (p) { if (p.cat && p.fam[0] === fam) n[p.cat] = (n[p.cat] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; });
  }
  function puntos(p) { return (p.top ? 8 : 0) + (p.hay ? 4 : 0) + (p.precio ? 2 : 0) + (p.foto ? 1 : 0); }
  function sugeridos(l) { return l.slice().sort(function (a, b) { return puntos(b) - puntos(a) || Number(b.id) - Number(a.id); }); }

  function pintarInicio() {
    // Uno por familia para que se vea variedad; despues se completa
    const l = sugeridos(D.productos.filter(seVende)), vistas = {}, r = [];
    l.forEach(function (p) { if (r.length < 9 && (p.top || !vistas[p.fam[0]])) { vistas[p.fam[0]] = 1; r.push(p); } });
    l.forEach(function (p) { if (r.length < 9 && r.indexOf(p) < 0) r.push(p); });
    ponerRiel($('destacados'), r.length ? r.concat(l.filter(function (p) { return r.indexOf(p) < 0; }).slice(0, 14 - r.length)).map(pack).join('') : '<div class="vacio"><b>Todavía no hay productos publicados</b></div>');
    $('rieles').innerHTML = FAM.filter(function (x) { return x.k !== 'otros' && x.k !== 'forros' && x.n > 3; }).slice(0, 3).map(function (x) {
      return '<div class="ancho bloque"><div class="riel-cab"><h2>' + x.nombre + '</h2><a href="#/catalogo/' + x.k + '">Ver ' + plural(x.n, 'producto', 'productos') + '</a><div class="flechas"><button type="button" data-hacer="riel" data-de="riel-' + x.k + '" data-d="-1" aria-label="Ver anteriores">' + ico('i-izq') + '</button><button type="button" data-hacer="riel" data-de="riel-' + x.k + '" data-d="1" aria-label="Ver siguientes">' + ico('i-der') + '</button></div></div>'
        + '<div class="riel" id="riel-' + x.k + '" tabindex="0" role="region" aria-label="' + x.nombre + '">' + l.filter(function (p) { return p.fam[0] === x.k; }).slice(0, 12).map(pack).join('') + '</div></div>';
    }).join('');
    document.querySelectorAll('.riel').forEach(function (e) { mirar.observe(e); });
    pintarMarcas();
    // Las siete familias con mas productos, en el orden de colores del logo
    const orden = [5, 4, 3, 2, 0, 6, 1], g = FAM.filter(function (x) { return x.k !== 'otros'; }).filter(function (x, i, l) { return l.findIndex(function (y) { return y.c === x.c; }) === i; }).slice(0, 7).sort(function (a, b) { return orden.indexOf(a.c) - orden.indexOf(b.c); });
    $('familias').innerHTML = g.map(function (x) { return '<a href="#/catalogo/' + x.k + '" style="--c:var(--c' + x.c + ')">' + dib(x.dib) + '<b>' + x.nombre + '</b><small>' + plural(x.n, 'producto', 'productos') + '</small></a>'; }).join('')
      + '<a href="#/catalogo" style="--c:var(--tinta)">' + dib('otro') + '<b>Todo el catálogo</b><small>' + plural(D.productos.length, 'producto', 'productos') + '</small></a>';
  }

  function ponerRiel(e, h) { e.innerHTML = h; e.scrollLeft = 0; }
  // Al aparecer un riel, sus empaques se mecen una vez
  const mirar = new IntersectionObserver(function (l) { l.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('entra'); mirar.unobserve(x.target); setTimeout(function () { x.target.classList.remove('entra'); }, 1000); } }); }, { threshold: .3 });

  const QUIETO = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---------- Fondo de la portada: trazos de pintura que siguen el cursor o el dedo ----------
  (function () {
    const c = $('pintura');
    const g = c.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!g) return;      // sin WebGL queda el degradado del CSS
    const FR = `precision highp float;
uniform vec2 R; uniform float T,A,M; uniform vec2 P;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec3 tono(int i){if(i==0)return vec3(.93,.23,.21);if(i==1)return vec3(1.,.53,.11);if(i==2)return vec3(1.,.85,.22);if(i==3)return vec3(.16,.73,.41);if(i==4)return vec3(.16,.59,.90);if(i==5)return vec3(.42,.32,.96);if(i==6)return vec3(.64,.23,.81);return vec3(.93,.17,.54);}
void main(){
 vec2 u=gl_FragCoord.xy/R; float as=R.x/R.y; vec2 p=u; if(M>.5){p=vec2(1.-u.y,u.x);} // en celular los trazos bajan
 float L=M>.5?1./as:as; float x=p.x*L;
 float y=p.y; vec2 q=(M>.5?vec2(1.-P.y,P.x):P); vec2 d=vec2((p.x-q.x)*L,p.y-q.y);
 float cerca=exp(-dot(d,d)*7.); y-=d.y*cerca*.75;
 vec3 col=vec3(.082,.055,.24);
 float ab=smoothstep(.05,.95,p.x);
 float cen=.16+.40*ab+.12*sin(x*1.9-T*.32)+.05*sin(x*3.7+T*.21);
 float s=mix(.035,.125,ab);
 for(int i=0;i<8;i++){
  float k=float(i); float act=exp(-(k-A)*(k-A)*1.4);
  float yy=cen+(3.5-k)*s+.022*sin(x*2.6+k*1.3+T*.45);
  float w=s*(.50+.42*act);
  float e=(y-yy)/w;
  float fib=n(vec2(x*1.3-T*.10+k*9.,e*9.+k*17.)); float fin=n(vec2(x*2.4-T*.14,e*30.+k*31.));
  float borde=abs(e)+(fib-.5)*.42+(fin-.5)*.16;
  float m=1.-smoothstep(.90,.985,borde);
  float som=1.-smoothstep(.8,1.55,abs(e+.35));
  col*=1.-.34*som*(1.-m);
  vec3 t=tono(i)*(.80+.30*fib+.14*fin); t+=.16*pow(max(0.,1.-abs(e-.35)),3.);
  col=mix(col,t,m);
 }
 gl_FragColor=vec4(col,1.);}`;
    function sh(t, s) { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; }
    const pr = g.createProgram();
    g.attachShader(pr, sh(g.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FR)); g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) return;
    g.useProgram(pr); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const la = g.getAttribLocation(pr, 'a'); g.enableVertexAttribArray(la); g.vertexAttribPointer(la, 2, g.FLOAT, false, 0, 0);
    const U = {}; ['R', 'T', 'A', 'M', 'P'].forEach(function (k) { U[k] = g.getUniformLocation(pr, k); });
    let ver = false, act = 3.5, px = .75, py = .5, mx = .75, my = .5, t = 0, antes = 0, corre = false;
    function medir() {
      const k = Math.min(1, 1100 / Math.max(c.clientWidth, c.clientHeight, 1)) * Math.min(1.25, window.devicePixelRatio || 1);
      const w = Math.round(c.clientWidth * k), hh = Math.round(c.clientHeight * k);
      if (w && (c.width !== w || c.height !== hh)) { c.width = w; c.height = hh; g.viewport(0, 0, w, hh); }
    }
    function cuadro(ms) {
      if (!ver || document.hidden) { corre = false; return; }
      const dt = Math.min(.05, (ms - antes) / 1000 || 0); antes = ms; t += dt;
      act = 3.5 - 3.5 * Math.cos(t * .28);      // el trazo ancho recorre los colores px += (mx - px) * Math.min(1, dt * 5); py += (my - py) * Math.min(1, dt * 5);
      if (QUIETO) { act = 5; t = 6; }
      medir();
      g.uniform2f(U.R, c.width, c.height); g.uniform1f(U.T, t); g.uniform1f(U.A, act); g.uniform1f(U.M, c.width < c.height * .9 ? 1 : 0); g.uniform2f(U.P, px, py);
      g.drawArrays(g.TRIANGLES, 0, 3);
      if (QUIETO) corre = false; else requestAnimationFrame(cuadro);
    }
    function andar() { if (!corre) { corre = true; antes = performance.now(); requestAnimationFrame(cuadro); } }
    // Solo trabaja mientras la portada esta a la vista
    new IntersectionObserver(function (l) { ver = l[l.length - 1].isIntersecting; if (ver) andar(); }).observe(c);
    document.addEventListener('visibilitychange', function () { if (ver) andar(); });
    window.addEventListener('resize', function () { if (ver) andar(); });
    if (!QUIETO) $('portada').addEventListener('pointermove', function (e) { const b = c.getBoundingClientRect(); mx = (e.clientX - b.left) / b.width; my = 1 - (e.clientY - b.top) / b.height; }, { passive: true });
  })();

  // ---------- Buscar por celular ----------
  const CELULARES = [['iPhone', /iphone/], ['Samsung', /samsung/], ['Xiaomi', /xiaomi|redmi|\bpoco\b/], ['Motorola', /motorola|\bmoto\b/], ['Huawei', /huawei/], ['Honor', /honor/], ['OPPO', /\boppo\b/], ['Vivo', /\bvivo\b/], ['Tecno', /tecno/], ['Infinix', /infinix/], ['Realme', /realme/]];
  let bcMarca = '';
  function deCelular(m) { const x = CELULARES.find(function (c) { return c[0] === m; }); return D.productos.filter(function (p) { return (p.fam[0] === 'forros' || p.fam[0] === 'vidrios') && x[1].test(p.txt); }); }
  function pintarMarcas() {
    const l = CELULARES.map(function (c) { return [c[0], deCelular(c[0]).length]; }).filter(function (c) { return c[1]; }).sort(function (x, y) { return y[1] - x[1]; });
    $('busca-cel').hidden = l.length < 2;
    if (l.length < 2) return;
    if (!l.some(function (c) { return c[0] === bcMarca; })) bcMarca = l[0][0];
    $('marcas').innerHTML = l.map(function (c) { return '<button type="button" data-hacer="marca" data-m="' + c[0] + '" aria-pressed="' + (c[0] === bcMarca) + '">' + c[0] + '</button>'; }).join('');
    pintarCelular();
  }
  function pintarCelular() {
    const q = $('bc-modelo').value.trim(), l = sugeridos(deCelular(bcMarca).filter(buscador(q)));
    const wa = waEnlace('Hola, busco forro o vidrio para ' + bcMarca + ' ' + q);
    $('bc-n').textContent = l.length ? plural(l.length, 'opción', 'opciones') + ' para ' + bcMarca + (q ? ' ' + q : '') : 'No vemos opciones para ' + bcMarca + ' ' + q + ' en este momento.';
    ponerRiel($('bc-res'), l.length ? l.slice(0, 24).map(pack).join('') : (wa ? '<a class="btn wa" href="' + wa + '" target="_blank" rel="noopener">' + ico('i-chat') + 'Preguntar si llega</a>' : ''));
  }

  // ---------- Sugerencias del buscador ----------
  let sugI = -1;
  function cerrarSug() { $('sug').hidden = true; $('q').setAttribute('aria-expanded', 'false'); $('q').removeAttribute('aria-activedescendant'); sugI = -1; }
  function sugerir() {
    const q = $('q').value.trim();
    if (!D || q.length < 2 || ruta.v === 'catalogo') return cerrarSug();
    const l = sugeridos(D.productos.filter(buscador(q)));
    sugI = -1; $('q').removeAttribute('aria-activedescendant');
    $('sug').innerHTML = l.length ? l.slice(0, 5).map(function (p, i) { return '<a role="option" tabindex="-1" id="sug-' + i + '" href="#/producto/' + encodeURIComponent(p.id) + '">' + imagen(p) + '<span>' + esc(bonito(p.nombre)) + '</span>' + precio(p) + '</a>'; }).join('')
      + '<a role="option" tabindex="-1" class="todos" id="sug-' + Math.min(5, l.length) + '" href="' + esc('#/catalogo?' + new URLSearchParams({ q: q })) + '">Ver ' + plural(l.length, 'resultado', 'resultados') + '</a>' : '<p>No encontramos «' + esc(q) + '». Prueba con otra palabra.</p>';
    $('sug').hidden = false; $('q').setAttribute('aria-expanded', 'true');
  }

  // ---------- Catalogo ----------
  function url(o) {
    const x = Object.assign({ fam: f.fam, cat: f.cat, q: f.q }, o), p = new URLSearchParams();
    if (x.cat) p.set('cat', x.cat);
    if (x.q) p.set('q', x.q);
    return '#/catalogo' + (x.fam ? '/' + x.fam : '') + (String(p) ? '?' + p : '');
  }
  function nombreSub(c) { const t = bonito(c).replace(/^(forros?|fundas?)\s+(?=\S)/i, ''); return t[0].toUpperCase() === t[0] || /^i[P]/.test(t) ? t : t[0].toUpperCase() + t.slice(1); }
  function pintarFiltros() {
    const todas = [{ k: '', nombre: 'Todas', n: D.productos.length }].concat(FAM);
    $('cat-sel').innerHTML = todas.map(function (c) { return '<option value="' + c.k + '">' + c.nombre + ' (' + c.n + ')</option>'; }).join('');
    $('cat-sel').value = f.fam;
    $('cat-lista').innerHTML = todas.map(function (c) {
      return '<a href="' + esc(url({ fam: c.k, cat: '' })) + '" data-fam="' + c.k + '"' + (f.fam === c.k ? ' aria-current="true"' : '') + ' style="--c:' + (c.k ? 'var(--c' + c.c + ')' : 'var(--tinta)') + '"><span>' + c.nombre + '</span><small>' + c.n + '</small></a>';
    }).join('');
    const s = f.fam && f.fam !== 'otros' ? subcats(f.fam) : [];
    $('subcats').hidden = s.length < 2;
    $('subcats').innerHTML = s.length < 2 ? '' : [''].concat(s).map(function (c) { return '<a href="' + esc(url({ cat: c })) + '"' + (f.cat === c ? ' aria-current="true"' : '') + '>' + (c ? esc(nombreSub(c)) : 'Todos') + '</a>'; }).join('');
  }
  function buscador(q) {
    const pal = norm(q).split(/\s+/).filter(Boolean);
    return function (p) {
      const t = p.txt;
      return pal.every(function (w) { return t.indexOf(w) >= 0 || (w.length > 4 && w.slice(-1) === 's' && t.indexOf(w.slice(0, -1)) >= 0); });
    };
  }
  function filtrados() {
    const va = buscador(f.q);
    const l = D.productos.filter(function (p) {
      if (f.fam && p.fam[0] !== f.fam) return false;
      if (f.cat && p.cat !== f.cat) return false;
      if (f.hay && !p.hay) return false;
      return va(p);
    });
    if (f.orden === 'nombre') return l.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    if (f.orden === 'sugeridos') return sugeridos(l);
    const s = f.orden === 'barato' ? 1 : -1;
    return l.sort(function (a, b) { return !a.precio - !b.precio || s * (a.precio - b.precio); });
  }
  function pintarCatalogo() {
    if (!D) return;
    const l = filtrados();
    $('cat-cuenta').textContent = plural(l.length, 'producto', 'productos') + (f.q ? ' para «' + f.q + '»' : '');
    if (!l.length) {
      const filtro = f.q || f.fam || f.hay, wa = f.q ? waEnlace('Hola, busco: ' + f.q) : '';
      $('packs').innerHTML = '<div class="vacio">' + ico('i-buscar') + '<b>' + (filtro ? 'No encontramos productos con esa búsqueda' : 'Todavía no hay productos publicados') + '</b>'
        + (filtro ? '<button type="button" class="btn borde" data-hacer="limpiar">Quitar filtros</button>' : '')
        + (wa ? '<a class="btn wa" href="' + wa + '" target="_blank" rel="noopener">' + ico('i-chat') + 'Preguntar si lo tienen</a>' : '') + '</div>';
      $('mas').innerHTML = ''; return;
    }
    $('packs').innerHTML = l.slice(0, f.ver).map(pack).join('');
    $('mas').innerHTML = l.length > f.ver ? '<button type="button" class="btn borde" data-hacer="mas">Mostrar más productos</button><p class="nota" style="margin-top:10px">Ves ' + f.ver + ' de ' + l.length + '</p>' : '';
  }
  function filtrar(c) { Object.assign(f, { ver: POR_PAGINA }, c); pintarCatalogo(); }

  // ---------- Ficha de producto ----------
  function fotosDe(p) { return (p.foto ? [p.foto] : []).concat((p.mas || []).map(function (x) { return /^https?:/.test(x) ? x : 'https://lh3.googleusercontent.com/d/' + x + '=w1000'; })); }
  function etiq(src, alt, extra) { return '<img src="' + esc(src) + '" alt="' + esc(alt) + '" decoding="async" referrerpolicy="no-referrer" data-foto ' + (extra || '') + '>'; }
  // Sirve igual para la ficha y para la vista ampliada: se desliza con el dedo, con flechas o con el teclado
  function galeria(l, nom, grande) {
    return '<div class="gal"><div class="gal-pista" tabindex="0" role="region" aria-label="Fotos de ' + esc(nom) + '">' + l.map(function (u, i) {
      const alt = nom + (l.length > 1 ? ', foto ' + (i + 1) : '');
      return grande ? '<div class="gal-foto">' + etiq(u, alt) + '</div>'
        : '<button type="button" class="gal-foto" data-hacer="ampliar" data-i="' + i + '" aria-label="Ampliar foto ' + (i + 1) + ' de ' + l.length + '">' + etiq(u, '', 'class="fondo" aria-hidden="true"' + (i ? ' loading="lazy"' : '')) + etiq(u, alt, i ? 'loading="lazy"' : '') + '</button>';
    }).join('') + '</div>' + (l.length > 1 ? '<button type="button" class="gal-ir izq" data-hacer="foto-ir" data-d="-1" aria-label="Foto anterior">' + ico('i-izq') + '</button><button type="button" class="gal-ir der" data-hacer="foto-ir" data-d="1" aria-label="Foto siguiente">' + ico('i-der') + '</button><span class="gal-n">1 / ' + l.length + '</span>' : '') + '</div>';
  }
  function fotoActual(pista) { return Math.round(pista.scrollLeft / Math.max(1, pista.clientWidth)); }
  function irFoto(pista, i, suave) { const n = pista.children.length; pista.scrollTo({ left: (i + n) % n * pista.clientWidth, behavior: suave && !QUIETO ? 'smooth' : 'auto' }); }
  document.addEventListener('scroll', function (e) {
    const p = e.target; if (!p.classList || !p.classList.contains('gal-pista')) return;
    const i = fotoActual(p), n = p.parentNode.querySelector('.gal-n'); if (n) n.textContent = (i + 1) + ' / ' + p.children.length;
    if (!p.closest('dialog')) document.querySelectorAll('.minis button').forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  }, true);

  function pintarProducto() {
    const p = porId[ruta.arg], v = $('v-producto');
    if (!p) { v.innerHTML = '<div class="vacio">' + ico('i-caja') + '<h1 tabindex="-1" style="font-size:1.4rem">Este producto ya no está publicado</h1><a class="btn" href="#/catalogo">Ver catálogo</a></div>'; return; }
    cantFicha = 1;
    const nom = bonito(p.nombre), wa = waEnlace('Hola, me interesa este producto: ' + nom), s = D.sitio;
    const rel = sugeridos(D.productos.filter(function (x) { return x !== p && x.fam === p.fam && seVende(x); })).sort(function (a, b) { return (b.cat === p.cat) - (a.cat === p.cat); }).slice(0, 5);
    const fs = fotosDe(p);
    v.innerHTML = '<nav class="migas" aria-label="Ubicación"><button type="button" class="volver" data-hacer="volver" data-a="#/catalogo/' + p.fam[0] + '" aria-label="Volver">' + ico('i-izq') + '</button><a href="#/catalogo">' + ico('i-rejilla') + 'Catálogo</a><a class="fam" style="--c:' + color(p) + '" href="#/catalogo/' + p.fam[0] + '">' + dib(p.fam[2]) + p.fam[1] + '</a></nav>'
      + '<div class="dp"><div><div class="dp-foto">' + (fs.length ? galeria(fs, nom) : imagen(p, true)) + '</div>'
      + (fs.length > 1 ? '<div class="minis">' + fs.map(function (u, i) { return '<button type="button" data-hacer="mini" data-i="' + i + '" aria-label="Ver foto ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + '>' + etiq(u.replace(/=w1000$/, '=w240'), '') + '</button>'; }).join('') + '</div>' : '') + '</div>'
      + '<div class="dp-txt"><h1 id="dp-nombre" tabindex="-1">' + esc(nom) + '</h1>' + '<div class="dp-pre">' + precio(p) + hayTxt(p) + '</div>'
      + (seVende(p) ? '<div class="dp-acc"><div class="cant"><button type="button" data-hacer="ficha-menos" aria-label="Quitar uno">' + ico('i-menos') + '</button><output id="dp-cant" aria-live="polite">1</output><button type="button" data-hacer="ficha-mas" aria-label="Agregar uno">' + ico('i-mas') + '</button></div>'
        + '<button type="button" class="btn" data-hacer="ficha-agregar" data-id="' + esc(p.id) + '">Agregar al pedido</button></div>' : '')
      + (wa ? '<a class="btn borde lleno" href="' + wa + '" target="_blank" rel="noopener">' + ico('i-chat') + 'Preguntar por WhatsApp</a>' : '')
      + '<button type="button" class="enlace con-ico" data-hacer="compartir">' + ico('i-compartir') + 'Compartir producto</button>'
      + '<ul class="dp-datos"><li>' + ico('i-tienda') + '<span>Recógelo en la tienda' + (D.negocio.direccion ? ': ' + esc(D.negocio.direccion) : '') + '</span></li>' + (s.envios ? '<li>' + ico('i-moto') + '<span>Domicilio con guía. El costo se confirma según tu ciudad.</span></li>' : '') + '<li>' + ico('i-pago') + '<span>Pagas en efectivo o transferencia cuando confirmamos tu pedido.</span></li></ul></div></div>'
      + (rel.length ? '<div class="relacionados"><h2>También en ' + p.fam[1] + '</h2><div class="packs">' + rel.map(pack).join('') + '</div></div>' : '');
  }
  function abrir(id) { const d = $(id); if (!d.open) d.showModal(); }

  // ---------- Carro ----------
  function enCarro(id) { return carro.find(function (x) { return x.id === id; }); }
  function agregar(id, n) {
    const p = porId[id]; if (!p || !seVende(p)) return;
    const c = enCarro(id);
    if (c) c.cant = Math.min(MAX, c.cant + n); else carro.push({ id: id, cant: n });
    cambioCarro(); tostada('Agregado a tu pedido');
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

  function pintarCarro() { const c = $('carro-cuerpo'); c.innerHTML = htmlCarro(); c.scrollTop = 0; }
  function pintarFinal() {
    const v = $('v-finalizar');
    if (hecho) { v.innerHTML = htmlListo(); return; }
    if (!lineas().length) { v.innerHTML = '<div class="vacio">' + ico('i-bolsa') + '<h1 tabindex="-1" style="font-size:1.4rem">Tu pedido está vacío</h1><a class="btn" href="#/catalogo">Ver catálogo</a></div>'; return; }
    v.innerHTML = '<h1 tabindex="-1">Finalizar pedido</h1><div class="fin">' + htmlDatos() + '</div>';
  }
  function htmlCarro() {
    const l = lineas();
    if (!l.length) return '<div class="vacio">' + ico('i-bolsa') + '<b>Tu pedido está vacío</b><p>Agrega productos del catálogo para empezar.</p><button type="button" class="btn" data-hacer="ir-catalogo">Ver catálogo</button></div>';
    const malos = l.some(function (x) { return !seVende(x.p); });
    const cerrado = D.sitio.recibePedidos === false;
    return l.map(function (x) {
      const v = seVende(x.p);
      return '<div class="renglon' + (v ? '' : ' mal') + '">' + imagen(x.p) + '<b>' + esc(bonito(x.p.nombre)) + (v ? '' : ' (agotado)') + '</b><span class="sub">' + plata(x.cant * x.p.precio) + '</span>'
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
    const l = lineas();
    return '<form id="form-datos" class="ficha" novalidate>'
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
      + '<p class="error" id="datos-error" role="alert"></p><button type="submit" class="btn lleno" id="btn-enviar">Hacer pedido</button></form>'
      + '<aside class="resumen"><h2>Tu pedido</h2>' + renglones({ items: l.map(function (x) { return { cant: x.cant, nombre: x.p.nombre, precio: x.p.precio }; }), total: total() })
      + '<p class="nota">No pagas nada ahora.' + (form.entrega === 'envio' ? ' El domicilio se cobra aparte.' : '') + '</p><button type="button" class="btn borde" data-hacer="abrir-carro">Cambiar productos</button></aside>';
  }
  function htmlListo() {
    const h = hecho, wa = waEnlace('Hola, hice el pedido ' + h.codigo + ' en la página:\n' + h.items.map(function (i) { return '- ' + i.cant + ' x ' + bonito(i.nombre); }).join('\n') + '\nTotal: ' + plata(h.total) + '\n' + (h.entrega === 'envio' ? 'Domicilio' : 'Recojo en la tienda') + ', ' + h.pago.toLowerCase());
    return '<div class="confirmado"><div class="listo">' + ico('i-ok') + '<h1 tabindex="-1">Pedido recibido</h1><p>Guarda este código para consultar tu pedido</p><span class="codigo">' + esc(h.codigo) + '</span></div>'
      + (h.faltaDireccion ? '<p class="aviso" style="margin:0">Recibimos tu pedido, pero no se guardó la dirección. Envíala por WhatsApp para programar el domicilio.</p>' : '')
      + renglones(h) + '<p class="nota">Revisaremos las existencias y te escribiremos para acordar el pago y la entrega.</p>'
      + (wa ? '<a class="btn wa lleno" href="' + wa + '" target="_blank" rel="noopener">' + ico('i-chat') + 'Avisar por WhatsApp</a>' : '') + '<a class="btn borde lleno" href="#/mi-pedido">Ver el estado del pedido</a><a class="btn borde lleno" href="#/catalogo">Seguir viendo productos</a></div>';
  }
  function renglones(h) {
    return '<ul class="renglones">' + h.items.map(function (i) { return '<li><span>' + i.cant + ' x ' + esc(bonito(i.nombre)) + '</span><span>' + plata(i.cant * i.precio) + '</span></li>'; }).join('') + '<li class="total"><span>Total</span><span>' + plata(h.total) + '</span></li></ul>';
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
      $('sg-codigo').value = hecho.codigo; $('sg-tel').value = form.telefono;
      carro = []; cambioCarro(); form.nota = '';
      if (ruta.v === 'finalizar') { pintarFinal(); arriba(true); } else tostada('Pedido recibido: ' + hecho.codigo);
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
    const h = m.map(function (x) { return '<div>' + ico(x[0]) + '<h3>' + x[1] + '</h3><p>' + esc(x[2]) + '</p></div>'; }).join('');
    document.querySelectorAll('[data-modos]').forEach(function (e) { e.innerHTML = h; });
  }
  function pintarContacto() {
    const n = D.negocio, s = D.sitio, r = [], wa = s.whatsapp;
    if (n.direccion) r.push(['Dirección', s.mapa ? '<a href="' + esc(s.mapa) + '" target="_blank" rel="noopener">' + esc(n.direccion) + '</a>' : esc(n.direccion)]);
    if (n.telefono) r.push(['Teléfono', '<a href="tel:' + esc(n.telefono.replace(/[^\d+]/g, '')) + '">' + esc(n.telefono) + '</a>']);
    if (wa) r.push(['WhatsApp', '<a href="https://wa.me/57' + wa + '" target="_blank" rel="noopener">' + wa.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') + '</a>']);
    if (s.horario) r.push(['Horario', esc(s.horario)]);
    $('datos').innerHTML = r.map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('');
    $('pie-datos').textContent = [n.direccion, n.telefono, s.horario].filter(Boolean).join('\n');
    $('nosotros').textContent = s.nosotros; $('nosotros').hidden = !s.nosotros;
    $('redes').innerHTML = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok']].filter(function (x) { return /^https:\/\//.test(s[x[0]]); })
      .map(function (x) { return '<a href="' + esc(s[x[0]]) + '" target="_blank" rel="noopener">' + x[1] + '</a>'; }).join('');
    $('form-contacto').hidden = !wa;
  }

  // ---------- Pantallas ----------
  // Cada seccion tiene su direccion (#/catalogo, #/producto/12...): se puede compartir y funciona el boton Atras.
  const TITULOS = { 'inicio': '', 'catalogo': 'Catálogo', 'producto': 'Producto', 'como-comprar': 'Cómo comprar', 'mi-pedido': 'Mi pedido', 'contacto': 'Contacto', 'finalizar': 'Finalizar pedido' };
  const VIEJAS = { '#pedido': 'mi-pedido', '#catalogo': 'catalogo', '#comprar': 'como-comprar', '#contacto': 'contacto' };
  function leerRuta() {
    if (VIEJAS[location.hash]) history.replaceState(null, '', '#/' + VIEJAS[location.hash]);
    const h = location.hash.replace(/^#\/?/, ''), i = h.indexOf('?'), t = (i < 0 ? h : h.slice(0, i)).split('/');
    let arg = ''; try { arg = decodeURIComponent(t[1] || ''); } catch (e) {}
    return { v: t[0] in TITULOS && Object.keys(TITULOS).indexOf(t[0]) >= 0 ? t[0] : 'inicio', arg: arg, p: new URLSearchParams(i < 0 ? '' : h.slice(i + 1)) };
  }
  function mostrar() {
    const v = ruta.v;
    if (v === 'catalogo') {
      const fam = FAMILIAS.some(function (x) { return x[0] === ruta.arg; }) ? ruta.arg : '';
      const n = { fam: fam, cat: ruta.p.get('cat') || '', q: (ruta.p.get('q') || '').slice(0, 80) };
      if (n.fam !== f.fam || n.cat !== f.cat || n.q !== f.q) Object.assign(f, n, { ver: POR_PAGINA });
      $('q').value = f.q;
      $('cat-h').textContent = fam ? FAMILIAS.find(function (x) { return x[0] === fam; })[1] : 'Catálogo';
      $('cat-cabeza').style.setProperty('--c', fam ? 'var(--c' + FAMILIAS.find(function (x) { return x[0] === fam; })[3] + ')' : 'var(--pared)');
      if (D) { pintarFiltros(); pintarCatalogo(); }
    }
    if (D && v === 'producto') pintarProducto();
    if (D && v === 'finalizar') pintarFinal();
    const t = v === 'producto' ? (D && porId[ruta.arg] ? bonito(porId[ruta.arg].nombre) : 'Producto') : v === 'catalogo' ? $('cat-h').textContent : TITULOS[v];
    document.title = (t ? t + ' | ' : '') + 'COLORBLISS' + (t ? '' : ' | Accesorios para celular y tecnología');
  }
  function arriba(foco) {
    window.scrollTo(0, 0);
    const h = document.querySelector('.vista:not([hidden]) h1'); if (foco && h) h.focus({ preventScroll: true });
  }
  let fotoSale = null, vistas = 0;
  function ir() {
    if (!porEnlace && leerRuta().v !== 'catalogo') $('q').value = '';
    if (primera || QUIETO || !document.startViewTransition || document.hidden) return cambiar();
    if (fotoSale) fotoSale.style.viewTransitionName = 'foto';
    const t = document.startViewTransition(function () {
      if (fotoSale) fotoSale.style.viewTransitionName = '';
      cambiar();
      const n = fotoSale && document.querySelector('.dp-foto'); if (n) n.style.viewTransitionName = 'foto';
      fotoSale = null;
    });
    t.ready.catch(function () {}); t.finished.then(function () { const n = document.querySelector('.dp-foto'); if (n) n.style.viewTransitionName = ''; }).catch(function () {});
  }
  function barra() { $('barra').classList.toggle('sobre', ruta.v === 'inicio' && window.scrollY < 24); }
  function cambiar() {
    const antes = ruta.v; ruta = leerRuta(); vistas++;
    if (antes === 'finalizar' && ruta.v !== 'finalizar') hecho = null;
    document.querySelectorAll('.vista').forEach(function (e) { e.hidden = e.id !== 'v-' + ruta.v; });
    const activa = ruta.v === 'producto' ? 'catalogo' : ruta.v;
    document.querySelectorAll('[data-nav]').forEach(function (a) { if (a.dataset.nav === activa) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); });
    cerrarSug(); mostrar();
    // Con el boton Atras se vuelve al mismo punto de la lista
    if (porEnlace) arriba(!primera); else window.scrollTo(0, donde[location.hash] || 0);
    porEnlace = primera = false; barra();
  }
  // El buscador se limpia en el mismo clic, para no borrar lo que la persona escriba despues
  function a(h) { porEnlace = true; if (h.indexOf('#/catalogo') !== 0) $('q').value = ''; if (location.hash === h) ir(); else location.hash = h; }
  history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', ir);
  window.addEventListener('scroll', function () { donde[location.hash] = window.scrollY; barra(); }, { passive: true });

  // ---------- Eventos ----------
  function cambiarCant(id, d) {
    const c = enCarro(id); if (!c) return;
    c.cant = Math.min(MAX, c.cant + d);
    if (c.cant < 1) carro = carro.filter(function (x) { return x !== c; });
    const cuerpo = $('carro-cuerpo'), y = cuerpo.scrollTop;
    cambioCarro(); pintarCarro(); cuerpo.scrollTop = y;
    if (ruta.v === 'finalizar') pintarFinal();
    const b = document.querySelector('#carro-cuerpo [data-id="' + CSS.escape(id) + '"][data-hacer="' + (d > 0 ? 'mas1' : 'menos') + '"]'); if (b) b.focus();
  }
  // La foto del producto viaja hasta el carro
  function volar(img) {
    const b = document.querySelector('.btn-carro');
    if (QUIETO || !img || !img.animate) return;
    const o = img.getBoundingClientRect(), d = b.getBoundingClientRect(), k = img.cloneNode(true);
    k.classList.add('vuela'); Object.assign(k.style, { left: o.left + 'px', top: o.top + 'px', width: o.width + 'px', height: o.height + 'px' });
    document.body.appendChild(k);
    k.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (d.left + d.width / 2 - o.left - o.width / 2) + 'px,' + (d.top + d.height / 2 - o.top - o.height / 2) + 'px) scale(.12)', opacity: .5 }], { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = function () {
      k.remove(); b.classList.remove('salta'); void b.offsetWidth; b.classList.add('salta');
    };
  }
  const HACER = {
    'riel': function (b) { const e = $(b.dataset.de); e.scrollBy({ left: Number(b.dataset.d) * e.clientWidth * .8, behavior: QUIETO ? 'auto' : 'smooth' }); },
    'marca': function (b) { bcMarca = b.dataset.m; document.querySelectorAll('#marcas button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); pintarCelular(); },
    'saltar': function (b, e) { e.preventDefault(); $('principal').focus(); },
    'volver': function (b) { if (vistas > 1) history.back(); else a(b.dataset.a); },
    'mini': function (b) { irFoto(document.querySelector('.dp-foto .gal-pista'), Number(b.dataset.i), true); },
    'foto-ir': function (b) { const p = b.parentNode.querySelector('.gal-pista'); irFoto(p, fotoActual(p) + Number(b.dataset.d), true); },
    'ampliar': function (b) {
      const p = porId[ruta.arg]; if (!p) return;
      $('zoom').innerHTML = galeria(fotosDe(p), bonito(p.nombre), true); abrir('dlg-zoom'); irFoto($('zoom').querySelector('.gal-pista'), Number(b.dataset.i));
    },
    'compartir': async function () {
      const d = { title: document.title, url: location.href };
      try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(d.url); tostada('Enlace copiado'); } } catch (e) {}
    },
    'recargar': cargar,
    'limpiar': function () { $('solo-hay').checked = false; f.hay = false; a('#/catalogo'); },
    'mas': function () { const n = f.ver; f.ver += POR_PAGINA; pintarCatalogo(); const p = document.querySelectorAll('#packs .pack-nom a')[n]; if (p) p.focus({ preventScroll: true }); },
    'agregar': function (b) { volar(b.closest('.pack').querySelector('.pack-img')); agregar(b.dataset.id, 1); },
    'ficha-menos': function () { cantFicha = Math.max(1, cantFicha - 1); $('dp-cant').textContent = cantFicha; },
    'ficha-mas': function () { cantFicha = Math.min(MAX, cantFicha + 1); $('dp-cant').textContent = cantFicha; },
    'ficha-agregar': function (b) { const g = document.querySelector('.dp-foto .gal-pista'); volar(g ? g.children[fotoActual(g)] : document.querySelector('.dp-foto .pack-img')); agregar(b.dataset.id, cantFicha); },
    'abrir-carro': function () { if (!D) return tostada('Espera a que cargue el catálogo'); pintarCarro(); abrir('dlg-carro'); },
    'cerrar': function (b) { b.closest('dialog').close(); },
    'menos': function (b) { cambiarCant(b.dataset.id, -1); },
    'mas1': function (b) { cambiarCant(b.dataset.id, 1); },
    'quitar': function (b) { carro = carro.filter(function (x) { return x.id !== b.dataset.id; }); cambioCarro(); pintarCarro(); if (ruta.v === 'finalizar') pintarFinal(); },
    'ir-catalogo': function () { a('#/catalogo'); $('dlg-carro').close(); },
    'a-datos': function () { hecho = null; a('#/finalizar'); },
    'datos': function () { abrir('dlg-datos'); }
  };
  document.addEventListener('click', function (e) {
    if (e.target.tagName === 'DIALOG') { e.target.close(); return; }
    const b = e.target.closest('[data-hacer]');
    if (b) return HACER[b.dataset.hacer](b, e);
    const l = e.target.closest('a[href^="#/"]');
    if (!e.target.closest('#form-busca')) cerrarSug();
    if (l && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); const k = l.closest('.pack'); fotoSale = k && k.querySelector('.pack-img'); a(l.getAttribute('href')); }
  });
  document.addEventListener('error', function (e) { 
    const t = e.target; if (!t.matches || !t.matches('img[data-foto]')) return;
    const m = !t.dataset.otra && t.src.match(/lh3\.googleusercontent\.com\/d\/([\w-]+)/);   // segunda direccion de Drive
    if (m) { t.dataset.otra = '1'; t.src = 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1000'; } else t.remove();
  }, true);
  document.addEventListener('input', function (e) {
    const c = e.target.dataset && e.target.dataset.campo;
    if (!c) return;
    form[c] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (c !== 'empresa') form.intento = '';
    if ($('datos-error')) { $('datos-error').textContent = ''; e.target.removeAttribute('aria-invalid'); }
    if (c === 'entrega') { const y = window.scrollY; pintarFinal(); window.scrollTo(0, y); const r = document.querySelector('#form-datos [name="entrega"]:checked'); if (r) r.focus(); }
  });
  let tQ;
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    const id = e.target.id;
    if (id === 'form-busca') { clearTimeout(tQ); $('q').blur(); a(url({ fam: '', cat: '', q: $('q').value.trim() })); }
    if (id === 'form-datos') enviarPedido();
    if (id === 'form-pedido') consultar();
    if (id === 'form-contacto') {
      const n = $('ct-nombre').value.trim(), t = $('ct-texto').value.trim();
      $('ct-error').textContent = t.length < 4 ? 'Cuéntanos qué necesitas.' : '';
      if (t.length >= 4) window.open(waEnlace('Hola' + (n ? ', soy ' + n : '') + '. ' + t), '_blank', 'noopener');
    }
  });
  $('q').addEventListener('input', function () { clearTimeout(tQ); tQ = setTimeout(function () {
    if (ruta.v !== 'catalogo') return sugerir();
    filtrar({ q: $('q').value.trim() }); history.replaceState(null, '', url()); ruta = leerRuta(); pintarFiltros();
  }, 160); });
  $('q').addEventListener('focus', sugerir);
  $('q').addEventListener('keydown', function (e) {
    const l = $('sug').hidden ? [] : $('sug').querySelectorAll('a');
    if (e.key === 'Escape') cerrarSug();
    if (e.key === 'Tab') cerrarSug();
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && l.length) {
      e.preventDefault(); sugI = (sugI + (e.key === 'ArrowDown' ? 1 : sugI < 0 ? 0 : -1) + l.length) % l.length;
      l.forEach(function (x, i) { x.setAttribute('aria-selected', i === sugI); }); $('q').setAttribute('aria-activedescendant', 'sug-' + sugI);
    }
    if (e.key === 'Enter' && sugI >= 0 && l[sugI]) { e.preventDefault(); const h = l[sugI].getAttribute('href'); $('q').blur(); a(h); }
  });
  $('bc-modelo').addEventListener('input', function () { clearTimeout(tQ); tQ = setTimeout(pintarCelular, 160); });
  $('cat-sel').addEventListener('change', function () { a(url({ fam: this.value, cat: '' })); });
  $('orden').addEventListener('change', function () { filtrar({ orden: this.value }); });
  $('solo-hay').addEventListener('change', function () { filtrar({ hay: this.checked }); });

  $('sg-codigo').value = leer('cb_ultimo', '') || '';
  contarCarro();
  ir();
  cargar();
})();
