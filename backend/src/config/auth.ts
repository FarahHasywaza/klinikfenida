const configuredSecret = process.env.JWT_SECRET?.trim();
if (!configuredSecret || configuredSecret.length < 32 ||
  configuredSecret === "development-only-change-this-secret-32-chars" ||
  configuredSecret === "replace-with-a-random-secret-at-least-32-characters-long") {
  throw new Error("JWT_SECRET wajib diisi dengan kunci acak minimal 32 karakter.");
}
export const secret = new TextEncoder().encode(configuredSecret);
