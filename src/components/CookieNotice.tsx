import { useEffect, useState } from "react";

type ConsentApi = {
  isExcluded: (href?: string) => boolean;
  documentExcluded: boolean;
  canTrackMarketing: () => boolean;
  noticeDismissed: () => boolean;
  setPreferences: (value: "all" | "analytics" | "none") => void;
  trackPage: () => void;
};

export function CookieNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const sync = () => {
      const api = window.TerraConsent;
      setOpen(Boolean(api && !api.isExcluded() && !api.noticeDismissed()));
    };
    sync();
    const openNotice = () => {
      if (window.TerraConsent && !window.TerraConsent.isExcluded()) setOpen(true);
    };
    window.addEventListener("terra-cookie-dismiss", sync);
    window.addEventListener("terra-cookie-open", openNotice);
    return () => {
      window.removeEventListener("terra-cookie-dismiss", sync);
      window.removeEventListener("terra-cookie-open", openNotice);
    };
  }, []);

  if (!open) return null;

  return (
    <aside aria-label="Preferencias de cookies" className="fixed bottom-3 left-3 z-[80] w-[min(320px,calc(100%-1.5rem))] rounded-xl bg-white p-3 text-xs text-brand-navy shadow-[0_8px_24px_rgba(14,42,71,0.18)]">
      <p>Usamos medición básica sin cookies. Puedes autorizar cookies de analítica y publicidad o continuar sin ellas.</p>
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
