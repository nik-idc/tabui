import type { TabUIConfig } from "@atikincode/tabui";

export type EditorThemeKey =
  | "auto"
  | "light"
  | "dark"
  | "dawn"
  | "midnight"
  | "obsidian"
  | "paper"
  | "riso"
  | "terminal"
  | "contrast"
  | "contrast-dark";

/** A theme with a fixed config. "auto" is not one: it picks light or dark. */
export type FixedEditorThemeKey = Exclude<EditorThemeKey, "auto">;

export interface EditorThemeOption {
  key: FixedEditorThemeKey;
  label: string;
  isDark: boolean;
  config: TabUIConfig;
}

const BASIC_FONT = '"Inter", ui-sans-serif, system-ui, sans-serif';
// The demo loads no web fonts, so these stacks end in widely installed fonts.
const MONO_FONT =
  '"JetBrains Mono", "Cascadia Code", ui-monospace, Menlo, Consolas, "Liberation Mono", monospace';
const ROUNDED_FONT =
  'ui-rounded, "Nunito", "Varela Round", "Trebuchet MS", "DejaVu Sans", sans-serif';
const SLAB_FONT =
  '"Roboto Slab", Rockwell, "Courier New", "DejaVu Serif", serif';
const LEGIBLE_FONT =
  '"Atkinson Hyperlegible", Verdana, "DejaVu Sans", sans-serif';

