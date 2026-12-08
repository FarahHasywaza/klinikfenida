// Run in the browser console on the local Klinik Fenida site; all login responses are mocked.
(async () => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const waitFor = async (check, message) => {
    for (let attempt = 0; attempt < 150; attempt++) {
      if (check()) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error(message);
  };
  for (const [role, path] of Object.entries({ ADMIN: "/admin", DOCTOR: "/dokter", MEDICAL_RECORDS: "/rekam-medis", CLINIC_HEAD: "/kepala-klinik" })) {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;left:-3000px;top:0;width:1440px;height:1000px;border:0";
    frame.src = new URL("/login?role=DOCTOR", location.href).href;
    const loaded = new Promise((resolve) => frame.addEventListener("load", resolve, { once: true }));
    document.body.append(frame);
    try {
      await loaded;
      const win = frame.contentWindow;
      const doc = frame.contentDocument;
      const toggle = doc.querySelector('button[aria-controls="password"]');
      await waitFor(() => {
        toggle.click();
        return doc.querySelector("#password").type === "text";
      }, "Password toggle did not hydrate");
      toggle.click();
      await waitFor(() => doc.querySelector("#password").type === "password", "Password must hide again");
      assert(doc.querySelector('label[for="username"]') && doc.querySelector('label[for="password"]'), "Inputs need associated labels");
      assert(doc.querySelector('#username').required && doc.querySelector('#password').required, "Credentials must be required");
      assert(doc.querySelector('a[href="/pendaftaran"]'), "Patients need a separate registration link");
      assert(!doc.querySelector('[name="role"]') && !Array.from(doc.querySelectorAll("button")).some((button) => /^(Dokter|Admin \/ Petugas|Rekam Medis|Kepala Klinik)$/.test(button.textContent)), "No role should be selectable");
      for (const [width, height, fits] of [[1440, 900, true], [1366, 768, true], [1280, 720, true], [768, 1024, true], [390, 844, true], [320, 568, false]]) {
        frame.style.width = `${width}px`;
        frame.style.height = `${height}px`;
        await new Promise((resolve) => setTimeout(resolve, 60));
        assert(doc.documentElement.scrollWidth <= width, `Login overflows at ${width}px`);
        if (fits) assert(doc.documentElement.scrollHeight <= height, `Login must fit without scrolling at ${width}x${height}`);
        else assert(win.getComputedStyle(doc.body).overflowY !== "hidden", "Short screens must retain scrolling so controls stay reachable");
      }
      const setInput = (id, value) => {
        const input = doc.getElementById(id);
        Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, "value").set.call(input, value);
        input.dispatchEvent(new win.Event("input", { bubbles: true }));
      };
      setInput("username", "mock-user");
      setInput("password", "mock-password");
      await new Promise((resolve) => setTimeout(resolve, 50));
      let responseRole = "UNSUPPORTED";
      const stored = new Map();
      win.Storage.prototype.setItem = function (key, value) { stored.set(key, value); };
      win.fetch = async (url, options) => {
        assert(String(url).endsWith("/auth/login"), "Unexpected API request");
        const body = JSON.parse(options.body);
        assert(body.username === "mock-user" && body.password === "mock-password", "Credentials must reach login API");
        assert(!("role" in body), "Role must come from server, not query string or form");
        return new win.Response(JSON.stringify({ success: true, data: { token: "mock-token", user: { id: 1, name: "Mock", username: "mock-user", role: responseRole, doctorId: null } } }), { status: 200, headers: { "Content-Type": "application/json" } });
      };
      doc.querySelector('button[type="submit"]').click();
      await waitFor(() => doc.querySelector('[role="alert"]'), "Unknown role must show an error");
      assert(win.location.pathname === "/login", "Unknown role must not navigate to a dashboard");
      assert(!doc.querySelector('button[type="submit"]').disabled, "Error must restore submit button");
      win.fetch = async (url, options) => {
        if (!String(url).endsWith("/auth/login")) return new win.Response(JSON.stringify({ success: false, message: "Mock dashboard" }), { status: 401 });
        const body = JSON.parse(options.body);
        assert(!("role" in body), "Login must not send a selected role");
        return new win.Response(JSON.stringify({ success: true, data: { token: "mock-token", user: { id: 1, name: "Mock", role, doctorId: null } } }), { status: 200, headers: { "Content-Type": "application/json" } });
      };
      responseRole = role;
      doc.querySelector('button[type="submit"]').click();
      await waitFor(() => win.location.pathname === path, `${role} must redirect to ${path}`);
      assert(JSON.parse(stored.get("klinik-fenida-user")).role === role, "Saved session must use backend role");
    } finally {
      frame.remove();
    }
  }
  return "Login checks passed: 320/768/1440px, labels, validation, password toggle, unsupported role rejection, and all four role redirects; no real credentials or sessions saved.";
})();
