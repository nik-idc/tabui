/** @jest-environment jsdom */

import { createIcon, resolveAssetUrl, setIconUrl } from "../../../src/assets";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("asset-url-resolver", () => {
  it("normalizes trailing slashes in base url", () => {
    for (const baseUrl of ["/tabui/", "/tabui", " /tabui/ "]) {
      expect(resolveAssetUrl(baseUrl, "img/ui/play.svg")).toBe(
        "/tabui/img/ui/play.svg"
      );
    }
  });

  it("joins base url and asset path consistently", () => {
    expect(resolveAssetUrl("/tabui/", "img/ui/play.svg")).toBe(
      "/tabui/img/ui/play.svg"
    );
    expect(resolveAssetUrl("/tabui", "/img/ui/play.svg")).toBe(
      "/tabui/img/ui/play.svg"
    );
    expect(resolveAssetUrl("/", "img/ui/play.svg")).toBe("/img/ui/play.svg");
    expect(resolveAssetUrl({ baseUrl: "/" }, "/img/ui/play.svg")).toBe(
      "/img/ui/play.svg"
    );
  });

  it("bundles the real icon with an empty base url", () => {
    const url = resolveAssetUrl("", "img/ui/play.svg");
    expect(url).toMatch(/^data:image\/svg\+xml,/);
    const source = readFileSync(
      path.resolve(__dirname, "../../../assets/img/ui/play.svg"),
      "utf8"
    );
    expect(decodeURIComponent(url.slice(url.indexOf(",") + 1))).toBe(source);
  });

  it("requires a bundled icon unless a custom base url is supplied", () => {
    expect(() => resolveAssetUrl("", "img/custom.svg")).toThrow(
      "Unknown bundled icon: img/custom.svg"
    );
    expect(
      resolveAssetUrl("https://example.com/icons/", "img/custom.svg")
    ).toBe("https://example.com/icons/img/custom.svg");
  });

  it("sets an icon's mask image from an absolute URL", () => {
    const icon = createIcon();
    setIconUrl(icon, "/icons/img/ui/play.svg");

    expect(icon.classList.contains("tu-icon")).toBe(true);
    expect(icon.getAttribute("aria-hidden")).toBe("true");
    expect(icon.style.getPropertyValue("--tu-icon-image")).toBe(
      `url("${new URL("/icons/img/ui/play.svg", document.baseURI).href}")`
    );
  });

  it("keeps bundled data URLs as they are and escapes quotes", () => {
    const icon = createIcon();
    setIconUrl(icon, 'data:image/svg+xml,<svg a="b"/>');

    expect(icon.style.getPropertyValue("--tu-icon-image")).toBe(
      'url("data:image/svg+xml,<svg a=%22b%22/>")'
    );
  });
});
