// Lists every file of the site with its fingerprint in version.json. GitHub runs this on each push
// (see .github/workflows/deploy.yml), and service-worker.js uses the list to update safely.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";

const FOLDERS = ["assets", "css", "dialogs", "js", "vendor", "views"];
const PAGES = ["index.html", "privacy.html", "gizlilik.html", "manifest.webmanifest"];

const inFolders = await Promise.all(
  FOLDERS.map(async (folder) => {
    const entries = await readdir(folder, { recursive: true, withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).map((entry) => `${entry.parentPath}/${entry.name}`);
  }),
);

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const files = {};
for (const path of [...PAGES, ...inFolders.flat()].sort()) files[path] = sha256(await readFile(path));

const version = sha256(JSON.stringify(files)).slice(0, 12);
await writeFile("version.json", JSON.stringify({ version, files }, null, 2));
console.log(`Version ${version}, ${Object.keys(files).length} files`);
