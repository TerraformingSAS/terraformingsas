/** Reglas compartidas por los cotizadores y el simulador público. */
export type EscenarioCotizacion = "A" | "B";
export const CUOTA_ESCENARIO_B = 1_500_000;
export const MAX_MESES_ESCENARIO_B = 36;
export const MESES_SIN_INTERES_B = 24;
export function esEscenario(value: unknown): value is EscenarioCotizacion {
  return value === "A" || value === "B";
}
export function fechaBogota(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return get("year") + "-" + get("month") + "-" + get("day");
}
/** La promoción está limitada a diciembre de 2026, en hora de Colombia. */
export function cuotaInicialEscenarioB(fecha: string = fechaBogota()): number {
  return fecha >= "2026-12-01" && fecha <= "2026-12-31" ? 10_000_000 : 15_000_000;
}
export function textoEscenarioB(tasa: number): string {
  return (
    "Cuota mensual de $1.500.000. Hasta 24 meses sin intereses; de 25 a 36 meses, " +
    new Intl.NumberFormat("es-CO", { maximumFractionDigits: 4 }).format(tasa * 100) +
    "% mensual sobre el saldo desde la primera cuota. El saldo pendiente se paga a la entrega."
  );
}
export function calcularEscenarioB(
  precio: number,
  meses: number,
  tasaMensual: number,
  inicial: number = cuotaInicialEscenarioB(),
) {
  if (!Number.isFinite(precio) || precio < inicial || ![10_000_000, 15_000_000].includes(inicial))
    throw new Error("Precio o cuota inicial del escenario B inválidos.");
  if (!Number.isInteger(meses) || meses < 1 || meses > MAX_MESES_ESCENARIO_B)
    throw new Error("El escenario B admite de 1 a 36 meses.");
  if (!Number.isFinite(tasaMensual) || tasaMensual < 0 || tasaMensual > 0.1)
    throw new Error("Tasa mensual inválida.");
  const tasa = meses <= MESES_SIN_INTERES_B ? 0 : tasaMensual;
  let saldo = precio - inicial,
    interesesTotales = 0,
    totalCuotas = 0;
  const filas = [];
  for (let periodo = 1; periodo <= meses; periodo++) {
    const interes = saldo * tasa;
    const cuota = Math.min(CUOTA_ESCENARIO_B, saldo + interes);
    saldo = Math.max(0, saldo + interes - cuota);
    interesesTotales += interes;
    totalCuotas += cuota;
    filas.push({ periodo, interes, cuota, saldoFinal: saldo });
  }
  return {
    tasa,
    filas,
    interesesTotales,
    totalCuotas,
    pagoFinal: saldo,
    totalPagar: inicial + totalCuotas + saldo,
  };
}
