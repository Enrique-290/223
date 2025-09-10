// ===== Estado y utilidades =====
const $ = (sel, ctx=document) => ctx.querySelector(sel);
const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));
const state = {
  productos: [], // {sku,nombre,cat,precio,costo,stock}
  clientes: [],  // {id,nombre,tel,email,cert,solo}
  ventas: [],    // {folio,fecha,cliente,items:[{sku,nombre,cant,precio}], subtotal, iva, total, notas}
  membresias: [],// {id,nombre,dias,precio}
  config: { negocio:'DINAMITA GYM POS', rfc:'', telefono:'', direccion:'', iva:0, mensaje:'¡Gracias por tu compra!', logo:null }
};

const LS_KEY='dgpos_v2';
function save(){ localStorage.setItem(LS_KEY, JSON.stringify(state)); }
function load(){
  try{
    const s = JSON.parse(localStorage.getItem(LS_KEY)||'{}');
    Object.assign(state, s);
  }catch(e){ console.warn('LS parse', e); }
  // Precarga básica si vacío
  if(!state.productos.length){
    state.productos = [
      {sku:'555255', nombre:'AGUA BONAFONT 2LT', cat:'AGUAS', precio:20, costo:10, stock:100},
      {sku:'66565565', nombre:'AGUA BONAFONT 1 LT', cat:'AGUAS', precio:14, costo:7, stock:100},
      {sku:'56556866966', nombre:'GATORADE 1 LT', cat:'BEBIDAS HIDRATANTES', precio:26, costo:13, stock:100},
      {sku:'8555885', nombre:'CAFE AMERICANO', cat:'CAFETERIA', precio:25, costo:8, stock:100},
    ];
  }
  if(!state.membresias.length){
    state.membresias = [
      {id: crypto.randomUUID(), nombre:'Visita', dias:1, precio:40},
      {id: crypto.randomUUID(), nombre:'Semanal', dias:7, precio:150},
      {id: crypto.randomUUID(), nombre:'Mensualidad 30 días', dias:30, precio:500},
      {id: crypto.randomUUID(), nombre:'Mensualidad 31 días', dias:31, precio:520},
      {id: crypto.randomUUID(), nombre:'Trimestral 90 días', dias:90, precio:1400},
    ];
  }
  save();
}
function money(n){ return `$${Number(n||0).toFixed(2)}`; }
function genFolio(){ return 'T'+Math.random().toString(36).slice(2,7).toUpperCase(); }
function today(){ const d = new Date(); return d.toISOString(); }
function parseDateLocal(s){ return new Date(s); }

// ===== Router simple =====
const routes = {
  '#/dashboard': renderDashboard,
  '#/ventas': renderVentas,
  '#/inventario': renderInventario,
  '#/clientes': renderClientes,
  '#/membresias': renderMembresias,
  '#/cafeteria': renderCafeteria,
  '#/historial': renderHistorial,
  '#/config': renderConfig,
  '#/ticket': renderTicket,
};
function setActive(){
  $$('.sidebar nav .item').forEach(a=>a.classList.toggle('active', a.getAttribute('href')===location.hash));
}
function navTo(hash){ location.hash = hash; }
window.addEventListener('hashchange', () => mount());
function mount(){
  setActive();
  const fn = routes[location.hash] || routes['#/dashboard'];
  $('#title').textContent = ({
    '#/dashboard':'Dashboard','#/ventas':'Ventas','#/inventario':'Inventario','#/clientes':'Clientes',
    '#/membresias':'Membresías','#/cafeteria':'Cafetería','#/historial':'Historial','#/config':'Configuración','#/ticket':'Ticket 58mm'
  })[location.hash] || 'Dashboard';
  $('#view').innerHTML='';
  fn($('#view'));
}

