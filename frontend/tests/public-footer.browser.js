// Run in the browser console from the local Klinik Fenida home page.
(async () => {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-2000px;top:0;width:1280px;height:800px;border:0";
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.src = new URL("/", location.href).href;
  document.body.append(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    const footer = doc.querySelector("footer");
    if (!footer || !footer.textContent.includes("Rencanakan Kunjungan") || footer.querySelector("form, input")) throw new Error("Visit section missing or newsletter remains");
    for (const href of ["/", "/tentang", "/jadwal-dokter", "/pendaftaran", "/galeri", "/kontak"]) {
      if (!footer.querySelector(`a[href="${href}"]`)) throw new Error(`Missing footer link: ${href}`);
    }
    for (const width of [1280, 768, 320]) {
      frame.style.width = `${width}px`;
      await new Promise((resolve) => frame.contentWindow.requestAnimationFrame(() => frame.contentWindow.requestAnimationFrame(resolve)));
      for (const element of footer.querySelectorAll("a, h2, p, address")) {
        const bounds = element.getBoundingClientRect();
        if (bounds.left < 0 || bounds.right > width + 1) throw new Error(`Footer overflow at ${width}px: ${element.textContent}`);
      }
    }
    return "Footer links, newsletter removal, and responsive bounds passed at 1280, 768, 320px";
  } finally {
    frame.remove();
  }
})();
