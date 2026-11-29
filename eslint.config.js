import js from "@eslint/js";
import globals from "globals";

const unused = ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none" }];

export default [
  {
    ignores: [
      "node_modules/**",
      "vendor/**",
      "bezier-lab-standalone.html",
      "qa/visual-baselines/**",
      "qa/visual-failures/**",
      "qa/artifacts/**",
      "previews/**",
    ],
  },
  {
    files: ["qa/**/*.mjs", "scripts/**/*.mjs", "scripts/**/*.js", "eslint.config.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": unused,
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
  {
    files: ["*.js", "modules/**/*.js", "qa/browser-harness.js"],
    ignores: ["eslint.config.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "script",
      globals: {
        ...globals.browser,
        BezierCore: "readonly",
        BezierGeometry: "readonly",
        BezierGeometryCore: "readonly",
        BezierStateCodecs: "readonly",
        BezierEditorHistory: "readonly",
        BezierStorage: "readonly",
        BezierPerf: "readonly",
        BezierFeatures: "readonly",
        BezierAcademy: "readonly",
        BezierCourse: "readonly",
        BezierLearning: "readonly",
        BezierLab: "readonly",
        BezierPenCatalog: "readonly",
        BezierWorkshop: "readonly",
      },
    },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": unused,
      "no-empty": ["error", { allowEmptyCatch: true }],
    },
  },
];
