import {
  CUOTA_ESCENARIO_B,
  MESES_SIN_INTERES_B,
  cuotaInicialEscenarioB,
} from "../../features/terra-cotizador/lib/escenarios.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { SEPARACION_COP } from "../../features/terra-cotizador/lib/financiacion.ts";
import {
  TERRA_FINANCING,
  TERRA_PUBLIC_FINANCING,
  activeDatedCampaigns,
  formatCopMillions,
  isDatedCampaignActive,
} from "./commercial.ts";

test("la separación pública coincide con el cotizador", () => {
  assert.equal(TERRA_FINANCING.separacionCop, SEPARACION_COP);
  assert.equal(TERRA_FINANCING.financedPercent, 70);
  assert.equal(TERRA_FINANCING.deliveryPercent, 30);
  assert.deepEqual([...TERRA_FINANCING.plansMonths], [12, 24, 36]);
});

test("los descuentos originales no se publican después del 31 de octubre de 2026", () => {
  const afterDeadline = new Date("2026-11-03T12:00:00-05:00");
  assert.equal(isDatedCampaignActive("descuentos-originales", afterDeadline), false);
  assert.equal(
    activeDatedCampaigns(afterDeadline).some((c) => c.id === "descuentos-originales"),
    false,
  );
});

test("una campaña fechada sigue activa antes de su cierre", () => {
  const before = new Date("2026-10-30T12:00:00-05:00");
  assert.equal(isDatedCampaignActive("descuentos-originales", before), true);
});

test("formatea la separación en millones", () => {
  assert.equal(formatCopMillions(5_000_000), "$5 millones");
});

test("la oferta pública comparte las reglas del escenario B sin sustituir el escenario A", () => {
  assert.equal(TERRA_PUBLIC_FINANCING.cuotaInicialCop, cuotaInicialEscenarioB());
  assert.equal(TERRA_PUBLIC_FINANCING.cuotaMensualCop, CUOTA_ESCENARIO_B);
  assert.equal(TERRA_PUBLIC_FINANCING.mesesSinIntereses, MESES_SIN_INTERES_B);
  assert.equal(cuotaInicialEscenarioB("2026-12-07"), 10_000_000);
  assert.equal(cuotaInicialEscenarioB("2027-01-01"), 15_000_000);
  assert.equal(TERRA_FINANCING.separacionCop, SEPARACION_COP);
});
