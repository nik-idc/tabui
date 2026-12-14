import {
  InstrumentTone,
  NoteType,
  NoteValue,
  STRING_TONES,
  ScoreLimits,
  getFrequencyFromNoteType,
  resolveScoreLimits,
} from "../notation/model";

/**
 * Theme values for the editor. Every field maps to one public `--tu-*` CSS
 * custom property; see "Theme tokens" in the embedding guide.
 */
export interface TabUITheme {
  /** Host interface theme, including controls and panels. */
  ui?: {
    /** CSS colors for interface surfaces and interaction states. */
    colors?: {
      /** Editor background (`--tu-color-background`). */
      background?: string;
      /** Primary control and panel surface (`--tu-color-surface`). */
      surface?: string;
      /** Secondary surface (`--tu-color-surface-alt`). */
      surfaceAlt?: string;
      /** Control borders and bend-editor grid (`--tu-color-border`). */
      border?: string;
      /** Interface text and icons (`--tu-color-text`). */
      text?: string;
      /**
       * Placeholders and secondary labels; defaults to a faded interface text
       * (`--tu-color-text-muted`).
       */
      textMuted?: string;
      /** Hovered control background (`--tu-color-hover`). */
      hover?: string;
      /** Active or applied control background (`--tu-color-applied`). */
      applied?: string;
      /** Focused input border; defaults to the selection stroke (`--tu-color-accent`). */
      accent?: string;
      /** Backdrop behind modal dialogs (`--tu-color-backdrop`). */
      backdrop?: string;
      /** Base shadow color; `transparent` removes shadows (`--tu-shadow-color`). */
      shadow?: string;
    };
    /** Interface and score title fonts. The body defaults to system-ui at 1rem. */
    fonts?: {
      /** Body and control font (`--tu-font-family`, `--tu-font-size`). */
      default?: {
        family?: string;
        size?: string;
      };
      /**
       * Score title font (`--tu-score-name-font-family`,
       * `--tu-score-name-font-size`). Defaults to the body family at 2.25
       * times the body size.
       */
      scoreName?: {
        family?: string;
        size?: string;
      };
    };
    /** CSS border-radius for controls and panels (`--tu-radius`). */
    radius?: string;
    /** CSS outline for focused controls (`--tu-focus-outline`). */
    focusOutline?: string;
    /** Padding inside the editor's outer edge (`--tu-padding`). */
    padding?: string;
    /** Gap between the editor's panels (`--tu-gap`). */
    gap?: string;
    /** CSS time for hover and state transitions (`--tu-transition-duration`). */
    transitionDuration?: string;
  };
  /** SVG notation and note-selection theme. */
  notation?: {
    /** CSS colors for notation and editing overlays. */
    colors?: {
      /** Notation strokes and symbols (`--tu-notation-ink`). */
      ink?: string;
      /** Notation labels and fret text (`--tu-notation-text`). */
      text?: string;
      /** Bar number labels; defaults to a subdued notation text (`--tu-notation-bar-number`). */
      barNumber?: string;
      /** Background behind fret numbers (`--tu-notation-note-background`). */
      noteBackground?: string;
      /** Selection outline (`--tu-notation-selection-stroke`). */
      selectionStroke?: string;
      /**
       * Selection fill (`--tu-notation-selection-fill`). Also sets the block
       * selection fill unless `selectionBlockFill` is given.
       */
      selectionFill?: string;
      /** Fill of a multi-beat selection (`--tu-notation-selection-block-fill`). */
      selectionBlockFill?: string;
      /** Editing and playback cursor (`--tu-notation-cursor`). */
      cursor?: string;
      /** Invalid-content indicators (`--tu-notation-danger`). */
      danger?: string;
    };
    /** CSS font-family values used in notation. */
    fonts?: {
      /** Font family for notation text (`--tu-notation-font-family`). */
      notation?: string;
    };
    /**
     * Positive finite base stroke width for notation lines
     * (`--tu-notation-stroke-width`); defaults to 1. Thicker lines, such as
     * accents and bend curves, are 1.5 times this width.
     */
    strokeWidth?: number;
  };
}

/** Sample recording used for a playback tone; omitted tones use synthesized audio. */
export interface PlaybackSampleConfig {
  /** Audio URL fetched and decoded for playback. */
  url: string;
  /**
   * Recorded sample pitch, default E2; converted to Hz to set playbackRate for other notes.
   * Use the recording's actual pitch. Tones without a sample use synthesized audio.
   */
  rootNote?: NoteType;
}

