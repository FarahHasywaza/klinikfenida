// Run in the browser console from the local Klinik Fenida home page.
(async () => {
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-2000px;top:0;width:1280px;height:700px;border:0";
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.src = "/";
  document.body.append(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    const hero = doc.querySelector("[data-home-hero]");
    const photo = hero.querySelector("img");
    await photo.decode();
    for (const width of [320, 375, 768, 1024, 1280]) {
      frame.style.width = `${width}px`;
      const image = photo.getBoundingClientRect();
      const action = hero.querySelector('a[href="/pendaftaran"]').getBoundingClientRect();
      const stacked = width < 1024;
      const left = hero.querySelector("h1").getBoundingClientRect().left;
      const right = doc.documentElement.clientWidth - image.right;
      if (Math.abs(left - right) > 1 || left < (stacked ? 16 : 32) ||
          Math.abs(left - hero.nextElementSibling.querySelector("h2").getBoundingClientRect().left) > 1) {
        throw new Error(`Hero and schedule gutters are misaligned at ${width}px`);
      }
      if (hero.scrollWidth > doc.documentElement.clientWidth || image.height === 0 || action.height < 44 ||
          (stacked ? action.bottom > image.top : action.right > image.left)) {
        throw new Error(`Hero framing, overflow, or registration button failed at ${width}px`);
      }
    }
    for (const href of ["/jadwal-dokter", "/kontak"]) {
      if (!hero.querySelector(`a[href="${href}"]`)) throw new Error(`Missing hero link: ${href}`);
    }
    return "Public hero checks passed";
  } finally {
    frame.remove();
  }
})();
