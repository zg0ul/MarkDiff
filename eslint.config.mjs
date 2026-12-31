import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
const config = [
  { ignores: [".next/", "out/", "next-env.d.ts", "test-results/"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  { files: ["*.js"], rules: { "@typescript-eslint/no-require-imports": "off" } },
];
export default config;