/** Optional sample recordings keyed by instrument tone. */
export type PlaybackSampleConfigs = Partial<
  Record<InstrumentTone, PlaybackSampleConfig>
>;

/** Playback preparation and per-tone samples supplied at editor construction. */
export interface PlaybackConfig {
  /** Starts background preparation of audio and score samples during initialization; defaults to false, preparing on playback instead. */
  preloadAudio?: boolean;
  /** Sample configuration keyed by instrument tone. */
  samples?: PlaybackSampleConfigs;
}

/** Sample URL and recorded pitch after resolving the input root note (E2 by default). */
export interface ResolvedPlaybackSampleConfig {
  /** Audio URL fetched and decoded for playback. */
  url: string;
  /** Recorded sample pitch in Hz, resolved from rootNote (E2 by default). */
  rootFrequency: number;
}

/** Resolved per-tone samples; absent tones use synthesized audio. */
export type ResolvedPlaybackSampleConfigs = Partial<
  Record<InstrumentTone, ResolvedPlaybackSampleConfig>
>;

/** Playback settings after applying construction-time defaults. */
export interface ResolvedPlaybackConfig {
  /** Whether initialization prepares samples; defaults to false. */
  preloadAudio: boolean;
  /** Sample URLs and recorded root frequencies keyed by tone. */
  samples: ResolvedPlaybackSampleConfigs;
}

/** Selects interactive editing or read-only score viewing. */
export enum TabUIEditorMode {
  Edit = "edit",
  ViewOnly = "view-only",
}

/** Controls whether score bars wrap to the available notation width. */
export enum TabUILayoutMode {
  Wrapped = "wrapped",
  SingleLine = "single-line",
}

/** Places the score controls above or below the notation. */
export enum TabUIScorePanelPlacement {
  Top = "top",
  Bottom = "bottom",
}

/** Places editing controls to the left or right of the notation. */
export enum TabUISidePanelPlacement {
  Left = "left",
  Right = "right",
}

/** Optional construction-time editor settings; omitted values use built-in defaults. */
export interface TabUIConfig {
  /** Icon source. Icons take the interface or notation text color. */
  assets?: {
    /** Optional public icon folder URL. Omit or leave empty to use bundled icons. */
    baseUrl?: string;
  };
  /** Editing permission applied when constructing the editor. */
  interaction?: {
    /** Edit by default; ViewOnly hides editing controls. */
    mode?: TabUIEditorMode;
  };
  /** Notation geometry and responsive widths, measured in CSS pixels. */
  layout?: {
    /** Wrapped by default; SingleLine keeps bars on one horizontal line. */
    mode?: TabUILayoutMode;
    /** Finite fixed width at least the view-only threshold; omit to measure the host. */
    width?: number;
    /** Minimum viewport width before an auto-width editor is blocked; finite and non-negative, default 500. */
    viewOnlyModeWidthThreshold?: number;
    /** Minimum viewport width for editing in auto-width mode; finite and greater than the view-only threshold, default 560. */
    unrestrictedModeWidthThreshold?: number;
    /** Positive finite fret-text font size; defaults to 12. */
    noteTextSize?: number;
    /** Positive finite time-signature font size; defaults to 48. */
    timeSigTextSize?: number;
    /** Positive finite tempo-label font size; defaults to 24. */
    tempoTextSize?: number;
    /** Positive finite duration-symbol height; defaults to 30. */
    durationsHeight?: number;
    /** Finite non-negative margin on each horizontal side; defaults to 12. */
    horizontalPadding?: number;
  };
  /** Sample preparation and playback sources. */
  playback?: PlaybackConfig;
  /**
   * Score size limits that keep a large score from freezing the page. Each is a
   * positive integer, or Infinity to turn it off. The editor rejects a larger
   * score and blocks edits that would go over a limit.
   */
  limits?: {
    /** Most bars a score may have; defaults to 5000. */
    maxMasterBarCount?: number;
    /** Most tracks a score may have; defaults to 64. */
    maxTrackCount?: number;
  };
  /** Visibility and placement of the score and editing controls. */
  panels?: {
    /** Score-wide controls, visible at the top by default. */
    score?: {
      /** Whether to display score controls; defaults to true. */
      visible?: boolean;
      /** Defaults to Top. */
      placement?: TabUIScorePanelPlacement;
    };
    /** Editing controls, visible on the left in Edit mode by default. */
    side?: {
      /** Defaults to true; ViewOnly mode always hides this panel. */
      visible?: boolean;
      /** Defaults to Left. */
      placement?: TabUISidePanelPlacement;
      /** Whether the user can collapse the panel; defaults to true. */
      collapsible?: boolean;
      /** Starts collapsed only when collapsible; defaults to false. */
      initiallyCollapsed?: boolean;
    };
  };
  /**
   * Values for the public `--tu-*` theme tokens. Each one sets the matching
   * CSS custom property on the host element; omitted values keep the
   * stylesheet default, which host CSS can also override.
   */
  theme?: TabUITheme;
}

