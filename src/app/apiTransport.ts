import axios from "axios";

const configuredApiUrl = (import.meta.env.VITE_API_BASE_URL || "").trim();
const apiOrigin = new URL(configuredApiUrl || window.location.origin).origin;
const frontendOrigin = window.location.origin;
const isNgrok = (url: URL) => /(?:^|\.)ngrok(?:-free)?\.(?:app|dev|io)$/.test(url.hostname);

function resolveApiUrl(value: string): URL | null {
  const url = new URL(value, frontendOrigin);
  const trustedOrigin = url.origin === frontendOrigin || url.origin === apiOrigin;
  if (!trustedOrigin || !url.pathname.startsWith("/react/api/")) return null;
  return new URL(url.pathname + url.search, apiOrigin);
}

const originalFetch = window.fetch;
const configuredFetch: typeof window.fetch = async (input, init) => {
  const requestUrl = input instanceof Request ? input.url : String(input);
  const target = resolveApiUrl(requestUrl);
  if (!target) return originalFetch.call(window, input, init);

  const request = new Request(input, init);
  const headers = new Headers(request.headers);
  if (isNgrok(target)) headers.set("ngrok-skip-browser-warning", "true");
  const forwarded = target.href === request.url ? request : new Request(target.href, request);
  return originalFetch.call(window, forwarded, { headers, credentials: "include" });
};

window.fetch = configuredFetch;

const apiInterceptor = axios.interceptors.request.use(config => {
  const target = resolveApiUrl(axios.getUri(config));
  if (!target) return config;
  config.url = target.href;
  config.baseURL = undefined;
  config.params = undefined;
  config.withCredentials = true;
  if (isNgrok(target)) config.headers.set("ngrok-skip-browser-warning", "true");
  return config;
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    if (window.fetch === configuredFetch) window.fetch = originalFetch;
    axios.interceptors.request.eject(apiInterceptor);
  });
}

