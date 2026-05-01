/* ================================================================
   CORI ATELIER (SILENCE) — script.js
   Lógica principal del e-commerce de lujo

   ÍNDICE:
   1. Estado global de la aplicación (carrito, productos, config)
   2. Inicialización: carga de JSON y arranque
   3. Loader de página
   4. Cursor personalizado
   5. Navbar (scroll, menú móvil, búsqueda)
   6. Render de productos y filtros
   7. Modal de producto (galería, cantidad)
   8. Carrito (agregar, eliminar, actualizar, totales)
   9. Checkout (pasos, validación, métodos de pago)
   10. WhatsApp y redes sociales
   11. Animaciones de scroll (Intersection Observer)
   12. Toast / Notificaciones
   13. Modales legales
   14. Footer dinámico
   15. Utilidades
================================================================ */

'use strict';

/* ================================================================
   1. ESTADO GLOBAL
   Todo el estado de la app vive aquí. Si necesitas persistencia
   entre sesiones, considera guardar 'carrito' en localStorage.
================================================================ */
const APP = {
  productos: [],       // Lista completa cargada desde products.json
  config: {},          // Configuración cargada desde config.json
  carrito: [],         // Ítems en el carrito [{id, nombre, precio, imagen, cantidad}]
  productoActual: null,// Producto abierto en el modal
  galeriaIndex: 0,     // Índice de imagen activa en la galería del modal
  checkoutDatos: {},   // Datos del formulario de checkout
  metodoPagoActivo: null, // Método de pago seleccionado
};

/* ================================================================
   2. INICIALIZACIÓN
   Punto de entrada principal. Carga los JSON y luego arranca la UI.
================================================================ */
document.addEventListener('DOMContentLoaded', async () => {
  try {
    // ── Cargar ambos JSON en paralelo para mayor velocidad ───────
    const [resProductos, resConfig] = await Promise.all([
      fetch('data/products.json'),
      fetch('data/config.json'),
    ]);

    // Si falla la carga de los JSON, usar datos por defecto
    if (!resProductos.ok || !resConfig.ok) {
      throw new Error('No se pudieron cargar los datos.');
    }

    const dataProductos = await resProductos.json();
    const dataConfig    = await resConfig.json();

    APP.productos = dataProductos.productos || [];
    APP.config    = dataConfig;

  } catch (err) {
    // Fallback: usar datos de demostración si el fetch falla
    // (útil cuando se abre el index.html directamente sin servidor)
    console.warn('⚠ No se pudo cargar JSON. Usando datos de demostración.', err);
    APP.productos = PRODUCTOS_DEMO;
    APP.config    = CONFIG_DEMO;
  }

  // ── Inicializar todos los módulos ────────────────────────────
  inicializarLoader();
  inicializarCursor();
  inicializarNavbar();
  inicializarBusqueda();
  renderizarProductos(APP.productos);
  renderizarFiltros();
  inicializarCarrito();
  inicializarCheckout();
  inicializarScrollAnimations();
  inicializarFooter();
  inicializarWhatsApp();
  inicializarModalesLegales();
  actualizarAnio();
});

/* ================================================================
   3. LOADER DE PÁGINA
   Se oculta suavemente después de que carga el contenido.
================================================================ */
function inicializarLoader() {
  const loader = document.getElementById('pageLoader');
  if (!loader) return;

  // Ocultar el loader después de 1.8s (tiempo de la animación de línea)
  // Para cambiar el tiempo del loader, modifica el valor en ms abajo:
  setTimeout(() => {
    loader.classList.add('oculto');
    // Quitar del DOM para que no interfiera con clics
    setTimeout(() => loader.remove(), 800);

    // Activar las animaciones del hero después del loader
    document.querySelectorAll('.hero .reveal-up').forEach(el => {
      el.classList.add('visible');
    });
  }, 1800);
}

/* ================================================================
   4. CURSOR PERSONALIZADO
   Sigue al mouse con el punto y el anillo. Se expande al hacer hover
   en elementos interactivos (botones, links, tarjetas).
================================================================ */
function inicializarCursor() {
  // No usar en dispositivos táctiles
  if (window.matchMedia('(hover: none)').matches) return;

  const dot  = document.getElementById('cursorDot');
  const ring = document.getElementById('cursorRing');
  if (!dot || !ring) return;

  let mouseX = 0, mouseY = 0;
  let ringX  = 0, ringY  = 0;
  let animId = null;

  // Actualizar posición del punto de forma inmediata
  document.addEventListener('mousemove', e => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    dot.style.left = mouseX + 'px';
    dot.style.top  = mouseY + 'px';
  });

  // El anillo sigue con un ligero lag (efecto de inercia)
  function animarRing() {
    ringX += (mouseX - ringX) * 0.12;
    ringY += (mouseY - ringY) * 0.12;
    ring.style.left = ringX + 'px';
    ring.style.top  = ringY + 'px';
    animId = requestAnimationFrame(animarRing);
  }
  animarRing();

  // Expandir cursor al hacer hover en elementos interactivos
  const interactivos = 'a, button, .tarjeta-producto, .filtro-btn, input, textarea, select, label';
  document.addEventListener('mouseover', e => {
    if (e.target.closest(interactivos)) {
      document.body.classList.add('cursor-hover');
    }
  });
  document.addEventListener('mouseout', e => {
    if (e.target.closest(interactivos)) {
      document.body.classList.remove('cursor-hover');
    }
  });
}

/* ================================================================
   5. NAVBAR
   - Se oscurece al hacer scroll
   - Menú hamburguesa para móvil
   - Botón de búsqueda expandible
================================================================ */
function inicializarNavbar() {
  const navbar   = document.getElementById('navbar');
  const hamburgr = document.getElementById('hamburguesa');
  const navMenu  = document.getElementById('navMenu');

  // Efecto scroll: navbar se oscurece al bajar 50px
  let ultimoScroll = 0;
  window.addEventListener('scroll', () => {
    const scrollY = window.scrollY;
    navbar.classList.toggle('scrolled', scrollY > 50);

    // Marcar link activo según sección visible
    actualizarLinkActivo();
    ultimoScroll = scrollY;
  }, { passive: true });

  // Menú hamburguesa (móvil)
  hamburgr?.addEventListener('click', () => {
    hamburgr.classList.toggle('abierto');
    navMenu.classList.toggle('abierto');
  });

  // Cerrar menú móvil al hacer clic en un link
  navMenu?.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      hamburgr?.classList.remove('abierto');
      navMenu.classList.remove('abierto');
    });
  });

  // Botón carrito
  document.getElementById('btnCarrito')?.addEventListener('click', abrirCarrito);
}

