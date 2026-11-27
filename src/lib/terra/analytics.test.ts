import assert from "node:assert/strict";
import { test } from "node:test";
import { isCotizadorPath, isExternalMonitoringExcluded, metaPixelCalls, resetAnalyticsOnceKeys, trackTerraEvent } from "./analytics.ts";

test("no envía PII y dispara Lead una sola vez por clave", () => {
  const events: unknown[][] = [];
  const pixel: unknown[][] = [];
  const gtag = (...args: unknown[]) => events.push(args);
  const fbq = (...args: unknown[]) => pixel.push(args);
  (globalThis as { window?: unknown }).window = { gtag, fbq, location: { href: "https://www.terraformings.co/terra", pathname: "/terra" }, TerraConsent: { documentExcluded: false, isExcluded: () => false, canTrackMarketing: () => true } };
  resetAnalyticsOnceKeys();
  trackTerraEvent(
    "generate_lead",
    { lot_id: "C-12", email: "oculto@test.com", nombre: "Ana", value: 1000 },
    { onceKey: "lead-test" },
  );
  trackTerraEvent("generate_lead", { lot_id: "C-12" }, { onceKey: "lead-test" });
  assert.equal(events.length, 1);
  assert.deepEqual(events[0], ["event", "generate_lead", { lot_id: "C-12", value: 1000 }]);
  assert.deepEqual(pixel[0], [
    "track",
    "Lead",
    {
      content_name: "TERRA",
      content_category: "quote_request",
      content_ids: ["C-12"],
      content_type: "product",
      value: 1000,
      currency: "COP",
    },
  ]);
  assert.equal(pixel[1][0], "trackCustom");
  assert.equal(pixel[1][1], "generate_lead");
  assert.equal(pixel.length, 2);
});

test("mapea las acciones del sitio a eventos estándar sin Purchase", () => {
  const view = metaPixelCalls("select_lot", { lot_id: "A-03", location: "mapa" });
  assert.equal(view[0].name, "ViewContent");
  assert.deepEqual(view[0].params.content_ids, ["A-03"]);

  const search = metaPixelCalls("search", { search_string: "manzana B", location: "visor" });
  assert.equal(search[0].name, "Search");
  assert.equal(search[0].params.search_string, "manzana B");

  const contact = metaPixelCalls("whatsapp_click", { location: "header" });
  assert.equal(contact[0].name, "Contact");

  const plan = metaPixelCalls("select_financing_plan", { plan: "70%", location: "cotizador" });
  assert.equal(plan[0].name, "CustomizeProduct");

  const quote = metaPixelCalls("view_quote", { lot_id: "C-12", value: 250000000, location: "cotizador" });
  assert.equal(quote[0].name, "ViewContent");
  assert.equal(quote[0].params.currency, "COP");
  assert.equal(quote[0].params.value, 250000000);

  const start = metaPixelCalls("form_start", { page: "/terra" });
  assert.deepEqual(start.map((call) => call.method), ["trackCustom"]);
  assert.equal(
    [view, search, contact, plan, quote, start].some((calls) => calls.some((call) => call.name === "Purchase")),
    false,
  );
});

test("no envía eventos externos desde el cotizador ni sus páginas derivadas", () => {
  const events: unknown[][] = [];
  const pixel: unknown[][] = [];
  (globalThis as { window?: unknown }).window = {
    gtag: (...args: unknown[]) => events.push(args),
    fbq: (...args: unknown[]) => pixel.push(args),
    location: { pathname: "/terra/cotizador" },
  };
  trackTerraEvent("view_quote", { lot_id: "C-12", value: 250000000, location: "cotizador" });
  trackTerraEvent("search", { search_string: "A-1", location: "cotizador" });
  assert.equal(events.length, 0);
  assert.equal(pixel.length, 0);
  assert.equal(isCotizadorPath("/terra/cotizador/estadisticas"), true);
  assert.equal(isCotizadorPath("/terra/estado"), false);
  assert.equal(isExternalMonitoringExcluded("https://proyecto.vercel.app/terra", "/terra"), true);
  (globalThis as { window?: { location: { href: string; pathname: string } } }).window.location = {
    href: "https://proyecto.vercel.app/",
    pathname: "/",
  };
  trackTerraEvent("contact_click");
  assert.equal(pixel.length, 0);
});

test("excluye ambos cotizadores y únicamente permite hosts reales de producción", () => {
  delete (globalThis as { window?: unknown }).window;
  for (const path of ["/terra/cotizador", "/terra/cotizador/login", "/terra/cotizador-dinamico", "/terra/cotizador-dinamico/parametros", "/terra/cotizador-dinamico/"]) {
    assert.equal(isCotizadorPath(path), true);
    assert.equal(isExternalMonitoringExcluded("https://terraformings.co" + path, path), true);
  }
  assert.equal(isExternalMonitoringExcluded("https://terraformings.co/terra?utm_campaign=vercel", "/terra"), false);
  assert.equal(isExternalMonitoringExcluded("https://www.terraformings.co/terra/mapa", "/terra/mapa"), false);
  assert.equal(isExternalMonitoringExcluded("https://terraformings.co.example/terra", "/terra"), true);
  assert.equal(isExternalMonitoringExcluded("https://test.vercel.app/terra", "/terra"), true);
});
