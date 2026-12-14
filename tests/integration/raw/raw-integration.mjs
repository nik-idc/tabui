import assert from "node:assert/strict";
import { cp, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";
import { preview } from "vite";
import { createConsumerProject } from "../consumer-project.mjs";
import { checkSoundSources } from "./sound-source-checks.mjs";

const directory = path.dirname(fileURLToPath(import.meta.url));
const project = await createConsumerProject(
  path.join(directory, "fixture"),
  "raw"
);
const consumer = project.directory;
const rootDir = path.resolve(directory, "../../..");

/** Checks the unchanged public showcase against the installed package at a Pages-like base. */
async function checkShowcase(page, origin) {
  await page.goto(`${origin}/tabui/showcase/`, { timeout: 15_000 });
  const root = page.locator("#tabui-editor");
  await expect(
    page.getByRole("heading", { name: "TabUI Demo", exact: true })
  ).toBeVisible();
  await expect(root.locator(".tu-root-svg")).toBeVisible();
  await expect(page.locator("#fixture-select")).toHaveValue("feature_showcase");
  await expect(page.locator("#theme-select")).toHaveValue("auto");
  // Auto follows the system setting, which is light in this browser.
  await expect(root).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await page.locator("#theme-select").selectOption("obsidian");
  await expect(root).toHaveCSS("background-color", "rgb(26, 26, 26)");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(26, 26, 26)"
  );
  const iconColor = () =>
    root
      .locator(".tu-icon")
      .first()
      .evaluate((v) => getComputedStyle(v).color);
  const darkIconColor = await iconColor();
  await page.locator("#theme-select").selectOption("paper");
  await expect(root).toHaveCSS("background-color", "rgb(244, 239, 230)");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(244, 239, 230)"
  );
  assert.notEqual(
    await iconColor(),
    darkIconColor,
    "Icons must follow the theme text color"
  );

  const downloadEvent = page.waitForEvent("download");
  await page.locator("#serialize-score").click();
  const download = await downloadEvent;
  assert.equal(download.suggestedFilename(), "sample-song.tabui.json");
  const filename = await download.path();
  assert(filename !== null);
  const contents = await readFile(filename, "utf8");
  const document = JSON.parse(contents);
  assert.equal(document.name, "Sample song");
  assert(
    document.tracks.length > 1,
    "Showcase must retain its multiple tracks"
  );

  await page.locator("#fixture-select").selectOption("empty");
  await expect(page.locator("#fixture-select")).toHaveValue("empty");
  await expect(root.locator(".tu-root-svg")).toBeVisible();
  await page.locator("#score-file").setInputFiles({
    name: "showcase.tabui.json",
    mimeType: "application/json",
    buffer: Buffer.from(contents),
  });
  await expect(page.locator("#score-persistence-status")).toHaveText(
    "Mounted score from showcase.tabui.json."
  );
  await expect(root.locator(".tu-root-svg")).toHaveCount(1);

  const xmlDownloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const xmlDownload = await xmlDownloadEvent;
  assert.equal(xmlDownload.suggestedFilename(), "sample-song.musicxml");
  const xmlFilename = await xmlDownload.path();
  assert(xmlFilename !== null);
  const xml = await readFile(xmlFilename, "utf8");
  assert.match(xml, /<score-partwise version="4.0">/);
  await page.locator("#fixture-select").selectOption("empty");
  await page.locator("#exchange-file").setInputFiles({
    name: "showcase.musicxml",
    mimeType: "application/vnd.recordare.musicxml+xml",
    buffer: Buffer.from(xml),
  });
  await expect(page.locator("#score-persistence-status")).toHaveText(
    "Imported showcase.musicxml."
  );
  await expect(page.locator("#fixture-select")).toHaveValue("empty");
  await expect(root.locator(".tu-root-svg")).toHaveCount(1);
  await expect(root.getByRole("textbox", { name: "Score name" })).toHaveValue(
    "Sample song"
  );

  await page.getByRole("radio", { name: "Single line" }).check();
  await expect(root.locator(".tu-root-svg")).toHaveCount(1);
  await expect(page).toHaveURL(/layoutMode=single-line/);
  await page.locator("#reset-demo-settings").click();
  await expect(page.locator("#fixture-select")).toHaveValue("feature_showcase");
  await expect(page.locator("#theme-select")).toHaveValue("auto");

  // Samples remain demo-owned files, outside the npm package. Check all six real
  // WAVs at the same base URL used by the unchanged playback configuration.
  const samples = [
    "Alesis-Fusion-Clean-Guitar-C3.wav",
    "Roland-SC-88-Overdriven-Guitar-C3.wav",
    "Roland-SC-88-Distorted-Guitar-C3.wav",
    "Alesis-S4-Plus-FatSynSlap-C2.wav",
    "Alesis-Fusion-Nylon-String-Guitar-C4.wav",
    "Alesis-Fusion-Steel-String-Guitar-C4.wav",
  ];
  for (const sample of samples) {
    const response = await page.request.get(
      `${origin}/tabui/showcase/samples/${sample}`
    );
    assert.equal(response.status(), 200);
    const bytes = await response.body();
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
    assert.equal(bytes.toString("ascii", 8, 12), "WAVE");
  }
  console.log(
    "  showcase: themes, fixture selection, save/load, MusicXML, layout, reset, sample files passed"
  );
  await checkSoundSources(page, origin);
}

