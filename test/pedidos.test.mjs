// Pruebas de los estados del pedido: textos, acciones permitidas y línea de tiempo.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  ACTORES,
  ESTADOS,
  ETIQUETA_TRANSICION,
  PASOS_PEDIDO,
  accionesCliente,
  codigoPedido,
  describirPago,
  lineaDeTiempo,
  motivoCancelacion,
  nombreEstado,
  transicionesAdmin
} from '../lib/tienda.js';

const ENUM = ['CREADO', 'CONFIRMADO', 'EN_DESPACHO', 'ENTREGADO', 'CANCELADO'];

const h = (desde, hacia, actorRol, nota = '') => ({ desde, hacia, actorRol, nota, creadoEn: '2026-12-01T15:00:00.000Z' });

describe('estados del pedido', () => {
  test('ESTADOS y PASOS_PEDIDO usan los valores del enum del backend', () => {
    assert.deepEqual(Object.keys(ESTADOS).sort(), [...ENUM].sort());
    assert.ok(PASOS_PEDIDO.every((p) => ENUM.includes(p)));
    assert.deepEqual(PASOS_PEDIDO, ['CREADO', 'CONFIRMADO', 'EN_DESPACHO', 'ENTREGADO']);
  });

  test('cada estado tiene nombre, texto y clase', () => {
    for (const e of ENUM) {
      assert.ok(ESTADOS[e].nombre && ESTADOS[e].texto && ESTADOS[e].clase, e);
    }
    assert.equal(nombreEstado('EN_DESPACHO'), 'En despacho');
    assert.equal(nombreEstado('RARO'), 'RARO', 'un estado desconocido se muestra tal cual');
  });
});

describe('acciones permitidas', () => {
  test('el cliente cancela desde CONFIRMADO y confirma recibido desde EN_DESPACHO', () => {
    assert.deepEqual(accionesCliente({ estado: 'CONFIRMADO' }), { cancelar: true, recibido: false });
    assert.deepEqual(accionesCliente({ estado: 'EN_DESPACHO' }), { cancelar: false, recibido: true });
    for (const e of ['CREADO', 'ENTREGADO', 'CANCELADO']) {
      assert.deepEqual(accionesCliente({ estado: e }), { cancelar: false, recibido: false }, e);
    }
    assert.deepEqual(accionesCliente(null), { cancelar: false, recibido: false });
  });

  test('el administrador sigue la tabla de transiciones del spec', () => {
    assert.deepEqual(transicionesAdmin('CONFIRMADO'), ['EN_DESPACHO', 'CANCELADO']);
    assert.deepEqual(transicionesAdmin('EN_DESPACHO'), ['ENTREGADO']);
    for (const e of ['CREADO', 'ENTREGADO', 'CANCELADO', 'RARO']) assert.deepEqual(transicionesAdmin(e), [], e);
    for (const e of ENUM) for (const t of transicionesAdmin(e)) assert.ok(ETIQUETA_TRANSICION[t], t);
  });
});

describe('línea de tiempo', () => {
  const confirmado = {
    estado: 'CONFIRMADO',
    historial: [h(null, 'CREADO', 'SISTEMA', 'Pedido creado'), h('CREADO', 'CONFIRMADO', 'SISTEMA', 'Pago aprobado')]
  };

  test('sale del historial real y agrega en gris los pasos que faltan', () => {
    const l = lineaDeTiempo(confirmado);
    assert.deepEqual(l.map((p) => [p.estado, p.hecho]), [
      ['CREADO', true],
      ['CONFIRMADO', true],
      ['EN_DESPACHO', false],
      ['ENTREGADO', false]
    ]);
    assert.equal(l[1].actor, ACTORES.SISTEMA);
    assert.equal(l[1].nota, 'Pago aprobado');
    assert.equal(l[1].fecha, '2026-12-01T15:00:00.000Z');
  });

  test('un pedido cancelado o entregado no muestra pasos pendientes', () => {
    const cancelado = {
      estado: 'CANCELADO',
      historial: [...confirmado.historial, h('CONFIRMADO', 'CANCELADO', 'CLIENTE', 'Me arrepentí')]
    };
    const l = lineaDeTiempo(cancelado);
    assert.equal(l.length, 3);
    assert.ok(l.every((p) => p.hecho));
    assert.equal(l[2].actor, 'El cliente');

    const entregado = { estado: 'ENTREGADO', historial: [h('EN_DESPACHO', 'ENTREGADO', 'ADMIN')] };
    assert.ok(lineaDeTiempo(entregado).every((p) => p.hecho));
  });

  test('no se rompe con un pedido sin historial', () => {
    assert.deepEqual(lineaDeTiempo({ estado: 'CANCELADO' }), []);
    assert.deepEqual(lineaDeTiempo(null), []);
  });

  test('el motivo de cancelación es la nota del último paso a CANCELADO', () => {
    const rechazado = {
      estado: 'CANCELADO',
      historial: [h(null, 'CREADO', 'SISTEMA'), h('CREADO', 'CANCELADO', 'SISTEMA', 'Pago rechazado: fondos insuficientes')]
    };
    assert.equal(motivoCancelacion(rechazado), 'Pago rechazado: fondos insuficientes');
    assert.equal(motivoCancelacion(confirmado), null);
  });
});

describe('datos del pedido', () => {
  test('describe el pago sin mostrar el número', () => {
    assert.equal(describirPago({ metodoPago: 'tarjeta', ultimos4: '4242' }), 'Tarjeta terminada en 4242');
    assert.equal(describirPago({ metodoPago: 'pse' }), 'PSE');
    assert.equal(describirPago({ metodoPago: 'nequi' }), 'Nequi');
    assert.equal(describirPago({}), 'Sin pago registrado');
  });

  test('el código visible es el código del pedido, o su id', () => {
    assert.equal(codigoPedido({ id: 'abc', codigo: 'MT-1234' }), 'MT-1234');
    assert.equal(codigoPedido({ id: 'abc' }), 'abc');
  });
});
