#!/usr/bin/env node
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { cssAssets, requiredCssAssets, styleConditions, routeStyles } = require("./copy-css-assets.cjs");

function main(root = process.cwd()) {
  const cacheDir = path.resolve(root, ".npm-cache", "packcheck");
  const output = execFileSync(
    "npm",
    ["pack", "--dry-run", "--json", "--ignore-scripts", "--cache", cacheDir],
    {
      encoding: "utf8",
      cwd: root,
      timeout: 30_000,
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  const parsed = parseNpmPackJson(output);
  const files = Array.isArray(parsed) && parsed[0]?.files ? parsed[0].files : [];
  const paths = files.map((entry) => entry.path);

  verifyCjsMetadata(root);
  ensureTarballIncludes(paths, "dist-cjs/package.json");
  for (const file of cssAssets(root)) {
    for (const output of ["dist", "dist-cjs"]) {
      ensureTarballIncludes(paths, `${output}/${file.split(path.sep).join("/")}`);
    }
  }

  for (const output of ["dist", "dist-cjs"]) {
    const cjs = output === "dist-cjs";
    const manifest = path.join(root, cjs ? "dist-cjs/package.json" : "package.json");
    const conditions = JSON.parse(fs.readFileSync(manifest, "utf8")).imports?.["#styles/*.module.css"];
    const expected = styleConditions(cjs ? "./components/" : "./dist/components/");
    // The first matching condition wins, so order is part of the contract.
    if (JSON.stringify(conditions) !== JSON.stringify(expected)) {
      throw new Error(`Invalid stylesheet conditions for ${output}`);
    }
    for (const file of requiredCssAssets) {
      const css = `${output}/${file}`;
      const js = css.replace(/\.module\.css$/, ".js");
      ensureTarballIncludes(paths, css + ".node.cjs");
      ensureTarballIncludes(paths, js);
      const code = fs.readFileSync(path.join(root, js), "utf8");
      if (routeStyles(code, file) !== code) throw new Error(`Unrouted stylesheet in ${js}`);
    }
  }

  const forbiddenTarballPathPatterns = [
    {
      label: "private monorepo path",
      regex: /(?:^|\/)plasius-ltd-site(?:\/|$)/i,
    },
    {
      label: "private app runtime path",
      regex: /(?:^|\/)(frontend|backend|dashboard|infra)(?:\/|$)/i,
    },
    {
      label: "local settings artifact",
      regex: /(?:^|\/)local\.settings(?:\.[^/]+)?\.json$/i,
    },
    {
      label: "azure host artifact",
      regex: /(?:^|\/)host\.json$/i,
    },
    {
      label: "generated tsp artifact",
      regex: /(?:^|\/)tsp-output(?:\/|$)/i,
    },
  ];

  const forbiddenPaths = paths.filter((filePath) =>
    forbiddenTarballPathPatterns.some(({ regex }) => regex.test(filePath))
  );

  if (forbiddenPaths.length > 0) {
    console.error("Public package check failed. Forbidden publish paths found:");
    for (const filePath of forbiddenPaths) {
      console.error(`- ${filePath}`);
    }
    throw new Error("Forbidden publish paths found.");
  }

  const forbiddenCodeReferencePatterns = [
    {
      label: "private monorepo reference",
      regex: /\bplasius-ltd-site\b/i,
    },
    {
      label: "Plasius Ltd private reference",
      regex: /\bplasius(?:\s+|-)ltd\b/i,
    },
    {
      label: "proprietary PGP artifact reference",
      regex: /\bpgp[-_a-z0-9]*\b/i,
    },
    {
      label: "proprietary Lunari artifact reference",
      regex: /\blunari\b/i,
    },
    {
      label: "proprietary Pixelverse artifact reference",
      regex: /\bpixelverse\b/i,
    },
  ];

  const codeRoots = ["src", "tests", "demo"];
  const codeExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json"]);
  const violations = scanCodeReferences(
    codeRoots,
    codeExtensions,
    forbiddenCodeReferencePatterns,
    root
  );

  if (violations.length > 0) {
    console.error(
      "Public package check failed. Forbidden private/product code references found:"
    );
    for (const violation of violations) {
      console.error(`- ${violation.file}:${violation.line} (${violation.label})`);
    }
    throw new Error("Forbidden private/product code references found.");
  }

  console.log("Public package check passed.");
}


function verifyCjsMetadata(root) {
  const distCjsPackageJsonPath = path.resolve(root, "dist-cjs/package.json");
  if (!fs.existsSync(distCjsPackageJsonPath)) {
    console.error(
      "Public package check failed. Missing dist-cjs/package.json for CommonJS runtime metadata."
    );
    throw new Error("Missing CommonJS runtime metadata.");
  }

  const rawDistCjsPackageJson = fs.readFileSync(distCjsPackageJsonPath, "utf8");
  let parsedDistCjsPackageJson;
  try {
    parsedDistCjsPackageJson = JSON.parse(rawDistCjsPackageJson);
  } catch {
    console.error("Public package check failed. dist-cjs/package.json is not valid JSON.");
    throw new Error("Invalid CommonJS runtime metadata JSON.");
  }

  if (parsedDistCjsPackageJson.type !== "commonjs") {
    console.error(
      "Public package check failed. dist-cjs/package.json must set {\"type\":\"commonjs\"}."
    );
    throw new Error("Invalid CommonJS runtime metadata type.");
  }
}

function ensureTarballIncludes(paths, requiredPath) {
  if (!paths.includes(requiredPath)) {
    console.error(`Public package check failed. npm pack output is missing ${requiredPath}.`);
    throw new Error(`npm pack output is missing ${requiredPath}.`);
  }
}
function parseNpmPackJson(rawOutput) {
  const start = rawOutput.indexOf("[");
  const end = rawOutput.lastIndexOf("]");

  if (start < 0 || end < start) {
    throw new Error("Could not find npm pack JSON payload in command output.");
  }

  const jsonSlice = rawOutput.slice(start, end + 1);
  return JSON.parse(jsonSlice);
}

function scanCodeReferences(roots, extensions, patterns, packageRoot) {
  const allFiles = [];
  for (const root of roots) {
    allFiles.push(...collectFiles(path.resolve(packageRoot, root), extensions));
  }

  const violations = [];
  for (const file of allFiles) {
    const contents = fs.readFileSync(file, "utf8");

    for (const pattern of patterns) {
      const matchIndex = contents.search(pattern.regex);
      if (matchIndex < 0) {
        continue;
      }

      const beforeMatch = contents.slice(0, matchIndex);
      const line = beforeMatch.split(/\r?\n/u).length;
      violations.push({
        file: path.relative(packageRoot, file),
        line,
        label: pattern.label,
      });
      break;
    }
  }

  return violations;
}

function collectFiles(root, extensions) {
  if (!fs.existsSync(root)) {
    return [];
  }

  const entries = fs.readdirSync(root, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(root, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist" || entry.name === "dist-cjs") {
        continue;
      }
      files.push(...collectFiles(fullPath, extensions));
      continue;
    }

    if (!entry.isFile()) {
      continue;
    }

    if (extensions.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }

  return files;
}

module.exports = { main };
if (require.main === module) main();
