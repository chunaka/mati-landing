// Pruebas de la tienda: precios, totales, catálogo del backend y validaciones del checkout.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { tienda } from '../lib/contenido.js';
import {
  calcularTotales,
  documentoValido,
  erroresDelBackend,
  formatoCOP,
  luhnValido,
  normalizarCarrito,
  rutaInterna,
  unirCatalogo,
  validarEnvio,
  validarPago,
  vencimientoValido
} from '../lib/tienda.js';

const HOY = new Date(2026, 10, 28);
const tarjetaOk = { titular: 'Ana Pérez', numero: '4242 4242 4242 4242', vencimiento: '12/28', cvv: '123' };
const envioOk = {
  nombre: 'Ana Pérez',
  correo: 'ana@correo.co',
  documento: '1088123456',
  celular: '300 123 4567',
  departamento: 'Risaralda',
  ciudad: 'Pereira',
  direccion: 'Cra 7 # 20-15'
};

describe('precios y totales', () => {
  test('formatea pesos colombianos con puntos de miles', () => {
    assert.equal(formatoCOP(180000), '$180.000');
    assert.equal(formatoCOP(1234567), '$1.234.567');
    assert.equal(formatoCOP(0), '$0');
  });

  test('usa el precio de preventa y calcula el ahorro', () => {
    const t = calcularTotales([{ id: 'mati-premium', cantidad: 1 }]);
    assert.equal(t.subtotal, 159000);
    assert.equal(t.ahorro, 21000);
    assert.equal(t.envio, 0, 'desde $150.000 el envío es gratis');
    assert.equal(t.total, 159000);
  });

  test('cobra el envío por debajo del mínimo', () => {
    const t = calcularTotales([{ id: 'sonda-ph', cantidad: 2 }]);
    assert.equal(t.subtotal, 70000);
    assert.equal(t.envio, tienda.envio);
    assert.equal(t.total, 70000 + tienda.envio);
  });

  test('ignora productos que no existen, cantidades inválidas y precios del navegador', () => {
    const items = normalizarCarrito([
      { id: 'mati-sensor', cantidad: 2, precio: 1 },
      { id: 'mati-sensor', cantidad: 1 },
      { id: 'no-existe', cantidad: 3 },
      { id: 'mati-estandar', cantidad: -4 },
      { id: 'sonda-ph', cantidad: 99 }
    ]);
    assert.deepEqual(items, [
      { id: 'mati-sensor', cantidad: 3 },
      { id: 'sonda-ph', cantidad: tienda.maxPorProducto }
    ]);
    assert.equal(calcularTotales(items).lineas[0].precioUnitario, 85000);
  });

  test('un carrito vacío o corrupto da total cero', () => {
    assert.equal(calcularTotales(null).total, 0);
    assert.equal(calcularTotales('basura').lineas.length, 0);
  });
});

describe('catálogo del backend', () => {
  const api = [
    { id: 'mati-premium', nombre: 'Mati Premium', precio: 200000, precioPreventa: 150000, stock: 7 },
    { id: 'sonda-ph', nombre: 'Repuesto sonda de pH', precio: 35000, precioPreventa: null, stock: null },
    { id: 'nuevo', nombre: 'Producto nuevo', precio: 10000, precioPreventa: null, stock: 3 }
  ];

  test('une precios y stock del backend con los textos de contenido.js', () => {
    const cat = unirCatalogo(api);
    assert.equal(cat.length, 3);
    assert.equal(cat[0].precioPreventa, 150000);
    assert.equal(cat[0].stock, 7);
    assert.ok(cat[0].incluye.length > 0, 'conserva los textos locales');
    assert.equal(cat[1].stock, null, 'stock null = sin límite');
    assert.deepEqual(cat[2].incluye, [], 'un producto sin texto local no rompe');
  });

  test('los totales usan los precios del backend', () => {
    const t = calcularTotales([{ id: 'mati-premium', cantidad: 2 }], unirCatalogo(api));
    assert.equal(t.subtotal, 300000);
    assert.equal(t.ahorro, 100000);
  });

  test('ignora lo que el backend no lista y respuestas inválidas', () => {
    assert.deepEqual(normalizarCarrito([{ id: 'mati-sensor', cantidad: 1 }], unirCatalogo(api)), []);
    assert.deepEqual(unirCatalogo(null), []);
  });
});

describe('errores 400 del backend', () => {
  test('quita el prefijo comprador./pago. y separa lo que no es de un campo', () => {
    const { campos, otros } = erroresDelBackend({
      'comprador.celular': 'Celular inválido',
      'pago.numero': 'Tarjeta inválida',
      'items.0.cantidad': 'Máximo 5'
    });
    assert.deepEqual(campos, { celular: 'Celular inválido', numero: 'Tarjeta inválida' });
    assert.deepEqual(otros, ['Máximo 5']);
    assert.deepEqual(erroresDelBackend(undefined), { campos: {}, otros: [] });
  });
});

describe('validaciones del checkout', () => {
  test('la cédula tiene de 6 a 10 dígitos', () => {
    assert.ok(documentoValido('123456'));
    assert.ok(documentoValido('1088123456'));
    assert.ok(!documentoValido('12345'));
    assert.ok(!documentoValido('12345678901'));
    assert.ok(!documentoValido('abcdef'));
  });

  test('acepta un envío completo y rechaza uno incompleto', () => {
    assert.deepEqual(validarEnvio(envioOk), {});
    const e = validarEnvio({ nombre: 'A', celular: '123', ciudad: '', direccion: 'x' });
    assert.deepEqual(Object.keys(e).sort(), ['celular', 'ciudad', 'correo', 'departamento', 'direccion', 'documento', 'nombre']);
  });

  test('valida tarjetas con el algoritmo de Luhn', () => {
    assert.ok(luhnValido('4242 4242 4242 4242'));
    assert.ok(luhnValido(tienda.tarjetasPrueba.rechazada));
    assert.ok(!luhnValido('4242 4242 4242 4241'));
    assert.ok(!luhnValido('1234'));
  });

  test('el vencimiento debe ser futuro y con formato MM/AA', () => {
    assert.ok(vencimientoValido('11/26', HOY), 'vale hasta el final de su mes');
    assert.ok(!vencimientoValido('10/26', HOY));
    assert.ok(!vencimientoValido('13/30', HOY));
    assert.ok(!vencimientoValido('2030-01', HOY));
  });

  test('pide los datos de cada método de pago', () => {
    assert.deepEqual(validarPago('tarjeta', tarjetaOk, HOY), {});
    assert.ok(validarPago('tarjeta', { ...tarjetaOk, cvv: '1' }, HOY).cvv);
    assert.ok(validarPago('pse', { banco: 'Banco Inventado' }, HOY).banco);
    assert.deepEqual(validarPago('pse', { banco: 'Bancolombia' }, HOY), {});
    assert.ok(validarPago('nequi', { celularNequi: '123' }, HOY).celularNequi);
    assert.ok(validarPago('bitcoin', {}, HOY).metodo);
  });
});

describe('redirección después de iniciar sesión', () => {
  test('solo permite rutas de este mismo sitio', () => {
    assert.equal(rutaInterna('/tienda/pagar'), '/tienda/pagar');
    assert.equal(rutaInterna('//otro-sitio.com'), null);
    assert.equal(rutaInterna('https://otro-sitio.com'), null);
    assert.equal(rutaInterna('/' + String.fromCharCode(92) + 'otro-sitio.com'), null);
    assert.equal(rutaInterna(undefined), null);
  });
});
