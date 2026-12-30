import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const errors = [];
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]);
const seen = new Set();
const duplicates = new Set();
for (const id of ids) {
  if (seen.has(id)) duplicates.add(id);
  seen.add(id);
}
if (duplicates.size) errors.push("Duplicate HTML IDs: " + [...duplicates].join(", "));

const handlers = [...html.matchAll(/\bon(?:click|change|submit|input)=["']\s*([A-Za-z_$][\w$]*)\s*\(/g)].map((m) => m[1]);
const missing = [...new Set(handlers)].filter((name) =>
  !html.includes("function " + name + "(") &&
  !html.includes("const " + name + " =") &&
  !html.includes("let " + name + " =") &&
  !html.includes("var " + name + " =")
);
if (missing.length) errors.push("Inline handlers without a matching declaration: " + missing.join(", "));

const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((m) => m[1].trim())
  .filter(Boolean);
for (let i = 0; i < scripts.length; i++) {
  try {
    new vm.Script(scripts[i], { filename: "index.html:inline-script-" + (i + 1) });
  } catch (error) {
    errors.push("Inline script " + (i + 1) + " syntax error: " + error.message);
  }
}

console.log("Checked index.html: " + ids.length + " IDs, " + handlers.length + " inline handlers, " + scripts.length + " inline scripts.");
if (errors.length) {
  for (const error of errors) console.error("ERROR: " + error);
  process.exitCode = 1;
} else {
  console.log("Static portal checks passed.");
}