// Resalta el link de navegación según la sección visible
function actualizarLinkActivo() {
  const secciones = document.querySelectorAll('section[id], footer[id]');
  const links = document.querySelectorAll('.nav-link');

  secciones.forEach(sec => {
    const rect = sec.getBoundingClientRect();
    if (rect.top <= 100 && rect.bottom >= 100) {
      links.forEach(l => {
        l.classList.remove('activo');
        if (l.getAttribute('href') === '#' + sec.id) {
          l.classList.add('activo');
        }
      });
    }
  });
}

/* ── Búsqueda ─────────────────────────────────────────────────── */
function inicializarBusqueda() {
  const btnBuscar  = document.getElementById('btnBuscar');
  const barraBusc  = document.getElementById('barraBusqueda');
  const inputBusc  = document.getElementById('inputBusqueda');
  const btnCerrar  = document.getElementById('btnCerrarBusqueda');
  if (!barraBusc) return;

  btnBuscar?.addEventListener('click', () => {
    barraBusc.classList.add('abierta');
    inputBusc?.focus();
  });

  btnCerrar?.addEventListener('click', () => {
    barraBusc.classList.remove('abierta');
    inputBusc.value = '';
    filtrarProductosPorBusqueda('');
  });

  // Filtrar mientras escribe (búsqueda en tiempo real)
  inputBusc?.addEventListener('input', e => {
    filtrarProductosPorBusqueda(e.target.value.trim().toLowerCase());
  });

  // Cerrar con Escape
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && barraBusc.classList.contains('abierta')) {
      barraBusc.classList.remove('abierta');
      inputBusc.value = '';
      filtrarProductosPorBusqueda('');
    }
  });
}

// Filtra el grid de productos por texto de búsqueda
function filtrarProductosPorBusqueda(query) {
  if (!query) {
    renderizarProductos(APP.productos);
    return;
  }
  const filtrados = APP.productos.filter(p =>
    p.nombre.toLowerCase().includes(query) ||
    p.categoria.toLowerCase().includes(query) ||
    p.descripcion.toLowerCase().includes(query)
  );
  renderizarProductos(filtrados);
}

/* ================================================================
   6. RENDER DE PRODUCTOS Y FILTROS
   Los productos se generan dinámicamente desde APP.productos (products.json).

   Para agregar un producto: añade un objeto al array en products.json.
   Para cambiar el precio: modifica el campo "precio" en products.json.
   Para cambiar la imagen: modifica el campo "imagen" en products.json.
================================================================ */

// Renderiza las tarjetas de producto en el grid
function renderizarProductos(lista) {
  const grid = document.getElementById('productosGrid');
  const sinRes = document.getElementById('sinResultados');
  if (!grid) return;

  grid.innerHTML = '';

  if (!lista || lista.length === 0) {
    sinRes && (sinRes.style.display = 'block');
    return;
  }

  sinRes && (sinRes.style.display = 'none');
  const simbolo = APP.config?.tienda?.simboloMoneda || 'S/';

  lista.forEach((prod, i) => {
    const tarjeta = document.createElement('div');
    tarjeta.className = 'tarjeta-producto';
    tarjeta.dataset.id = prod.id;

    // Delay de animación escalonada
    tarjeta.style.transitionDelay = `${i * 0.06}s`;

    tarjeta.innerHTML = `
      <div class="tarjeta-imagen">
        ${prod.etiqueta ? `<span class="tarjeta-etiqueta">${prod.etiqueta}</span>` : ''}
        <img src="${prod.imagen}" alt="${prod.imagenAlt || prod.nombre}" loading="lazy">
        <div class="tarjeta-overlay">
          <button class="tarjeta-overlay-btn" aria-label="Ver ${prod.nombre}">
            Ver Producto
          </button>
        </div>
      </div>
      <div class="tarjeta-info">
        <p class="tarjeta-categoria">${prod.categoria}</p>
        <h3 class="tarjeta-nombre">${prod.nombre}</h3>
        <div class="tarjeta-footer">
          <p class="tarjeta-precio">
            <span>${simbolo}</span>${prod.precio.toFixed(2)}
          </p>
          <button class="tarjeta-btn-carrito" aria-label="Agregar al carrito">
            <i class="fas fa-plus"></i>
          </button>
        </div>
      </div>
    `;

    // Abrir modal del producto al hacer clic en la tarjeta o el botón "Ver"
    tarjeta.addEventListener('click', e => {
      if (!e.target.closest('.tarjeta-btn-carrito')) {
        abrirModalProducto(prod);
      }
    });

    // Agregar al carrito directo desde la tarjeta (botón +)
    tarjeta.querySelector('.tarjeta-btn-carrito').addEventListener('click', e => {
      e.stopPropagation();
      agregarAlCarrito(prod, 1);
      mostrarToast(`"${prod.nombre}" agregado al carrito`);
    });

    grid.appendChild(tarjeta);
  });

  // Activar IntersectionObserver para las nuevas tarjetas
  observarTarjetas();
}

// Genera los botones de filtro por categoría
function renderizarFiltros() {
  const contenedor = document.getElementById('filtrosCat');
  if (!contenedor) return;

  // Obtener categorías únicas del JSON
  const categorias = [...new Set(APP.productos.map(p => p.categoria))];

  categorias.forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'filtro-btn';
    btn.dataset.cat = cat;
    btn.textContent = cat;
    contenedor.appendChild(btn);
  });

  // Lógica de filtrado al hacer clic
  contenedor.addEventListener('click', e => {
    const btn = e.target.closest('.filtro-btn');
    if (!btn) return;

    contenedor.querySelectorAll('.filtro-btn').forEach(b => b.classList.remove('activo'));
    btn.classList.add('activo');

    const cat = btn.dataset.cat;
    const filtrados = cat === 'todos'
      ? APP.productos
      : APP.productos.filter(p => p.categoria === cat);

    renderizarProductos(filtrados);
  });
}