/** Construction-time settings after defaults and validation; width may remain automatic. */
export interface ResolvedTabUIConfig {
  /** Resolved icon source. */
  assets: {
    /** Normalized icon folder URL; empty means bundled icons. */
    baseUrl: string;
  };
  /** Requested editing mode, before responsive width restrictions. */
  interaction: {
    /** Editing or view-only permission. */
    mode: TabUIEditorMode;
  };
  /** Validated notation geometry, in CSS pixels. */
  layout: {
    /** Wrapped bars or a single horizontal line. */
    mode: TabUILayoutMode;
    /** Fixed width; undefined means measure the host. */
    width?: number;
    /** Minimum viewport width for view-only interaction in auto-width mode. */
    viewOnlyModeWidthThreshold: number;
    /** Minimum viewport width for editing in auto-width mode. */
    unrestrictedModeWidthThreshold: number;
    /** Fret-text font size. */
    noteTextSize: number;
    /** Time-signature font size. */
    timeSigTextSize: number;
    /** Tempo-label font size. */
    tempoTextSize: number;
    /** Reserved duration-symbol height. */
    durationsHeight: number;
    /** Margin on each horizontal side. */
    horizontalPadding: number;
  };
  /** Resolved sample sources and initialization behavior. */
  playback: ResolvedPlaybackConfig;
  /** Score size limits, with defaults applied. */
  limits: ScoreLimits;
  /** Effective panel visibility and placement. */
  panels: {
    /** Score-wide controls. */
    score: {
      /** Whether the score panel is shown. */
      visible: boolean;
      /** Above or below the notation. */
      placement: TabUIScorePanelPlacement;
    };
    /** Editing controls, hidden in ViewOnly mode. */
    side: {
      /** Whether editing controls are enabled for display. */
      visible: boolean;
      /** Left or right of the notation. */
      placement: TabUISidePanelPlacement;
      /** Whether the user can collapse the panel. */
      collapsible: boolean;
      /** Initial collapse state; false when collapse is disabled. */
      initiallyCollapsed: boolean;
    };
  };
  /** Built-in theme combined with supplied overrides. */
  theme: {
    /**
     * CSS custom properties set from the `theme` config. Omitted values are
     * absent here and keep their stylesheet defaults.
     */
    cssVars: Record<string, string>;
  };
}

const DEFAULT_LAYOUT = {
  mode: TabUILayoutMode.Wrapped,
  viewOnlyModeWidthThreshold: 500,
  // Editing fits down to about 540px, so a 1280px screen zoomed to 200%
  // (640 CSS px) can still edit, as WCAG 1.4.4 requires.
  unrestrictedModeWidthThreshold: 560,
  noteTextSize: 12,
  timeSigTextSize: 48,
  tempoTextSize: 24,
  durationsHeight: 30,
  horizontalPadding: 12,
} satisfies Required<Omit<NonNullable<TabUIConfig["layout"]>, "width">>;

const DEFAULT_SAMPLE_ROOT_NOTE = {
  noteValue: NoteValue.E,
  octave: 2,
} satisfies NoteType;

const VALID_INSTRUMENT_TONES = new Set<string>(
  Object.values(STRING_TONES).flat()
);

function isValidValue<T extends string>(
  value: unknown,
  validValues: readonly T[]
): value is T {
  return typeof value === "string" && validValues.some((v) => v === value);
}