// ===== Modales utilitarios =====
function modal(contentHTML){
  const overlay = $('#overlay'); overlay.classList.remove('hidden');
  overlay.innerHTML = `<div class="modal">${contentHTML}<div class="footer"><button class="btn" id="mCancel">Cancelar</button><button class="btn success" id="mOk">Aceptar</button></div></div>`;
  return new Promise(res=>{
    $('#mCancel').onclick=()=>{overlay.classList.add('hidden'); res(null);};
    $('#mOk').onclick=()=>{const inputs=$$('.modal input,.modal select,.modal textarea'); const data={}; inputs.forEach(i=>data[i.name]=i.value); overlay.classList.add('hidden'); res(data);};
  });
}
function dateRangeDialog(defaultFrom='', defaultTo=''){
  const d1 = defaultFrom || new Date(new Date().setHours(0,0,0,0)).toISOString().slice(0,16);
  const d2 = defaultTo || new Date().toISOString().slice(0,16);
  return modal(`<h3>Rango de fechas</h3>
    <label>Desde<input class="input" type="datetime-local" name="from" value="${d1}"></label>
    <label>Hasta<input class="input" type="datetime-local" name="to" value="${d2}"></label>`);
}

function filterVentasByDate(from,to){
  const a = parseDateLocal(from), b = parseDateLocal(to);
  return state.ventas.filter(v=>{
    const d = new Date(v.fecha);
    return d>=a && d<=b;
  });
}

// ===== EXPORTACIÓN =====
async function exportCSV(){
  const dr = await dateRangeDialog(); if(!dr) return;
  const rows = [['Folio','Fecha','Cliente','Items','Subtotal','IVA','Total']];
  filterVentasByDate(dr.from, dr.to).forEach(v=>{
    rows.push([v.folio, new Date(v.fecha).toLocaleString(), v.cliente, v.items.map(i=>`${i.cant}x ${i.nombre}`).join('; '), v.subtotal, v.iva, v.total]);
  });
  const csv = rows.map(r=>r.map(x=> `"${String(x).replaceAll('"','""')}"`).join(',')).join('\n');
  const blob = new Blob([csv],{type:'text/csv;charset=utf-8'});
  downloadBlob(blob,'ventas.csv');
}
function exportPDF(){
  alert('Para PDF usa el botón "Imprimir" en Ticket o imprime esta vista como PDF.\n(Generador PDF nativo del navegador)');
}

// ===== BACKUP =====
function exportBackup(){
  const blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
  downloadBlob(blob, `backup_${Date.now()}.json`);
}
function importBackup(file){
  const fr = new FileReader();
  fr.onload = () => {
    try{
      const data = JSON.parse(fr.result);
      Object.assign(state, data);
      save(); mount();
      alert('Respaldo importado.');
    }catch(e){ alert('Archivo inválido');}
  };
  fr.readAsText(file);
}

