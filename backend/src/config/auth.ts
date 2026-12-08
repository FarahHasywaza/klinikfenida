export const secret = new TextEncoder().encode(Bun.env.JWT_SECRET ?? "development-only-change-this-secret-32-chars");