function isValidInstrumentTone(value: string): value is InstrumentTone {
  return VALID_INSTRUMENT_TONES.has(value);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Resolves a layout number and rejects values outside its public contract. */
function resolveLayoutNumber(
  value: number | undefined,
  defaultValue: number,
  name: string,
  minimum: number,
  exclusiveMinimum: boolean
): number {
  const resolved = value === undefined ? defaultValue : value;
  const meetsMinimum = exclusiveMinimum
    ? resolved > minimum
    : resolved >= minimum;
  if (!Number.isFinite(resolved) || !meetsMinimum) {
    const comparison = exclusiveMinimum ? "greater than" : "non-negative";
    throw new Error(
      `TabUIEditor layout ${name} must be finite and ${comparison}`
    );
  }
  return resolved;
}

function resolvePlaybackConfig(
  config: PlaybackConfig = {}
): ResolvedPlaybackConfig {
  const resolved: ResolvedPlaybackConfig = {
    preloadAudio: config.preloadAudio ?? false,
    samples: {},
  };
  for (const [tone, sampleConfig] of Object.entries(config.samples ?? {})) {
    if (!isValidInstrumentTone(tone)) {
      throw new Error(`TabUIEditor playback sample tone is invalid: ${tone}`);
    }
    if (sampleConfig === undefined) {
      continue;
    }
    if (!isObjectRecord(sampleConfig)) {
      throw new Error(
        `TabUIEditor playback sample config must be an object for tone: ${tone}`
      );
    }
    if (typeof sampleConfig.url !== "string") {
      throw new Error(
        `TabUIEditor playback sample URL must be a string for tone: ${tone}`
      );
    }

    resolved.samples[tone] = {
      url: sampleConfig.url,
      rootFrequency: getFrequencyFromNoteType(
        sampleConfig.rootNote ?? DEFAULT_SAMPLE_ROOT_NOTE
      ),
    };
  }

  return resolved;
}

/**
 * Maps theme values to CSS custom properties. Omitted values are left out, so
 * the stylesheet defaults and host CSS still apply.
 * @throws If a value is an empty string or the stroke width isn't positive.
 */
export function resolveThemeCssVars(
  theme: TabUITheme = {}
): Record<string, string> {
  const { ui, notation } = theme;
  const values: Record<string, string | undefined> = {
    "--tu-color-background": ui?.colors?.background,
    "--tu-color-surface": ui?.colors?.surface,
    "--tu-color-surface-alt": ui?.colors?.surfaceAlt,
    "--tu-color-border": ui?.colors?.border,
    "--tu-color-text": ui?.colors?.text,
    "--tu-color-text-muted": ui?.colors?.textMuted,
    "--tu-color-hover": ui?.colors?.hover,
    "--tu-color-applied": ui?.colors?.applied,
    "--tu-color-accent": ui?.colors?.accent,
    "--tu-color-backdrop": ui?.colors?.backdrop,
    "--tu-shadow-color": ui?.colors?.shadow,
    "--tu-font-family": ui?.fonts?.default?.family,
    "--tu-font-size": ui?.fonts?.default?.size,
    "--tu-score-name-font-family": ui?.fonts?.scoreName?.family,
    "--tu-score-name-font-size": ui?.fonts?.scoreName?.size,
    "--tu-radius": ui?.radius,
    "--tu-focus-outline": ui?.focusOutline,
    "--tu-padding": ui?.padding,
    "--tu-gap": ui?.gap,
    "--tu-transition-duration": ui?.transitionDuration,
    "--tu-notation-ink": notation?.colors?.ink,
    "--tu-notation-text": notation?.colors?.text,
    "--tu-notation-bar-number": notation?.colors?.barNumber,
    "--tu-notation-note-background": notation?.colors?.noteBackground,
    "--tu-notation-selection-stroke": notation?.colors?.selectionStroke,
    "--tu-notation-selection-fill": notation?.colors?.selectionFill,
    "--tu-notation-selection-block-fill":
      notation?.colors?.selectionBlockFill ?? notation?.colors?.selectionFill,
    "--tu-notation-cursor": notation?.colors?.cursor,
    "--tu-notation-danger": notation?.colors?.danger,
    "--tu-notation-font-family": notation?.fonts?.notation,
  };

  const cssVars: Record<string, string> = {};
  for (const [cssVar, value] of Object.entries(values)) {
    if (value === undefined) {
      continue;
    }
    if (typeof value !== "string" || value.trim() === "") {
      throw new Error(`TabUIEditor theme ${cssVar} must be a non-empty string`);
    }
    cssVars[cssVar] = value;
  }

  const strokeWidth = theme.notation?.strokeWidth;
  if (strokeWidth !== undefined) {
    if (
      typeof strokeWidth !== "number" ||
      !Number.isFinite(strokeWidth) ||
      strokeWidth <= 0
    ) {
      throw new Error(
        "TabUIEditor theme --tu-notation-stroke-width must be finite and greater than 0"
      );
    }
    cssVars["--tu-notation-stroke-width"] = `${strokeWidth}`;
  }
  return cssVars;
}

/** Removes a trailing slash while preserving an explicit root-folder override. */
export function normalizeAssetBaseUrl(baseUrl: string): string {
  if (baseUrl === "" || baseUrl === "/") {
    return baseUrl;
  }

  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

export function resolveTabUIConfig(
  config: TabUIConfig = {}
): ResolvedTabUIConfig {
  const mode =
    config.interaction?.mode === undefined
      ? TabUIEditorMode.Edit
      : config.interaction.mode;
  if (!isValidValue(mode, Object.values(TabUIEditorMode))) {
    throw new Error("TabUIEditor interaction mode is invalid");
  }
  const scorePlacement =
    config.panels?.score?.placement === undefined
      ? TabUIScorePanelPlacement.Top
      : config.panels.score.placement;
  if (!isValidValue(scorePlacement, Object.values(TabUIScorePanelPlacement))) {
    throw new Error("TabUIEditor score panel placement is invalid");
  }
  const sidePlacement =
    config.panels?.side?.placement === undefined
      ? TabUISidePanelPlacement.Left
      : config.panels.side.placement;
  if (!isValidValue(sidePlacement, Object.values(TabUISidePanelPlacement))) {
    throw new Error("TabUIEditor side panel placement is invalid");
  }
  const sideCollapsible =
    config.panels?.side?.collapsible === undefined
      ? true
      : config.panels.side.collapsible;
  const viewOnlyModeWidthThreshold = resolveLayoutNumber(
    config.layout?.viewOnlyModeWidthThreshold,
    DEFAULT_LAYOUT.viewOnlyModeWidthThreshold,
    "view-only mode width threshold",
    0,
    false
  );
  const unrestrictedModeWidthThreshold = resolveLayoutNumber(
    config.layout?.unrestrictedModeWidthThreshold,
    DEFAULT_LAYOUT.unrestrictedModeWidthThreshold,
    "unrestricted mode width threshold",
    0,
    false
  );
  if (
    !Number.isFinite(viewOnlyModeWidthThreshold) ||
    !Number.isFinite(unrestrictedModeWidthThreshold) ||
    viewOnlyModeWidthThreshold < 0 ||
    unrestrictedModeWidthThreshold <= viewOnlyModeWidthThreshold
  ) {
    throw new Error(
      "TabUIEditor layout thresholds must be finite, non-negative, and ascending"
    );
  }
  const width = config.layout?.width;
  if (
    width !== undefined &&
    (!Number.isFinite(width) || width < viewOnlyModeWidthThreshold)
  ) {
    throw new Error(
      "TabUIEditor layout width must be finite and fit the view-only threshold"
    );
  }
  const layoutMode =
    config.layout?.mode === undefined
      ? DEFAULT_LAYOUT.mode
      : config.layout.mode;
  if (!isValidValue(layoutMode, Object.values(TabUILayoutMode))) {
    throw new Error("TabUIEditor layout mode is invalid");
  }
  return {
    assets: {
      baseUrl: normalizeAssetBaseUrl(config.assets?.baseUrl?.trim() ?? ""),
    },
    interaction: { mode },
    limits: resolveScoreLimits(config.limits, "TabUIEditor limits"),
    layout: {
      mode: layoutMode,
      width,
      viewOnlyModeWidthThreshold,
      unrestrictedModeWidthThreshold,
      noteTextSize: resolveLayoutNumber(
        config.layout?.noteTextSize,
        DEFAULT_LAYOUT.noteTextSize,
        "noteTextSize",
        0,
        true
      ),
      timeSigTextSize: resolveLayoutNumber(
        config.layout?.timeSigTextSize,
        DEFAULT_LAYOUT.timeSigTextSize,
        "timeSigTextSize",
        0,
        true
      ),
      tempoTextSize: resolveLayoutNumber(
        config.layout?.tempoTextSize,
        DEFAULT_LAYOUT.tempoTextSize,
        "tempoTextSize",
        0,
        true
      ),
      durationsHeight: resolveLayoutNumber(
        config.layout?.durationsHeight,
        DEFAULT_LAYOUT.durationsHeight,
        "durationsHeight",
        0,
        true
      ),
      horizontalPadding: resolveLayoutNumber(
        config.layout?.horizontalPadding,
        DEFAULT_LAYOUT.horizontalPadding,
        "horizontalPadding",
        0,
        false
      ),
    },
    playback: resolvePlaybackConfig(config.playback),
    panels: {
      score: {
        visible: config.panels?.score?.visible ?? true,
        placement: scorePlacement,
      },
      side: {
        visible:
          mode === TabUIEditorMode.Edit &&
          (config.panels?.side?.visible ?? true),
        placement: sidePlacement,
        collapsible: sideCollapsible,
        initiallyCollapsed:
          sideCollapsible && (config.panels?.side?.initiallyCollapsed ?? false),
      },
    },
    theme: {
      cssVars: resolveThemeCssVars(config.theme),
    },
  };
}