// ===== Descargas =====
function downloadBlob(blob, filename){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ===== RENDERIZADOS =====
function renderDashboard(root){
  const totalHoy = state.ventas.filter(v=>{
    const d = new Date(v.fecha); const t = new Date();
    return d.toDateString()===t.toDateString();
  }).reduce((s,v)=>s+v.total,0);
  const ticketsHoy = state.ventas.filter(v=> new Date(v.fecha).toDateString()=== (new Date()).toDateString()).length;
  const productosStock = state.productos.reduce((s,p)=>s+p.stock,0);
  const ganancia = state.ventas.reduce((s,v)=> s+(v.subtotal - v.items.reduce((c,i)=>{
    const prod = state.productos.find(p=>p.sku===i.sku);
    return c + (prod? prod.costo*i.cant : 0);
  },0)), 0);

  root.innerHTML = `
    <div class="grid cols-4">
      <div class="card"><h3>Ventas de hoy</h3><div style="font-size:32px">${money(totalHoy)}</div></div>
      <div class="card"><h3>Tickets emitidos</h3><div style="font-size:32px">${ticketsHoy}</div></div>
      <div class="card"><h3>Productos en stock</h3><div style="font-size:32px">${productosStock}</div></div>
      <div class="card"><h3>Ganancia estimada</h3><div style="font-size:32px">${money(ganancia)}</div></div>
    </div>
    <div class="card"><h3>Resumen</h3><p>Bienvenido a <strong>${state.config.negocio}</strong>. Usa el menú lateral para navegar.</p></div>
  `;
}

function renderInventario(root){
  root.innerHTML = `
    <div class="card">
      <h3>Registrar / Editar producto</h3>
      <div class="row">
        <div><label>SKU<input id="p-sku" class="input" placeholder="SKU"></label></div>
        <div><label>Nombre<input id="p-nombre" class="input" placeholder="Nombre"></label></div>
      </div>
      <div class="row">
        <div><label>Categoría (p.ej. Cafetería / Membresías)<input id="p-cat" class="input"></label></div>
        <div><label>Precio (MXN)<input id="p-precio" class="input" type="number" step="0.01"></label></div>
        <div><label>Costo (MXN)<input id="p-costo" class="input" type="number" step="0.01"></label></div>
        <div><label>Stock<input id="p-stock" class="input" type="number"></label></div>
      </div>
      <div class="row">
        <button id="btnGuardarProd" class="btn success">Guardar / Actualizar</button>
        <button id="btnLimpiarProd" class="btn">Limpiar</button>
      </div>
    </div>
    <div class="card">
      <h3>Listado</h3>
      <table class="table">
        <thead><tr><th>SKU</th><th>Nombre</th><th>Categoría</th><th>Precio</th><th>Stock</th><th></th></tr></thead>
        <tbody id="tProds"></tbody>
      </table>
    </div>
  `;
  const tbody = $('#tProds');
  function renderRows(){
    tbody.innerHTML = state.productos.map(p=>`
      <tr>
        <td>${p.sku}</td><td>${p.nombre}</td><td>${p.cat}</td><td>${money(p.precio)}</td><td>${p.stock}</td>
        <td class="actions-cell">
          <button class="btn ghost" data-editar="${p.sku}">Editar</button>
          <button class="btn danger" data-borrar="${p.sku}">Borrar</button>
        </td>
      </tr>
    `).join('');
  }
  renderRows();
  $('#btnGuardarProd').onclick=()=>{
    const sku=$('#p-sku').value.trim();
    const nombre=$('#p-nombre').value.trim();
    const cat=$('#p-cat').value.trim();
    const precio=parseFloat($('#p-precio').value||'0');
    const costo=parseFloat($('#p-costo').value||'0');
    const stock=parseInt($('#p-stock').value||'0',10);
    if(!sku||!nombre) return alert('SKU y Nombre son obligatorios');
    const idx = state.productos.findIndex(x=>x.sku===sku);
    const prod={sku,nombre,cat,precio,costo,stock};
    if(idx>=0) state.productos[idx]=prod; else state.productos.push(prod);
    save(); renderRows(); alert('Producto guardado');
  };
  $('#btnLimpiarProd').onclick=()=>{
    ['#p-sku','#p-nombre','#p-cat','#p-precio','#p-costo','#p-stock'].forEach(s=>$(s).value='');
  };
  tbody.onclick=(e)=>{
    const sku = e.target.dataset.editar || e.target.dataset.borrar;
    if(!sku) return;
    const prod = state.productos.find(p=>p.sku===sku);
    if(e.target.dataset.editar){
      $('#p-sku').value=prod.sku; $('#p-nombre').value=prod.nombre; $('#p-cat').value=prod.cat;
      $('#p-precio').value=prod.precio; $('#p-costo').value=prod.costo; $('#p-stock').value=prod.stock;
      window.scrollTo({top:0,behavior:'smooth'});
    }else if(e.target.dataset.borrar){
      if(confirm('¿Borrar producto?')){ state.productos = state.productos.filter(p=>p.sku!==sku); save(); renderRows(); }
    }
  };
}

function renderClientes(root){
  root.innerHTML = `
    <div class="card">
      <h3>Cliente</h3>
      <div class="row">
        <div><label>Nombre<input id="c-nombre" class="input" placeholder="Nombre"></label></div>
        <div><label>Teléfono<input id="c-tel" class="input"></label></div>
        <div><label>Email<input id="c-email" class="input" type="email"></label></div>
      </div>
      <div class="row">
        <label><input type="checkbox" id="c-cert"> Certificado médico</label>
        <label><input type="checkbox" id="c-solo"> Entrena por su cuenta</label>
      </div>
      <button id="btnGuardarCliente" class="btn success">Guardar / Actualizar</button>
    </div>
    <div class="card">
      <h3>Listado</h3>
      <table class="table">
        <thead><tr><th>Nombre</th><th>Tel</th><th>Email</th><th>Certif.</th><th>Solo</th><th></th></tr></thead>
        <tbody id="tClientes"></tbody>
      </table>
    </div>
  `;
  const tbody = $('#tClientes');
  function renderRows(){
    tbody.innerHTML = state.clientes.map(c=>`
      <tr>
        <td>${c.nombre}</td><td>${c.tel||''}</td><td>${c.email||''}</td>
        <td>${c.cert?'Sí':'No'}</td><td>${c.solo?'Sí':'No'}</td>
        <td class="actions-cell">
          <button class="btn ghost" data-editar="${c.id}">Editar</button>
          <button class="btn danger" data-borrar="${c.id}">Borrar</button>
        </td>
      </tr>`).join('');
  }
  renderRows();
  $('#btnGuardarCliente').onclick=()=>{
    const nombre=$('#c-nombre').value.trim(); if(!nombre) return alert('Nombre requerido');
    const tel=$('#c-tel').value.trim(); const email=$('#c-email').value.trim();
    const cert=$('#c-cert').checked; const solo=$('#c-solo').checked;
    const existing = state.clientes.find(c=>c.nombre.toLowerCase()===nombre.toLowerCase());
    const obj = existing ? Object.assign(existing,{tel,email,cert,solo}) : {id:crypto.randomUUID(), nombre,tel,email,cert,solo};
    if(!existing) state.clientes.push(obj);
    save(); renderRows();
  };
  tbody.onclick=e=>{
    const id = e.target.dataset.editar || e.target.dataset.borrar;
    if(!id) return;
    const c = state.clientes.find(x=>x.id===id);
    if(e.target.dataset.editar){
      $('#c-nombre').value=c.nombre; $('#c-tel').value=c.tel||''; $('#c-email').value=c.email||''; $('#c-cert').checked=!!c.cert; $('#c-solo').checked=!!c.solo;
      window.scrollTo({top:0,behavior:'smooth'});
    }else if(e.target.dataset.borrar){
      if(confirm('¿Borrar cliente?')){ state.clientes=state.clientes.filter(x=>x.id!==id); save(); renderRows(); }
    }
  };
}

function renderMembresias(root){
  root.innerHTML = `
    <div class="card">
      <h3>Alta rápida de membresías / promos</h3>
      <div class="row">
        <div><label>Nombre (Ej. Mensualidad)<input id="m-nombre" class="input"></label></div>
        <div><label>Días (ej. 30)<input id="m-dias" class="input" type="number"></label></div>
        <div><label>Precio (MXN)<input id="m-precio" class="input" type="number" step="0.01"></label></div>
        <div class="row" style="flex:0"><button id="btnAddMem" class="btn success">Agregar</button></div>
      </div>
      <p>Estas membresías también aparecen como productos (categoría <b>Membresías</b>) para venderse desde Ventas.</p>
    </div>
    <div class="card">
      <h3>Disponibles</h3>
      <div id="memList" class="row" style="gap:10px;flex-wrap:wrap"></div>
    </div>
  `;
  function syncMemToProductos(){
    // Cada membresía como producto virtual con SKU prefijo MEM_
    state.membresias.forEach(m=>{
      const sku='MEM_'+m.id.slice(0,8);
      const idx=state.productos.findIndex(p=>p.sku===sku);
      const prod = {sku, nombre:`${m.nombre}`, cat:'Membresías', precio:m.precio, costo:0, stock:99999};
      if(idx>=0) state.productos[idx]=prod; else state.productos.push(prod);
    });
    save();
  }
  function renderChips(){
    $('#memList').innerHTML = state.membresias.map(m=>`
      <span class="badge">${m.nombre} - ${m.dias} días · ${money(m.precio)}</span>
      <button class="btn ghost" data-del="${m.id}">Borrar</button>
    `).join('');
  }
  renderChips();
  $('#btnAddMem').onclick=()=>{
    const nombre=$('#m-nombre').value.trim(), dias=parseInt($('#m-dias').value||'0',10), precio=parseFloat($('#m-precio').value||'0');
    if(!nombre||!dias) return alert('Nombre y días');
    state.membresias.push({id:crypto.randomUUID(), nombre, dias, precio});
    syncMemToProductos(); renderChips();
  };
  $('#memList').onclick=e=>{
    const id=e.target.dataset.del; if(!id) return;
    state.membresias=state.membresias.filter(m=>m.id!==id);
    // quitar producto espejo
    state.productos = state.productos.filter(p=>!p.sku.startsWith('MEM_'+id.slice(0,8)));
    save(); renderChips();
  }
}

function renderCafeteria(root){
  // Simplemente filtra productos de categoría "CAFETERIA"
  const prods = state.productos.filter(p=>p.cat.toLowerCase().includes('cafeter'));
  root.innerHTML = `
    <div class="card">
      <h3>Catálogo cafetería</h3>
      <div class="grid cols-4" id="cafGrid"></div>
    </div>
  `;
  $('#cafGrid').innerHTML = prods.map(p=>`
    <div class="card" style="text-align:center">
      <div><b>${p.nombre}</b></div>
      <div class="badge" style="margin:8px auto">${money(p.precio)}</div>
      <button class="btn success" data-add="${p.sku}">Agregar a venta</button>
    </div>
  `).join('');
  $('#cafGrid').onclick=e=>{
    const sku=e.target.dataset.add; if(!sku) return;
    navTo('#/ventas');
    setTimeout(()=> addToCurrentCartBySKU(sku),150);
  };
}

// Sugerencias de ventas
let currentCart = {items:[], cliente:'Venta al público', notas:''};
function resetCart(){ currentCart = {items:[], cliente:'Venta al público', notas:''}; }
function addToCurrentCartBySKU(sku){
  const p = state.productos.find(x=>x.sku===sku); if(!p) return alert('Producto no encontrado');
  const it = currentCart.items.find(i=>i.sku===sku);
  if(it){ it.cant++; } else { currentCart.items.push({sku:p.sku, nombre:p.nombre, precio:p.precio, cant:1}); }
  renderCarrito();
}

function renderVentas(root){
  resetCart();
  root.innerHTML = `
    <div class="card">
      <h3>Nueva venta</h3>
      <div class="row">
        <div class="suggest" style="flex:2">
          <label>Buscar producto
            <input id="venta-buscar" class="input" placeholder="Escribe para buscar y selecciona sugerencias">
          </label>
          <div id="sugerencias" class="suggest-list hidden"></div>
        </div>
        <div style="flex:0"><button id="btnAgregar" class="btn danger">Agregar ►</button></div>
      </div>
      <div class="row">
        <div><label>Cliente<select id="venta-cliente" class="select"><option>Venta al público</option></select></label></div>
        <div style="flex:2"><label>Notas del ticket<input id="venta-notas" class="input" placeholder="¡Gracias por tu compra!"></label></div>
      </div>

      <table class="table">
        <thead><tr><th>Producto</th><th>Cant</th><th>Precio</th><th>Total</th><th></th></tr></thead>
        <tbody id="carritoBody"></tbody>
      </table>
      <div class="row">
        <div class="card" style="flex:1">
          <div>SUBTOTAL <b id="subt">$0.00</b></div>
          <div>IVA (${state.config.iva||0}%) <b id="ivat">$0.00</b></div>
          <div>TOTAL <b id="tot">$0.00</b></div>
        </div>
        <div style="align-self:end">
          <button id="btnConfirmar" class="btn success">Confirmar venta</button>
        </div>
      </div>
    </div>
  `;
  // cargar clientes
  const sc = $('#venta-cliente');
  state.clientes.forEach(c=>{
    const o = document.createElement('option'); o.textContent=c.nombre; sc.appendChild(o);
  });
  $('#venta-notas').value = state.config.mensaje || '¡Gracias por tu compra!';

  // sugerencias
  const input = $('#venta-buscar'); const sug = $('#sugerencias');
  function renderSugs(q=''){
    const term = q.trim().toLowerCase();
    const list = state.productos.filter(p=> !term || p.nombre.toLowerCase().includes(term) || p.sku.includes(term));
    if(!list.length){ sug.classList.add('hidden'); sug.innerHTML=''; return; }
    sug.innerHTML = list.slice(0,20).map(p=>`
      <div class="suggest-item">
        <label style="display:flex;gap:8px;align-items:center;cursor:pointer">
          <input type="checkbox" data-sku="${p.sku}"> ${p.nombre} <span class="badge">${money(p.precio)}</span>
        </label>
      </div>`).join('');
    sug.classList.remove('hidden');
  }
  input.addEventListener('input', e=> renderSugs(e.target.value));
  $('#btnAgregar').onclick=()=>{
    $$('#sugerencias input[type=checkbox]:checked').forEach(chk=> addToCurrentCartBySKU(chk.dataset.sku));
    sug.classList.add('hidden');
    input.value='';
  };

  function calcTotals(){
    const subtotal = currentCart.items.reduce((s,i)=> s+i.precio*i.cant,0);
    const iva = subtotal * (Number(state.config.iva||0)/100);
    const total = subtotal + iva;
    return {subtotal, iva, total};
  }
  function renderCarrito(){
    const tbody = $('#carritoBody');
    tbody.innerHTML = currentCart.items.map(it=>`
      <tr>
        <td>${it.nombre}</td>
        <td><input class="input" type="number" min="1" value="${it.cant}" data-cant="${it.sku}" style="width:90px"></td>
        <td>${money(it.precio)}</td>
        <td>${money(it.cant*it.precio)}</td>
        <td><button class="btn danger" data-del="${it.sku}">✕</button></td>
      </tr>`).join('');
    const totals=calcTotals();
    $('#subt').textContent=money(totals.subtotal); $('#ivat').textContent=money(totals.iva); $('#tot').textContent=money(totals.total);
  }
  renderCarrito();
  $('#carritoBody').oninput = (e)=>{
    const sku=e.target.dataset.cant; if(!sku) return;
    const it = currentCart.items.find(x=>x.sku===sku); it.cant = Math.max(1, parseInt(e.target.value||'1',10)); renderCarrito();
  };
  $('#carritoBody').onclick = (e)=>{
    const sku=e.target.dataset.del; if(!sku) return;
    currentCart.items = currentCart.items.filter(x=>x.sku!==sku); renderCarrito();
  };
  $('#btnConfirmar').onclick = ()=>{
    if(!currentCart.items.length) return alert('Agrega productos');
    // Control de stock
    for(const it of currentCart.items){
      const p=state.productos.find(x=>x.sku===it.sku);
      if(p && p.stock<it.cant && p.cat.toLowerCase()!=='membresías') return alert(`Sin stock: ${p.nombre}`);
    }
    currentCart.cliente = $('#venta-cliente').value;
    currentCart.notas = $('#venta-notas').value;
    const totals = currentCart.items.reduce((s,i)=>s+i.precio*i.cant,0);
    const iva = totals*(Number(state.config.iva||0)/100);
    const folio = genFolio();
    const venta = {
      folio, fecha:today(), cliente:currentCart.cliente, items:structuredClone(currentCart.items),
      subtotal: Number(totals.toFixed(2)), iva: Number(iva.toFixed(2)), total: Number((totals+iva).toFixed(2)),
      notas: currentCart.notas
    };
    state.ventas.push(venta);
    // descuenta stock (excepto membresías)
    currentCart.items.forEach(it=>{
      const p=state.productos.find(x=>x.sku===it.sku);
      if(p && p.cat.toLowerCase()!=='membresías') p.stock -= it.cant;
    });
    save();
    alert('Venta guardada. Abriendo ticket...');
    navTo('#/ticket'); setTimeout(()=> renderTicket($('#view'), venta.folio),100);
  };
}

function renderHistorial(root){
  root.innerHTML = `
    <div class="card">
      <h3>Ventas</h3>
      <div class="row">
        <div><label>Desde<input id="h-desde" class="input" type="date"></label></div>
        <div><label>Hasta<input id="h-hasta" class="input" type="date"></label></div>
        <div><label>Cliente<input id="h-cli" class="input" placeholder="Nombre del cliente"></label></div>
        <div style="flex:0;align-self:end"><button id="h-filtrar" class="btn">Filtrar</button></div>
      </div>
      <table class="table">
        <thead><tr><th>Folio</th><th>Fecha</th><th>Cliente</th><th>Total</th><th></th></tr></thead>
        <tbody id="h-body"></tbody>
      </table>
    </div>
  `;
  function renderRows(list){
    $('#h-body').innerHTML = list.map(v=>`
      <tr>
        <td>${v.folio}</td><td>${new Date(v.fecha).toLocaleString()}</td><td>${v.cliente}</td><td>${money(v.total)}</td>
        <td class="actions-cell">
          <button class="btn ghost" data-reprint="${v.folio}">Reimprimir</button>
          <button class="btn danger" data-del="${v.folio}">Borrar</button>
        </td>
      </tr>`).join('');
  }
  renderRows(state.ventas);
  $('#h-filtrar').onclick=()=>{
    const d1 = $('#h-desde').value, d2=$('#h-hasta').value, cli=$('#h-cli').value.trim().toLowerCase();
    let list = [...state.ventas];
    if(d1) list=list.filter(v=> new Date(v.fecha)>=new Date(d1));
    if(d2) list=list.filter(v=> new Date(v.fecha)<= new Date(d2+'T23:59:59'));
    if(cli) list=list.filter(v=> v.cliente.toLowerCase().includes(cli));
    renderRows(list);
  };
  $('#h-body').onclick=(e)=>{
    const folio = e.target.dataset.reprint || e.target.dataset.del;
    if(!folio) return;
    if(e.target.dataset.reprint){ navTo('#/ticket'); setTimeout(()=> renderTicket($('#view'), folio), 100); }
    else if(e.target.dataset.del){
      if(confirm('¿Borrar venta y regresar stock?')){
        const v = state.ventas.find(x=>x.folio===folio);
        v.items.forEach(it=>{
          const p=state.productos.find(x=>x.sku===it.sku);
          if(p && p.cat.toLowerCase()!=='membresías') p.stock += it.cant;
        });
        state.ventas = state.ventas.filter(x=>x.folio!==folio);
        save(); renderRows(state.ventas);
      }
    }
  };
}

function renderConfig(root){
  root.innerHTML = `
    <div class="card">
      <h3>Ticket</h3>
      <div class="grid cols-2">
        <div><label>Nombre del negocio<input id="cfg-neg" class="input" value="${state.config.negocio||''}"></label></div>
        <div><label>IVA (%)<input id="cfg-iva" class="input" type="number" value="${state.config.iva||0}"></label></div>
        <div><label>RFC (opcional)<input id="cfg-rfc" class="input" value="${state.config.rfc||''}"></label></div>
        <div><label>Teléfono<input id="cfg-tel" class="input" value="${state.config.telefono||''}"></label></div>
        <div><label>Dirección<textarea id="cfg-dir" class="input" rows="2">${state.config.direccion||''}</textarea></div>
        <div><label>Mensaje del ticket<input id="cfg-msg" class="input" value="${state.config.mensaje||''}"></label></div>
        <div>
          <label>Logo (se guarda localmente y se adapta al ancho)</label>
          <input id="cfg-logo" class="file" type="file" accept="image/*">
        </div>
      </div>
      <button id="cfg-save" class="btn success">Guardar</button>
      <p style="opacity:.7;margin-top:6px">El logo se guarda en el dispositivo (localStorage). Para el ticket se adapta al ancho.</p>
    </div>
  `;
  $('#cfg-save').onclick=()=>{
    state.config.negocio = $('#cfg-neg').value.trim();
    state.config.iva = Number($('#cfg-iva').value||0);
    state.config.mensaje = $('#cfg-msg').value;
    state.config.rfc = $('#cfg-rfc').value;
    state.config.telefono = $('#cfg-tel').value;
    state.config.direccion = $('#cfg-dir').value;
    save(); alert('Guardado'); 
  };
  $('#cfg-logo').onchange=(e)=>{
    const f=e.target.files[0]; if(!f) return;
    const fr=new FileReader();
    fr.onload=()=>{ state.config.logo = fr.result; save(); alert('Logo guardado'); };
    fr.readAsDataURL(f);
  };
}

function renderTicket(root, folioOpt){
  const v = folioOpt ? state.ventas.find(x=>x.folio===folioOpt) : state.ventas[state.ventas.length-1];
  if(!v){ root.innerHTML='<div class="card">Sin ventas para mostrar.</div>'; return; }
  const cfg=state.config;
  root.innerHTML = `
    <div class="card" style="display:flex;justify-content:center">
      <div class="ticket">
        <div class="logoBox">${cfg.logo?`<img src="${cfg.logo}">`:'<div style="text-align:center"><b>'+cfg.negocio+'</b></div>'}</div>
        <div class="center">
          <h4>${cfg.negocio}</h4>
          <div style="font-size:12px">${cfg.rfc?('RFC: '+cfg.rfc+' · '):''}${cfg.telefono?('Tel: '+cfg.telefono):''}</div>
          <div style="font-size:12px">${cfg.direccion||''}</div>
        </div>
        <hr class="dots">
        <div style="font-size:12px">
          <div>Folio: <b>${v.folio}</b></div>
          <div>Fecha: ${new Date(v.fecha).toLocaleString()}</div>
          <div>Cliente: ${v.cliente}</div>
        </div>
        <hr class="dots">
        <div style="font-size:12px">
          ${v.items.map(it=> `<div>${it.cant}x ${it.nombre} <span style="float:right">${money(it.cant*it.precio)}</span></div>`).join('')}
        </div>
        <hr class="dots">
        <div style="font-size:12px">
          <div>SUBTOTAL <span style="float:right">${money(v.subtotal)}</span></div>
          <div>IVA (${cfg.iva||0}%) <span style="float:right">${money(v.iva)}</span></div>
          <div><b>TOTAL</b> <span style="float:right"><b>${money(v.total)}</b></span></div>
        </div>
        <div class="center" style="margin:10px 0">${v.notas||cfg.mensaje||''}</div>
        <div class="center"><button class="btn" id="btnPrint">🖨️ Imprimir</button></div>
      </div>
    </div>
  `;
  $('#btnPrint').onclick=()=>{
    const win=window.open('','','width=400,height=600');
    win.document.write(`<html><head><title>Ticket</title>
      <style>body{font-family:ui-monospace,Menlo,Consolas,monospace} .ticket{width:260px;margin:0 auto} .center{text-align:center} hr{border:0;border-top:1px dashed #000}</style>
    </head><body>${$('.ticket').outerHTML}</body></html>`);
    win.document.close(); win.print(); 
  };
}

// ===== Eventos globales =====
$('#btnExportCSV').onclick=exportCSV;
$('#btnExportPDF').onclick=exportPDF;
$('#btnBackup').onclick=exportBackup;
$('#restoreInput').onchange = (e)=> { const f=e.target.files[0]; if(f) importBackup(f); };
$('#btnToggle').onclick=()=>{
  const sb=$('#sidebar'); sb.classList.toggle('collapsed');
  if(innerWidth<640) sb.classList.toggle('show');
};

// ===== Inicio =====
load();
if(!location.hash) location.hash = '#/dashboard';
mount();
