import { globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const config = [
  ...nextVitals,
  globalIgnores(["src/**/*backup*.tsx"]),
];

export default config;
