#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");

const requiredCssAssets = [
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

function cssAssets(root = process.cwd()) {
  const source = path.join(root, "src");
  for (const file of requiredCssAssets) {
    if (!fs.lstatSync(path.join(source, file)).isFile()) {
      throw new Error(`Required source ${file} must be a regular file.`);
    }
  }
  const files = [];
  function collect(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const file = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) {
        throw new Error("CSS source tree must not contain symbolic links.");
      }
      if (entry.isDirectory()) collect(file);
      else if (entry.isFile() && entry.name.endsWith(".module.css")) files.push(file);
    }
  }
  collect(source);
  return files.map((file) => path.relative(source, file));
}

function copyCssAssets(output, root = process.cwd()) {
  if (output !== "dist" && output !== "dist-cjs") {
    throw new Error("CSS output must be dist or dist-cjs.");
  }
  for (const file of cssAssets(root)) {
    const destination = path.join(root, output, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(root, "src", file), destination);
  }
}

function styleConditions(prefix) {
  const css = prefix + "*.module.css";
  return { browser: css, module: css, node: css + ".node.cjs", default: css };
}

// Keep the source, browser CSS and declarations intact. Only redirect the
// compiler's actual stylesheet specifier, including on incremental builds.
function routeStyles(js, file) {
  const ts = require("typescript");
  const original = "./" + path.posix.basename(file);
  const target = "#styles/" + file.slice("components/".length);
  const imports = ts.preProcessFile(js, true, true).importedFiles.filter(
    ({ fileName }) => fileName === original || fileName === target
  );
  if (imports.length !== 1) throw new Error(`Expected one stylesheet import for ${file}`);
  const { pos, fileName } = imports[0];
  if (js.slice(pos + 1, pos + 1 + fileName.length) !== fileName) {
    throw new Error(`Unexpected stylesheet specifier for ${file}`);
  }
  return js.slice(0, pos + 1) + target + js.slice(pos + 1 + fileName.length);
}

async function buildStyles(output, root = process.cwd()) {
  copyCssAssets(output, root);
  const { preprocessCSS, resolveConfig } = await import("vite");
  const config = await resolveConfig({ configFile: false }, "build");
  for (const file of requiredCssAssets) {
    const css = path.join(root, output, file);
    const entry = css.replace(/\.module\.css$/, ".js");
    const js = fs.readFileSync(entry, "utf8");
    const routed = routeStyles(js, file);
    const { modules } = await preprocessCSS(fs.readFileSync(css, "utf8"), css, config);
    const names = Object.keys(modules ?? {}).sort();
    if (!names.length) throw new Error(`No local CSS classes for ${file}`);
    const map = Object.fromEntries(names.map(name => [name, name]));
    fs.writeFileSync(css + ".node.cjs", `module.exports = Object.freeze(${JSON.stringify(map)});\n`);
    if (js !== routed) fs.writeFileSync(entry, routed);
  }
}

module.exports = { copyCssAssets, cssAssets, requiredCssAssets, styleConditions, routeStyles, buildStyles };
if (require.main === module) buildStyles(process.argv[2]);