/* ================================================================
   7. MODAL DE PRODUCTO
   Galería de imágenes con navegación prev/next y miniaturas.
   La cantidad se controla con botones + y −.
================================================================ */
function abrirModalProducto(prod) {
  APP.productoActual = prod;
  APP.galeriaIndex   = 0;

  const overlay = document.getElementById('modalProductoOverlay');
  const simbolo = APP.config?.tienda?.simboloMoneda || 'S/';

  // Llenar información del producto
  document.getElementById('modalCategoria').textContent  = prod.categoria;
  document.getElementById('modalNombre').textContent     = prod.nombre;
  document.getElementById('modalPrecio').textContent     = `${simbolo} ${prod.precio.toFixed(2)}`;
  document.getElementById('modalDescripcion').textContent = prod.descripcion;
  document.getElementById('modalStock').textContent      =
    prod.stock > 0 ? `✦ En stock (${prod.stock} disponibles)` : 'Agotado';
  document.getElementById('modalCantidad').value = 1;

  // Ocultar mensaje de "agregado"
  const msgAgregado = document.getElementById('msgAgregado');
  msgAgregado.textContent = '';
  msgAgregado.classList.remove('visible');

  // ── Galería ─────────────────────────────────────────────────
  const imagenes   = prod.imagenes && prod.imagenes.length ? prod.imagenes : [prod.imagen];
  const imgPrinc   = document.getElementById('modalImgPrincipal');
  const videoPrinc = document.getElementById('modalVideo');
  const thumbsDiv  = document.getElementById('galeriaThumbs');

  // Mostrar imagen principal
  imgPrinc.src = imagenes[0];
  imgPrinc.alt = prod.imagenAlt || prod.nombre;
  imgPrinc.style.display = 'block';

  // Mostrar video si existe y es la primera imagen
  if (prod.video) {
    videoPrinc.src = prod.video;
    videoPrinc.style.display = 'none'; // se muestra al hacer clic en la miniatura
  } else {
    videoPrinc.src = '';
    videoPrinc.style.display = 'none';
  }

  // Generar miniaturas
  thumbsDiv.innerHTML = '';
  imagenes.forEach((src, idx) => {
    const thumb = document.createElement('img');
    thumb.src = src;
    thumb.className = 'galeria-thumb' + (idx === 0 ? ' activo' : '');
    thumb.alt = `Vista ${idx + 1}`;
    thumb.addEventListener('click', () => cambiarImagenGaleria(idx, imagenes));
    thumbsDiv.appendChild(thumb);
  });

  // Miniatura del video (si existe)
  if (prod.video) {
    const thumbVideo = document.createElement('div');
    thumbVideo.className = 'galeria-thumb';
    thumbVideo.style.cssText = 'display:flex;align-items:center;justify-content:center;background:#1a1a1a;color:#B87333;font-size:1.2rem;';
    thumbVideo.innerHTML = '<i class="fas fa-play-circle"></i>';
    thumbVideo.addEventListener('click', () => {
      imgPrinc.style.display = 'none';
      videoPrinc.style.display = 'block';
      document.querySelectorAll('.galeria-thumb').forEach(t => t.classList.remove('activo'));
      thumbVideo.classList.add('activo');
    });
    thumbsDiv.appendChild(thumbVideo);
  }

  // Ocultar botones prev/next si solo hay una imagen
  document.getElementById('galeriaPrev').style.display = imagenes.length > 1 ? 'flex' : 'none';
  document.getElementById('galeriaNex').style.display  = imagenes.length > 1 ? 'flex' : 'none';

  // Abrir overlay
  overlay.classList.add('abierto');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

// Cambia la imagen activa en la galería del modal
function cambiarImagenGaleria(idx, imagenes) {
  APP.galeriaIndex = idx;
  const imgPrinc  = document.getElementById('modalImgPrincipal');
  const videoPrinc = document.getElementById('modalVideo');
  const thumbs    = document.querySelectorAll('.galeria-thumb');

  imgPrinc.src = imagenes[idx];
  imgPrinc.style.display = 'block';
  videoPrinc.style.display = 'none';
  videoPrinc.pause && videoPrinc.pause();

  thumbs.forEach((t, i) => t.classList.toggle('activo', i === idx));
}

// Botones prev/next de la galería
document.getElementById('galeriaPrev')?.addEventListener('click', () => {
  if (!APP.productoActual) return;
  const imgs = APP.productoActual.imagenes || [APP.productoActual.imagen];
  const nuevoIdx = (APP.galeriaIndex - 1 + imgs.length) % imgs.length;
  cambiarImagenGaleria(nuevoIdx, imgs);
});

document.getElementById('galeriaNex')?.addEventListener('click', () => {
  if (!APP.productoActual) return;
  const imgs = APP.productoActual.imagenes || [APP.productoActual.imagen];
  const nuevoIdx = (APP.galeriaIndex + 1) % imgs.length;
  cambiarImagenGaleria(nuevoIdx, imgs);
});

// Selector de cantidad en el modal
document.getElementById('cantidadMenos')?.addEventListener('click', () => {
  const input = document.getElementById('modalCantidad');
  if (parseInt(input.value) > 1) input.value = parseInt(input.value) - 1;
});

document.getElementById('cantidadMas')?.addEventListener('click', () => {
  const input = document.getElementById('modalCantidad');
  const max = APP.productoActual?.stock || 99;
  if (parseInt(input.value) < max) input.value = parseInt(input.value) + 1;
});

// Botón "Agregar al carrito" dentro del modal
document.getElementById('btnAgregarCarrito')?.addEventListener('click', () => {
  if (!APP.productoActual) return;
  const cantidad = parseInt(document.getElementById('modalCantidad').value);
  agregarAlCarrito(APP.productoActual, cantidad);

  const msg = document.getElementById('msgAgregado');
  msg.textContent = `✓ Agregado al carrito`;
  msg.classList.add('visible');
  setTimeout(() => msg.classList.remove('visible'), 2500);

  mostrarToast(`"${APP.productoActual.nombre}" agregado al carrito`);
});

// Cerrar modal de producto
document.getElementById('modalCerrar')?.addEventListener('click', cerrarModalProducto);
document.getElementById('modalProductoOverlay')?.addEventListener('click', e => {
  if (e.target === e.currentTarget) cerrarModalProducto();
});

function cerrarModalProducto() {
  const overlay = document.getElementById('modalProductoOverlay');
  overlay.classList.remove('abierto');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';

  // Pausar video si estaba reproduciendo
  const video = document.getElementById('modalVideo');
  if (video && !video.paused) video.pause();
}

/* ================================================================
   8. CARRITO
   Maneja agregar, eliminar, actualizar cantidades y calcular totales.
   
   El carrito usa APP.carrito (array en memoria).
   Para persistencia entre sesiones, descomenta las líneas de localStorage.
================================================================ */
function inicializarCarrito() {
  // Para persistir el carrito entre sesiones, descomenta esto:
  // const guardado = localStorage.getItem('coriAtelier_carrito');
  // if (guardado) APP.carrito = JSON.parse(guardado);

  actualizarUICarrito();

  document.getElementById('carritoClose')?.addEventListener('click', cerrarCarrito);
  document.getElementById('carritoOverlay')?.addEventListener('click', cerrarCarrito);
  document.getElementById('btnProcederCheckout')?.addEventListener('click', () => {
    cerrarCarrito();
    abrirCheckout();
  });
}

// Agrega un producto al carrito o aumenta su cantidad si ya existe
function agregarAlCarrito(prod, cantidad = 1) {
  const existente = APP.carrito.find(item => item.id === prod.id);

  if (existente) {
    existente.cantidad += cantidad;
  } else {
    APP.carrito.push({
      id:       prod.id,
      nombre:   prod.nombre,
      precio:   prod.precio,
      imagen:   prod.imagen,
      cantidad: cantidad,
    });
  }

  // Guardar en localStorage (opcional, descomenta para activar):
  // localStorage.setItem('coriAtelier_carrito', JSON.stringify(APP.carrito));

  actualizarUICarrito();

  // Animación de "bounce" en el contador del carrito
  const contador = document.getElementById('carritoContador');
  contador?.classList.remove('bounce');
  void contador?.offsetWidth; // reflow para reiniciar animación
  contador?.classList.add('bounce');
}

// Elimina un producto del carrito por su id
function eliminarDelCarrito(id) {
  APP.carrito = APP.carrito.filter(item => item.id !== id);
  actualizarUICarrito();
  mostrarToast('Producto eliminado del carrito', 'error');
}

// Cambia la cantidad de un ítem en el carrito
function cambiarCantidadCarrito(id, delta) {
  const item = APP.carrito.find(i => i.id === id);
  if (!item) return;

  item.cantidad += delta;
  if (item.cantidad <= 0) {
    eliminarDelCarrito(id);
    return;
  }
  actualizarUICarrito();
}

// Actualiza toda la UI del carrito: contador, lista, totales
function actualizarUICarrito() {
  const contador  = document.getElementById('carritoContador');
  const itemsDiv  = document.getElementById('carritoItems');
  const vacioDB   = document.getElementById('carritoVacio');
  const resumen   = document.getElementById('carritoResumen');
  const simbolo   = APP.config?.tienda?.simboloMoneda || 'S/';
  const envioFree = APP.config?.tienda?.montoMinimoEnvioGratis || 150;
  const costoEnv  = APP.config?.tienda?.costoEnvio || 15;

  // Contador total de ítems
  const totalItems = APP.carrito.reduce((sum, i) => sum + i.cantidad, 0);
  if (contador) {
    contador.textContent = totalItems;
    contador.classList.toggle('visible', totalItems > 0);
  }

  if (!itemsDiv) return;

  if (APP.carrito.length === 0) {
    // Carrito vacío
    itemsDiv.innerHTML = '';
    itemsDiv.appendChild(document.getElementById('carritoVacio') || crearElementoVacio());
    vacioDB && (vacioDB.style.display = 'flex');
    resumen && (resumen.style.display = 'none');
    return;
  }

  // Ocultar mensaje vacío
  vacioDB && (vacioDB.style.display = 'none');
  resumen && (resumen.style.display = 'block');

  // Renderizar ítems
  const itemsExistentes = itemsDiv.querySelectorAll('.carrito-item');
  itemsExistentes.forEach(el => el.remove());

  APP.carrito.forEach(item => {
    const el = document.createElement('div');
    el.className = 'carrito-item';
    el.innerHTML = `
      <img class="carrito-item-img" src="${item.imagen}" alt="${item.nombre}">
      <div class="carrito-item-datos">
        <p class="carrito-item-nombre">${item.nombre}</p>
        <p class="carrito-item-precio">${simbolo} ${item.precio.toFixed(2)}</p>
        <div class="carrito-item-cantidad">
          <button class="cantidad-carrito-btn" data-id="${item.id}" data-delta="-1" aria-label="Disminuir cantidad">−</button>
          <span class="cantidad-carrito-num">${item.cantidad}</span>
          <button class="cantidad-carrito-btn" data-id="${item.id}" data-delta="1" aria-label="Aumentar cantidad">+</button>
        </div>
      </div>
      <button class="carrito-item-eliminar" data-id="${item.id}" aria-label="Eliminar producto">
        <i class="fas fa-times"></i>
      </button>
    `;

    // Eventos de cantidad y eliminar
    el.querySelectorAll('.cantidad-carrito-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        cambiarCantidadCarrito(parseInt(btn.dataset.id), parseInt(btn.dataset.delta));
      });
    });

    el.querySelector('.carrito-item-eliminar')?.addEventListener('click', () => {
      eliminarDelCarrito(parseInt(item.id));
    });

    itemsDiv.appendChild(el);
  });

  // Calcular subtotal
  const subtotal = APP.carrito.reduce((sum, i) => sum + (i.precio * i.cantidad), 0);

  // Calcular envío: gratis si supera el mínimo configurado en config.json
  const envio = subtotal >= envioFree ? 0 : costoEnv;
  const total = subtotal + envio;

  // Actualizar textos de totales
  const fmtPrecio = n => `${simbolo} ${n.toFixed(2)}`;
  document.getElementById('carritoSubtotal').textContent = fmtPrecio(subtotal);
  document.getElementById('carritoEnvio').textContent    = envio === 0 ? 'GRATIS' : fmtPrecio(envio);
  document.getElementById('carritoTotal').textContent    = fmtPrecio(total);

  // Mensaje de envío gratis
  const msgEnvio = APP.config?.tienda?.mensajeEnvio || '';
  const envioInfoEl = document.getElementById('envioInfoMsg');
  if (envioInfoEl) {
    if (envio === 0) {
      envioInfoEl.textContent = '✓ Tu pedido califica para envío gratis';
    } else {
      const faltante = envioFree - subtotal;
      envioInfoEl.textContent = `Agrega ${simbolo} ${faltante.toFixed(2)} más para envío gratis`;
    }
  }
}

