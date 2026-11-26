import js from "@eslint/js";
import globals from "globals";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["dist/", "node_modules/", "public/"] },
  js.configs.recommended,
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, "react-hooks": reactHooks },
    settings: { react: { version: "detect" } },
    rules: {
      // Marca como usadas las variables que aparecen en JSX
      // (sin esto, cada componente importado saldria como "no usado")
      "react/jsx-uses-vars": "error",
      // Reglas de hooks: dependencias de useEffect, orden de hooks, etc.
      ...reactHooks.configs.recommended.rules,
      // Variables sin usar: aviso, no error (limpieza gradual)
      "no-unused-vars": ["warn", { args: "none", ignoreRestSiblings: true }],
      // Casos comunes en este codigo que no queremos como error duro
      "no-empty": ["warn", { allowEmptyCatch: true }],
    },
  },
  {
    files: ["**/*.test.js"],
    languageOptions: { globals: { ...globals.node } },
  },
];
