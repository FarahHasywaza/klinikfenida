// Run in the browser console on a dashboard with an active session.
(async () => {
  const waitFor = async (check) => {
    for (let attempt = 0; attempt < 80; attempt++) {
      const result = check();
      if (result) return result;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error("Dashboard account menu did not reach the expected state");
  };
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;left:-2000px;top:0;width:1280px;height:720px;border:0";
  frame.src = location.pathname;
  document.body.append(frame);
  try {
    const findTrigger = (container) => container?.querySelector('button[aria-label^="Menu akun "]');
    const desktop = await waitFor(() => findTrigger(frame.contentDocument?.querySelector("aside")));
    const doc = frame.contentDocument;
    if (findTrigger(doc.querySelector("header"))) throw new Error("Account menu is duplicated in the header");
    const checkMenu = async (trigger, container) => {
      const press = (target, key) => target.dispatchEvent(new frame.contentWindow.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      trigger.focus();
      press(trigger, "ArrowDown");
      const menu = await waitFor(() => container.querySelector('[role="menu"]'));
      const [settings, logout] = menu.querySelectorAll('[role="menuitem"]');
      if (!menu.textContent.includes("Nama pengguna:") || settings?.textContent.trim() !== "Pengaturan akun" || logout?.textContent.trim() !== "Keluar") {
        throw new Error("Missing account identity, settings, or logout");
      }
      await waitFor(() => doc.activeElement === settings);
      press(settings, "Escape");
      await waitFor(() => !container.querySelector('[role="menu"]') && doc.activeElement === trigger);
    };
    await checkMenu(desktop, doc.querySelector("aside"));
    frame.style.width = "375px";
    doc.querySelector('button[aria-label="Buka menu"]').click();
    const drawer = await waitFor(() => doc.querySelector('[role="dialog"]'));
    await checkMenu(await waitFor(() => findTrigger(drawer)), drawer);
    return "Dashboard profile menu checks passed";
  } finally {
    frame.remove();
  }
})();
