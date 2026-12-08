// Run in the browser console on the local Klinik Fenida home page.
(async () => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-3000px;top:0;width:1280px;height:800px;border:0";
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  frame.src = "/";
  document.body.append(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    const schedule = [...doc.querySelectorAll("h2")].find((h) => h.textContent === "Jadwal praktik dokter").closest("section");
    const clinic = [...doc.querySelectorAll("h2")].find((h) => h.textContent === "Mengenal Klinik Fenida").closest("section");
    const dialog = clinic.querySelector("dialog");
    const trigger = clinic.querySelector('button[aria-label^="Perbesar"]');
    assert(schedule.querySelector("article .tabular-nums")?.textContent.includes("WIB"), "Practice hours are missing");
    assert(schedule.querySelector('a[href="/jadwal-dokter"]'), "Schedule link is missing");
    assert(clinic.querySelectorAll("figcaption").length === 2, "Both gallery photos need captions");
    for (let attempt = 0; !dialog.open && attempt < 40; attempt++) {
      trigger.focus();
      trigger.click();
      if (!dialog.open) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert(dialog.open, "Certificate thumbnail did not open the popup");
    for (const width of [1280, 768, 375, 320]) {
      frame.style.width = `${width}px`;
      await new Promise((resolve) => setTimeout(resolve, 80));
      assert(doc.documentElement.scrollWidth <= width, `Page overflows at ${width}px`);
      const rect = dialog.getBoundingClientRect();
      assert(rect.left > 0 && rect.right < width && rect.top > 0 && rect.bottom < win.innerHeight, `Popup fills the viewport at ${width}px`);
    }
    assert(dialog.querySelector("img").naturalWidth > 0, "Certificate image did not load");
    dialog.querySelector('button[type="submit"]').click();
    assert(!dialog.open && doc.activeElement === trigger, "Closing should restore focus to the preview");
    return "Homepage visit checks passed (320, 375, 768, 1280px)";
  } finally {
    frame.remove();
  }
})();
