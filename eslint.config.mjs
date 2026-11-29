import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    // Pre-optimized local PNG/WebP brand & spatial assets use explicit width/height/fetchPriority (Anti-Slop R-40)
    rules: {
      "@next/next/no-img-element": "off",
    },
  },
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      ".venv/**",
      "public/**",
      "data/**",
      "design/**",
      "research/**",
      "GEOSAC_SMR_STAGE6B_V2/**",
    ],
  },
];

export default eslintConfig;