const EDITOR_THEMES: EditorThemeOption[] = [
  {
    key: "light",
    label: "Light",
    isDark: false,
    config: {
      theme: {
        ui: {
          colors: {
            background: "#ffffff",
            surface: "#f6f6f7",
            surfaceAlt: "#ebebef",
            border: "#c2c2c4",
            text: "#3c3c43",
            hover: "#e2e2e3",
            applied: "#3c3c4326",
          },
          fonts: {
            default: { family: BASIC_FONT },
          },
          radius: "6px",
        },
        notation: {
          colors: {
            ink: "#3c3c43",
            text: "#1b1b1f",
            noteBackground: "#ffffff",
            selectionStroke: "#67676c",
            selectionFill: "#67676c1f",
            cursor: "#1b1b1f",
            danger: "#c62828",
          },
          fonts: {
            notation: BASIC_FONT,
          },
        },
      },
    },
  },
  {
    key: "dark",
    label: "Dark",
    isDark: true,
    config: {
      theme: {
        ui: {
          colors: {
            background: "#1b1b1f",
            surface: "#202127",
            surfaceAlt: "#2e2e32",
            border: "#3c3f44",
            text: "#dfdfd6",
            hover: "#32363f",
            applied: "#dfdfd626",
          },
          fonts: {
            default: { family: BASIC_FONT },
          },
          radius: "6px",
        },
        notation: {
          colors: {
            ink: "#c8c8c0",
            text: "#dfdfd6",
            noteBackground: "#1b1b1f",
            selectionStroke: "#98989f",
            selectionFill: "#98989f26",
            cursor: "#ffffff",
            danger: "#f66f81",
          },
          fonts: {
            notation: BASIC_FONT,
          },
        },
      },
    },
  },
  {
    key: "dawn",
    label: "Dawn",
    isDark: false,
    // Midnight's daytime twin: the same layout and fonts, with deep navy on a
    // pale morning sky and sunrise orange for hover, selection, and focus.
    config: {
      theme: {
        ui: {
          colors: {
            background: "#eef4fc",
            surface: "#f8fbff",
            surfaceAlt: "#dbe6f5",
            border: "#a9bcd6",
            text: "#0f172a",
            hover: "#ffdcc2",
            applied: "#f9731633",
            accent: "#ea580c",
          },
          fonts: {
            default: { family: '"Inter", sans-serif' },
          },
          radius: "10px",
        },
        notation: {
          colors: {
            ink: "#0f172a",
            text: "#0f172a",
            noteBackground: "#f8fbff",
            selectionStroke: "#ea580c",
            selectionFill: "#fb923c22",
            cursor: "#e11d48",
            danger: "#dc2626",
          },
          fonts: {
            notation: '"Roboto Mono", monospace',
          },
        },
      },
    },
  },
  {
    key: "midnight",
    label: "Midnight",
    isDark: true,
    config: {
      theme: {
        ui: {
          colors: {
            background: "#0f172a",
            surface: "#111827",
            surfaceAlt: "#1f2937",
            border: "#334155",
            text: "#e5eefb",
            hover: "#1d4ed8",
            applied: "#2563eb55",
          },
          fonts: {
            default: { family: '"Inter", sans-serif' },
          },
          radius: "10px",
        },
        notation: {
          colors: {
            ink: "#e5eefb",
            text: "#e5eefb",
            noteBackground: "#111827",
            selectionStroke: "#f59e0b",
            selectionFill: "#f8fafc22",
            cursor: "#38bdf8",
            danger: "#f87171",
          },
          fonts: {
            notation: '"Roboto Mono", monospace',
          },
        },
      },
    },
  },
  {
    key: "obsidian",
    label: "Obsidian",
    isDark: true,
    config: {
      theme: {
        ui: {
          colors: {
            background: "#1a1a1a",
            surface: "#252525",
            surfaceAlt: "#333333",
            border: "#4a4a4a",
            text: "#d4d4d4",
            hover: "#6b4c00",
            applied: "#a3620044",
          },
          fonts: {
            default: { family: '"Segoe UI", sans-serif' },
          },
          radius: "8px",
        },
        notation: {
          colors: {
            ink: "#d4d4d4",
            text: "#d4d4d4",
            noteBackground: "#252525",
            selectionStroke: "#a16200",
            selectionFill: "#a3620022",
            cursor: "#d4d4d4",
            danger: "#ef4444",
          },
          fonts: {
            notation: '"Roboto Mono", monospace',
          },
        },
      },
    },
  },
  {
    key: "paper",
    label: "Paper",
    isDark: false,
    config: {
      theme: {
        ui: {
          colors: {
            background: "#f4efe6",
            surface: "#fffdf8",
            surfaceAlt: "#ebe2d2",
            border: "#c8b79c",
            text: "#433422",
            hover: "#e2d3ba",
            applied: "#b0896855",
          },
          fonts: {
            default: { family: '"Merriweather", serif' },
          },
          radius: "6px",
        },
        notation: {
          colors: {
            ink: "#433422",
            text: "#433422",
            noteBackground: "#fffdf8",
            selectionStroke: "#9a3412",
            selectionFill: "#b0896833",
            cursor: "#7c3aed",
            danger: "#b91c1c",
          },
          fonts: {
            notation: '"Cormorant Garamond", serif',
          },
        },
      },
    },
  },
  {
    key: "riso",
    label: "Riso",
    isDark: false,
    // Two-ink risograph print: navy ink and fluorescent pink on cream stock.
    // Soft, airy, and slow to animate, with bold print-weight strokes.
    config: {
      theme: {
        ui: {
          colors: {
            background: "#f6f1e7",
            surface: "#fffaf0",
            surfaceAlt: "#efe4d0",
            border: "#1d3557",
            text: "#1d3557",
            textMuted: "#1d3557b3",
            hover: "#ffd6e8",
            applied: "#ff48b040",
            accent: "#ff48b0",
            backdrop: "rgb(29 53 87 / 0.35)",
            shadow: "#ff48b0",
          },
          fonts: {
            default: { family: ROUNDED_FONT, size: "1rem" },
            scoreName: { family: SLAB_FONT, size: "2.75rem" },
          },
          radius: "14px",
          focusOutline: "2px dashed #ff48b0",
          padding: "1.5rem",
          gap: "1rem",
          transitionDuration: "0.45s",
        },
        notation: {
          colors: {
            ink: "#1d3557",
            text: "#1d3557",
            barNumber: "#ff48b0",
            noteBackground: "#fffaf0",
            selectionStroke: "#ff48b0",
            selectionFill: "#ff48b026",
            selectionBlockFill: "#ff48b033",
            cursor: "#0078bf",
            danger: "#e63946",
          },
          fonts: { notation: SLAB_FONT },
          strokeWidth: 1.5,
        },
      },
    },
  },
  {
    key: "terminal",
    label: "Terminal",
    isDark: true,
    // A phosphor screen: green on black, monospace everywhere, square
    // corners, no shadows, and instant state changes.
    config: {
      theme: {
        ui: {
          colors: {
            background: "#050805",
            surface: "#0b120c",
            surfaceAlt: "#122016",
            border: "#1f5a2e",
            text: "#8dffa8",
            textMuted: "#4fbf6a",
            hover: "#143d1f",
            applied: "#33ff6633",
            accent: "#ffb000",
            backdrop: "rgb(0 0 0 / 0.7)",
            shadow: "transparent",
          },
          fonts: {
            default: { family: MONO_FONT, size: "0.95rem" },
            scoreName: { family: MONO_FONT, size: "2rem" },
          },
          radius: "0px",
          focusOutline: "1px dashed #ffb000",
          padding: "0.75rem",
          gap: "0.75rem",
          transitionDuration: "0s",
        },
        notation: {
          colors: {
            ink: "#33ff66",
            text: "#b3ffc4",
            barNumber: "#2f8f4a",
            noteBackground: "#050805",
            selectionStroke: "#ffb000",
            selectionFill: "#ffb00022",
            selectionBlockFill: "#ffb0001f",
            cursor: "#ffb000",
            danger: "#ff5555",
          },
          fonts: { notation: MONO_FONT },
          strokeWidth: 1,
        },
      },
    },
  },
  {
    key: "contrast",
    label: "High contrast",
    isDark: false,
    // Pure black on white, solid states instead of tints, a thick focus
    // outline, heavier strokes, and a slightly larger legible font.
    config: {
      theme: {
        ui: {
          colors: {
            background: "#ffffff",
            surface: "#ffffff",
            surfaceAlt: "#f2f2f2",
            border: "#000000",
            text: "#000000",
            textMuted: "#333333",
            hover: "#fff59d",
            applied: "#ffd400",
            accent: "#0000ee",
            backdrop: "rgb(0 0 0 / 0.6)",
            shadow: "transparent",
          },
          fonts: {
            default: { family: LEGIBLE_FONT, size: "1.0625rem" },
          },
          radius: "0px",
          focusOutline: "3px solid #0000ee",
        },
        notation: {
          colors: {
            ink: "#000000",
            text: "#000000",
            barNumber: "#000000",
            noteBackground: "#ffffff",
            selectionStroke: "#0000ee",
            selectionFill: "#0000ee1f",
            selectionBlockFill: "#0000ee33",
            cursor: "#b000b0",
            danger: "#c00000",
          },
          fonts: { notation: LEGIBLE_FONT },
          strokeWidth: 1.5,
        },
      },
    },
  },
  {
    key: "contrast-dark",
    label: "High contrast dark",
    isDark: true,
    // The dark counterpart: white on black with yellow and cyan highlights,
    // as in common operating system high-contrast modes.
    config: {
      theme: {
        ui: {
          colors: {
            background: "#000000",
            surface: "#000000",
            surfaceAlt: "#1a1a1a",
            border: "#ffffff",
            text: "#ffffff",
            textMuted: "#d6d6d6",
            hover: "#3d3d00",
            applied: "#5c5c00",
            accent: "#ffff00",
            backdrop: "rgb(0 0 0 / 0.75)",
            shadow: "transparent",
          },
          fonts: {
            default: { family: LEGIBLE_FONT, size: "1.0625rem" },
          },
          radius: "0px",
          focusOutline: "3px solid #ffff00",
        },
        notation: {
          colors: {
            ink: "#ffffff",
            text: "#ffffff",
            barNumber: "#ffffff",
            noteBackground: "#000000",
            selectionStroke: "#ffff00",
            selectionFill: "#ffff0026",
            selectionBlockFill: "#ffff0040",
            cursor: "#00ffff",
            danger: "#ff6b6b",
          },
          fonts: { notation: LEGIBLE_FONT },
          strokeWidth: 1.5,
        },
      },
    },
  },
];