// Abre el panel lateral del carrito
function abrirCarrito() {
  document.getElementById('carritoPanel')?.classList.add('abierto');
  document.getElementById('carritoOverlay')?.classList.add('visible');
  document.getElementById('carritoOverlay')?.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

// Cierra el panel lateral del carrito
function cerrarCarrito() {
  document.getElementById('carritoPanel')?.classList.remove('abierto');
  document.getElementById('carritoOverlay')?.classList.remove('visible');
  document.getElementById('carritoOverlay')?.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

// Exponer cerrarCarrito globalmente (se usa en href onclick del HTML)
window.cerrarCarrito = cerrarCarrito;

/* ================================================================
   9. CHECKOUT (FORMULARIO DE COMPRA)
   3 pasos: Datos → Pago → Confirmación
   Validación HTML5 + validación adicional en JS
================================================================ */
function inicializarCheckout() {
  document.getElementById('checkoutCerrar')?.addEventListener('click', cerrarCheckout);
  document.getElementById('modalCheckoutOverlay')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) cerrarCheckout();
  });

  document.getElementById('btnSiguientePaso')?.addEventListener('click', irPaso2);
  document.getElementById('btnVolverPaso1')?.addEventListener('click', irPaso1);
  document.getElementById('btnFinalizarCompra')?.addEventListener('click', procesarPedido);
  document.getElementById('btnVolverTienda')?.addEventListener('click', () => {
    cerrarCheckout();
    APP.carrito = [];
    actualizarUICarrito();
  });
}

