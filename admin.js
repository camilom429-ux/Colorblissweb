<!DOCTYPE html>
<html lang="es-CO">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Administración web | COLORBLISS</title>
<meta name="robots" content="noindex,nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https: http: data: blob:; connect-src https://script.google.com https://script.googleusercontent.com; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="https://i.postimg.cc/dVWPqKjd/colorbliss.png">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@75..125,400..800&display=swap">
<link rel="stylesheet" href="estilos.css?v=2">
<style>
body.panel{background:var(--suave);min-height:100vh}
.entrada{min-height:100vh;display:grid;place-items:center;padding:24px;background-color:var(--pared);background-image:radial-gradient(circle,var(--hueco) 0 3.4px,transparent 4px);background-size:30px 30px}
.entrada .ficha{width:min(400px,100%)}
.entrada .logo img{height:76px}.entrada h1{font-size:1.6rem}
.pestanas{display:flex;gap:2px;margin-left:auto;overflow-x:auto;scrollbar-width:none}
.pestanas button{min-height:44px;padding:8px 14px;border:0;background:none;border-radius:8px;font-weight:600;white-space:nowrap}
.pestanas button:hover{background:var(--suave)}.pestanas button[aria-current=page]{background:#E9E5FA;color:var(--accion2)}
.cuerpo{padding-block:32px 64px}
.cab{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:22px}.cab h1{font-size:1.9rem;margin-right:auto}
.cab .campo-busca{flex:0 1 300px}
.filtro{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:18px}
.filtro button{min-height:42px;padding:8px 14px;border:1.5px solid var(--linea);background:#fff;border-radius:10px;font-weight:600}
.filtro button[aria-pressed=true]{border-color:var(--accion);background:#E9E5FA}.filtro b{margin-left:4px;font-variant-numeric:tabular-nums}
.lista{display:grid;gap:12px}
.ped{background:#fff;border-radius:var(--r);box-shadow:0 0 0 1px var(--linea);padding:18px 20px;display:grid;grid-template-columns:1.1fr 1.7fr auto;gap:10px 28px;align-items:start}
.ped.nuevo{box-shadow:0 0 0 1px var(--linea),inset 5px 0 var(--etiqueta)}
.ped h2{font-size:1.08rem;letter-spacing:0;font-stretch:100%}.ped ul{padding:0;list-style:none}.ped p,.ped li{overflow-wrap:anywhere}
.ped .der{display:grid;gap:10px;justify-items:end;text-align:right}.ped .der strong{font-size:1.25rem;font-variant-numeric:tabular-nums}
.ped select{min-height:42px;border:1.5px solid #BDB8D3;border-radius:10px;padding:6px 10px;background:#fff;font-weight:600}
.tabla{background:#fff;border-radius:var(--r);box-shadow:0 0 0 1px var(--linea);overflow-x:auto}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:12px 18px;border-bottom:1px solid var(--linea)}tr:last-child td{border:0}
th{font-weight:600;color:var(--gris);font-size:.94rem}.num{text-align:right;font-variant-numeric:tabular-nums}
.llave{display:inline-flex;align-items:center;gap:8px;font-weight:600;cursor:pointer;min-height:36px}
.llave input{appearance:none;width:42px;height:24px;border-radius:12px;background:#A7A3BA;position:relative;transition:background .15s;cursor:pointer;flex:none}
.llave input::after{content:"";position:absolute;width:18px;height:18px;border-radius:50%;background:#fff;left:3px;top:3px;transition:translate .15s}
.llave input:checked{background:var(--ok)}.llave input:checked::after{translate:18px 0}.llave input:disabled{opacity:.5}
.prods{background:#fff;border-radius:var(--r);box-shadow:0 0 0 1px var(--linea)}
.prod{display:grid;grid-template-columns:84px minmax(0,1fr) auto;gap:18px;align-items:center;padding:14px 18px;border-bottom:1px solid var(--linea)}.prod:last-child{border:0}
.prod-t{display:grid;gap:2px;justify-items:start}.prod-t b{line-height:1.3;overflow-wrap:anywhere}.prod-t .enlace{padding:4px 0;font-size:.92rem;color:var(--gris)}.prod-k{display:flex;gap:6px 24px;flex-wrap:wrap}
.foto{position:relative;width:84px;height:84px;border-radius:10px;overflow:hidden;background:var(--suave);display:grid;place-items:center;color:var(--accion);cursor:pointer;box-shadow:inset 0 0 0 1px var(--linea)}
.foto.sin{box-shadow:none;border:2px dashed #A79EDB;background:#F1EEFD}.foto .i{width:32px;height:32px;stroke-width:1.5}.foto:hover{background:#E9E5FA}
.foto img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.foto input{position:absolute;inset:0;opacity:0;cursor:pointer;font-size:0}.foto:has(:focus-visible){outline:3px solid var(--accion);outline-offset:2px}
.foto.sube::after{content:"";position:absolute;inset:0;margin:auto;width:34px;height:34px;border:4px solid var(--accion);border-right-color:transparent;border-radius:50%;animation:giro .8s linear infinite;z-index:1}.foto.sube>*{opacity:.25}
.cats{display:grid;gap:4px;overflow:auto;min-height:0}
.ajustes{display:grid;grid-template-columns:repeat(2,1fr);gap:20px;align-items:start}.ajustes .ancha{grid-column:1/-1}
.cargando{padding:60px;text-align:center;color:var(--gris)}
@media(max-width:900px){.ped{grid-template-columns:1fr}.ped .der{display:flex;justify-content:space-between;align-items:center;width:100%}.ajustes{grid-template-columns:1fr}
 .barra-in{height:auto;flex-wrap:wrap;gap:4px 12px;padding-block:10px}.pestanas{order:3;width:100%;margin:0}.barra .enlace{margin-left:auto}}
@media(max-width:600px){.prod{grid-template-columns:84px minmax(0,1fr);padding:14px}.prod-k{grid-column:1/-1}.filtro{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.filtro button{flex:none}.cab .campo-busca{flex:1 1 100%;order:3}}
</style>
</head>
<body class="panel">
<div id="app"></div>
<dialog id="dlg" class="dlg" aria-labelledby="dlg-t" style="width:min(460px,100% - 32px)"><div class="dlg-cuerpo" id="dlg-c"></div></dialog>
<div class="tostada" id="tostada" role="status" aria-live="polite"></div>
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <symbol id="i-buscar" viewBox="0 0 24 24"><path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5 20 20"/></symbol>
  <symbol id="i-camara" viewBox="0 0 24 24"><path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/></symbol>
  <symbol id="i-caja" viewBox="0 0 24 24"><path d="M4 8l8-4 8 4v8l-8 4-8-4V8Zm0 0 8 4 8-4M12 12v8"/></symbol>
</defs></svg>
<script src="config.js"></script>
<script src="admin.js?v=2"></script>
</body>
</html>
