import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

async function boot(href = "https://www.terraformings.co/", pref?: string, referrer = "", failClarity = false, dismissed = false) {
  const code = await readFile(new URL("../../../public/consent.js", import.meta.url), "utf8");
  const scripts: string[] = [];
  const store = new Map<string, string>();
  if (pref) store.set("terraforming.cookie-preferences.v2", pref);
  if (dismissed) store.set("terraforming.cookie-notice-dismissed.v3", "1");
  const add = (node: { src?: string }) => {
    if (failClarity && node.src?.includes("clarity.ms")) throw Error("blocked");
    if (node.src) scripts.push(node.src);
  };
  const scriptNode = { parentNode: { insertBefore: add } };
  const document = {
    title: "TERRA", referrer,
    head: { appendChild: add },
    createElement: () => ({ async: false, src: "" }),
    getElementsByTagName: () => [scriptNode],
  };
  const window = { document, location: new URL(href), dispatchEvent() {} };
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  };
  runInNewContext(code, { window, document, localStorage, Event, URL, URLSearchParams });
  return {
    scripts, store,
    window: window as typeof window & {
      dataLayer?: ArrayLike<unknown>[];
      clarity?: { q?: unknown[][] };
      fbq?: { queue?: ArrayLike<unknown>[] };
      TerraConsent: {
        documentExcluded: boolean;
        isExcluded: (href?: string) => boolean;
        canTrackMarketing: () => boolean;
        noticeDismissed: () => boolean;
        dismissNotice: () => void;
        setPreferences: (value: string) => void;
        trackPage: () => void;
      };
    },
  };
}

const calls = (items?: ArrayLike<unknown>[]) => (items ?? []).map((entry) => Array.from(entry));
const pageViews = (items?: ArrayLike<unknown>[]) => calls(items).filter((entry) => entry[0] === "event" && entry[1] === "page_view");
const pixelViews = (items?: ArrayLike<unknown>[]) => calls(items).filter((entry) => entry[0] === "track" && entry[1] === "PageView");
const clarityConsent = (items?: unknown[][]) => calls(items).filter((entry) => entry[0] === "consentv2").at(-1)?.[1] as { analytics_Storage: string; ad_Storage: string };

test("carga Clarity y GA desde la primera visita sin inventar consentimiento; no carga Meta", async () => {
  const visit = await boot();
  assert.equal(visit.window.TerraConsent.noticeDismissed(), false);
  assert.equal(pageViews(visit.window.dataLayer).length, 1);
  assert.equal(visit.scripts.filter((src) => src.includes("clarity.ms/tag/yvum2tlvam")).length, 1);
  assert.equal(visit.scripts.some((src) => src.includes("googletagmanager.com")), true);
  assert.equal(visit.scripts.some((src) => src.includes("fbevents.js")), false);
  assert.equal(clarityConsent(visit.window.clarity?.q).analytics_Storage, "denied");
  assert.equal(clarityConsent(visit.window.clarity?.q).ad_Storage, "denied");
  assert.equal(calls(visit.window.dataLayer)[0][0], "consent");
});

test("consentimiento real, almacenamiento y revocación de publicidad", async () => {
  const visit = await boot("https://terraformings.co/terra");
  visit.window.TerraConsent.setPreferences("analytics");
  assert.equal(clarityConsent(visit.window.clarity?.q).analytics_Storage, "granted");
  assert.equal(clarityConsent(visit.window.clarity?.q).ad_Storage, "denied");
  assert.equal(visit.window.TerraConsent.canTrackMarketing(), false);
  visit.window.TerraConsent.setPreferences("all");
  assert.equal(visit.store.get("terraforming.cookie-preferences.v2"), "all");
  assert.equal(visit.window.TerraConsent.canTrackMarketing(), true);
  assert.equal(visit.scripts.filter((src) => src.includes("fbevents.js")).length, 1);
  assert.equal(pixelViews(visit.window.fbq?.queue).length, 1);
  visit.window.TerraConsent.setPreferences("none");
  assert.equal(clarityConsent(visit.window.clarity?.q).analytics_Storage, "denied");
  assert.equal(visit.window.TerraConsent.canTrackMarketing(), false);
  assert.equal(calls(visit.window.fbq?.queue).some((entry) => entry[0] === "consent" && entry[1] === "revoke"), true);
  const returning = await boot("https://terraformings.co/terra", "analytics");
  assert.equal(returning.window.TerraConsent.noticeDismissed(), true);
  assert.equal(clarityConsent(returning.window.clarity?.q).analytics_Storage, "granted");
});

