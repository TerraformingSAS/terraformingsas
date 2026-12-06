import assert from "node:assert/strict";
import { test } from "node:test";
import { calcularEscenarioB, cuotaInicialEscenarioB, fechaBogota } from "./escenarios.ts";
import { calcularFinanciacion } from "./financiacion.ts";
import {
  calcularPlanDinamico,
  fechaPeriodo,
  type CondicionesDinamicas,
} from "../../terra-cotizador-dinamico/lib/plan.ts";
import { cuotaPublica } from "../../../components/terra/landing/cuota-publica.ts";

const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.00001, a + " != " + b);
const condiciones = (n: number, inicial = 10_000_000): CondicionesDinamicas => ({
  escenario: "B",
  fechaOferta: inicial === 10_000_000 ? "2026-12-06" : "2027-01-01",
  separacion: inicial,
  porcentaje: 100,
  cuotaMensual: 1_500_000,
  periodos: n,
  fechaSeparacion: "2026-12-06",
  fechaEntrega: fechaPeriodo("2026-12-06", n),
  interesesHastaEntrega: false,
  abonos: [],
});
test("promoción de diciembre de 2026 con límites exactos en Bogotá, sin repetir en 2027", () => {
  for (const [instant, expected] of [
    ["2026-12-01T04:59:59Z", 15_000_000],
    ["2026-12-01T05:00:00Z", 10_000_000],
    ["2027-01-01T04:59:59Z", 10_000_000],
    ["2027-01-01T05:00:00Z", 15_000_000],
    ["2027-12-06T12:00:00Z", 15_000_000],
  ] as const)
    assert.equal(cuotaInicialEscenarioB(fechaBogota(new Date(instant))), expected);
});
for (const inicial of [10_000_000, 15_000_000])
  for (const precio of [74_100_000, 93_093_000, 99_313_500, 126_626_500, 259_008_750]) {
    test(
      "B: ambos motores coinciden en los 36 plazos · " + precio + " · inicial " + inicial,
      () => {
        for (let n = 1; n <= 36; n++) {
          const p = calcularEscenarioB(precio, n, 0.01, inicial);
          const d = calcularPlanDinamico(precio, condiciones(n, inicial));
          close(p.pagoFinal, d.pagoFinal);
          close(p.interesesTotales, d.interesesTotales);
          close(p.totalPagar, precio + p.interesesTotales);
          close(p.totalPagar, inicial + p.totalCuotas + p.pagoFinal);
          assert.ok(
            p.filas.every((f) => f.cuota >= 0 && f.cuota <= 1_500_000 && f.saldoFinal >= 0),
          );
          if (n <= 24) assert.equal(p.interesesTotales, 0);
          else {
            assert.equal(p.filas[0].interes, (precio - inicial) * 0.01);
            const factor = 1.01 ** n;
            close(p.pagoFinal, (precio - inicial) * factor - (1_500_000 * (factor - 1)) / 0.01);
          }
          if (n === 12 || n === 24 || n === 36) {
            const fixed = calcularFinanciacion(precio, 70, n, {
              escenario: "B",
              cuotaInicialCop: inicial,
            });
            close(fixed.saldoContraEntrega, d.pagoFinal);
            close(fixed.interesesTotales!, d.interesesTotales);
            assert.equal(fixed.porcentaje, 100);
          }
        }
      },
    );
  }
test("24 meses sin interés; 25 meses generan interés desde la primera cuota", () => {
  const p24 = calcularEscenarioB(78_000_000, 24, 0.01, 10_000_000);
  assert.equal(p24.pagoFinal, 32_000_000);
  assert.equal(p24.totalCuotas, 36_000_000);
  const p25 = calcularEscenarioB(78_000_000, 25, 0.01, 10_000_000);
  assert.equal(p25.filas[0].interes, 680_000);
  assert.equal(p25.filas[0].saldoFinal, 67_180_000);
  assert.ok(p25.interesesTotales > 0);
});
test("tasa cero y cancelación anticipada ajustan la última cuota sin saldo negativo", () => {
  const p = calcularEscenarioB(12_000_000, 36, 0, 10_000_000);
  assert.deepEqual(
    p.filas.slice(0, 3).map((f) => f.cuota),
    [1_500_000, 500_000, 0],
  );
  assert.equal(p.pagoFinal, 0);
  assert.equal(p.totalPagar, 12_000_000);
  assert.equal(cuotaPublica(500_000, 24), 500_000);
  assert.equal(cuotaPublica(68_000_000, 36), 1_500_000);
});
test("abono en B reduce capital e intereses posteriores; el exceso se limita", () => {
  const c = condiciones(36);
  const original = calcularPlanDinamico(78_000_000, c);
  const abono = calcularPlanDinamico(78_000_000, {
    ...c,
    abonos: [{ id: "x", periodo: 12, valor: 10_000_000, concepto: "Prima" }],
  });
  close(original.filas[12].interes - abono.filas[12].interes, 100_000);
  assert.ok(abono.interesesTotales < original.interesesTotales);
  const cancelado = calcularPlanDinamico(78_000_000, {
    ...c,
    abonos: [{ id: "x", periodo: 1, valor: 999_000_000, concepto: "Cancelación" }],
  });
  assert.equal(cancelado.pagoFinal, 0);
  assert.ok(cancelado.filas.slice(1).every((f) => f.cuota === 0 && f.interes === 0));
  close(cancelado.totalPagar, 78_000_000 + cancelado.interesesTotales);
});
test("B rechaza manipulación de escenario, inicial, mensualidad, porcentaje, plazo y entrega", () => {
  for (const patch of [
    { escenario: "C" },
    { separacion: 5_000_000 },
    { cuotaMensual: 1_000_000 },
    { porcentaje: 70 },
    { periodos: 37 },
    { periodos: 0 },
    { periodos: 24.5 },
    { fechaOferta: "invalida" },
    { fechaEntrega: "2030-01-01" },
  ])
    assert.throws(() =>
      calcularPlanDinamico(78_000_000, { ...condiciones(24), ...patch } as CondicionesDinamicas),
    );
  for (const n of [0, 37, NaN, 2.5])
    assert.throws(() => calcularEscenarioB(78_000_000, n, 0.01, 10_000_000));
  for (const r of [-1, NaN, Infinity, 0.2])
    assert.throws(() => calcularEscenarioB(78_000_000, 36, r, 10_000_000));
  assert.throws(() => calcularEscenarioB(1_000_000, 24, 0.01, 10_000_000));
});
