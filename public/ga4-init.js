// GA4 bootstrap, served from this origin so the Content-Security-Policy needs no inline script for it.
// Settings come from data attributes on this script tag (set by src/components/layout/Ga4.tsx).
(function () {
  var el = document.currentScript;
  var id = el && el.getAttribute("data-id");
  if (!id || !/^G-[A-Z0-9]+$/.test(id)) return;
  var consent = el.getAttribute("data-consent") === "granted" ? "granted" : "denied";
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;
  // Advertising is always off. Analytics storage stays off until a consent banner grants it,
  // unless the site owner explicitly configured "granted".
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: consent });
  gtag("js", new Date());
  gtag("config", id);
  // Forward the site's own privacy-filtered events (src/lib/analytics.ts) to GA4.
  window.addEventListener("site-analytics", function (e) {
    var d = Object.assign({}, e.detail);
    var name = d.event;
    delete d.event;
    gtag("event", name, d);
  });
})();
