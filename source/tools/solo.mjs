/** Assemble a file:// build. Nothing is served, fetched or installed on launch.
 * Only the explicit game content directories are embedded, never local saves. */
import { build } from "vite";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const file = "山河逐鹿.html";
const out = await build({
  mode: "solo",
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    outDir: "qa/solo",
    sourcemap: false,
    reportCompressedSize: false,
  },
});
const chunks = out.output.filter((a) => a.type === "chunk");
const styles = out.output.filter(
  (a) => a.type === "asset" && a.fileName.endsWith(".css"),
);
assert.equal(chunks.length, 1);
assert.equal(styles.length, 1);
assert.equal(chunks[0].imports.length, 0);
assert.equal(chunks[0].dynamicImports.length, 0);
const code = chunks[0].code;
const css = styles[0].source.toString();
assert(!/<\/script/i.test(code));
assert(!/<\/style/i.test(css));
const types = {
  ".png": "image/png",
  ".json": "application/json",
  ".bin": "application/octet-stream",
  ".webp": "image/webp",
};
const resources = [];
for (const dir of ["art", "atlas", "replays"]) {
  const items = (await readdir("public/" + dir)).sort();
  for (const name of items) {
    if (name.startsWith(".")) continue;
    assert(/^[a-zA-Z0-9_.-]+$/.test(name));
    const mime = types[extname(name)];
    assert(mime);
    const path = "/" + dir + "/" + name;
    const data = await readFile("public" + path);
    resources.push(
      '<script id="embedded' +
        path +
        '" type="application/octet-stream" data-mime="' +
        mime +
        '">' +
        data.toString("base64") +
        "</script>",
    );
  }
}
const shell = await readFile("index.html", "utf8");
const entry = '<script type="module" src="/src/main.ts"></script>';
assert(shell.includes(entry));
const content = shell
  .replace("<html ", "<html data-solo ")
  .replace(" | 成都初定", " | 公开试玩版")
  .replace("</head>", () => "<style>" + css + "</style></head>")
  .replace(
    entry,
    () =>
      resources.join("\n") + '\n<script type="module">' + code + "</script>",
  );
await mkdir("qa", { recursive: true });
const pending = "qa/solo-" + process.pid + ".tmp";
await writeFile(pending, content);
await rename(pending, file);
console.log(
  file,
  (Buffer.byteLength(content) / 1048576).toFixed(1),
  "MiB",
  resources.length,
  "embedded resources",
);
