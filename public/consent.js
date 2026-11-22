(function () {
  var NOTICE_KEY = "terraforming.cookie-notice";
  var GA = "G-T419MSNEWJ";
  var CLARITY = "yvum2tlvam";
  var PIXELS = ["2986286885067417", "2278679232865207"];
  var loaded = false;
  var trackedUrl = "";

  function noticeDismissed() {
    try {
      return localStorage.getItem(NOTICE_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function dismissNotice() {
    try {
      localStorage.setItem(NOTICE_KEY, "1");
    } catch (e) {}
    window.dispatchEvent(new Event("terra-cookie-dismiss"));
  }

  function insert(src) {
    var script = document.createElement("script");
    script.async = true;
    script.src = src;
    var first = document.getElementsByTagName("script")[0];
    if (first && first.parentNode) first.parentNode.insertBefore(script, first);
    else document.head.appendChild(script);
  }

  var paused = false;

  function currentUrl() {
    return window.location.href || window.location.pathname || "/";
  }

  function isCotizador() {
    var path = window.location.pathname || "/";
    return path === "/terra/cotizador" || path.indexOf("/terra/cotizador/") === 0;
  }

  function isPreview() {
    var url = (window.location.href || "") + " " + (window.location.hostname || "");
    return url.toLowerCase().indexOf("vercel") !== -1;
  }

  function isExcluded() {
    return isCotizador() || isPreview();
  }

  function pauseExternal() {
    window["ga-disable-" + GA] = true;
    trackedUrl = "";
    if (loaded && typeof window.clarity === "function") {
      window.clarity("stop");
      paused = true;
    }
  }

  function watchRoutes() {
    if (!window.history || !window.history.pushState) return;
    var push = window.history.pushState;
    var replace = window.history.replaceState;
    function check() {
      if (isExcluded()) pauseExternal();
    }
    window.history.pushState = function () {
      var result = push.apply(this, arguments);
      check();
      return result;
    };
    window.history.replaceState = function () {
      var result = replace.apply(this, arguments);
      check();
      return result;
    };
    window.addEventListener("popstate", check);
  }

  function trackPage() {
    if (isExcluded()) {
      pauseExternal();
      return;
    }
    window["ga-disable-" + GA] = false;
    if (!loaded) {
      enableTracking();
      return;
    }
    if (paused && typeof window.clarity === "function") {
      window.clarity("start");
      paused = false;
    }
    var url = currentUrl();
    if (url === trackedUrl) return;
    trackedUrl = url;
    var path = (window.location.pathname || "/") + (window.location.search || "");
    window.gtag("event", "page_view", {
      page_title: document.title || "",
      page_location: url,
      page_path: path,
      send_to: GA,
    });
    if (typeof window.clarity === "function") {
      window.clarity("set", "ruta", path);
      tagMetaVisit();
    }
    window.fbq("track", "PageView");
    if ((window.location.pathname || "").indexOf("/terra/estado") === 0) {
      window.fbq("track", "ViewContent", {
        content_name: "Disponibilidad de lotes TERRA",
        content_category: "inventory",
        content_type: "product_group",
      });
    }
  }

  function isMetaVisit() {
    var search = (window.location.search || "").toLowerCase();
    var ref = "";
    try {
      ref = (document.referrer || "").toLowerCase();
    } catch (e) {}
    if (/(?:^|[?&])(fbclid|igshid)=/.test(search)) return true;
    if (/[?&]utm_source=(facebook|fb|instagram|ig|meta)(?:&|$)/.test(search)) return true;
    return /facebook\.|fb\.com|instagram\.|fb\.me/.test(ref);
  }

  function tagMetaVisit() {
    if (!isMetaVisit() || typeof window.clarity !== "function") return;
    window.clarity("set", "canal", "meta");
    window.clarity("upgrade", "meta");
  }

  function enableTracking() {
    if (loaded || isExcluded()) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA, { send_page_view: false });
    insert("https://www.googletagmanager.com/gtag/js?id=" + GA);
    (function (c, l, a, r, i, t, y) {
      c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
      t = l.createElement(r);
      t.async = 1;
      t.src = "https://www.clarity.ms/tag/" + i;
      y = l.getElementsByTagName(r)[0];
      if (y && y.parentNode) y.parentNode.insertBefore(t, y);
      else document.head.appendChild(t);
    })(window, document, "clarity", "script", CLARITY);
    window.clarity("consentv2", { ad_Storage: "granted", analytics_Storage: "granted" });
    if (!window.fbq) {
      (function (f, b, e, v, n, t, s) {
        n = f.fbq = function () {
          n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = !0;
        n.version = "2.0";
        n.queue = [];
        t = b.createElement(e);
        t.async = !0;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        if (s && s.parentNode) s.parentNode.insertBefore(t, s);
        else document.head.appendChild(t);
      })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq.disablePushState = true;
      PIXELS.forEach(function (id) { window.fbq("init", id); });
    }
    trackPage();
  }

  window.TerraConsent = {
    noticeDismissed: noticeDismissed,
    dismissNotice: dismissNotice,
    trackPage: trackPage,
  };

  watchRoutes();
  if (isExcluded()) window["ga-disable-" + GA] = true;
  else enableTracking();
})();
