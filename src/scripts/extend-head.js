// Runs before paint. The module takes over the unlit grid once its source decodes.
{
  const { review, fill, transition } = heroConfig;
  const query = new URLSearchParams(location.search);
  const root = document.documentElement;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const forced = matchMedia("(forced-colors: active)");
  const connection = navigator.connection;
  const staticOnly = () =>
    motion.matches ||
    forced.matches ||
    connection?.saveData ||
    ["slow-2g", "2g"].includes(connection?.effectiveType);
  const enabled = !review || query.get("fx") !== "0";

  if (
    enabled &&
    fill &&
    (!review || query.get("fill") !== "0") &&
    performance.getEntriesByType("navigation")[0]?.type !== "back_forward" &&
    !document.hidden &&
    !staticOnly() &&
    "IntersectionObserver" in window &&
    "ResizeObserver" in window
  ) {
    root.dataset.extendFill = "pending";
    const restore = () => {
      if (root.dataset.extendFill === "pending") delete root.dataset.extendFill;
    };
    setTimeout(restore, 1200);
    addEventListener("pagehide", restore, { once: true });
  }

  if (
    enabled &&
    transition &&
    (!review || query.get("transition") !== "0") &&
    "onpageswap" in window &&
    "onpagereveal" in window
  ) {
    const style = document.createElement("style");
    const updateOptIn = () => {
      style.textContent = staticOnly()
        ? ""
        : "@view-transition { navigation: auto; }";
    };
    updateOptIn();
    document.head.append(style);
    motion.addEventListener("change", updateOptIn);
    forced.addEventListener("change", updateOptIn);
    connection?.addEventListener("change", updateOptIn);

    addEventListener("pagereveal", (event) => {
      const vt = event.viewTransition;
      if (!vt) return;
      const title = document.querySelector("[data-extend-motion] .hero__title");
      if (staticOnly() || document.hidden || !title) {
        vt.skipTransition();
        return;
      }
      root.dataset.extendTransition = "";
      title.style.viewTransitionName = "incoming-hero-title";
      const stop = () => {
        if (staticOnly() || document.hidden) vt.skipTransition();
      };
      motion.addEventListener("change", stop);
      forced.addEventListener("change", stop);
      connection?.addEventListener("change", stop);
      document.addEventListener("visibilitychange", stop);
      void vt.ready.catch(() => {});
      void vt.finished.finally(() => {
        delete root.dataset.extendTransition;
        title.style.removeProperty("view-transition-name");
        motion.removeEventListener("change", stop);
        forced.removeEventListener("change", stop);
        connection?.removeEventListener("change", stop);
        document.removeEventListener("visibilitychange", stop);
      });
    });
  }
}
