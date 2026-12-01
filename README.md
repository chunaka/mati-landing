# Mati · Landing

Landing del proyecto **Mati**, una matera inteligente con sensores de humedad, pH y luz y una cara digital
estilo tamagotchi que muestra cómo está la planta.

Proyecto de la clase de **Emprendimiento**, Universidad Tecnológica de Pereira.

## Equipo

- Eider Alejandro Díaz Castañeda
- Miguel Ángel Arcila Gómez
- Juan Camilo Castro Montoya
- Diego Alejandro Giraldo A.

## Correr en local

```bash
npm install
npm run dev
```

Abre http://localhost:3000

### Variables de entorno

| Variable | Descripción |
|---|---|
| `API_URL` | URL del backend, con `/api` (por defecto `http://localhost:3001/api`). Las páginas y acciones del servidor la usan directo; también sirve para el rewrite `/api/*` de `next.config.mjs`. |
| `BACKEND_INTERNAL_URL` | Opcional: si existe, tiene prioridad sobre `API_URL` (red interna de Coolify). |
| `DATA_DIR` | Carpeta de `usuarios.json` (por defecto `./data`). Volumen persistente en producción. |

Sin el backend corriendo no hay cuentas, tienda ni pedidos. Levántalo con las instrucciones de
[mati-backend](https://github.com/chunaka/mati-backend) (PostgreSQL, `migrate deploy`, seed). El admin demo es
`admin@mati.co` / `admin1234`, o el botón "Entrar como administrador (demo)" en `/ingresar`.

Los specs de la parte transaccional (requisitos, diseño y tareas) están en
https://github.com/chunaka/mati-backend/tree/master/specs

## Estructura

```
app/
  layout.js      metadatos y fuentes (Bricolage Grotesque, Nunito Sans, JetBrains Mono)
  page.js        la landing completa, armada con los datos de lib/contenido.js
  registro/      crear cuenta
  ingresar/      iniciar sesión
  app/           /app: entrada a la app web (abre Mis plantas o el inicio de sesión)
  (app)/         la app web, con menú lateral (computador) o pestañas (celular)
    layout.js    el menú de la app; sin sesión muestra el header de la landing
    plantas/     Mis plantas: lista, agregar (nueva/), detalle con la matera ([id]/) y editar
    tienda/      catálogo con carrito (tienda/) y checkout con pago simulado (tienda/pagar)
    pedidos/     historial de pedidos y detalle de cada uno (requiere sesión)
  acciones.js    server actions: registrar, ingresar, demo, salir, pagar y cancelar
  globals.css    estilos de la landing y las cuentas
  demo.css       estilos de la pantalla de la planta
components/
  Cara.js        las cinco expresiones de la matera en SVG
  Matera.js      la matera del hero en SVG
  MateraDemo.js  estado, riego, alertas, ajustes, historial y panel de pruebas
lib/
  contenido.js   TEXTOS Y DATOS: cambia aquí, no en los componentes
  matera.js      reglas de la matera: perfil de la planta, cara, alertas y recomendaciones
  simulador.js   matera virtual que reemplaza a la ESP32 mientras no hay hardware
  tienda.js      precios, totales, cupos, validaciones y pasarela de pago simulada
  pedidos.js     guarda y consulta los pedidos (servidor)
  carrito.js     carrito del navegador
  plantas.js     reglas de Mis plantas: especies y validación
  materas.js     crea, edita y elimina plantas (servidor)
  estadoPlanta.js validación del estado de la matera y textos de la bitácora
  estados.js     guarda el estado de cada matera y su bitácora (servidor)
  cuidados.js    cuidados reales: tipos, fechas, validación y estado de la planta
test/
  matera.test.mjs  pruebas de los requerimientos funcionales (npm test)
  tienda.test.mjs  pruebas de la tienda y el pago simulado
  plantas.test.mjs pruebas de Mis plantas
  estadoPlanta.test.mjs pruebas del estado guardado y la bitácora
  cuidados.test.mjs pruebas de los cuidados reales y el estado de la planta
```

## Demo de la interfaz

Mientras no hay hardware, la matera es **simulada en el navegador**. Para probarla sin registrarse:

- Botón **Probar la demo** en la landing o en `/ingresar`, o
- Correo `demo@mati.cerebria.co` y contraseña `demo1234`.

La cuenta demo tiene a **Lulú**, un potus en la sala. En `/plantas` se ve:

- **Estado:** la cara tamagotchi, la humedad, el pH, la luz y el tanque, con su rango ideal.
- **Control a distancia:** regar ahora (con "Detener"), riego automático, umbral de humedad y agua por riego.
- **Alertas y recomendaciones:** falta de agua, exceso de agua, luz insuficiente, pH fuera de rango y tanque bajo.
- **Historial** de la humedad de las últimas 24 h, con los riegos marcados.
- **Panel de pruebas:** botones que provocan cada situación y una lista de los requerimientos ya comprobados.

El reloj va acelerado: 1 segundo equivale a 10 minutos, o a 1 hora en la velocidad rápida, y se puede pausar.
Cada visitante tiene su propia simulación, guardada en su navegador, así que nadie le cambia la planta a otro.

Las reglas están en `lib/matera.js` y no dependen de la interfaz. Cuando llegue la ESP32, el firmware usa
las mismas reglas y sus lecturas reemplazan a `lib/simulador.js`.

```bash
npm test   # 24 pruebas de los requerimientos funcionales
```

Para cambiar un texto, un paso o una fila de la tabla de competencia, edita `lib/contenido.js`.

## Despliegue

El `Dockerfile` usa el build `standalone` de Next y expone el puerto **3000**.

En Coolify: crear una aplicación desde este repositorio, build pack **Dockerfile**, puerto expuesto `3000`
y el dominio deseado. La versión HTML estática anterior está desplegada en https://mati.cerebria.co

### Cuentas de la app

Los botones del llamado a la acción llevan a `/registro` e `/ingresar`, que crean la cuenta e inician
sesión. Al entrar se llega a `/plantas` (pantalla 4 de los mockups).

Las cuentas, la sesión (JWT en la cookie httpOnly `mati_sesion`) y los pedidos viven en el backend
(PostgreSQL). **El archivo `data/usuarios.json` ya solo guarda las plantas**, sus cuidados y el estado de la matera
simulada, asociados al `id` del usuario del backend. Sigue necesitando un **volumen persistente** montado en
`/app/data`. Para migrar las cuentas y pedidos del JSON antiguo, corre antes `npm run importar:json` en el backend
(conserva los ids); al guardar, el front elimina del JSON las contraseñas, sesiones y pedidos.

## Notas

Los datos de la tabla de comparación salen de la matriz de competencia del proyecto
(`Matriz-Competencias/Matriz_de_competencia-plantas_completa.xlsx`).

## Tienda (preventa)

La parte transaccional del PMV: en `/tienda` se eligen los productos, en `/tienda/pagar` se pagan
y en `/pedidos` se ve el historial. Los precios y el stock vienen del backend (`GET /productos`);
`lib/contenido.js` solo conserva los textos, el envío (`tienda`) y las descripciones.

| Producto | Precio | Preventa |
|---|---|---|
| Mati Premium (con sensor de pH) | $180.000 | $159.000 |
| Mati Estándar (sin pH) | $139.000 | $119.000 |
| Mati Sensor (para tu matera) | $99.000 | $85.000 |
| Repuesto sonda de pH | $35.000 | — |

- Para pagar hace falta una cuenta (sirve la demo). El checkout pide correo, cédula (6 a 10 dígitos) y
  departamento; el backend valida, recalcula el total y descuenta el stock (409 si no hay cupo).
- Estados: `CREADO`, `CONFIRMADO`, `EN_DESPACHO`, `ENTREGADO`, `CANCELADO`. El detalle del pedido muestra el
  historial real (fecha, quién y nota), la transportadora y la guía. El cliente puede cancelar un pedido
  `CONFIRMADO` y confirmar que recibió uno `EN_DESPACHO`. Un pago rechazado deja el pedido `CANCELADO` con su motivo.
- `/notificaciones` lista los avisos de cada cambio de estado; la campana del menú cuenta los no leídos.
- `/admin/pedidos` (solo rol ADMIN; un cliente ve 403): bandeja con filtro y contadores, y detalle con las
  transiciones permitidas. Despachar exige transportadora y número de guía.

**La pasarela de pagos es simulada: no se cobra dinero.** Solo se guardan los últimos 4 dígitos de la tarjeta.

| Para probar | Datos |
|---|---|
| Pago aprobado | Tarjeta `4242 4242 4242 4242`, cualquier fecha futura y CVV de 3 dígitos |
| Pago rechazado | Tarjeta `4000 0000 0000 0002` |
| PSE o Nequi | Siempre se aprueban |

## App web

El enlace para entrar directo a la app es **`/app`**. Con sesión abre *Mis plantas*; sin sesión, el inicio
de sesión con las cuentas demo.

- **Mis plantas:** cada cuenta registra sus plantas (nombre, especie, ubicación y, si ya la tiene, el código
  de la matera), las edita y las elimina. Se guardan en el servidor, hasta 12 por cuenta.
- **Cuentas reales: cuidados con datos reales, sin simulación.** La persona anota lo que le hace a su planta
  (riego, abono, cambio de sitio, trasplante, poda o una nota) con la fecha real. La app calcula el estado con
  esas fechas y la frecuencia de la especie (`lib/cuidados.js`): la carita, las alertas (le toca riego, tiene
  sed, exceso de agua, le toca abono) y los próximos cuidados. Las alertas se marcan como hechas o se
  posponen hasta mañana, y cada cuidado se puede borrar.
- **Especies:** 12 especies de interior (potus, monstera, suculenta, ficus, lengua de suegra, helecho, orquídea,
  cactus, anturio, espatifilo, calathea y zamioculca), cada una con sus rangos y su frecuencia de riego y abono en
  `PERFILES` (`lib/matera.js`) y su ficha en `components/FichaBotanica.js`. Con **Otra especie** el usuario
  escribe qué planta es y cada cuántos días la riega. Los valores son de referencia general: conviene revisarlos.
- **Cuentas demo: vista previa con sensores.** Muestran la matera simulada para enseñar cómo funcionará la app
  con la matera conectada. Lo que sigue de esta lista aplica a esa vista previa.
- La planta de cada cuenta demo (Lulú, Panchito, Aura, Verde) está protegida: no se puede editar ni borrar,
  para que la presentación siempre funcione igual. Las cuentas demo sí pueden agregar plantas propias.
- **Todo lo que pasa en la matera se guarda en el servidor:** riegos, ajustes (riego automático, umbral,
  agua por riego), alertas vistas, el panel de pruebas y el historial. Las acciones se guardan al instante y
  el avance del reloj cada 15 s. Cada acción queda en la **bitácora de actividad** de la planta, con su fecha.
- Una cuenta real ve el mismo estado desde cualquier dispositivo. En las cuentas demo el estado es por
  sesión, para que dos personas que prueban la misma cuenta a la vez no se cambien la planta.
- El servidor valida el estado que manda el navegador (forma, rangos y tamaño) y pone los datos de la planta
  desde su propia base (`lib/estadoPlanta.js`).
