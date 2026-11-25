import assert from "node:assert/strict";
import { test } from "node:test";
import {
  captureReferral,
  NO_REFERRAL,
  readReferral,
  referralStorage,
  REFERRAL_STORAGE_KEY,
  REFERRAL_TTL_MS,
} from "./referral.ts";

const NOW = Date.UTC(2026, 10, 25);

function memoryStorage() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
  };
}

test("acceso directo sin referido usa Sin referido", () => {
  assert.equal(captureReferral("", memoryStorage(), NOW), NO_REFERRAL);
});

test("captura ref y lo guarda exactamente durante 30 días", () => {
  const storage = memoryStorage();
  assert.equal(captureReferral("?ref=diego&utm_source=whatsapp", storage, NOW), "diego");
  assert.deepEqual(JSON.parse(storage.getItem(REFERRAL_STORAGE_KEY)!), {
    value: "diego",
    expiresAt: NOW + 30 * 24 * 60 * 60 * 1000,
  });
});

test("navegación, recarga y regreso directo conservan referido sin prolongar vencimiento", () => {
  const storage = memoryStorage();
  captureReferral("?ref=diego", storage, NOW);
  const saved = storage.getItem(REFERRAL_STORAGE_KEY);
  assert.equal(captureReferral("?otra=pagina", storage, NOW + 1000), "diego");
  assert.equal(captureReferral("", storage, NOW + REFERRAL_TTL_MS - 1), "diego");
  assert.equal(storage.getItem(REFERRAL_STORAGE_KEY), saved);
});

test("otro enlace reemplaza el referido y reinicia su vigencia", () => {
  const storage = memoryStorage();
  captureReferral("?ref=diego", storage, NOW);
  const later = NOW + 5 * 24 * 60 * 60 * 1000;
  assert.equal(captureReferral("?ref=ana", storage, later), "ana");
  assert.equal(readReferral(storage, NOW + REFERRAL_TTL_MS), "ana");
  assert.equal(readReferral(storage, later + REFERRAL_TTL_MS), NO_REFERRAL);
});

test("vence exactamente a los 30 días y elimina el registro", () => {
  const storage = memoryStorage();
  captureReferral("?ref=diego", storage, NOW);
  assert.equal(readReferral(storage, NOW + REFERRAL_TTL_MS), NO_REFERRAL);
  assert.equal(storage.getItem(REFERRAL_STORAGE_KEY), null);
});

test("ref vacío o espacios no borra ni renueva un referido vigente", () => {
  const storage = memoryStorage();
  captureReferral("?ref=diego", storage, NOW);
  const saved = storage.getItem(REFERRAL_STORAGE_KEY);
  for (const search of ["?ref=", "?ref=%20%20", "?utm_source=instagram"]) {
    assert.equal(captureReferral(search, storage, NOW + 1000), "diego");
    assert.equal(storage.getItem(REFERRAL_STORAGE_KEY), saved);
  }
});

test("decodifica nombres del enlace y elimina espacios exteriores", () => {
  assert.equal(
    captureReferral("?ref=%20Mar%C3%ADa%20P%C3%A9rez%20", memoryStorage(), NOW),
    "María Pérez",
  );
});

test("datos dañados o inválidos nunca se consideran un referido vigente", () => {
  const storage = memoryStorage();
  for (const raw of [
    "{",
    "null",
    "[]",
    "123",
    '"diego"',
    "{}",
    JSON.stringify({ value: "", expiresAt: NOW + 1000 }),
    JSON.stringify({ value: 42, expiresAt: NOW + 1000 }),
    JSON.stringify({ value: "diego", expiresAt: "mañana" }),
  ]) {
    storage.setItem(REFERRAL_STORAGE_KEY, raw);
    assert.equal(readReferral(storage, NOW), NO_REFERRAL);
    assert.equal(storage.getItem(REFERRAL_STORAGE_KEY), null);
  }
});

test("un enlace nuevo reemplaza registros vencidos o dañados", () => {
  const storage = memoryStorage();
  storage.setItem(REFERRAL_STORAGE_KEY, "{invalid");
  assert.equal(captureReferral("?ref=ana", storage, NOW), "ana");
  assert.equal(readReferral(storage, NOW), "ana");
});

test("sin navegador o con almacenamiento bloqueado no interrumpe el formulario", () => {
  assert.equal(referralStorage(), null);
  assert.equal(readReferral(null, NOW), NO_REFERRAL);
  const blocked = {
    getItem() {
      throw new Error("blocked");
    },
    setItem() {
      throw new Error("blocked");
    },
    removeItem() {
      throw new Error("blocked");
    },
  };
  assert.equal(captureReferral("", blocked, NOW), NO_REFERRAL);
  assert.equal(captureReferral("?ref=diego", blocked, NOW), "diego");
});
