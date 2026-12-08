// Run in the browser console on the local Klinik Fenida home page.
(async () => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-3000px;top:0;width:1440px;height:900px;border:0";
  frame.src = new URL("/", location.href).href;
  const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
  document.body.append(frame);
  try {
    await loaded;
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    const link = doc.querySelector('section[aria-label="Pendaftaran pasien"] a');
    assert(link?.getAttribute("href") === "/pendaftaran", "CTA must link to registration");
    const [face, fill] = link.children;
    assert(fill.getAttribute("aria-hidden") === "true", "Duplicate text must be hidden from screen readers");
    const pointer = (type, pointerType, x, y) => link.dispatchEvent(new win.PointerEvent(type, { bubbles: true, pointerType, clientX: x, clientY: y }));
    for (let attempt = 0; attempt < 100; attempt++) {
      pointer("pointerover", "mouse", 1, 1);
      if (link.style.getPropertyValue("--entry-x")) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert(link.style.getPropertyValue("--entry-x"), "CTA pointer handler did not hydrate");
    for (const width of [1440, 768, 320]) {
      frame.style.width = `${width}px`;
      await new Promise((resolve) => setTimeout(resolve, 100));
      assert(doc.documentElement.scrollWidth <= width, `Page overflows at ${width}px`);
      const bounds = link.getBoundingClientRect();
      for (const [type, x, y] of [["pointerover", bounds.left + 3, bounds.top + 5], ["pointerout", bounds.right - 2, bounds.bottom - 4]]) {
        pointer(type, "mouse", x, y);
        const originX = parseFloat(link.style.getPropertyValue("--entry-x"));
        const originY = parseFloat(link.style.getPropertyValue("--entry-y"));
        const radius = parseFloat(link.style.getPropertyValue("--entry-radius"));
        assert(Math.abs(originX - (x - bounds.left)) < 1 && Math.abs(originY - (y - bounds.top)) < 1, "Reveal origin must follow entry and exit");
        assert(radius >= Math.hypot(Math.max(originX, bounds.width - originX), Math.max(originY, bounds.height - originY)), "Reveal must reach every corner");
      }
      for (const [index, element] of Array.from(face.children).entries()) {
        const original = element.getBoundingClientRect();
        const duplicate = fill.children[index].getBoundingClientRect();
        assert(["left", "top", "width", "height"].every((key) => Math.abs(original[key] - duplicate[key]) < 1), `Text layers misalign at ${width}px`);
      }
      const previous = link.style.cssText;
      pointer("pointerover", "touch", bounds.left + 20, bounds.top + 20);
      assert(link.style.cssText === previous, "Touch must not set a sticky hover origin");
    }
    link.focus();
    assert(doc.activeElement === link, "CTA must be keyboard focusable");
    if (link.matches(":focus-visible")) {
      assert(!link.style.getPropertyValue("--entry-x"), "Keyboard reveal must start from center");
      if (win.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        assert(win.getComputedStyle(fill).transitionDuration === "0s", "Reduced motion must disable the transition");
      }
    }
    return "CTA checks passed: destination, entry/exit, circle coverage, aligned layers, 320/768/1440px, touch and focus";
  } finally {
    frame.remove();
  }
})();