// Abre el modal de checkout y reinicia al paso 1
function abrirCheckout() {
  if (APP.carrito.length === 0) {
    mostrarToast('Tu carrito está vacío', 'error');
    return;
  }

  irPaso1();
  renderizarMetodosPago();

  const overlay = document.getElementById('modalCheckoutOverlay');
  overlay.classList.add('abierto');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function cerrarCheckout() {
  const overlay = document.getElementById('modalCheckoutOverlay');
  overlay.classList.remove('abierto');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

// Ir al paso 1 (datos personales)
function irPaso1() {
  document.getElementById('checkoutPaso1').style.display = 'block';
  document.getElementById('checkoutPaso2').style.display = 'none';
  document.getElementById('checkoutPaso3').style.display = 'none';
  actualizarPasos(1);
}

// Ir al paso 2 (método de pago) — valida el formulario antes
function irPaso2() {
  if (!validarFormularioCheckout()) return;

  // Guardar datos del formulario
  APP.checkoutDatos = {
    nombre:    document.getElementById('chkNombre').value.trim(),
    direccion: document.getElementById('chkDireccion').value.trim(),
    telefono:  document.getElementById('chkTelefono').value.trim(),
    email:     document.getElementById('chkEmail').value.trim(),
    notas:     document.getElementById('chkNotas')?.value.trim() || '',
  };

  // Mostrar resumen mini en el paso 2
  renderizarResumenMini();

  document.getElementById('checkoutPaso1').style.display = 'none';
  document.getElementById('checkoutPaso2').style.display = 'block';
  document.getElementById('checkoutPaso3').style.display = 'none';
  actualizarPasos(2);
}

// Actualiza el indicador visual de pasos
function actualizarPasos(pasoActivo) {
  document.querySelectorAll('.paso').forEach(paso => {
    const num = parseInt(paso.dataset.paso);
    paso.classList.remove('activo', 'completado');
    if (num === pasoActivo) paso.classList.add('activo');
    if (num < pasoActivo) paso.classList.add('completado');
  });
}

/* ── Validación del formulario ───────────────────────────────── */
// Para agregar/quitar validaciones, edita esta función y los campos del HTML
function validarFormularioCheckout() {
  let valido = true;
  const campos = [
    {
      id: 'chkNombre',
      errorId: 'errNombre',
      regla: v => v.trim().length >= 3,
      msg: 'Ingresa tu nombre completo (mínimo 3 caracteres)',
    },
    {
      id: 'chkDireccion',
      errorId: 'errDireccion',
      regla: v => v.trim().length >= 8,
      msg: 'Ingresa una dirección de envío válida',
    },
    {
      id: 'chkTelefono',
      errorId: 'errTelefono',
      // Acepta 7 a 10 dígitos (sin espacios)
      // Para cambiar el patrón, modifica la expresión regular abajo:
      regla: v => /^\d{7,10}$/.test(v.trim()),
      msg: 'Ingresa un número de teléfono válido (7-10 dígitos)',
    },
    {
      id: 'chkEmail',
      errorId: 'errEmail',
      regla: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
      msg: 'Ingresa un correo electrónico válido',
    },
  ];

  campos.forEach(({ id, errorId, regla, msg }) => {
    const input = document.getElementById(id);
    const error = document.getElementById(errorId);
    if (!input) return;

    const ok = regla(input.value);
    input.classList.toggle('error', !ok);
    if (error) error.textContent = ok ? '' : msg;
    if (!ok) valido = false;
  });

  return valido;
}

/* ── Métodos de pago ─────────────────────────────────────────── */
// Los métodos de pago se generan desde config.json → metodoPago
// Para activar/desactivar un método, edita activo: true/false en config.json
function renderizarMetodosPago() {
  const contenedor = document.getElementById('metodosPago');
  if (!contenedor || !APP.config?.metodoPago) return;

  contenedor.innerHTML = '';
  APP.metodoPagoActivo = null;

  Object.entries(APP.config.metodoPago).forEach(([key, metodo]) => {
    if (!metodo.activo) return; // Omitir métodos desactivados en config.json

    const opcion = document.createElement('label');
    opcion.className = 'metodo-pago-opcion';
    opcion.innerHTML = `
      <input type="radio" name="metodoPago" value="${key}">
      <span class="metodo-pago-nombre">${metodo.nombre}</span>
    `;

    opcion.querySelector('input').addEventListener('change', () => {
      document.querySelectorAll('.metodo-pago-opcion').forEach(o => o.classList.remove('seleccionado'));
      opcion.classList.add('seleccionado');
      APP.metodoPagoActivo = key;

      // Mostrar instrucciones del método seleccionado
      const instrucciones = document.getElementById('pagoInstrucciones');
      const texto = document.getElementById('pagoInstruccionesTexto');
      if (instrucciones && texto) {
        texto.textContent = metodo.instrucciones;
        instrucciones.style.display = 'block';
      }
    });

    contenedor.appendChild(opcion);
  });
}

// Resumen mini de productos en el paso 2 del checkout
function renderizarResumenMini() {
  const div = document.getElementById('checkoutResumenMini');
  if (!div) return;

  const simbolo = APP.config?.tienda?.simboloMoneda || 'S/';
  const subtotal = APP.carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const envioFree = APP.config?.tienda?.montoMinimoEnvioGratis || 150;
  const costoEnv  = APP.config?.tienda?.costoEnvio || 15;
  const envio = subtotal >= envioFree ? 0 : costoEnv;
  const total = subtotal + envio;

  div.innerHTML = `
    ${APP.carrito.map(i => `
      <div class="total-linea">
        <span>${i.nombre} × ${i.cantidad}</span>
        <span>${simbolo} ${(i.precio * i.cantidad).toFixed(2)}</span>
      </div>
    `).join('')}
    <div class="total-linea">
      <span>Envío</span>
      <span>${envio === 0 ? 'GRATIS' : `${simbolo} ${envio.toFixed(2)}`}</span>
    </div>
    <div class="total-linea total-final">
      <span>Total</span>
      <span>${simbolo} ${total.toFixed(2)}</span>
    </div>
  `;
}

/* ── Procesar pedido (paso 3: confirmación) ────────────────────── */
function procesarPedido() {
  if (!APP.metodoPagoActivo) {
    mostrarToast('Selecciona un método de pago', 'error');
    return;
  }

  // Número de pedido aleatorio para referencia
  const numPedido = 'CA-' + Date.now().toString().slice(-6).toUpperCase();
  document.getElementById('confirmacionNum').textContent = `Número de pedido: ${numPedido}`;

  // Texto de confirmación personalizado según método de pago
  const metodo = APP.config?.metodoPago?.[APP.metodoPagoActivo];
  document.getElementById('confirmacionTexto').textContent =
    `Gracias, ${APP.checkoutDatos.nombre}. ${metodo?.instrucciones || 'Nos contactaremos pronto.'}`;

  // Link de WhatsApp con resumen del pedido
  construirLinkWhatsAppPedido(numPedido, metodo?.nombre || '');

  // Mostrar paso 3
  document.getElementById('checkoutPaso2').style.display = 'none';
  document.getElementById('checkoutPaso3').style.display = 'block';
  actualizarPasos(3);
}

// Construye el link de WhatsApp con el resumen del pedido
function construirLinkWhatsAppPedido(numPedido, metodoPago) {
  const numero = APP.config?.marca?.whatsapp || '51987654321';
  const simbolo = APP.config?.tienda?.simboloMoneda || 'S/';
  const subtotal = APP.carrito.reduce((s, i) => s + i.precio * i.cantidad, 0);

  const lineasProductos = APP.carrito
    .map(i => `• ${i.nombre} x${i.cantidad} = ${simbolo} ${(i.precio * i.cantidad).toFixed(2)}`)
    .join('\n');

  const mensaje = encodeURIComponent(
    `🛍 *NUEVO PEDIDO - CORI ATELIER*\n` +
    `Nº Pedido: ${numPedido}\n\n` +
    `📦 *Productos:*\n${lineasProductos}\n\n` +
    `💰 *Total: ${simbolo} ${subtotal.toFixed(2)}*\n` +
    `💳 Método de pago: ${metodoPago}\n\n` +
    `👤 *Datos de entrega:*\n` +
    `Nombre: ${APP.checkoutDatos.nombre}\n` +
    `Teléfono: ${APP.checkoutDatos.telefono}\n` +
    `Dirección: ${APP.checkoutDatos.direccion}\n` +
    `Email: ${APP.checkoutDatos.email}\n` +
    (APP.checkoutDatos.notas ? `Notas: ${APP.checkoutDatos.notas}` : '')
  );

  const link = `https://wa.me/${numero}?text=${mensaje}`;
  document.getElementById('confirmacionWhatsapp').href = link;
}

/* ================================================================
   10. WHATSAPP Y REDES SOCIALES
   Los números y URLs se cargan desde config.json → marca
================================================================ */
function inicializarWhatsApp() {
  const marca = APP.config?.marca || {};
  const numero = marca.whatsapp || '51987654321';
  const msgPredeterminado = encodeURIComponent('Hola! Me interesa conocer más sobre sus productos.');
  const linkWA = `https://wa.me/${numero}?text=${msgPredeterminado}`;

  // Botón flotante
  const flotante = document.getElementById('whatsappFlotante');
  if (flotante) flotante.href = linkWA;

  // Links en el footer
  const linkInst  = document.getElementById('linkInstagram');
  const linkTk    = document.getElementById('linkTiktok');
  const linkFb    = document.getElementById('linkFacebook');
  const linkWaF   = document.getElementById('linkWhatsapp');
  const footerWA  = document.getElementById('footerWhatsapp');

  if (linkInst) linkInst.href = marca.instagram || '#';
  if (linkTk)   linkTk.href   = marca.tiktok    || '#';
  if (linkFb)   linkFb.href   = marca.facebook  || '#';
  if (linkWaF)  linkWaF.href  = linkWA;
  if (footerWA) {
    footerWA.href = linkWA;
    footerWA.textContent = `+${numero}`;
  }

  // Email en footer
  const footerEmail = document.getElementById('footerEmail');
  if (footerEmail && marca.email) {
    footerEmail.href = `mailto:${marca.email}`;
    footerEmail.textContent = marca.email;
  }
}

/* ================================================================
   11. ANIMACIONES DE SCROLL (Intersection Observer)
   Los elementos con clase .reveal-up se animan al entrar en viewport.
   Las tarjetas de producto también se animan con este observer.
================================================================ */
function inicializarScrollAnimations() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        // Dejar de observar una vez animado (mejora de rendimiento)
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px',
  });

  // Observar elementos con clase reveal-up
  document.querySelectorAll('.reveal-up').forEach(el => observer.observe(el));

  // Observar elementos de la sección marca
  document.querySelectorAll('.marca-texto, .marca-imagen').forEach(el => {
    el.classList.add('reveal-up');
    observer.observe(el);
  });

  // Observar encabezados de sección
  document.querySelectorAll('.seccion-encabezado, .banner-cita, .banner-firma').forEach(el => {
    el.classList.add('reveal-up');
    observer.observe(el);
  });
}

