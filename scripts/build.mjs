// Writes the store builds to dist/chrome and dist/firefox: HTTPS and the production domain only.
// Usage: node scripts/build.mjs [https://ethercs.com]
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const origin = process.argv[2] ?? "https://ethercs.com";
if (!/^https:\/\/[a-z0-9.-]+$/.test(origin)) throw new Error("The production origin must be https://host");

const FILES = ["background.js", "bridge.js", "rules.json", "alarms", "config", "pages", "services", "storage", "utils"];

for (const browser of ["chrome", "firefox"]) {
    const out = `dist/${browser}`;
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    for (const file of FILES) cpSync(file, `${out}/${file}`, { recursive: true });
    writeFileSync(`${out}/config/env.js`,
        `export const env = {\n    ethercs_api_url: '${origin}/api',\n    site_origins: ['${origin}'],\n};\n`);

    const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
    manifest.host_permissions = ["https://steamcommunity.com/*", "https://api.steampowered.com/*", `${origin}/*`];
    if (browser === "chrome") {
        manifest.externally_connectable = { matches: [`${origin}/*`] };
    } else {
        delete manifest.externally_connectable;
        manifest.background = { scripts: ["background.js"], type: "module" };
        manifest.content_scripts = [{ matches: [`${origin}/*`], js: ["bridge.js"] }];
        manifest.browser_specific_settings = { gecko: { id: "extension@ethercs.com", strict_min_version: "128.0" } };
    }
    writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest, null, 2) + "\n");
    console.log(`Built ${out} for ${origin}`);
}
