import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    HeadContent,
    Link,
    Outlet,
    Scripts,
    createRootRouteWithContext,
    useRouter,
    useRouterState,
    redirect,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import { CookieNotice } from "@/components/CookieNotice";
import { absoluteUrl } from "@/lib/seo";
import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página no encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La página que buscas no existe o cambió de dirección.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ir al inicio
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: ({ location, preload }) => {
    if (typeof window === "undefined" || preload) return;
    const analytics = window.TerraConsent;
    if (analytics && analytics.isExcluded(location.href) !== analytics.documentExcluded) {
      // A fresh document keeps all external analytics out of both private cotizadores.
      throw redirect({ href: location.href, reloadDocument: true, replace: true });
    }
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "TERRA FORMING | Ingeniería, construcción e infraestructura en Colombia" },
      { name: "description", content: "TERRA FORMING S.A.S. desarrolla soluciones integrales de infraestructura vial, urbanismo, obras civiles, acueductos, alcantarillados y movimiento de tierras en Colombia." },
      { name: "keywords", content: "TERRA FORMING, constructora en Cali, obras civiles Colombia, infraestructura vial, pavimentación, acueductos y alcantarillados, urbanismo, movimiento de tierras, contratista de obras civiles, proyecto TERRA" },
      { name: "author", content: "TERRA FORMING S.A.S." },
      { name: "theme-color", content: "#0E2A47" },
      { property: "og:title", content: "TERRA FORMING | Ingeniería, construcción e infraestructura" },
      { property: "og:description", content: "Soluciones integrales en obras civiles, urbanismo e infraestructura para proyectos públicos y privados en Colombia." },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "es_CO" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "msvalidate.01", content: "5005A2F3ADC005DDE81061D92DF93D1F" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&family=Inter:wght@400;500;600;700&display=swap" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": ["Organization", "LocalBusiness"],
              "@id": `${absoluteUrl("/")}#organization`,
              name: "TERRA FORMING S.A.S.",
              url: absoluteUrl("/"),
              logo: absoluteUrl("/terra/estado/logo-terraforming.png"),
              image: absoluteUrl("/terra/estado/logo-terraforming.png"),
              description:
                "Ingeniería, construcción e infraestructura vial, urbanismo y obras civiles en Colombia.",
              email: "gerencia@terraformings.co",
              telephone: "+573214230090",
              address: {
                "@type": "PostalAddress",
                streetAddress: "Calle 10 # 4 - 40, Oficina 1001, Edificio Bolsa de Occidente",
                addressLocality: "Cali",
                addressRegion: "Valle del Cauca",
                addressCountry: "CO",
              },
              areaServed: { "@type": "Country", name: "Colombia" },
            },
            {
              "@type": "WebSite",
              "@id": `${absoluteUrl("/")}#website`,
              url: absoluteUrl("/"),
              name: "TERRA FORMING",
              inLanguage: "es-CO",
              publisher: { "@id": `${absoluteUrl("/")}#organization` },
            },
          ],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
        <script src="/consent.js" />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AnalyticsPageViews() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  useEffect(() => {
    window.TerraConsent?.trackPage();
  }, [pathname]);

  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <AnalyticsPageViews />
      <CookieNotice />
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}
