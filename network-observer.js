(() => {
  if (window.__cgptDateCleanerObserver) return;
  window.__cgptDateCleanerObserver = true;

  const observed = new Set();
  let conversationHeaders = {};
  const headerObject = (value) => {
    try {
      return Object.fromEntries(new Headers(value || {}).entries());
    } catch {
      return {};
    }
  };
  const record = (value, init) => {
    try {
      const url = new URL(typeof value === "string" ? value : value?.url, location.href);
      if (!url.pathname.includes("/backend-api/") || !url.pathname.includes("conversation")) return;
      observed.add(`${url.pathname}${url.search}`);
      document.documentElement.dataset.cgptObservedConversationApis = JSON.stringify([...observed].slice(-20));
      if (url.pathname.endsWith("/conversations")) {
        conversationHeaders = {
          ...conversationHeaders,
          ...headerObject(value?.headers),
          ...headerObject(init?.headers)
        };
      }
    } catch {
      // Ignore non-URL request values.
    }
  };

  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    record(input, init);
    return originalFetch.call(this, input, init);
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    record(url);
    return originalOpen.call(this, method, url, ...rest);
  };

  window.addEventListener("message", async (event) => {
    const message = event.data;
    if (
      event.source !== window ||
      message?.source !== "cgpt-date-cleaner" ||
      message?.type !== "request"
    ) return;
    try {
      const response = await originalFetch.call(window, message.url, {
        method: message.method || "GET",
        credentials: "include",
        headers: {
          ...conversationHeaders,
          ...(message.headers || {})
        },
        body: message.body || undefined
      });
      const text = await response.text();
      window.postMessage({
        source: "cgpt-date-cleaner-page",
        type: "response",
        id: message.id,
        ok: response.ok,
        status: response.status,
        text
      }, location.origin);
    } catch (error) {
      window.postMessage({
        source: "cgpt-date-cleaner-page",
        type: "response",
        id: message.id,
        ok: false,
        status: 0,
        text: String(error?.message || error)
      }, location.origin);
    }
  });
})();
