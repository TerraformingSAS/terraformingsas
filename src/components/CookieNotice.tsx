import { useEffect, useState } from "react";

type ConsentApi = {
  isExcluded: (href?: string) => boolean;
  documentExcluded: boolean;
  canTrackMarketing: () => boolean;
  noticeDismissed: () => boolean;
  dismissNotice: () => void;
  setPreferences: (value: "all" | "analytics" | "none") => void;
  trackPage: () => void;
};

export function CookieNotice() {
  const [mode, setMode] = useState<"notice" | "preferences" | null>(null);

  useEffect(() => {
    const api = window.TerraConsent;
    if (api && !api.isExcluded() && !api.noticeDismissed()) setMode("notice");
    const closeNotice = () => setMode(null);
    const openPreferences = () => {
      if (window.TerraConsent && !window.TerraConsent.isExcluded()) setMode("preferences");
    };
    window.addEventListener("terra-cookie-dismiss", closeNotice);
    window.addEventListener("terra-cookie-open", openPreferences);
    return () => {
      window.removeEventListener("terra-cookie-dismiss", closeNotice);
      window.removeEventListener("terra-cookie-open", openPreferences);
    };
  }, []);

  if (!mode) return null;

  const close = () => {
    if (mode === "notice") window.TerraConsent?.dismissNotice();
    setMode(null);
  };
  const closeButton = (
    <button type="button" aria-label="Cerrar aviso de cookies" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-lg leading-none text-brand-navy/70 hover:bg-brand-navy/5 hover:text-brand-navy" onClick={close}>×</button>
  );

  if (mode === "notice") return (
    <aside aria-label="Aviso de cookies" className="fixed bottom-3 left-3 z-[80] flex max-w-[min(300px,calc(100%-1.5rem))] items-start gap-1 rounded-xl bg-white py-2 pl-3 pr-1 text-[11px] leading-snug text-brand-navy shadow-[0_8px_24px_rgba(14,42,71,0.18)]">
      <p>Este sitio utiliza cookies y herramientas de medición para mejorar tu experiencia. <a className="underline" href="/politica-de-privacidad">Más información</a>.</p>
      {closeButton}
    </aside>
  );

  return (
    <aside aria-label="Preferencias de cookies" className="fixed bottom-3 left-3 z-[80] w-[min(320px,calc(100%-1.5rem))] rounded-xl bg-white p-3 text-xs text-brand-navy shadow-[0_8px_24px_rgba(14,42,71,0.18)]">
      <div className="flex items-start justify-between gap-2">
        <p>Usamos medición básica sin cookies. Puedes autorizar cookies de analítica y publicidad o continuar sin ellas.</p>
        {closeButton}
      </div>
      <a className="mt-1 inline-block underline" href="/politica-de-privacidad">Política de privacidad</a>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className="rounded-md bg-brand-navy px-3 py-2 font-semibold text-white" onClick={() => window.TerraConsent?.setPreferences("all")}>Aceptar todas</button>
        <button type="button" className="rounded-md border border-brand-navy px-3 py-2" onClick={() => window.TerraConsent?.setPreferences("analytics")}>Solo analítica</button>
        <button type="button" className="rounded-md border border-brand-navy px-3 py-2" onClick={() => window.TerraConsent?.setPreferences("none")}>Sin cookies</button>
      </div>
    </aside>
  );
}

declare global {
  interface Window {
    TerraConsent?: ConsentApi;
  }
}