// Observer específico para tarjetas de producto (se llama al renderizar)
function observarTarjetas() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  document.querySelectorAll('.tarjeta-producto:not(.visible)').forEach(el => observer.observe(el));
}

/* ================================================================
   12. TOAST / NOTIFICACIONES
   Muestra un mensaje flotante temporal en la parte inferior.
   
   Uso: mostrarToast('Mensaje aquí');
        mostrarToast('Error', 'error');
================================================================ */
let toastTimer = null;

function mostrarToast(mensaje, tipo = 'ok') {
  const toast    = document.getElementById('toast');
  const toastMsg = document.getElementById('toastMensaje');
  const icon     = toast?.querySelector('.toast-icono');

  if (!toast || !toastMsg) return;

  // Resetear si hay un toast activo
  clearTimeout(toastTimer);
  toast.classList.remove('visible', 'error');

  toastMsg.textContent = mensaje;
  toast.classList.toggle('error', tipo === 'error');

  if (icon) {
    icon.className = `toast-icono fas ${tipo === 'error' ? 'fa-exclamation-circle' : 'fa-check-circle'}`;
  }

  // Pequeño delay para que el CSS de reset surta efecto
  requestAnimationFrame(() => {
    toast.classList.add('visible');
  });

  // Ocultar después de 3 segundos
  toastTimer = setTimeout(() => {
    toast.classList.remove('visible');
  }, 3000);
}

