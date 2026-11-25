export const REFERRAL_STORAGE_KEY = "terra_referral";
export const REFERRAL_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const NO_REFERRAL = "Sin referido";

type ReferralStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function referralStorage(): ReferralStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function readReferral(storage: ReferralStorage | null, now = Date.now()): string {
  if (!storage) return NO_REFERRAL;
  try {
    const raw = storage.getItem(REFERRAL_STORAGE_KEY);
    if (!raw) return NO_REFERRAL;
    const stored: unknown = JSON.parse(raw);
    if (
      stored &&
      typeof stored === "object" &&
      "value" in stored &&
      typeof stored.value === "string" &&
      stored.value.trim() &&
      "expiresAt" in stored &&
      typeof stored.expiresAt === "number" &&
      Number.isFinite(stored.expiresAt) &&
      stored.expiresAt > now
    ) {
      return stored.value.trim();
    }
  } catch {
    // El almacenamiento bloqueado o dañado no debe impedir enviar el formulario.
  }
  try {
    storage.removeItem(REFERRAL_STORAGE_KEY);
  } catch {
    // Algunos navegadores permiten leer, pero no modificar localStorage.
  }
  return NO_REFERRAL;
}

export function captureReferral(
  search: string,
  storage: ReferralStorage | null,
  now = Date.now(),
): string {
  const value = new URLSearchParams(search).get("ref")?.trim();
  if (!value) return readReferral(storage, now);
  try {
    storage?.setItem(
      REFERRAL_STORAGE_KEY,
      JSON.stringify({ value, expiresAt: now + REFERRAL_TTL_MS }),
    );
  } catch {
    // Se puede usar el referido de esta visita aunque no se pueda persistir.
  }
  return value;
}
