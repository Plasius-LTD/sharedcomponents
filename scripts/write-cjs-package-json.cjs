#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const { styleConditions } = require("./copy-css-assets.cjs");

function writeCjsMetadata(root = process.cwd()) {
  const file = path.join(root, "dist-cjs", "package.json");
  const metadata = {
    type: "commonjs",
    imports: { "#styles/*.module.css": styleConditions("./components/") },
  };
  fs.writeFileSync(file, JSON.stringify(metadata, null, 2) + "\n");
}

module.exports = { writeCjsMetadata };
if (require.main === module) writeCjsMetadata();
