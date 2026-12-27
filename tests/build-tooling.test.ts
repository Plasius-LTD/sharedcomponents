import { createRequire } from "node:module";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const { copyCssAssets, buildStyles, routeStyles } = require("../scripts/copy-css-assets.cjs") as {
  copyCssAssets(output: string, root?: string): void;
  buildStyles(output: string, root: string): Promise<void>;
  routeStyles(js: string, file: string): string;
};
const { main: verifyPackage } = require("../scripts/verify-public-package.cjs") as {
  main(root?: string): void;
};
const { writeCjsMetadata } = require("../scripts/write-cjs-package-json.cjs");
const imports = require("../package.json").imports;
const roots: string[] = [];
const stylesheets: string[] = [
  "components/action-menu/ActionMenu.module.css",
  "components/collection-viewport/CollectionViewport.module.css",
  "components/confirmation-dialog/ConfirmationDialog.module.css",
  "components/constrained-rich-text-editor/ConstrainedRichTextEditor.module.css",
  "components/context-menu/contextMenu.module.css",
  "components/footer/Footer.module.css",
  "components/header/Header.module.css",
  "components/review-sheet/ReviewSheet.module.css",
  "components/persistent-workspace/PersistentWorkspace.module.css",
  "components/star-rating/StarRating.module.css",
  "components/status-panel/StatusPanel.module.css",
  "components/user-profile/UserProfile.module.css"
];
const css = ".sharedcomponents { color: rebeccapurple; }\n";
function fixture() {
  const root = mkdtempSync(join(tmpdir(), "sharedcomponents tooling $fixture-"));
  roots.push(root);
  for (const dir of stylesheets.flatMap((file) => ["src", "dist", "dist-cjs"].map((dir) => join(dir, file, "..")))) mkdirSync(join(root, dir), { recursive: true });
  for (const file of stylesheets) writeFileSync(join(root, "src", file), css);
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "sharedcomponents-tooling-fixture", version: "1.0.0", imports, files: ["dist", "dist-cjs", "frontend"] }));
  writeFileSync(join(root, "dist-cjs/package.json"), '{"type":"commonjs"}');
  return root;
}
function ready() {
  const root = fixture();
  copyCssAssets("dist", root);
  copyCssAssets("dist-cjs", root);
  writeCjsMetadata(root);
  for (const output of ["dist", "dist-cjs"]) {
    for (const file of stylesheets) {
      const specifier = file.replace("components/", "#styles/");
      const js = file.replace(/\.module\.css$/, ".js");
      writeFileSync(join(root, output, js), output === "dist"
        ? `import styles from "${specifier}";` : `const styles = require("${specifier}");`);
      writeFileSync(join(root, output, file + ".node.cjs"), 'module.exports = Object.freeze({"sharedcomponents":"sharedcomponents"});');
    }
  }
  return root;
}
beforeEach(() => { vi.spyOn(console, "log").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => {
  vi.restoreAllMocks();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe("portable CSS copy", () => {
  it("preserves nested module CSS bytes, ignores other files, and supports repeat builds", () => {
    const root = fixture();
    mkdirSync(join(root, "src/nested/deeper"), { recursive: true });
    writeFileSync(join(root, "src/nested/deeper/extra.module.css"), css);
    writeFileSync(join(root, "src/ignored.ts"), "export {};\n");
    for (const output of ["dist", "dist-cjs"]) {
      copyCssAssets(output, root);
      copyCssAssets(output, root);
      expect(readFileSync(join(root, output, "components/action-menu/ActionMenu.module.css"), "utf8")).toBe(css);
      expect(readFileSync(join(root, output, "nested/deeper/extra.module.css"), "utf8")).toBe(css);
      expect(() => readFileSync(join(root, output, "ignored.ts"))).toThrow();
    }
  });
  it("rejects missing source, non-file source, and unsupported output paths", () => {
    const root = fixture();
    expect(() => copyCssAssets("../outside", root)).toThrow("CSS output");
    rmSync(join(root, "src/components/action-menu/ActionMenu.module.css"));
    expect(() => copyCssAssets("dist", root)).toThrow();
    mkdirSync(join(root, "src/components/action-menu/ActionMenu.module.css"));
    expect(() => copyCssAssets("dist", root)).toThrow("regular file");
  });
  it("does not follow source symlinks", () => {
    const root = fixture();
    symlinkSync(join(root, "src/components/action-menu/ActionMenu.module.css"), join(root, "src/linked.module.css"));
    expect(() => copyCssAssets("dist", root)).toThrow("symbolic links");
  });
});

describe("native stylesheet generation", () => {
  it("rewrites only the dependency and supports incremental output", () => {
    const file = stylesheets[0];
    const before = 'const text = "./ActionMenu.module.css";\n';
    const js = before + 'import styles from "./ActionMenu.module.css";';
    const expected = before + 'import styles from "#styles/action-menu/ActionMenu.module.css";';
    expect(routeStyles(js, file)).toBe(expected);
    expect(routeStyles(expected, file)).toBe(expected);
    expect(() => routeStyles(before, file)).toThrow("Expected one");
    expect(() => routeStyles(js + js, file)).toThrow("Expected one");
  });
  it("regenerates selector names after a CSS-only change", async () => {
    const root = ready();
    const file = stylesheets[0];
    writeFileSync(join(root, "src", file), ".newName { opacity: 0.5 }");
    await buildStyles("dist", root);
    const map = join(root, "dist", file + ".node.cjs");
    expect(readFileSync(map, "utf8")).toContain('"newName":"newName"');
    writeFileSync(join(root, "src", file), "body { color: red }");
    await expect(buildStyles("dist", root)).rejects.toThrow("No local CSS classes");
  });
});

describe("public package validation", () => {
  it("accepts both packaged CSS modules with valid CommonJS metadata", () => {
    expect(() => verifyPackage(ready())).not.toThrow();
  });
  it.each(["dist", "dist-cjs"])("rejects a missing packed %s stylesheet", (output) => {
    const root = ready();
    rmSync(join(root, output, "components/action-menu/ActionMenu.module.css"));
    expect(() => verifyPackage(root)).toThrow(`${output}/components/action-menu/ActionMenu.module.css`);
  });
  it.each(["dist", "dist-cjs"])("rejects a missing %s native selector map", (output) => {
    const root = ready();
    const file = "components/action-menu/ActionMenu.module.css.node.cjs";
    rmSync(join(root, output, file), { force: true });
    expect(() => verifyPackage(root)).toThrow(file);
  });
  it("rejects missing private conditions or an unredirected CJS import", () => {
    const root = ready();
    writeFileSync(join(root, "dist-cjs/package.json"), '{"type":"commonjs"}');
    expect(() => verifyPackage(root)).toThrow("Invalid stylesheet conditions");
    writeCjsMetadata(root);
    writeFileSync(join(root, "dist-cjs/components/action-menu/ActionMenu.js"), 'require("./ActionMenu.module.css");');
    expect(() => verifyPackage(root)).toThrow("Unrouted stylesheet");
  });
  it("rejects CSS omitted by package files and missing packaged CommonJS metadata", () => {
    const root = ready();
    writeFileSync(join(root, "package.json"), JSON.stringify({ name: "sharedcomponents-tooling-fixture", version: "1.0.0", files: ["dist"] }));
    expect(() => verifyPackage(root)).toThrow("dist-cjs/package.json");
  });
  it.each(["missing", "invalid-json", "module"])("preserves %s CommonJS metadata rejection", (kind) => {
    const root = ready();
    if (kind === "missing") rmSync(join(root, "dist-cjs/package.json"));
    else writeFileSync(join(root, "dist-cjs/package.json"), kind === "invalid-json" ? "{" : '{"type":"module"}');
    expect(() => verifyPackage(root)).toThrow(/CommonJS runtime metadata/);
  });
  it("preserves private package path rejection", () => {
    const root = ready();
    mkdirSync(join(root, "frontend"));
    writeFileSync(join(root, "frontend/index.js"), "export {};\n");
    expect(() => verifyPackage(root)).toThrow("Forbidden publish paths");
  });
  it("preserves private code-reference rejection and skips generated files", () => {
    const root = ready();
    mkdirSync(join(root, "tests/nested"), { recursive: true });
    mkdirSync(join(root, "tests/dist"));
    const marker = ["pg", "p"].join("");
    writeFileSync(join(root, "tests/dist/generated.js"), marker);
    writeFileSync(join(root, "tests/nested/allowed.txt"), marker);
    symlinkSync(join(root, "src/components/action-menu/ActionMenu.module.css"), join(root, "tests/link.js"));
    expect(() => verifyPackage(root)).not.toThrow();
    writeFileSync(join(root, "tests/nested/example.js"), `// ${marker}\n`);
    expect(() => verifyPackage(root)).toThrow("Forbidden private/product code references");
  });
});
