import assert from "node:assert/strict";

// Ejecutar con el sitio local activo. PLAYWRIGHT_MODULE permite usar una instalación externa.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const baseURL = process.env.TERRA_TEST_URL || "http://127.0.0.1:8081";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});
const context = await browser.newContext();
const submissions = [];
const ttl = 30 * 24 * 60 * 60 * 1000;
const key = "terra_referral";

// Solo esta prueba simula hCaptcha y Web3Forms: no envía solicitudes comerciales reales.
await context.addInitScript(() => {
  window.hcaptcha = {
    render(_container, options) {
      window.testCaptcha = options;
      return "test-widget";
    },
    reset() {},
    remove() {},
  };
});
await context.route("https://api.web3forms.com/submit", async (route) => {
  const request = route.request();
  const form = await new Request(request.url(), {
    method: "POST",
    headers: { "content-type": request.headers()["content-type"] },
    body: request.postDataBuffer(),
  }).formData();
  submissions.push(Object.fromEntries(form));
  await route.fulfill({ json: { success: true } });
});
await context.route(/https:\/\/.*(?:clarity\.ms|facebook\.net|google-analytics\.com)/, (route) =>
  route.abort(),
);
let page = await context.newPage();

async function visit(path, expected) {
  await page.goto(`${baseURL}${path}`);
  await page.waitForFunction(() => Boolean(window.testCaptcha));
  await page.locator('input[type="hidden"][name="referido_por"]').waitFor({ state: "attached" });
  await page.waitForFunction(
    (value) => document.querySelector('input[type="hidden"][name="referido_por"]')?.value === value,
    expected,
  );
  assert.equal(await page.locator('input[name="referido_por"]').count(), 1);
  assert.equal(await page.locator('input[name="referido_por"]').isVisible(), false);
  assert.equal(await page.locator("#terra-referido-por").isVisible(), true);
}

async function submit(expected) {
  await page.locator("#terra-nombre").fill("Prueba Referidos");
  await page.locator("#terra-whatsapp").fill("3001234567");
  await page.locator("#terra-correo").fill("prueba@example.com");
  await page.locator("#terra-referido-por").fill("Instagram");
  await page.locator('#preventa-terra input[type="checkbox"]').check();
  await page.evaluate(() => window.testCaptcha.callback("captcha-prueba"));
  await page.locator('#preventa-terra button[type="submit"]').click();
  await page.getByRole("status").filter({ hasText: "Recibimos tus datos correctamente" }).waitFor();
  const last = submissions.at(-1);
  assert.equal(last.referido_por, expected);
  assert.equal(last.como_nos_conociste, "Instagram");
  assert.equal(last["h-captcha-response"], "captcha-prueba");
  assert.equal(last.origen, "Preventa TERRA");
}

try {
  await visit("/terra", "Sin referido");
  await submit("Sin referido");
  console.log("OK: acceso directo y valor predeterminado en Web3Forms");

  await visit("/terra?ref=diego&utm_source=whatsapp", "diego");
  await submit("diego");
  assert.equal(submissions.at(-1).utm_source, "whatsapp");
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
  assert.ok(Math.abs(saved.expiresAt - Date.now() - ttl) < 60_000);
  console.log("OK: captura de diego, vigencia, UTM y envío del campo oculto");

  await page.goto(`${baseURL}/`);
  await visit("/terra", "diego");
  await page.close();
  page = await context.newPage();
  await visit("/terra", "diego");
  await submit("diego");
  assert.equal(
    await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).expiresAt, key),
    saved.expiresAt,
  );
  console.log("OK: navegación a otra página y regreso directo desde otra pestaña");

  // Cambio de URL en la misma página, sin desmontar el formulario.
  await page.evaluate(() => {
    window.referralNavigationMarker = true;
    window.history.pushState({}, "", "/terra?ref=ana");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await page.waitForFunction(
    () => document.querySelector('input[type="hidden"][name="referido_por"]')?.value === "ana",
  );
  assert.equal(await page.evaluate(() => window.referralNavigationMarker), true);
  await submit("ana");
  await visit("/terra?ref=%20%20", "ana");
  console.log("OK: otro enlace actualiza a ana y un ref vacío conserva el vigente");

  // El referido puede vencer con el formulario abierto: se vuelve a comprobar al enviar.
  await page.evaluate(
    (key) => localStorage.setItem(key, JSON.stringify({ value: "ana", expiresAt: Date.now() - 1 })),
    key,
  );
  await submit("Sin referido");
  assert.equal(await page.evaluate((key) => localStorage.getItem(key), key), null);
  console.log("OK: vencimiento mientras el formulario está abierto");

  await visit("/terra?ref=Mar%C3%ADa%20P%C3%A9rez", "María Pérez");
  await submit("María Pérez");
  await page.evaluate((key) => localStorage.setItem(key, "{invalido"), key);
  await visit("/terra", "Sin referido");
  await submit("Sin referido");
  console.log("OK: caracteres codificados y almacenamiento dañado");

  await visit("/terra", "Sin referido");
  const countBefore = submissions.length;
  const button = page.locator('#preventa-terra button[type="submit"]');
  assert.equal(await button.isDisabled(), true);
  await page.locator('#preventa-terra input[type="checkbox"]').check();
  assert.equal(await button.isDisabled(), true);
  await page.evaluate(() => window.testCaptcha.callback("captcha-prueba"));
  await page.locator("#terra-nombre").fill("Prueba");
  await page.locator("#terra-whatsapp").fill("incorrecto");
  await button.click();
  await page.getByRole("status").filter({ hasText: "Revisa el nombre y el número" }).waitFor();
  await page.evaluate(() => window.testCaptcha["expired-callback"]());
  assert.equal(await button.isDisabled(), true);
  assert.equal(submissions.length, countBefore);
  console.log("OK: consentimiento, validación de teléfono y expiración de hCaptcha");
  console.log(`Pruebas completas: ${submissions.length} envíos interceptados, ningún envío real.`);
} finally {
  await browser.close();
}
