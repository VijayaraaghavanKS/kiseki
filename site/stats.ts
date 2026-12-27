/**
 * Visitor numbers for this page only: the npm package has none. PostHog, cookieless: nothing is stored on your device,
 * and what you type is never sent. Only the published site counts, so a fork's visitors don't.
 * ?stats=off stops this device being counted (?stats=on undoes it); ?stats=test counts anywhere, marked as a test.
 */
const KEY = "phc_pJ4KuBktuDdZA84338iPBRE7fVpEeNfQZQoMgkuFHsUu", HOME = "vijayaraaghavanks.github.io"; // the key can only send events
type Props = Record<string, string | number | boolean>;

const asked = new URLSearchParams(location.search).get("stats"), test = asked === "test";
const wanted = (() => {
  try {
    if (asked === "off") localStorage.setItem("stats", "off");
    if (asked === "on") localStorage.removeItem("stats");
    if (test) return true;
    return location.host === HOME && localStorage.getItem("stats") !== "off" && !(navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl;
  } catch { return false; }
})();

let send: ((name: string, props: Props) => void) | null = null;
const waiting: [string, Props][] = [], once = new Set<string>();
export function track(name: string, props: Props = {}) {
  if (!wanted) return;
  if (test) props = { ...props, test: true };
  if (send) send(name, props); else waiting.push([name, props]);
}
/** The same thing done again on this visit isn't sent again. */
export function trackOnce(name: string, props: Props = {}) {
  const id = name + JSON.stringify(props);
  if (!once.has(id)) { once.add(id); track(name, props); }
}

export function startStats() {
  if (!wanted) return;
  track("$pageview");
  document.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]"); if (!a) return;
    if (a.hasAttribute("download")) track("font_downloaded", { file: a.pathname.split(".").pop()!, from: a.closest(".hero") ? "top" : "use it" });
    else if (a.host !== location.host) track("link_clicked", { to: a.hostname + a.pathname });
  });
  document.addEventListener("copy", () => { const code = getSelection()?.anchorNode?.parentElement?.closest("pre")?.textContent; if (code) trackOnce("code_copied", { what: code.startsWith("npm") ? "npm install" : code.startsWith("import") ? "renderer" : "css" }); });
  const load = async () => {
    try {
      const { default: posthog } = await import("posthog-js/dist/module.slim");
      posthog.init(KEY, {
        api_host: "https://us.i.posthog.com", cookieless_mode: "always", person_profiles: "identified_only",
        autocapture: false, capture_pageview: false, capture_pageleave: true, disable_session_recording: true, disable_surveys: true,
        advanced_disable_flags: true, capture_performance: false, disable_external_dependency_loading: true, opt_out_useragent_filter: test,
      });
      send = (name, props) => void posthog.capture(name, props);
      waiting.splice(0).forEach(([name, props]) => send!(name, props));
    } catch { waiting.length = 0; } // blocked or offline: the page doesn't care
  };
  const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(load, { timeout: 2500 }) : setTimeout(load, 1200));
  if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
}
