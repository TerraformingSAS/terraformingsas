const PII_KEYS = /email|correo|phone|telefono|whatsapp|nombre|name|cedula|documento|cc\b/i;

export const TERRA_WEB_EVENTS = [
  "page_view",
  "explore_lots",
  "select_lot",
  "view_quote",
  "select_financing_plan",
  "form_start",
  "request_quote",
  "generate_lead",
  "whatsapp_click",
  "contact_click",
  "search",
] as const;

export type TerraWebEvent = (typeof TERRA_WEB_EVENTS)[number];

export type AnalyticsParams = Record<string, string | number | boolean | undefined>;

function sanitizeParams(params: AnalyticsParams = {}): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || PII_KEYS.test(key)) continue;
    if (typeof value === "string") out[key] = value.slice(0, 120);
    else out[key] = value;
  }
  return out;
}

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

const once = new Set<string>();

type PixelParams = Record<string, string | number | boolean | string[]>;

function lotIds(payload: Record<string, string | number | boolean>): string[] | undefined {
  const id = payload.lot_id;
  if (typeof id !== "string" || !id || id === "sin_lote") return undefined;
  return [id];
}

function withValue(payload: Record<string, string | number | boolean>, params: PixelParams): PixelParams {
  const value = payload.value;
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return { ...params, value, currency: "COP" };
  }
  return params;
}

/** Standard events that match a real action. Purchase is omitted: there is no payment confirmation. */
export function metaPixelCalls(
  event: TerraWebEvent,
  payload: Record<string, string | number | boolean>,
): Array<{ method: "track" | "trackCustom"; name: string; params: PixelParams }> {
  const ids = lotIds(payload);
  const category = typeof payload.location === "string" ? payload.location : "terra";
  const contentIds = ids ? { content_ids: ids, content_type: "product" as const } : {};
  const calls: Array<{ method: "track" | "trackCustom"; name: string; params: PixelParams }> = [];

  if (event === "select_lot" || event === "view_quote" || event === "explore_lots") {
    const contentName =
      event === "select_lot"
        ? String(payload.lot_id ?? "Lote TERRA")
        : event === "view_quote"
          ? "Cotización TERRA"
          : "Inventario TERRA";
    calls.push({
      method: "track",
      name: "ViewContent",
      params: withValue(payload, {
        content_name: contentName,
        content_category: event === "explore_lots" ? "inventory" : category,
        ...contentIds,
      }),
    });
  } else if (event === "search") {
    calls.push({
      method: "track",
      name: "Search",
      params: {
        search_string: String(payload.search_string ?? "").slice(0, 120),
        content_category: category,
        ...(ids ? { content_ids: ids } : {}),
      },
    });
  } else if (event === "generate_lead") {
    calls.push({
      method: "track",
      name: "Lead",
      params: withValue(payload, {
        content_name: "TERRA",
        content_category: typeof payload.method === "string" ? payload.method : "quote_request",
        ...contentIds,
      }),
    });
  } else if (event === "whatsapp_click" || event === "contact_click") {
    calls.push({
      method: "track",
      name: "Contact",
      params: {
        content_name: event === "whatsapp_click" ? "WhatsApp" : String(payload.channel ?? "contacto"),
        content_category: category,
      },
    });
  } else if (event === "select_financing_plan") {
    calls.push({
      method: "track",
      name: "CustomizeProduct",
      params: {
        content_name: String(payload.plan ?? "financiacion"),
        content_category: "financing",
        ...contentIds,
      },
    });
  }

  calls.push({ method: "trackCustom", name: event, params: payload });
  return calls;
}

export function isCotizadorPath(pathname: string) {
  try {
    return /^\/terra\/cotizador(?:-dinamico)?(?:\/|$)/.test(decodeURIComponent(pathname).toLowerCase());
  } catch {
    return true;
  }
}

export function isExternalMonitoringExcluded(href: string, pathname = "") {
  if (isCotizadorPath(pathname)) return true;
  // Delegate to the runtime policy in production; the fallback supports unit tests.
  if (typeof window !== "undefined" && window.TerraConsent) {
    return window.TerraConsent.documentExcluded || window.TerraConsent.isExcluded(href || undefined);
  }
  try {
    const url = new URL(href);
    return url.protocol !== "https:" || !["terraformings.co", "www.terraformings.co"].includes(url.hostname) || isCotizadorPath(url.pathname);
  } catch {
    return true;
  }
}

export function trackTerraEvent(
  event: TerraWebEvent,
  params: AnalyticsParams = {},
  options: { onceKey?: string } = {},
) {
  if (typeof window === "undefined") return;
  if (isExternalMonitoringExcluded(window.location?.href || "", window.location?.pathname || "")) return;
  if (options.onceKey) {
    if (once.has(options.onceKey)) return;
    once.add(options.onceKey);
  }
  const payload = sanitizeParams(params);
  // Each provider is independent, including when an extension blocks one of them.
  try {
    window.gtag?.("event", event, payload);
  } catch { /* analytics is optional */ }
  try {
    if (window.TerraConsent?.canTrackMarketing()) {
      for (const call of metaPixelCalls(event, payload)) {
        window.fbq?.(call.method, call.name, call.params);
      }
    }
  } catch { /* analytics is optional */ }
  try {
    if (typeof window.clarity === "function" && event !== "page_view") {
      window.clarity("event", event === "select_lot" ? "terra_lote_seleccionado" : `terra_${event}`);
      if (event === "select_lot") {
        if (typeof payload.lot_id === "string") window.clarity("set", "terra_lote", payload.lot_id);
        if (typeof payload.manzana === "string") window.clarity("set", "terra_manzana", payload.manzana);
        if (typeof payload.location === "string") window.clarity("set", "terra_mapa", payload.location);
      }
    }
  } catch { /* analytics is optional */ }
}

export function resetAnalyticsOnceKeys() {
  once.clear();
}