/** Decodes the real default icons and the icon imported through the asset export. */
async function checkIcons(page) {
  const result = await page.locator("#tabui-editor").evaluate(async (root) => {
    const htmlIcons = [...root.querySelectorAll(".tu-icon")];
    const svgIcons = [...root.querySelectorAll("svg image")];
    // Icons are masks: the URL is in a custom property, and ::before paints it.
    const iconUrl = (icon) =>
      icon.style
        .getPropertyValue("--tu-icon-image")
        .match(/^url\("(.*)"\)$/)?.[1]
        ?.replaceAll("%22", '"') ?? null;
    const urls = [
      ...htmlIcons.map(iconUrl),
      ...svgIcons.map(
        (v) =>
          v.getAttribute("href") ??
          v.getAttributeNS("http://www.w3.org/1999/xlink", "href")
      ),
    ];
    if (urls.some((v) => v === null || !v.startsWith("data:image/svg+xml"))) {
      throw new Error("Default editor icons must use bundled SVG data URLs");
    }
    const exportedIcon = document.body.dataset.playIconUrl;
    if (!exportedIcon) {
      throw new Error("Missing public asset import");
    }
    for (const url of new Set([...urls, exportedIcon])) {
      await new Promise((resolve, reject) => {
        const image = new Image();
        const timer = setTimeout(
          () => reject(new Error("Icon decode timed out")),
          5000
        );
        image.onload = () => {
          clearTimeout(timer);
          if (image.naturalWidth > 0 && image.naturalHeight > 0) {
            resolve();
          } else {
            reject(new Error("Icon has no image dimensions"));
          }
        };
        image.onerror = () => {
          clearTimeout(timer);
          reject(new Error(`Icon failed to load: ${url.slice(0, 100)}`));
        };
        image.src = url;
      });
    }
    return {
      htmlIcons: htmlIcons.length,
      svgIcons: svgIcons.length,
      iconColor: getComputedStyle(htmlIcons[0]).color,
      exportedIcon: new URL(exportedIcon, location.href).href,
      maskedHtmlIcons: htmlIcons.every((v) => {
        const glyph = getComputedStyle(v, "::before");
        const mask = glyph.maskImage || glyph.webkitMaskImage;
        return mask.startsWith("url(");
      }),
    };
  });
  assert(result.htmlIcons > 0, "Consumer must display HTML icons");
  assert(result.svgIcons > 0, "Consumer must display notation SVG icons");
  assert(result.maskedHtmlIcons, "Rendered HTML icons must use their masks");
  return result;
}

