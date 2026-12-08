// Run in the browser console from the local Klinik Fenida home page.
(async () => {
  const waitFor = async (check, label) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(label);
  };
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-2000px;top:0;width:1024px;height:750px;border:0";
  frame.src = new URL("/", location.href).href;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  document.body.append(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    const header = doc.querySelector("header");
    const toggle = header.querySelector('button[aria-label="Buka menu"]');
    const staff = header.querySelector('a[href="/login"]');
    const pages = ["/", "/tentang", "/galeri", "/kontak", "/jadwal-dokter"];
    const hasPages = (nav) => pages.every((href) => nav?.querySelector(`a[href="${href}"]`)?.getClientRects().length);
    const dialog = () => doc.querySelector('[role="dialog"]');
    const escape = () => doc.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await waitFor(() => header.querySelector("img")?.naturalWidth > 0 && staff?.getClientRects().length && !toggle.getClientRects().length, "Desktop header, direct login link, or original logo is missing");
    const bounds = (element) => element.getBoundingClientRect();
    const primary = header.querySelector('nav[aria-label="Navigasi utama"]');
    const action = header.querySelector('a[href="/pendaftaran"]');
    const instagram = header.querySelector('a[href*="instagram.com"]');
    if (bounds(header).height > 58 || bounds(primary).right > bounds(instagram).left || bounds(staff).right > bounds(action).left || bounds(action).right > doc.documentElement.clientWidth) {
      throw new Error("Desktop navbar no longer fits the reference's single-row layout");
    }
    const about = primary.querySelector("button");
    await waitFor(() => {
      if (about.getAttribute("aria-expanded") !== "true") about.click();
      return hasPages(primary);
    }, "Tentang dropdown is missing clinic links");
    const items = ["/tentang", "/galeri", "/kontak"].map((href) => bounds(primary.querySelector(`a[href="${href}"]`)));
    if (items.some((item, index) => index > 0 && (Math.abs(item.left - items[0].left) > 1 || item.top < items[index - 1].bottom))) {
      throw new Error("Tentang dropdown links must form one vertical column");
    }
    escape();
    frame.style.width = "320px";
    await waitFor(() => toggle.getClientRects().length && !staff.getClientRects().length, "Mobile toggle did not replace desktop navigation");
    toggle.focus();
    toggle.click();
    await waitFor(() => hasPages(dialog()?.querySelector("nav")) && dialog().querySelector('a[href="/login"]') && dialog().querySelector('a[href="/pendaftaran"]') && dialog().contains(doc.activeElement), "Mobile menu links or keyboard focus are missing");
    escape();
    await waitFor(() => !dialog() && doc.activeElement === toggle, "Escape did not dismiss mobile menu and restore focus");
    toggle.click();
    await waitFor(dialog, "Mobile menu did not reopen");
    frame.style.width = "1024px";
    await waitFor(() => !dialog() && !doc.body.hasAttribute("data-scroll-locked"), "Switching to desktop left the menu or scroll lock active");
    const transparent = "rgba(0, 0, 0, 0)";
    const hero = doc.querySelector("[data-home-hero]");
    for (const top of [0, 250, 0]) {
      win.scrollTo({ top, behavior: "instant" });
      win.dispatchEvent(new win.Event("scroll"));
      await waitFor(() => {
        const { backgroundColor, backdropFilter, borderBottomColor } = win.getComputedStyle(header);
        const expectedBackground = top === 0 ? transparent : win.getComputedStyle(hero).backgroundColor;
        return win.scrollY === top && bounds(header).top === 0 && backgroundColor === expectedBackground &&
          backdropFilter === "none" && (borderBottomColor === transparent) === (top === 0) &&
          (top !== 0 || bounds(hero).top === bounds(header).top);
      }, `Navbar must blend with the hero and cover content after scrolling (scrollY=${top})`);
    }
    return "Public navbar checks passed";
  } finally {
    frame.remove();
  }
})();