test("registra rutas una vez, no crea otra vista al seleccionar un lote", async () => {
  const visit = await boot("https://terraformings.co/terra", "all");
  visit.window.location.href = "https://terraformings.co/terra/mapa";
  visit.window.TerraConsent.trackPage();
  visit.window.location.search = "?lote=A-01";
  visit.window.TerraConsent.trackPage();
  assert.equal(pageViews(visit.window.dataLayer).length, 2);
  assert.equal(pixelViews(visit.window.fbq?.queue).length, 2);
  assert.equal(calls(visit.window.clarity?.q).filter((entry) => entry[0] === "set" && entry[1] === "ruta").length, 2);
  assert.equal(visit.scripts.filter((src) => src.includes("clarity.ms")).length, 1);
});

test("ambos cotizadores y previews no cargan ninguna etiqueta, incluso con consentimiento", async () => {
  for (const path of ["/terra/cotizador", "/terra/cotizador/login", "/terra/cotizador/estadisticas", "/terra/cotizador/parametros", "/terra/cotizador-dinamico", "/terra/cotizador-dinamico/parametros", "/terra/cotizador-dinamico/"]) {
    const visit = await boot("https://terraformings.co" + path, "all");
    assert.equal(visit.window.TerraConsent.documentExcluded, true);
    assert.equal(visit.scripts.length, 0);
    visit.window.location.href = "https://terraformings.co/terra";
    visit.window.TerraConsent.trackPage();
    assert.equal(visit.scripts.length, 0, "se requiere un nuevo documento para entrar al sitio público");
  }
  for (const href of ["https://test.vercel.app/terra", "https://terraformings.co.example/terra", "http://localhost:8080/terra"]) {
    const visit = await boot(href, "all");
    assert.equal(visit.scripts.length, 0);
  }
  const publicPage = await boot("https://terraformings.co/terra?utm_campaign=vercel", "all");
  assert.equal(publicPage.window.TerraConsent.documentExcluded, false);
  assert.equal(publicPage.window.TerraConsent.isExcluded("/terra/cotizador-dinamico"), true);
  publicPage.window.location.href = "https://terraformings.co/terra/cotizador-dinamico";
  publicPage.window.TerraConsent.trackPage();
  assert.equal(pageViews(publicPage.window.dataLayer).length, 1);
});

test("reconoce Meta, Instagram y la visita directa sin clasificar erróneamente por referrer", async () => {
  for (const [href, referrer, expected] of [
    ["https://terraformings.co/terra?fbclid=IwAR0", "", "meta"],
    ["https://terraformings.co/terra?utm_source=ig", "", "instagram"],
    ["https://terraformings.co/terra?utm_source=fb", "", "facebook"],
    ["https://terraformings.co/terra", "https://l.instagram.com/", "instagram"],
    ["https://terraformings.co/terra", "https://notfacebook.com/", ""],
  ]) {
    const visit = await boot(href, undefined, referrer);
    const tags = calls(visit.window.clarity?.q).filter((entry) => entry[0] === "set" && entry[1] === "origen_meta");
    assert.equal(tags[0]?.[2] || "", expected);
  }
});

test("el fallo al insertar una etiqueta no impide cargar las otras", async () => {
  const visit = await boot("https://terraformings.co/terra", "all", "", true);
  assert.equal(visit.scripts.some((src) => src.includes("googletagmanager.com")), true);
  assert.equal(visit.scripts.some((src) => src.includes("fbevents.js")), true);
});

test("cerrar el aviso informativo no cambia el consentimiento ni la medición", async () => {
  const visit = await boot("https://terraformings.co/terra");
  const before = calls(visit.window.clarity?.q).length;
  visit.window.TerraConsent.dismissNotice();
  assert.equal(visit.window.TerraConsent.noticeDismissed(), true);
  assert.equal(visit.store.get("terraforming.cookie-notice-dismissed.v3"), "1");
  assert.equal(visit.store.has("terraforming.cookie-preferences.v2"), false);
  assert.equal(visit.window.TerraConsent.canTrackMarketing(), false);
  assert.equal(calls(visit.window.clarity?.q).length, before);
  assert.equal(clarityConsent(visit.window.clarity?.q).analytics_Storage, "denied");
  assert.equal(clarityConsent(visit.window.clarity?.q).ad_Storage, "denied");
  assert.equal(visit.scripts.some((src) => src.includes("fbevents.js")), false);
  const returning = await boot("https://terraformings.co/terra", undefined, "", false, true);
  assert.equal(returning.window.TerraConsent.noticeDismissed(), true);
  assert.equal(pageViews(returning.window.dataLayer).length, 1);
  returning.window.TerraConsent.setPreferences("all");
  assert.equal(returning.window.TerraConsent.canTrackMarketing(), true);
  assert.equal(returning.store.get("terraforming.cookie-preferences.v2"), "all");
});
