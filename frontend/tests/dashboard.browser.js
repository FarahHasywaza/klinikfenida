// Run in the browser console on the local Klinik Fenida site; no backend or real session is used.
(async () => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const waitFor = async (check, message) => {
    for (let attempt = 0; attempt < 200; attempt++) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(message);
  };

  for (const [role, path] of Object.entries({ ADMIN: "/admin", DOCTOR: "/dokter", MEDICAL_RECORDS: "/rekam-medis", CLINIC_HEAD: "/kepala-klinik" })) {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;left:-3000px;top:0;width:375px;height:900px;border:0";
    frame.src = "/login";
    const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
    document.body.append(frame);

    try {
      await loaded;
      const win = frame.contentWindow;
      const doc = frame.contentDocument;
      const session = new Map();
      win.Storage.prototype.getItem = (key) => session.get(key) ?? null;
      win.Storage.prototype.setItem = (key, value) => { session.set(key, value); };
      win.Storage.prototype.removeItem = (key) => { session.delete(key); };
      const user = { id: 1, name: "Pengguna Uji", username: "mock", role, doctorId: 7 };
      const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
      const midnightWib = new Date(`${today}T00:00:00+07:00`).toISOString();
      let finishServiceReport;
      let finishPaymentReport;
      const serviceReport = new Promise((resolve) => { finishServiceReport = resolve; });
      const paymentReport = new Promise((resolve) => { finishPaymentReport = resolve; });
      win.fetch = ((nextFetch) => async (url, options) => {
        const endpoint = new URL(url, win.location.href).pathname.split("/api/v1")[1];
        if (!endpoint) return nextFetch(url, options);
        if (endpoint === "/reports/services") return win.Response.json({ success: true, data: await serviceReport });
        if (endpoint === "/reports/payments") return win.Response.json({ success: true, data: await paymentReport });
        const data = {
          "/auth/login": { token: "mock-token", user },
          "/auth/me": user,
          "/dashboard/summary": { patients: 42, registrationsToday: 3, activeQueues: 2, paidToday: 120000 },
          "/registrations": [{ id: 1, patientName: "Pasien Uji", registrationCode: "REG-1", doctorName: "Dokter Uji", registrationDate: today, status: "MENUNGGU" }],
          "/queues": [{ id: 1, doctorId: 7, queueNumber: "A01", patientName: "Pasien Uji", queueDate: today, status: "MENUNGGU" }, { id: 2, doctorId: 8, patientName: "Pasien Dokter Lain", queueDate: today, status: "MENUNGGU" }],
          "/prescriptions": [{ id: 1, patientName: "Pasien Uji", createdAt: midnightWib }],
          "/reports/patients": [{ namaPasien: "Baris laporan pasien" }],
        }[endpoint] ?? [];
        return win.Response.json({ success: true, data });
      })(win.fetch.bind(win));

      const password = doc.getElementById("password");
      const toggle = doc.querySelector('button[aria-controls="password"]');
      await waitFor(() => {
        toggle.click();
        return password.type === "text";
      }, "Login did not hydrate");
      toggle.click();
      for (const id of ["username", "password"]) {
        const input = doc.getElementById(id);
        Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, "value").set.call(input, "mock");
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
      }
      doc.querySelector('button[type="submit"]').click();
      await waitFor(() => win.location.pathname === path && doc.querySelector("main h2")?.textContent.startsWith("Dashboard"), `${role}: dashboard not loaded`).catch((error) => {
        throw new Error(`${error.message} (${win.location.pathname}: ${doc.querySelector('[role="alert"]')?.textContent ?? "no alert"})`);
      });

      const main = doc.querySelector("main");
      const hasMetrics = role === "ADMIN" || role === "CLINIC_HEAD";
      await waitFor(() => main.textContent.includes("Pasien Uji") && main.querySelector("figure polyline"), `${role}: fixture data not rendered`);
      assert(main.textContent.includes("Total pasien") === hasMetrics, `${role}: unexpected KPI visibility`);
      const dailyRows = main.querySelectorAll("figure tbody tr");
      assert(dailyRows.length === 7 && dailyRows[6].cells[1].textContent === "1" && dailyRows[6].cells[2].textContent === "0", `${role}: incorrect daily total or WIB bucketing`);
      assert(dailyRows[0].cells[1].textContent === "0", `${role}: missing dates must count as zero`);
      if (hasMetrics) {
        assert(main.textContent.includes("42"), `${role}: KPI must use the API value`);
        assert(Array.from(main.querySelectorAll("li")).find((item) => item.textContent.includes("Menunggu"))?.textContent.includes("1"), `${role}: incorrect count by status`);
      }
      if (role === "DOCTOR") assert(!main.textContent.includes("Pasien Dokter Lain"), "Doctor overview must use assigned queues only");
      assert(doc.documentElement.scrollWidth <= 375, `${role}: mobile horizontal overflow`);

      const trigger = doc.querySelector('button[aria-label="Buka menu"]');
      trigger.click();
      await waitFor(() => doc.querySelector('[role="dialog"]'), `${role}: mobile menu did not open`);
      doc.activeElement.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await waitFor(() => !doc.querySelector('[role="dialog"]') && doc.activeElement === trigger, `${role}: Escape did not close menu and restore focus`);
      trigger.click();
      await waitFor(() => doc.querySelector('[role="dialog"] nav'), `${role}: mobile menu did not reopen`);
      const menu = doc.querySelector('[role="dialog"] nav');
      const next = menu.querySelector('button:not([aria-current])');
      const expected = next.textContent;
      next.click();
      await waitFor(() => !doc.querySelector('[role="dialog"]') && doc.querySelector("header h1").textContent === expected, `${role}: mobile navigation failed`);

      frame.style.width = "1024px";
      await waitFor(() => win.getComputedStyle(doc.querySelector("aside")).display !== "none", `${role}: desktop sidebar not visible`);
      assert(doc.querySelector('aside nav button[aria-current="page"]').textContent === expected, `${role}: selected menu missing`);
      assert(doc.documentElement.scrollWidth <= 1024, `${role}: desktop horizontal overflow`);
      if (role === "ADMIN") {
        Array.from(doc.querySelectorAll("aside nav button")).find((button) => button.textContent.includes("Cetak Laporan")).click();
        await waitFor(() => main.textContent.includes("Baris laporan pasien"), "Patient report did not load");
        const selector = main.querySelector('[aria-label="Jenis laporan"]');
        const exportButton = () => Array.from(main.querySelectorAll("button")).find((button) => button.textContent.includes("Export Excel"));
        const selectReport = (type) => { selector.value = type; selector.dispatchEvent(new win.Event("change", { bubbles: true })); };
        assert(!exportButton().disabled, "Loaded report could not be exported");
        selectReport("services");
        await waitFor(() => exportButton().disabled && !main.textContent.includes("Baris laporan pasien"), "Previous report remains exportable while loading");
        selectReport("payments");
        finishPaymentReport([{ invoice: "Invoice laporan uji" }]);
        await waitFor(() => main.textContent.includes("Invoice laporan uji") && !exportButton().disabled, "Payment report did not load");
        finishServiceReport([{ diagnosis: "Respons laporan kedaluwarsa" }]);
        await new Promise((resolve) => setTimeout(resolve, 100));
        assert(!main.textContent.includes("Respons laporan kedaluwarsa") && main.textContent.includes("Invoice laporan uji"), "Late response replaced the current report");
      }
    } finally {
      frame.remove();
    }
  }
  return "Dashboard browser checks passed for all four roles at 375px and 1024px.";
})();