export function getEditorThemes(): EditorThemeOption[] {
  return EDITOR_THEMES;
}

export function resolveEditorThemeKey(
  searchParams: URLSearchParams
): EditorThemeKey {
  const theme = searchParams.get("theme");
  const fixedTheme = EDITOR_THEMES.find((v) => v.key === theme);
  return fixedTheme?.key ?? "auto";
}

/** Returns the config for a theme key. "auto" uses Dark when isDark is true. */
export function getEditorThemeConfig(
  themeKey: EditorThemeKey,
  isDark = false
): TabUIConfig {
  const key = themeKey === "auto" ? (isDark ? "dark" : "light") : themeKey;
  const theme = EDITOR_THEMES.find((option) => option.key === key);
  if (theme === undefined) {
    throw new Error(`Unknown theme key: ${key}`);
  }

  return theme.config;
}

export function resolveEditorTheme(
  searchParams: URLSearchParams,
  isDark = false
): TabUIConfig {
  return getEditorThemeConfig(resolveEditorThemeKey(searchParams), isDark);
}

/** Applies the selected editor theme to demo-owned page chrome outside the editor. */
export function applyEditorThemeToPage(
  config: TabUIConfig,
  style: Pick<CSSStyleDeclaration, "setProperty"> = document.documentElement
    .style
): void {
  const colors = config.theme?.ui?.colors;
  // The page needs only its chrome colours. TabUI applies the full theme to its
  // own root through public configuration.
  const cssVars = {
    "--tu-color-background": colors?.background,
    "--tu-color-surface": colors?.surface,
    "--tu-color-surface-alt": colors?.surfaceAlt,
    "--tu-color-border": colors?.border,
    "--tu-color-text": colors?.text,
  };
  for (const [name, value] of Object.entries(cssVars)) {
    if (value !== undefined) {
      style.setProperty(name, value);
    }
  }
}
