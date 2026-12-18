import { useEffect } from "react";

export function warnBeforeUnload(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = true;
}

export function watchCoverageNavigation(message: string) {
  const current = window.location.href;
  const navigation = (window as Window & { navigation?: EventTarget }).navigation;
  function leaving(url: string) {
    const destination = new URL(url, current);
    return destination.origin === window.location.origin &&
      destination.pathname !== new URL(current).pathname;
  }
  function click(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") ||
        (link.target && link.target !== "_self") || !leaving(link.href)) return;
    if (!window.confirm(message)) {
      event.preventDefault();
      event.stopPropagation();
    }
  }
  let approvedTraversal = false;
  function navigate(event: Event) {
    const { navigationType, destination } = event as Event & {
      navigationType: string;
      destination: { url: string; sameDocument: boolean };
    };
    approvedTraversal = false;
    if (!event.cancelable || navigationType !== "traverse" ||
        !destination.sameDocument || !leaving(destination.url)) return;
    approvedTraversal = window.confirm(message);
    if (!approvedTraversal) event.preventDefault();
  }
  function back(event: PopStateEvent) {
    if (approvedTraversal) {
      approvedTraversal = false;
      return;
    }
    if (leaving(window.location.href) && !window.confirm(message)) {
      event.stopImmediatePropagation();
      window.history.pushState(null, "", current);
    }
  }
  window.addEventListener("beforeunload", warnBeforeUnload);
  document.addEventListener("click", click, { capture: true });
  if (navigation) navigation.addEventListener("navigate", navigate);
  window.addEventListener("popstate", back, { capture: true });
  return () => {
    window.removeEventListener("beforeunload", warnBeforeUnload);
    document.removeEventListener("click", click, { capture: true });
    navigation?.removeEventListener("navigate", navigate);
    window.removeEventListener("popstate", back, { capture: true });
  };
}

export function useCoverageWarning(dirty: boolean, message: string) {
  useEffect(() => {
    if (dirty) return watchCoverageNavigation(message);
  }, [dirty, message]);
}
