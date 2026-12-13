import { normalizeAssetBaseUrl } from "./config/tabui-config";
import type { ResolvedTabUIConfig } from "./config/tabui-config";

const icons = import.meta.glob<string>("../assets/img/**/*.svg", {
  eager: true,
  query: "?inline",
  import: "default",
});

export type ResolvedAssetConfig = ResolvedTabUIConfig["assets"];

/** Resolves a bundled icon by default, or joins a custom public asset URL. */
export function resolveAssetUrl(
  assetConfig: ResolvedAssetConfig | string,
  assetPath: string
): string {
  const baseUrl =
    typeof assetConfig === "string" ? assetConfig : assetConfig.baseUrl;
  const normalizedBaseUrl = normalizeAssetBaseUrl(baseUrl.trim());
  const normalizedAssetPath = assetPath.replace(/^\/+/, "");

  if (normalizedBaseUrl === "") {
    const bundledUrl = icons[`../assets/${normalizedAssetPath}`];
    if (bundledUrl === undefined) {
      throw new Error(`Unknown bundled icon: ${normalizedAssetPath}`);
    }
    return bundledUrl;
  }

  const separator = normalizedBaseUrl.endsWith("/") ? "" : "/";
  return `${normalizedBaseUrl}${separator}${normalizedAssetPath}`;
}

/** Creates an icon that a CSS mask paints in the current text color. */
export function createIcon(): HTMLSpanElement {
  const icon = document.createElement("span");
  icon.classList.add("tu-icon");
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

/**
 * Points an icon at an image. The image works as a mask, so only its shape
 * matters, and the icon takes the element's `color`.
 */
export function setIconUrl(icon: HTMLElement, url: string): void {
  // A relative url() inside a custom property can resolve against the
  // stylesheet instead of the page, so make it absolute first.
  const absoluteUrl = url.startsWith("data:")
    ? url
    : new URL(url, document.baseURI).href;
  const escapedUrl = absoluteUrl.replace(/["\\\n]/g, encodeURIComponent);
  icon.style.setProperty("--tu-icon-image", `url("${escapedUrl}")`);
}
