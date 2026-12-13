import {
  TabUIEditorMode,
  TabUILayoutMode,
  TabUIScorePanelPlacement,
  TabUISidePanelPlacement,
  resolveTabUIConfig,
} from "../../../src/config/tabui-config";
import { ElectricGuitarTone, NoteValue } from "../../../src/notation/model";

describe("tabui-config", () => {
  it("fills defaults for empty config", () => {
    const config = resolveTabUIConfig();

    expect(config.assets.baseUrl).toBe("");
    expect(config.assets.variant).toBe("light");
    expect(config.interaction.mode).toBe(TabUIEditorMode.Edit);
    expect(config.playback).toEqual({ preloadAudio: false, samples: {} });
    expect(config.panels).toEqual({
      score: {
        visible: true,
        placement: TabUIScorePanelPlacement.Top,
      },
      side: {
        visible: true,
        placement: TabUISidePanelPlacement.Left,
        collapsible: true,
        initiallyCollapsed: false,
      },
    });
    expect(config.theme.cssVars["--tu-background-color"]).toBe("#f0f0f0");
    expect(config.theme.cssVars["--tu-font-body"]).toContain("Segoe UI");
    expect(config.theme.cssVars["--tu-font-notation"]).toContain("Roboto");
    expect(config.theme.cssVars["--tu-score-name-font-size"]).toBe("2.25rem");
    expect(config.theme.cssVars["--tu-notation-ink"]).toBe("#000000");
    expect(config.theme.cssVars["--tu-notation-bar-number"]).toBe(
      "color-mix(in srgb, var(--tu-notation-text) 55%, transparent)"
    );
    expect(config.layout).toEqual({
      mode: TabUILayoutMode.Wrapped,
      width: undefined,
      viewOnlyModeWidthThreshold: 500,
      unrestrictedModeWidthThreshold: 560,
      noteTextSize: 12,
      timeSigTextSize: 48,
      tempoTextSize: 24,
      durationsHeight: 30,
      horizontalPadding: 12,
    });
  });

  it("merges partial overrides into css vars", () => {
    const config = resolveTabUIConfig({
      assets: {
        baseUrl: "/tabui/",
        variant: "dark",
      },
      theme: {
        ui: {
          colors: {
            background: "#111111",
            text: "#eeeeee",
          },
          fonts: {
            default: {
              family: "Inter, sans-serif",
              size: "1.1rem",
            },
            scoreName: {
              family: "Georgia, serif",
              size: "2rem",
            },
          },
          radius: "12px",
        },
        notation: {
          colors: {
            ink: "#f8fafc",
            noteBackground: "#020617",
            barNumber: "#64748b",
          },
          fonts: {
            notation: "Bravura, serif",
          },
        },
      },
    });

    expect(config.assets.baseUrl).toBe("/tabui");
    expect(config.assets.variant).toBe("dark");
    expect(config.theme.cssVars["--tu-background-color"]).toBe("#111111");
    expect(config.theme.cssVars["--tu-font-color"]).toBe("#eeeeee");
    expect(config.theme.cssVars["--tu-bend-label"]).toBe("#eeeeee");
    expect(config.theme.cssVars["--tu-primary-color"]).toBe("#ffffff");
    expect(config.theme.cssVars["--tu-font-body"]).toBe("Inter, sans-serif");
    expect(config.theme.cssVars["--tu-font-body-size"]).toBe("1.1rem");
    expect(config.theme.cssVars["--tu-score-name-font-family"]).toBe(
      "Georgia, serif"
    );
    expect(config.theme.cssVars["--tu-score-name-font-size"]).toBe("2rem");
    const defaultSizeConfig = resolveTabUIConfig({
      theme: { ui: { fonts: { default: { size: "1.25rem" } } } },
    });
    expect(defaultSizeConfig.theme.cssVars["--tu-score-name-font-size"]).toBe(
      "1.25rem"
    );
    expect(config.theme.cssVars["--tu-font-notation"]).toBe("Bravura, serif");
    expect(config.theme.cssVars["--tu-border-radius"]).toBe("12px");
    expect(config.theme.cssVars["--tu-notation-ink"]).toBe("#f8fafc");
    expect(config.theme.cssVars["--tu-bend-curve"]).toBe("#f8fafc");
    expect(config.theme.cssVars["--tu-bend-handle"]).toBe("#f8fafc");
    expect(config.theme.cssVars["--tu-notation-text"]).toBe("#000000");
    expect(config.theme.cssVars["--tu-notation-bar-number"]).toBe("#64748b");
    expect(config.theme.cssVars["--tu-notation-note-background"]).toBe(
      "#020617"
    );
  });

  it("keeps caller input and separately resolved configuration independent", () => {
    const input = {
      assets: { baseUrl: " /icons/ " },
      theme: { ui: { colors: { background: "#123456" } } },
      playback: {
        samples: {
          [ElectricGuitarTone.Clean]: { url: "/samples/clean.wav" },
        },
      },
    };
    const first = resolveTabUIConfig(input);
    const second = resolveTabUIConfig(input);

    expect(input.assets.baseUrl).toBe(" /icons/ ");
    expect(first.assets.baseUrl).toBe("/icons");
    first.assets.baseUrl = "/changed";
    first.theme.cssVars["--tu-background-color"] = "#abcdef";
    const firstSample = first.playback.samples[ElectricGuitarTone.Clean];
    if (firstSample === undefined) {
      throw new Error("Expected the configured clean sample");
    }
    firstSample.url = "/changed.wav";

    expect(second.assets.baseUrl).toBe("/icons");
    expect(second.theme.cssVars["--tu-background-color"]).toBe("#123456");
    expect(second.playback.samples[ElectricGuitarTone.Clean]?.url).toBe(
      "/samples/clean.wav"
    );
    expect(input.theme.ui.colors.background).toBe("#123456");
    expect(input.playback.samples[ElectricGuitarTone.Clean].url).toBe(
      "/samples/clean.wav"
    );
    expect(resolveTabUIConfig().theme.cssVars["--tu-background-color"]).toBe(
      "#f0f0f0"
    );
  });

  it("merges combined layout overrides", () => {
    const config = resolveTabUIConfig({
      layout: {
        mode: TabUILayoutMode.SingleLine,
        width: 720,
        viewOnlyModeWidthThreshold: 600,
        unrestrictedModeWidthThreshold: 1200,
        noteTextSize: 16,
        timeSigTextSize: 50,
        tempoTextSize: 28,
        durationsHeight: 36,
        horizontalPadding: 18,
      },
    });

    expect(config.layout).toEqual({
      mode: TabUILayoutMode.SingleLine,
      width: 720,
      viewOnlyModeWidthThreshold: 600,
      unrestrictedModeWidthThreshold: 1200,
      noteTextSize: 16,
      timeSigTextSize: 50,
      tempoTextSize: 28,
      durationsHeight: 36,
      horizontalPadding: 18,
    });
  });

  it("resolves playback samples by instrument tone", () => {
    const config = resolveTabUIConfig({
      playback: {
        preloadAudio: true,
        samples: {
          [ElectricGuitarTone.Clean]: {
            url: "/samples/clean.wav",
            rootNote: {
              noteValue: NoteValue.C,
              octave: 3,
            },
          },
          [ElectricGuitarTone.Overdrive]: {
            url: "/samples/overdrive.wav",
          },
        },
      },
    });

    expect(config.playback.samples[ElectricGuitarTone.Clean]).toEqual({
      url: "/samples/clean.wav",
      rootFrequency: expect.closeTo(130.8128, 4),
    });
    expect(config.playback.samples[ElectricGuitarTone.Overdrive]).toEqual({
      url: "/samples/overdrive.wav",
      rootFrequency: expect.closeTo(82.4069, 4),
    });
    expect(config.playback.preloadAudio).toBe(true);
  });

  it.each([
    [900, 900],
    [901, 900],
    [500, -1],
    [-1, 1000],
    [NaN, 1000],
    [500, Infinity],
  ])(
    "rejects invalid responsive layout thresholds %p / %p",
    (viewOnly, unrestricted) => {
      expect(() =>
        resolveTabUIConfig({
          layout: {
            viewOnlyModeWidthThreshold: viewOnly,
            unrestrictedModeWidthThreshold: unrestricted,
          },
        })
      ).toThrow(/layout.*threshold/);
    }
  );

  it("rejects fixed widths that cannot fit view-only notation", () => {
    for (const width of [499, 0, -1, NaN, Infinity]) {
      expect(() => resolveTabUIConfig({ layout: { width } })).toThrow(
        "layout width"
      );
    }
    expect(resolveTabUIConfig({ layout: { width: 500 } }).layout.width).toBe(
      500
    );
    expect(() =>
      resolveTabUIConfig({
        layout: {
          width: 599,
          viewOnlyModeWidthThreshold: 600,
          unrestrictedModeWidthThreshold: 1000,
        },
      })
    ).toThrow("layout width");
    expect(
      resolveTabUIConfig({
        layout: {
          width: 600,
          viewOnlyModeWidthThreshold: 600,
          unrestrictedModeWidthThreshold: 1000,
        },
      }).layout.width
    ).toBe(600);
  });

  it("rejects an invalid layout mode at the runtime boundary", () => {
    const config = { layout: {} };
    Reflect.set(config.layout, "mode", "invalid");

    expect(() => resolveTabUIConfig(config)).toThrow("layout mode");
  });

  it("rejects an invalid interaction mode at the runtime boundary", () => {
    const config = { interaction: {} };
    Reflect.set(config.interaction, "mode", "invalid");

    expect(() => resolveTabUIConfig(config)).toThrow("interaction mode");
  });

  it("rejects an invalid asset variant at the runtime boundary", () => {
    const config = { assets: {} };
    Reflect.set(config.assets, "variant", "invalid");

    expect(() => resolveTabUIConfig(config)).toThrow("asset variant");
  });

  it("rejects invalid panel placements at the runtime boundary", () => {
    const scoreConfig = { panels: { score: {} } };
    Reflect.set(scoreConfig.panels.score, "placement", "invalid");
    const sideConfig = { panels: { side: {} } };
    Reflect.set(sideConfig.panels.side, "placement", "invalid");

    expect(() => resolveTabUIConfig(scoreConfig)).toThrow("score panel");
    expect(() => resolveTabUIConfig(sideConfig)).toThrow("side panel");
  });

  it.each([
    "noteTextSize",
    "timeSigTextSize",
    "tempoTextSize",
    "durationsHeight",
  ])("rejects a non-positive %s", (name) => {
    for (const value of [0, -1]) {
      const layout = {};
      Reflect.set(layout, name, value);

      expect(() => resolveTabUIConfig({ layout })).toThrow(name);
    }
  });

  it.each([
    "noteTextSize",
    "timeSigTextSize",
    "tempoTextSize",
    "durationsHeight",
    "horizontalPadding",
  ])("rejects a non-finite %s", (name) => {
    for (const value of [NaN, Infinity, -Infinity]) {
      const layout = {};
      Reflect.set(layout, name, value);

      expect(() => resolveTabUIConfig({ layout })).toThrow(name);
    }
  });

  it("rejects negative horizontal padding", () => {
    const layout = {};
    Reflect.set(layout, "horizontalPadding", -1);

    expect(() => resolveTabUIConfig({ layout })).toThrow("horizontalPadding");
    expect(
      resolveTabUIConfig({ layout: { horizontalPadding: 0 } }).layout
        .horizontalPadding
    ).toBe(0);
  });

  it("rejects an unknown playback sample tone", () => {
    const samples = {};
    Reflect.set(samples, "Unknown tone", { url: "/samples/unknown.wav" });

    expect(() => resolveTabUIConfig({ playback: { samples } })).toThrow(
      "sample tone"
    );
  });

  it.each([null, [], "sample"])(
    "rejects a non-object playback sample entry: %p",
    (sample) => {
      const samples = {};
      Reflect.set(samples, ElectricGuitarTone.Clean, sample);

      expect(() => resolveTabUIConfig({ playback: { samples } })).toThrow(
        "sample config must be an object"
      );
    }
  );

  it.each([undefined, null, 42, {}])(
    "rejects a playback sample with an invalid URL: %p",
    (url) => {
      const samples = {};
      Reflect.set(samples, ElectricGuitarTone.Clean, { url });

      expect(() => resolveTabUIConfig({ playback: { samples } })).toThrow(
        "sample URL must be a string"
      );
    }
  );

  it("hides the editing side panel by default in view-only mode", () => {
    const config = resolveTabUIConfig({
      interaction: { mode: TabUIEditorMode.ViewOnly },
    });

    expect(config.interaction.mode).toBe(TabUIEditorMode.ViewOnly);
    expect(config.panels.score.visible).toBe(true);
    expect(config.panels.side.visible).toBe(false);
  });

  it("omits the editing side panel in view-only mode", () => {
    const config = resolveTabUIConfig({
      interaction: { mode: TabUIEditorMode.ViewOnly },
      panels: {
        score: {
          visible: false,
          placement: TabUIScorePanelPlacement.Bottom,
        },
        side: {
          visible: true,
          placement: TabUISidePanelPlacement.Right,
          collapsible: false,
          initiallyCollapsed: true,
        },
      },
    });

    expect(config.panels).toEqual({
      score: {
        visible: false,
        placement: TabUIScorePanelPlacement.Bottom,
      },
      side: {
        visible: false,
        placement: TabUISidePanelPlacement.Right,
        collapsible: false,
        initiallyCollapsed: false,
      },
    });
  });

  it("resolves an initially collapsed side panel when collapsible", () => {
    const config = resolveTabUIConfig({
      panels: {
        side: { initiallyCollapsed: true },
      },
    });

    expect(config.panels.side.collapsible).toBe(true);
    expect(config.panels.side.initiallyCollapsed).toBe(true);
  });

  it("resolves score limits with defaults, overrides, and Infinity", () => {
    expect(resolveTabUIConfig().limits).toEqual({
      maxMasterBarCount: 5000,
      maxTrackCount: 64,
    });
    expect(
      resolveTabUIConfig({
        limits: { maxMasterBarCount: 10, maxTrackCount: Infinity },
      }).limits
    ).toEqual({ maxMasterBarCount: 10, maxTrackCount: Infinity });
  });

  it.each([0, -1, 2.5, NaN])("rejects score limit %p", (value) => {
    expect(() =>
      resolveTabUIConfig({ limits: { maxMasterBarCount: value } })
    ).toThrow(
      "TabUIEditor limits maxMasterBarCount must be a positive integer or Infinity"
    );
    expect(() =>
      resolveTabUIConfig({ limits: { maxTrackCount: value } })
    ).toThrow(
      "TabUIEditor limits maxTrackCount must be a positive integer or Infinity"
    );
  });
});
