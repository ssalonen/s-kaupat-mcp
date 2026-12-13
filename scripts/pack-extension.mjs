// Builds the one-click Claude Desktop extension: s-kaupat-<version>.mcpb in the repo root.
// Usage: npm run pack:extension
import { execFileSync, execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mcpb = join(root, "scripts", "extension-tools", "node_modules", "@anthropic-ai", "mcpb", "dist", "cli", "cli.js");
if (!existsSync(mcpb)) throw new Error("Run npm ci --prefix scripts/extension-tools --ignore-scripts before packaging the extension.");
const stage = join(root, "build", "extension");
const run = (cmd, cwd = root, env = process.env) => execSync(cmd, { cwd, stdio: "inherit", env });
// Under `npm run`, the outer npm passes its settings down as npm_config_* variables. npm 11 then refused the
// inner install (EALLOWSCRIPTS, seen 2026-10-08 with npm 11.19); the inner install needs none of them.
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.toLowerCase().startsWith("npm_config_")));

const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
if (manifest.version !== pkg.version) {
  throw new Error(`manifest.json version ${manifest.version} does not match package.json ${pkg.version}`);
}

run("npm run build");
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
for (const file of ["manifest.json", "package.json", "package-lock.json", "README.md", "LICENSE"]) {
  cpSync(join(root, file), join(stage, file), { recursive: true });
}
cpSync(join(root, "dist"), join(stage, "dist"), {
  recursive: true,
  filter: (src) => !src.includes(`${join("dist", "test")}`) && !src.endsWith(".map"),
});
// Runtime dependencies only; the extension ships its own node_modules.
run("npm ci --omit=dev --ignore-scripts --no-audit --no-fund", stage, cleanEnv);

const output = join(root, `s-kaupat-${pkg.version}.mcpb`);
execFileSync(process.execPath, [mcpb, "validate", join(stage, "manifest.json")], { stdio: "inherit" });
execFileSync(process.execPath, [mcpb, "pack", stage, output], { stdio: "inherit" });
console.log(`\nBuilt ${output}. Double-click it (or drag it into Claude Desktop → Settings → Extensions) to install.`);
