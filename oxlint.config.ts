// WARNING: not ultracite/oxlint/landmines: it loads landmines 0.1's subpath plugins, gone in 0.4.
import landmines from "@interfere/landmines/configs/recommended.json" with { type: "json" };
import { defineConfig } from "oxlint";
import type { OxlintConfig } from "oxlint";
import systomic from "systomic/configs/recommended.json" with { type: "json" };
import antiSlop from "ultracite/oxlint/anti-slop";
import core from "ultracite/oxlint/core";
import { jsPluginSettings, selectJsPlugins } from "ultracite/oxlint/js-plugins";
import shadcn from "ultracite/oxlint/shadcn";
import vitest from "ultracite/oxlint/vitest";

const jsPlugins = selectJsPlugins(["react-doctor"]);

const landminesRules = Object.fromEntries(
  Object.keys(landmines.rules).map((rule) => [rule, "error" as const])
);

const systomicPreset: Partial<Record<string, string>> = systomic.rules;

const systomicSeverity = (rule: string) =>
  systomicPreset[rule] === "error" ? ("error" as const) : ("warn" as const);

const systomicClassOptions = {
  attributes: [
    "className",
    "class",
    "rowClassName",
    "valueClassName",
    "tabClassName",
    "labelClassName",
  ],
};

const systomicClassRules = [
  "systomic/animation-duration",
  "systomic/component-overrides",
  "systomic/concentric-radius",
  "systomic/dropdown-scroll-padding",
  "systomic/focus-visible",
  "systomic/hit-slop",
  "systomic/input-font-size",
  "systomic/interactive-cursor",
  "systomic/interactive-select-none",
  "systomic/no-hardcoded-values",
  "systomic/origin-aware-scale",
  "systomic/tabular-nums",
];

const systomicRules: NonNullable<OxlintConfig["rules"]> = {
  ...Object.fromEntries(
    Object.keys(systomic.rules).map((rule) => [rule, systomicSeverity(rule)])
  ),
  ...Object.fromEntries(
    systomicClassRules.map((rule) => [
      rule,
      [systomicSeverity(rule), systomicClassOptions],
    ])
  ),
  "systomic/prefer-temporal": "off",
  "systomic/required-parts": [
    systomicSeverity("systomic/required-parts"),
    {
      parts: {
        AlertDialog: ["AlertDialogContent", "AlertDialogTitle"],
        Dialog: ["DialogContent", "DialogTitle"],
        Drawer: ["DrawerContent", "DrawerTitle"],
        Popover: ["PopoverContent"],
        Tooltip: ["TooltipTrigger", "TooltipContent"],
      },
    },
  ],
};

const relativeImport = {
  group: ["./*", "../*"],
  message:
    "Use the #/ subpath import (package.json `imports`), not a relative path.",
};

const webRestrictedImports = [
  {
    importNames: ["ResponsiveDialogFooter"],
    message:
      "Use form.DialogFooter: it shows why a submit failed above the footer.",
    name: "@courriel/ui/responsive-dialog",
  },
];

export default defineConfig({
  env: core.env,
  extends: [core, vitest, jsPlugins, shadcn, antiSlop],
  ignorePatterns: core.ignorePatterns,
  jsPlugins: [
    ...jsPlugins.jsPlugins,
    ...shadcn.jsPlugins,
    ...landmines.jsPlugins,
    "@courriel/oxlint-plugin",
    "systomic",
  ],
  options: { typeAware: true, typeCheck: true },
  overrides: [
    {
      files: ["apps/*/src/**", "packages/*/src/**"],
      rules: {
        "no-restricted-imports": ["error", { patterns: [relativeImport] }],
      },
    },
    {
      files: ["apps/web/src/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: webRestrictedImports,
            patterns: [relativeImport],
          },
        ],
      },
    },
    {
      files: ["packages/ui/**", "packages/form/**"],
      rules: {
        "eslint/func-style": "off",
        "react-doctor/context-provider-value-from-unmemoized-local-literal":
          "off",
        "react-doctor/rerender-lazy-ref-init": "off",
        "shadcn/no-arbitrary-values": "off",
        "unicorn/consistent-function-scoping": "off",
      },
    },
    {
      files: ["packages/ui/**"],
      rules: {
        "systomic/component-overrides": "off",
        "systomic/no-hardcoded-values": "off",
      },
    },
    {
      files: ["**/*.test.tsx", "packages/form/src/test/**"],
      rules: {
        "systomic/interactive-cursor": "off",
        "systomic/interactive-select-none": "off",
        "systomic/required-parts": "off",
      },
    },
    {
      files: ["packages/ui/src/**/*.test.tsx"],
      rules: {
        "shadcn/no-inline-styles": "off",
      },
    },
    {
      files: ["**/*.test.ts", "**/*.test.tsx"],
      rules: { "no-magic-numbers": "off" },
    },
    {
      // WARNING: sorting a route's option keys breaks TanStack's type inference.
      files: ["apps/web/src/routes/**"],
      rules: { "sort-keys": "off" },
    },
    {
      files: ["apps/server/src/**"],
      rules: {
        "courriel/inferred-services": "error",
        "courriel/module-boundaries": "error",
      },
    },
    {
      files: ["apps/server/src/**/*.test.ts"],
      rules: {
        "courriel/prefer-shared-helpers": [
          "error",
          {
            calls: [
              {
                pattern: String.raw`^HttpRouter\.toWebHandler\(`,
                use: "testApp",
              },
            ],
            helpers: ["apps/server/src/test/harness.ts"],
          },
        ],
      },
    },
    {
      files: ["apps/web/src/**/*.test.ts", "apps/web/src/**/*.test.tsx"],
      rules: {
        "courriel/prefer-shared-helpers": [
          "error",
          {
            calls: [
              { pattern: String.raw`^vi\.stubGlobal\("fetch"`, use: "stubApi" },
              {
                pattern: String.raw`^vi\.spyOn\(globalThis, "fetch"`,
                use: "stubApi",
              },
            ],
            helpers: ["apps/web/src/lib/test-utils.tsx"],
          },
        ],
      },
    },
  ],
  rules: {
    ...landminesRules,
    ...systomicRules,
    "courriel/no-low-value-comments": "error",
    "jsdoc/check-tag-names": [
      "error",
      {
        definedTags: ["systomic-allow", "systomic-parts"],
      },
    ],
    "landmines/colocated-tests": "error",
    "landmines/no-comments": ["error", { allow: ["WARNING", "SAFETY"] }],
    "landmines/no-explicit-return-types": "error",
    "landmines/package-exports": "error",
    "landmines/test-file-names": "error",
    "no-magic-numbers": [
      "error",
      {
        ignore: [-1, 0, 1, 2],
        ignoreArrayIndexes: true,
        ignoreDefaultValues: true,
        ignoreEnums: true,
        ignoreNumericLiteralTypes: true,
        ignoreReadonlyClassProperties: true,
        ignoreTypeIndexes: true,
      },
    ],
    "sort-keys": "error",
    "unicorn/throw-new-error": "off",
  },
  settings: {
    ...jsPluginSettings,
    systomic: {
      alias: { "#/": "src/" },
      packages: ["@courriel/ui", "@courriel/form"],
      stylesheets: ["src/styles.css", "src/styles/globals.css"],
    },
  },
});
