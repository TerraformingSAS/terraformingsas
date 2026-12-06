import { CUOTA_ESCENARIO_B } from "../../../features/terra-cotizador/lib/escenarios.ts";
/** Mensualidad del escenario B; la liquidación completa incluye el pago final. */
export function cuotaPublica(valorFinanciar: number, meses: number): number {
  if (
    !Number.isFinite(valorFinanciar) ||
    valorFinanciar < 0 ||
    !Number.isInteger(meses) ||
    meses < 1 ||
    meses > 36
  )
    throw new Error("Importe o plazo del escenario B inválido.");
  return Math.min(CUOTA_ESCENARIO_B, valorFinanciar);
}