// Exponer globalmente para uso en onclick del HTML
window.mostrarToast = mostrarToast;

/* ================================================================
   13. MODALES LEGALES (Política de Privacidad, etc.)
================================================================ */
// Contenido legal — edita los textos según tu política real
const CONTENIDOS_LEGALES = {
  politicaPrivacidad: {
    titulo: 'Política de Privacidad',
    contenido: `
      <h4>1. Recopilación de datos</h4>
      <p>Recopilamos únicamente los datos necesarios para procesar tu pedido: nombre, dirección, teléfono y correo electrónico.</p>
      <h4>2. Uso de la información</h4>
      <p>Tu información se utiliza exclusivamente para gestionar tu compra y comunicarnos contigo respecto a tu pedido. No vendemos ni compartimos tus datos con terceros.</p>
      <h4>3. Seguridad</h4>
      <p>Aplicamos medidas de seguridad razonables para proteger tu información personal.</p>
      <h4>4. Contacto</h4>
      <p>Para cualquier consulta sobre privacidad, escríbenos a contacto@coriatelier.com.</p>
    `,
  },
  terminosCondiciones: {
    titulo: 'Términos y Condiciones',
    contenido: `
      <h4>1. Aceptación</h4>
      <p>Al realizar una compra en CORI ATELIER aceptas estos términos y condiciones.</p>
      <h4>2. Productos</h4>
      <p>Todos nuestros productos son artesanales. Las imágenes son referenciales; pueden existir pequeñas variaciones por la naturaleza del proceso artesanal.</p>
      <h4>3. Precios</h4>
      <p>Los precios están expresados en Soles Peruanos (PEN) e incluyen IGV.</p>
      <h4>4. Envíos</h4>
      <p>Los tiempos de entrega son estimados y pueden variar según la ubicación.</p>
    `,
  },
  politicaDevolucion: {
    titulo: 'Política de Devolución',
    contenido: `
      <h4>1. Plazo</h4>
      <p>Aceptamos devoluciones dentro de los 7 días calendario de recibido el producto.</p>
      <h4>2. Condiciones</h4>
      <p>El producto debe estar en su estado original, sin uso y con el empaque completo.</p>
      <h4>3. Proceso</h4>
      <p>Contáctanos por WhatsApp o email con tu número de pedido para iniciar el proceso de devolución.</p>
      <h4>4. Reembolso</h4>
      <p>El reembolso se realizará por el mismo medio de pago utilizado en un plazo de 5-10 días hábiles.</p>
    `,
  },
};