/** Checks the public consumer boundary in the built app, without framework adapters. */
async function checkConsumer(page, variant) {
  const root = page.locator("#tabui-editor");
  await expect(root.locator(".tu-root-svg")).toBeVisible();
  await expect(
    root.getByRole("button", { name: "New track", exact: true })
  ).toBeVisible();
  const values = await page.locator("body").evaluate((v) => ({ ...v.dataset }));
  assert.equal(values.initialTrack, "Track 1");
  assert.equal(values.noteValue, "C");
  assert.equal(values.scoreVersion, "1");
  assert.equal(values.scoreDuration, "quarter");
  assert.equal(values.serializedTrackCount, "2");
  assert.equal(values.restoredTrackCount, "2");
  assert.equal(values.restoredTrack, "Track 1");
  assert.equal(values.hasInitialCursor, "true");
  await expect(root).toHaveCSS("display", "grid");

  const background = await root.evaluate(
    (v) => getComputedStyle(v).backgroundColor
  );
  assert.notEqual(
    background,
    "rgba(0, 0, 0, 0)",
    "Imported CSS must style the editor"
  );
  const icons = await checkIcons(page);

  await root.getByRole("button", { name: /^Tracks ·/ }).click();
  const tracks = root.locator('.tu-track-controls[role="group"]');
  await expect(tracks).toHaveCount(2);
  await tracks.nth(1).locator(".tu-track-name-label").click();
  await expect(tracks.nth(1)).toHaveAttribute("aria-current", "true");
  await expect(page.locator("body")).toHaveAttribute(
    "data-active-track",
    "Second track"
  );

  const beforeResize = Number(
    await page.locator("body").getAttribute("data-change-count")
  );
  await page
    .getByRole("button", { name: "Resize editor", exact: true })
    .click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-layout-width",
    "1100"
  );
  const afterResize = Number(
    await page.locator("body").getAttribute("data-change-count")
  );
  assert(
    afterResize > beforeResize,
    "Host API call must publish a layout change"
  );

  await page
    .getByRole("button", { name: "Stop observing", exact: true })
    .click();
  await tracks.nth(0).locator(".tu-track-name-label").click();
  await expect(tracks.nth(0)).toHaveAttribute("aria-current", "true");
  await page
    .getByRole("button", { name: "Resize editor", exact: true })
    .click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-layout-width",
    "1200"
  );
  await expect(page.locator("body")).toHaveAttribute(
    "data-change-count",
    String(afterResize)
  );
  await expect(page.locator("body")).toHaveAttribute(
    "data-active-track",
    "Second track"
  );

  await page
    .getByRole("button", { name: "Dispose editor", exact: true })
    .click();
  await expect(root).toBeEmpty();
  await expect(page.locator("#host-sibling")).toHaveText("Host content");
  await page
    .getByRole("button", { name: "Remount editor", exact: true })
    .click();
  await expect(root.locator(".tu-root-svg")).toHaveCount(1);
  await expect(root.locator(".tu-root-svg")).toBeVisible();
  await root.getByRole("button", { name: /^Tracks ·/ }).click();
  await tracks.nth(1).locator(".tu-track-name-label").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-active-track",
    "Second track"
  );
  await expect(page.locator("body")).toHaveAttribute("data-change-count", "1");
  await root.getByRole("button", { name: "New track", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Track name", exact: true })
    .fill("Added by consumer");
  await page.getByRole("button", { name: "Confirm", exact: true }).click();
  await expect(tracks).toHaveCount(3);
  await expect(tracks.nth(2)).toHaveAccessibleName("Track: Added by consumer");
  await expect(tracks.nth(2)).toHaveAttribute("aria-current", "true");
  await expect(page.locator("body")).toHaveAttribute(
    "data-active-track",
    "Added by consumer"
  );
  assert(
    Number(await page.locator("body").getAttribute("data-change-count")) > 1,
    "Creating a track must publish a change to the consumer"
  );
  await page
    .getByRole("button", { name: "Dispose editor", exact: true })
    .click();
  await expect(root).toBeEmpty();
  console.log(
    `  ${variant}: rendering, assets, events, host API, unsubscribe, remount, track creation passed`
  );
  return icons;
}

/** Serves only built consumer files and closes browser and server on every exit path. */
async function checkBrowser() {
  const server = await preview({
    root: consumer,
    configFile: false,
    base: "/tabui/",
    preview: { host: "127.0.0.1", port: 0, strictPort: true },
  });
  let browser;
  let forgetBrowser = () => {};
  const forgetServer = project.addCleanup(
    () => new Promise((resolve) => server.httpServer.close(resolve))
  );
  try {
    const address = server.httpServer.address();
    assert(address !== null && typeof address !== "string");
    const origin = `http://127.0.0.1:${address.port}`;
    const launching = chromium.launch({ timeout: 20_000 });
    forgetBrowser = project.addCleanup(async () => (await launching).close());
    browser = await launching;
    const page = await browser.newPage({
      viewport: { width: 1600, height: 1000 },
    });
    page.setDefaultTimeout(10_000);
    const errors = [];
    const imageRequests = [];
    page.on("pageerror", (v) => errors.push(v.message));
    page.on("requestfailed", (v) =>
      errors.push(`${v.url()}: ${v.failure()?.errorText}`)
    );
    page.on("response", (v) => {
      if (v.status() >= 400) errors.push(`HTTP ${v.status()}: ${v.url()}`);
    });
    await page.route("**/*", (route) => {
      const request = route.request();
      // The showcase retains its existing Google Fonts links. Keep this check
      // deterministic offline without changing the deployed demo's font setup.
      if (new URL(request.url()).hostname === "fonts.googleapis.com") {
        return route.fulfill({ contentType: "text/css", body: "" });
      }
      if (!request.url().startsWith(`${origin}/`)) {
        errors.push(`Unexpected external request: ${request.url()}`);
        return route.abort();
      }
      if (request.resourceType() === "image") imageRequests.push(request.url());
      return route.continue();
    });
    const variants = [];
    for (const variant of ["light", "dark"]) {
      await page.goto(`${origin}/tabui/?theme=${variant}`, {
        timeout: 15_000,
      });
      variants.push(await checkConsumer(page, variant));
    }
    assert.notEqual(
      variants[0].iconColor,
      variants[1].iconColor,
      "Icons must follow the light and dark theme text colors"
    );
    const exportedIcons = new Set(variants.map((v) => v.exportedIcon));
    assert.deepEqual(
      imageRequests.filter((v) => !exportedIcons.has(v)),
      [],
      "Default icons must not make HTTP requests"
    );
    await checkShowcase(page, origin);
    assert.deepEqual(
      imageRequests.filter((v) => !exportedIcons.has(v)),
      [],
      "Showcase default icons must also remain bundled"
    );
    assert.deepEqual(
      errors,
      [],
      "Consumer must have no browser or network errors"
    );
  } finally {
    try {
      await browser?.close();
      forgetBrowser();
    } finally {
      await new Promise((resolve, reject) =>
        server.httpServer.close((v) => (v ? reject(v) : resolve()))
      );
      forgetServer();
    }
  }
}

try {
  const showcase = path.join(consumer, "demo/raw");
  await cp(path.join(rootDir, "demo/raw"), showcase, { recursive: true });
  // Preserve shared fixture imports without copying library source into the consumer.
  await cp(path.join(rootDir, "fixtures"), path.join(consumer, "fixtures"), {
    recursive: true,
  });
  await cp(
    path.join(rootDir, "assets/samples"),
    path.join(showcase, "public/samples"),
    { recursive: true }
  );
  await project.run(path.join(consumer, "node_modules/.bin/tsc"), ["--noEmit"]);
  await project.run(path.join(consumer, "node_modules/.bin/tsc"), [
    "--project",
    "demo/raw/tsconfig.json",
    "--noEmit",
  ]);
  await project.run(path.join(consumer, "node_modules/.bin/vite"), [
    "build",
    "--base",
    "/tabui/",
  ]);
  await project.run(path.join(consumer, "node_modules/.bin/vite"), [
    "build",
    "demo/raw",
    "--base",
    "/tabui/showcase/",
    "--outDir",
    "../../dist/showcase",
    "--emptyOutDir",
  ]);
  await checkBrowser();
  console.log(
    "Raw integration passed (installed npm tarball, consumer type-check and production build)"
  );
} finally {
  await project.dispose();
}
