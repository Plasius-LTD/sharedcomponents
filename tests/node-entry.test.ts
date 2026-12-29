// @vitest-environment node
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { preprocessCSS, resolveConfig } from "vite";

const require = createRequire(import.meta.url);
const { cssAssets } = require("../scripts/copy-css-assets.cjs") as { cssAssets(): string[] };

it.each(["module", "commonjs"])("loads and renders the public root in plain Node %s", (mode) => {
  const load = mode === "module" ? "await import" : "require";
  const html = execFileSync(process.execPath, ["--input-type=" + mode], {
    encoding: "utf8",
    input: `
      const { StatusPanel } = ${load}("@plasius/sharedcomponents");
      const { createElement } = ${load}("react");
      const { renderToStaticMarkup } = ${load}("react-dom/server");
      console.log(renderToStaticMarkup(createElement(StatusPanel, {title: "Ready", description: "All checks passed.", tone: "danger"})));
    `,
  });
  expect(html).toContain('class="panel danger"');
  expect(html).toContain("Ready");
});

it("exposes all local CSS Module keys as native class names in both builds", async () => {
  const config = await resolveConfig({ configFile: false }, "build");
  for (const file of cssAssets()) {
    const path = resolve("src", file);
    const { modules } = await preprocessCSS(readFileSync(path, "utf8"), path, config);
    const keys = Object.keys(modules!);
    expect(keys.length).toBeGreaterThan(0);
    for (const output of ["dist", "dist-cjs"]) {
      const map = require(resolve(output, file + ".node.cjs"));
      expect(map).toEqual(Object.fromEntries(keys.map(key => [key, key])));
      expect(Object.isFrozen(map)).toBe(true);
    }
  }
});
