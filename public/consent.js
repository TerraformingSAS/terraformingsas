(function () {
  // One document is either public (production) or excluded. Crossing that
  // boundary requires a full document navigation; never restart Clarity in an SPA.
  var PREFERENCE_KEY = "terraforming.cookie-preferences.v2";
  var NOTICE_KEY = "terraforming.cookie-notice-dismissed.v3";
  var dismissed = false;
  var GA = "G-T419MSNEWJ";
  var CLARITY = "yvum2tlvam";
  var PIXELS = ["2986286885067417", "2278679232865207"];
  var preference = null;
  var loaded = { clarity: false, ga: false, meta: false };
  var tracked = { clarity: "", ga: "", meta: "" };

  function isExcluded(href) {
    try {
      var url = new URL(href || window.location.href, window.location.origin);
      if (url.protocol !== "https:" || !["terraformings.co", "www.terraformings.co"].includes(url.hostname)) return true;
      var path = decodeURIComponent(url.pathname).toLowerCase();
      return /^\/terra\/cotizador(?:-dinamico)?(?:\/|$)/.test(path);
    } catch (e) { return true; }
  }

  var documentExcluded = isExcluded();
  function active() { return !documentExcluded && !isExcluded(); }

  function safely(action) {
    // A blocked or failing provider must not prevent the other two from loading.
    try { action(); } catch (e) { /* optional analytics must never break the site */ }
  }

  function readPreference() {
    try {
      var value = localStorage.getItem(PREFERENCE_KEY);
      return ["all", "analytics", "none"].includes(value) ? value : null;
    } catch (e) { return null; }
  }

  preference = readPreference();
  safely(function () { dismissed = localStorage.getItem(NOTICE_KEY) === "1"; });

  function noticeDismissed() { return dismissed || preference !== null; }

  // Closing the information notice is not consent to analytics or advertising.
  function dismissNotice() {
    if (!active()) return;
    dismissed = true;
    safely(function () { localStorage.setItem(NOTICE_KEY, "1"); });
    window.dispatchEvent(new Event("terra-cookie-dismiss"));
  }
  function canTrackMarketing() { return active() && preference === "all"; }

  function insert(src) {
    var script = document.createElement("script");
    script.async = true;
    script.src = src;
    var first = document.getElementsByTagName("script")[0];
    if (first && first.parentNode) first.parentNode.insertBefore(script, first);
    else document.head.appendChild(script);
  }

  function storageConsent() {
    return preference === "all" || preference === "analytics" ? "granted" : "denied";
  }
  function adConsent() { return preference === "all" ? "granted" : "denied"; }

  function applyClarityConsent() {
    window.clarity("consentv2", {
      ad_Storage: adConsent(),
      analytics_Storage: storageConsent()
    });
  }

  function googleConsent() {
    return {
      analytics_storage: storageConsent(),
      ad_storage: adConsent(),
      ad_user_data: adConsent(),
      ad_personalization: adConsent()
    };
  }

  function loadClarity() {
    if (loaded.clarity || !active()) return;
    window.clarity = window.clarity || function () {
      (window.clarity.q = window.clarity.q || []).push(arguments);
    };
    // Queue the real consent state BEFORE the external tag can execute.
    applyClarityConsent();
    insert("https://www.clarity.ms/tag/" + CLARITY);
    loaded.clarity = true;
  }

  function loadGoogle() {
    if (loaded.ga || !active()) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", googleConsent());
    window.gtag("js", new Date());
    window.gtag("config", GA, { send_page_view: false });
    insert("https://www.googletagmanager.com/gtag/js?id=" + GA);
    loaded.ga = true;
  }

  function loadMeta() {
    if (loaded.meta || !canTrackMarketing()) return;
    if (!window.fbq) {
      (function (f, b, e, v, n, t, s) {
        n = f.fbq = function () {
          n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = true;
        n.version = "2.0";
        n.queue = [];
        t = b.createElement(e);
        t.async = true;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        if (s && s.parentNode) s.parentNode.insertBefore(t, s);
        else b.head.appendChild(t);
      })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    }
    window.fbq.disablePushState = true;
    window.fbq("consent", "grant");
    PIXELS.forEach(function (id) { window.fbq("init", id); });
    loaded.meta = true;
  }

  function metaSource() {
    var params = new URLSearchParams(window.location.search || "");
    var source = (params.get("utm_source") || "").trim().toLowerCase();
    var aliases = {
      facebook: "facebook", fb: "facebook",
      instagram: "instagram", ig: "instagram",
      messenger: "messenger", msg: "messenger",
      audience_network: "audience_network", an: "audience_network",
      meta: "meta"
    };
    if (Object.prototype.hasOwnProperty.call(aliases, source)) return aliases[source];
    if (params.has("igshid")) return "instagram";
    try {
      var host = new URL(document.referrer).hostname.toLowerCase();
      if (/(^|\.)instagram\.com$/.test(host)) return "instagram";
      if (/(^|\.)(facebook\.com|fb\.com|fb\.me)$/.test(host)) return "facebook";
      if (/(^|\.)messenger\.com$/.test(host)) return "messenger";
    } catch (e) {}
    return params.has("fbclid") ? "meta" : "";
  }

  var firstMetaSource = active() ? metaSource() : "";
  var pageContent = {
    "/": ["Inicio TERRA FORMING", "corporate"],
    "/terra": ["TERRA Etapa I", "project"],
    "/terra/mapa": ["Mapa de lotes TERRA", "location"],
    "/terra/estado": ["Disponibilidad de lotes TERRA", "inventory"]
  };

  function trackPage() {
    if (!active()) return;
    var path = window.location.pathname.replace(/\/+$/, "") || "/";
    // Lot selections use replaceState and are interactions, not new page views.
    var source = metaSource() || firstMetaSource;
    if (source) firstMetaSource = source;
    safely(function () {
      loadClarity();
      if (tracked.clarity !== path) {
        window.clarity("set", "ruta", path);
        tracked.clarity = path;
      }
      if (source) {
        window.clarity("set", "canal", "meta");
        window.clarity("set", "origen_meta", source);
      }
    });
    safely(function () {
      loadGoogle();
      if (tracked.ga === path) return;
      window.gtag("event", "page_view", {
        page_title: document.title || "",
        page_location: window.location.href,
        page_path: path,
        send_to: GA
      });
      tracked.ga = path;
    });
    safely(function () {
      if (!canTrackMarketing()) return;
      loadMeta();
      if (tracked.meta === path) return;
      window.fbq("track", "PageView");
      var page = pageContent[path];
      if (page) {
        window.fbq("track", "ViewContent", {
          content_name: page[0], content_category: page[1], content_type: "product_group"
        });
        if (path === "/terra/mapa") window.fbq("track", "FindLocation", {
          content_name: page[0], content_category: page[1]
        });
      }
      tracked.meta = path;
    });
  }

  function setPreferences(value) {
    if (!active() || !["all", "analytics", "none"].includes(value)) return;
    preference = value;
    safely(function () { localStorage.setItem(PREFERENCE_KEY, value); });
    safely(function () { if (loaded.clarity) applyClarityConsent(); });
    safely(function () { if (loaded.ga) window.gtag("consent", "update", googleConsent()); });
    safely(function () {
      if (loaded.meta) window.fbq("consent", canTrackMarketing() ? "grant" : "revoke");
    });
    // On initial marketing opt-in, start the pixel and register this page once.
    trackPage();
    window.dispatchEvent(new Event("terra-cookie-dismiss"));
  }

  window.TerraConsent = {
    isExcluded: isExcluded,
    documentExcluded: documentExcluded,
    canTrackMarketing: canTrackMarketing,
    noticeDismissed: noticeDismissed,
    dismissNotice: dismissNotice,
    setPreferences: setPreferences,
    trackPage: trackPage
  };
  if (documentExcluded) window["ga-disable-" + GA] = true;
  else trackPage();
})();
