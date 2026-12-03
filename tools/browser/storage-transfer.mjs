/** Actual transfer component/helper, synthetic remote action, fresh browser and blocked network. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

assert.equal(
  process.argv.length,
  2,
  "No application targets or credentials accepted.",
);
const tooling = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(tooling, "../..");
const fixture = path.join(tooling, "storage-transfer");
const output = await mkdtemp(
  path.join(tmpdir(), `biosphere-storage-${randomUUID()}-`),
);
await build({
  configFile: false,
  envDir: false,
  publicDir: false,
  root,
  logLevel: "error",
  esbuild: { jsx: "automatic" },
  define: { "process.env": "{}", "process.env.NODE_ENV": '"production"' },
  resolve: {
    alias: [
      {
        find: "next/navigation",
        replacement: path.join(fixture, "navigation.ts"),
      },
      { find: "next/link", replacement: path.join(fixture, "link.tsx") },
      { find: "@", replacement: path.join(root, "src") },
    ],
  },
  plugins: [
    {
      name: "synthetic-transfer-action",
      enforce: "pre",
      resolveId(source, importer) {
        if (
          source === "./actions" &&
          importer
            ?.replaceAll("\\", "/")
            .endsWith("/features/specimen-lots/storage-transfer.ts")
        )
          return path.join(fixture, "remote-action.ts");
      },
    },
  ],
  build: {
    outDir: output,
    emptyOutDir: false,
    minify: false,
    lib: {
      entry: path.join(fixture, "fixture.tsx"),
      name: "StorageTransferFixture",
      formats: ["iife"],
      fileName: () => "fixture.js",
    },
  },
});
const cssSource = path.join(root, "src/app/globals.css");
const css = await postcss([tailwind()]).process(
  (await readFile(cssSource, "utf8")).replace(
    '@import "tailwindcss";',
    '@import "tailwindcss" source(none);\n@source "../../src";',
  ),
  { from: cssSource },
);
await writeFile(path.join(output, "fixture.css"), css.css);
const { chromium } = createRequire(path.join(tooling, "cli.mjs"))("playwright");
const allowed = new Set([
  "path",
  "systemroot",
  "windir",
  "comspec",
  "pathext",
  "temp",
  "tmp",
  "userprofile",
  "localappdata",
  "appdata",
  "programfiles",
  "programfiles(x86)",
  "programdata",
  "display",
  "wayland_display",
  "xdg_runtime_dir",
]);
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) =>
    allowed.has(name.toLowerCase()),
  ),
);
const browser = await chromium.launch({
  headless: true,
  channel: process.platform === "win32" ? "msedge" : undefined,
  env,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });
  const requests = [],
    errors = [];
  await context.route("**/*", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  async function load(mode) {
    await page.goto("about:blank");
    await page.setContent(
      '<!doctype html><html lang="en"><body><div id="root"></div></body></html>',
    );
    await page.evaluate((value) => {
      window.storageTransferTest = { mode: value, calls: 0, refreshes: 0 };
    }, mode);
    await page.addStyleTag({ path: path.join(output, "fixture.css") });
    await page.addScriptTag({ path: path.join(output, "fixture.js") });
    await page
      .getByRole("button", { name: "Transfer lot", exact: true })
      .click();
    return page.locator("dialog[open]");
  }
  let dialog = await load("success");
  const target = dialog.getByRole("combobox", { name: "To storage unit", exact: true });
  assert.match(await target.getAttribute("class"), /bg-red-50/);
  assert.equal(await target.getAttribute("required"), "");
  const emptyBackground = await target.evaluate((element) => getComputedStyle(element).backgroundColor);
  const options = await target.locator("option").allTextContents();
  assert(options.some((text) => text.includes("Room A / Destination drawer")));
  assert(
    !options.some((text) =>
      /Archived drawer|Grouping unit|Source drawer/.test(text),
    ),
  );
  await target.selectOption("00000000-0000-4000-8000-000000000003");
  assert.notEqual(await target.evaluate((element) => getComputedStyle(element).backgroundColor), emptyBackground);
  const quantity = dialog.getByRole("spinbutton", { name: "Quantity to transfer", exact: true });
  await quantity.fill("");
  assert.match(await quantity.getAttribute("class"), /bg-red-50/);
  await quantity.fill("13");
  assert(
    await dialog
      .getByRole("button", { name: "Confirm transfer", exact: true })
      .isDisabled(),
  );
  await quantity.fill("4");
  assert.match(await dialog.innerText(), /4 will move; 8 will remain/);
  await dialog
    .getByRole("textbox", { name: /Reason/ })
    .fill("Synthetic relocation");
  await dialog.press("Escape");
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  assert.equal(await page.evaluate(() => window.storageTransferTest.calls), 0);
  assert(await page.getByRole("button", { name: "Transfer lot", exact: true }).evaluate((element) => element === document.activeElement));
  await page.getByRole("button", { name: "Transfer lot", exact: true }).click();
  dialog = page.locator("dialog[open]");
  assert.equal(await dialog.getByRole("combobox", { name: "To storage unit", exact: true }).inputValue(), "00000000-0000-4000-8000-000000000003");
  assert.equal(await dialog.getByRole("spinbutton", { name: "Quantity to transfer", exact: true }).inputValue(), "4");
  assert.equal(
    await dialog.getByRole("textbox", { name: /Reason/ }).inputValue(),
    "Synthetic relocation",
  );
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Transfer lot", exact: true }).click();
  assert.equal(await dialog.getByRole("textbox", { name: /Reason/ }).inputValue(), "Synthetic relocation");
  for (let index = 0; index < 18; index++) {
    await page.keyboard.press(index < 9 ? "Tab" : "Shift+Tab");
    assert(
      await dialog.evaluate((element) =>
        element.contains(document.activeElement),
      ),
    );
  }
  await dialog
    .getByRole("button", { name: "Confirm transfer", exact: true })
    .click();
  assert(
    await dialog
      .getByRole("button", { name: "Close transfer", exact: true })
      .isDisabled(),
  );
  await dialog.getByText("Transfer completed", { exact: true }).waitFor();
  assert.match(await dialog.innerText(), /Combined with an existing lot/);
  assert.equal(await page.evaluate(() => window.storageTransferTest.calls), 1);
  await dialog.getByRole("button", { name: "Done", exact: true }).click();
  assert.equal(
    await page.evaluate(() => window.storageTransferTest.refreshes),
    1,
  );
  dialog = await load("interrupted");
  await dialog
    .getByRole("combobox", { name: "To storage unit", exact: true })
    .selectOption("00000000-0000-4000-8000-000000000003");
  await dialog
    .getByRole("textbox", { name: /Reason/ })
    .fill("Preserve this entry");
  await dialog
    .getByRole("button", { name: "Confirm transfer", exact: true })
    .click();
  await dialog.getByRole("alert").waitFor();
  assert.equal(
    await dialog.getByRole("textbox", { name: /Reason/ }).inputValue(),
    "Preserve this entry",
  );
  assert.equal(
    await dialog
      .getByRole("button", { name: "Confirm transfer", exact: true })
      .count(),
    0,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await dialog.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  );
  await dialog
    .getByRole("button", { name: "Close and refresh", exact: true })
    .click();
  assert.equal(
    await page.evaluate(() => window.storageTransferTest.refreshes),
    1,
  );
  dialog = await load("rejected");
  await dialog
    .getByRole("combobox", { name: "To storage unit", exact: true })
    .selectOption("00000000-0000-4000-8000-000000000003");
  await dialog
    .getByRole("button", { name: "Confirm transfer", exact: true })
    .click();
  await dialog.getByRole("alert").waitFor();
  assert(
    await dialog
      .getByRole("button", { name: "Confirm transfer", exact: true })
      .isEnabled(),
  );
  dialog = await load("none");
  assert.match(
    await dialog.innerText(),
    /No other active unit accepts specimen lots/,
  );
  assert(
    await dialog
      .getByRole("button", { name: "Confirm transfer", exact: true })
      .isDisabled(),
  );
  assert.deepEqual(requests, []);
  assert.deepEqual(errors, []);
  console.log(
    "STORAGE_TRANSFER_OK: synthetic-only desktop/mobile dialog, eligibility, validation, retention, keyboard, receipt, errors and refresh.",
  );
} finally {
  await browser.close();
}
