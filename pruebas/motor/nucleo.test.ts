import { describe, expect, it } from 'vitest';
import { crearAzar, crearFlujos, entre, poisson, siguiente } from '../../src/motor/nucleo/azar';
import { fecha, SEMANAS_POR_ANIO } from '../../src/motor/nucleo/calendario';
import { centavos, formatoMoneda, formatoPorcentaje, repartir } from '../../src/motor/nucleo/dinero';

describe('azar con semilla', () => {
  it('la misma semilla da la misma secuencia', () => {
    const a = crearAzar('hola');
    const b = crearAzar('hola');
    for (let i = 0; i < 100; i++) expect(siguiente(a)).toBe(siguiente(b));
  });
  it('semillas distintas dan secuencias distintas', () => {
    const a = crearAzar('hola');
    const b = crearAzar('chau');
    const xa = Array.from({ length: 10 }, () => siguiente(a));
    const xb = Array.from({ length: 10 }, () => siguiente(b));
    expect(xa).not.toEqual(xb);
  });
  it('los flujos son independientes', () => {
    const f = crearFlujos('x');
    expect(siguiente(f.mundo)).not.toBe(siguiente(f.mercado));
  });
  it('números entre 0 y 1, y promedio razonable', () => {
    const a = crearAzar('promedio');
    let suma = 0;
    for (let i = 0; i < 20000; i++) {
      const x = siguiente(a);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      suma += x;
    }
    expect(suma / 20000).toBeGreaterThan(0.48);
    expect(suma / 20000).toBeLessThan(0.52);
    expect(entre(a, 5, 6)).toBeGreaterThanOrEqual(5);
  });
  it('poisson da la media esperada', () => {
    const a = crearAzar('poisson');
    let suma = 0;
    for (let i = 0; i < 5000; i++) suma += poisson(a, 3.5);
    expect(suma / 5000).toBeGreaterThan(3.3);
    expect(suma / 5000).toBeLessThan(3.7);
    let grande = 0;
    for (let i = 0; i < 500; i++) grande += poisson(a, 400);
    expect(grande / 500).toBeGreaterThan(390);
    expect(grande / 500).toBeLessThan(410);
  });
});

describe('calendario 4-4-5', () => {
  it('cada año tiene 52 semanas, 12 cierres de mes y 4 de trimestre', () => {
    let meses = 0;
    let trimestres = 0;
    let anios = 0;
    for (let s = 0; s < SEMANAS_POR_ANIO * 3; s++) {
      const f = fecha(s, 2026);
      if (f.esFinDeMes) meses++;
      if (f.esFinDeTrimestre) trimestres++;
      if (f.esFinDeAnio) anios++;
    }
    expect(meses).toBe(36);
    expect(trimestres).toBe(12);
    expect(anios).toBe(3);
  });
  it('los meses son de 4, 4 y 5 semanas', () => {
    const semanasPorMes = new Array(12).fill(0);
    for (let s = 0; s < 52; s++) semanasPorMes[fecha(s, 2026).mes]++;
    expect(semanasPorMes).toEqual([4, 4, 5, 4, 4, 5, 4, 4, 5, 4, 4, 5]);
    expect(fecha(52, 2026).anio).toBe(2027);
  });
});

describe('dinero', () => {
  it('trabaja en centavos enteros', () => {
    expect(centavos(12.5)).toBe(1250);
    expect(centavos(0.1 + 0.2)).toBe(30);
    expect(() => centavos(NaN)).toThrow();
  });
  it('formatea al estilo rioplatense', () => {
    expect(formatoMoneda(123456789, 'ARS')).toBe('$ 1.234.568');
    expect(formatoMoneda(-150000, 'USD')).toBe('−US$ 1.500');
    expect(formatoPorcentaje(0.1234, 1)).toBe('12,3%');
  });
  it('repartir no pierde ni crea centavos', () => {
    const partes = repartir(1000, [1, 1, 1]);
    expect(partes.reduce((s, x) => s + x, 0)).toBe(1000);
  });
});