function mostrarModal(tipo) {
  const contenido = CONTENIDOS_LEGALES[tipo];
  if (!contenido) return;

  document.getElementById('modalLegalTitulo').textContent     = contenido.titulo;
  document.getElementById('modalLegalContenido').innerHTML    = contenido.contenido;

  const overlay = document.getElementById('modalLegalOverlay');
  overlay.classList.add('abierto');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function cerrarModalLegal() {
  const overlay = document.getElementById('modalLegalOverlay');
  overlay.classList.remove('abierto');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

// Exponer globalmente (se usan en onclick del HTML)
window.mostrarModal     = mostrarModal;
window.cerrarModalLegal = cerrarModalLegal;

document.getElementById('modalLegalOverlay')?.addEventListener('click', e => {
  if (e.target === e.currentTarget) cerrarModalLegal();
});

/* ================================================================
   14. FOOTER DINÁMICO
   Actualiza textos del footer desde config.json
================================================================ */
function inicializarFooter() {
  const marca = APP.config?.marca || {};

  // Nombre de marca en el footer
  const footerLogo = document.getElementById('footerLogo');
  if (footerLogo && marca.nombre) footerLogo.textContent = marca.nombre;

  // Logo en la navbar
  const navLogo = document.getElementById('navLogo');
  if (navLogo && marca.nombre) {
    const [primero, ...resto] = marca.nombre.split(' ');
    navLogo.innerHTML = `${primero} <span>${resto.join(' ')}</span>`;
  }
}

// Año actual en el copyright del footer
function actualizarAnio() {
  const el = document.getElementById('anioActual');
  if (el) el.textContent = new Date().getFullYear();
}

/* ================================================================
   15. UTILIDADES
================================================================ */

// Cierra modales al presionar Escape
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    cerrarModalProducto();
    cerrarCheckout();
    cerrarModalLegal();
    cerrarCarrito();
  }
});

/* ================================================================
   DATOS DE DEMOSTRACIÓN (FALLBACK)
   Se usan si el fetch de los JSON falla.
   Idealmente, cuando sirves la web con un servidor local o en hosting,
   los JSON se cargan correctamente y estos datos no se usan.
================================================================ */
const PRODUCTOS_DEMO = [
  {
    id: 1, nombre: 'Caja Signature Noir', categoria: 'Cajas de Lujo', precio: 120.00,
    descripcion: 'Caja artesanal en negro obsidiana. Acabado mate profundo con herrajes de latón.',
    imagen: 'https://images.unsplash.com/photo-1600093463592-8e36ae95ef56?w=800&q=80',
    imagenAlt: 'Caja negra de lujo',
    imagenes: ['https://images.unsplash.com/photo-1600093463592-8e36ae95ef56?w=800&q=80'],
    video: '', destacado: true, stock: 10, etiqueta: 'Más Vendido',
  },
  {
    id: 2, nombre: 'Caja Édition Beige', categoria: 'Cajas de Lujo', precio: 110.00,
    descripcion: 'En beige cálido con textura lino refinada e interior acolchado en terciopelo marfil.',
    imagen: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=800&q=80',
    imagenAlt: 'Caja beige de lujo',
    imagenes: ['https://images.unsplash.com/photo-1549465220-1a8b9238cd48?w=800&q=80'],
    video: '', destacado: true, stock: 15, etiqueta: 'Nuevo',
  },
  {
    id: 3, nombre: 'Estuche Cuero Cobre', categoria: 'Estuches', precio: 185.00,
    descripcion: 'Cuero de grano completo en tono cobrizo con cierre magnético de latón envejecido.',
    imagen: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
    imagenAlt: 'Estuche de cuero cobre',
    imagenes: ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80'],
    video: '', destacado: false, stock: 8, etiqueta: 'Premium',
  },
  {
    id: 4, nombre: 'Set Ritual Completo', categoria: 'Sets', precio: 290.00,
    descripcion: 'Set completo: caja principal, estuche interior y sobre de seda en perfecta armonía.',
    imagen: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80',
    imagenAlt: 'Set ritual completo',
    imagenes: ['https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80'],
    video: '', destacado: true, stock: 5, etiqueta: 'Exclusivo',
  },
  {
    id: 5, nombre: 'Sobre Seda Ivory', categoria: 'Accesorios', precio: 65.00,
    descripcion: 'Sobre de seda natural en color marfil con cierre de cinta de raso.',
    imagen: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&q=80',
    imagenAlt: 'Sobre de seda ivory',
    imagenes: ['https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&q=80'],
    video: '', destacado: false, stock: 20, etiqueta: '',
  },
  {
    id: 6, nombre: 'Vela Signature Silence', categoria: 'Aromaterapia', precio: 89.00,
    descripcion: 'Vela de cera de soja con fragancia exclusiva. Notas de sándalo, oud y vainilla negra.',
    imagen: 'https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?w=800&q=80',
    imagenAlt: 'Vela Signature Silence',
    imagenes: ['https://images.unsplash.com/photo-1598300042247-d088f8ab3a91?w=800&q=80'],
    video: '', destacado: true, stock: 25, etiqueta: 'Firma',
  },
];

const CONFIG_DEMO = {
  marca: {
    nombre: 'CORI ATELIER', subtitulo: 'SILENCE',
    slogan: 'Donde el lujo habla en silencio',
    whatsapp: '51987654321',
    email: 'contacto@coriatelier.com',
    instagram: '#', tiktok: '#', facebook: '#',
  },
  tienda: {
    moneda: 'PEN', simboloMoneda: 'S/',
    envioGratis: true, montoMinimoEnvioGratis: 150, costoEnvio: 15,
    mensajeEnvio: 'Envío gratis en pedidos mayores a S/ 150',
  },
  metodoPago: {
    yape:      { activo: true,  nombre: 'Yape',                   numero: '987 654 321', instrucciones: 'Envía el pago al 987 654 321 a nombre de Cori Atelier y adjunta el comprobante por WhatsApp.' },
    plin:      { activo: true,  nombre: 'Plin',                   numero: '987 654 321', instrucciones: 'Realiza la transferencia Plin al 987 654 321. Envía el comprobante a nuestro WhatsApp.' },
    tarjeta:   { activo: true,  nombre: 'Tarjeta de Crédito/Débito', instrucciones: 'Contáctanos por WhatsApp para coordinar el pago con tarjeta.' },
    transferencia: { activo: false, nombre: 'Transferencia Bancaria', instrucciones: 'Transferencia a Cuenta BCP. Envía el voucher por WhatsApp.' },
  },
};
