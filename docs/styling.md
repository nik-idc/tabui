# Styling TabUI

This guide is for developers who want TabUI to match the look of their app. To
set up the editor itself, see [Embedding TabUI](embedding.md).

TabUI's styles ship in `@atikincode/tabui/styles.css`. Every visual setting is a
CSS custom property, called a theme token. A host app changes the editor's look
by setting these tokens; it doesn't need to override TabUI's own CSS rules.

## Set theme tokens

You can set the tokens in two ways, and mix them:

- **From CSS.** Set tokens on the editor's host element:

  ```css
  .tu-editor {
    --tu-color-background: transparent;
    --tu-padding: 0;
    --tu-color-accent: #4f46e5;
    --tu-font-family: "Inter", sans-serif;
  }
  ```

- **From the `theme` config.** Each field sets one token, and TypeScript checks
  the field names:

  ```ts
  const editor = new TabUIEditor(root, score, {
    theme: {
      ui: { colors: { accent: "#4f46e5" }, padding: "0" },
      notation: { strokeWidth: 1.25 },
    },
  });
  ```

## How CSS and config values combine

Both ways set the same custom properties on the same host element, at different
priorities. From highest to lowest:

1. **The `theme` config.** TabUI sets these values as inline styles on the host
   element, so they win over any stylesheet rule.
2. **Host CSS.** A rule such as `.tu-editor { ... }` wins over TabUI's
   defaults.
3. **TabUI's defaults.** They're declared in `:where(.tu-editor)`, which has
   zero specificity, so any host rule that targets the editor wins regardless
   of stylesheet order.

Set each token in one place, so the two don't compete. CSS suits values that
stay fixed or follow your app's own classes, such as a dark-mode class on a
parent. The config suits values that exist only in JavaScript, such as a color
the user picks.

Set the tokens on the host element itself, not on an ancestor. TabUI declares
every token on the host element, so a value on `:root` or a parent doesn't
reach it.

## Switch themes at runtime

To switch themes at runtime, for example between light and dark, call
`editor.setTheme(theme)`. It takes the same shape as the `theme` config and
replaces the previous one. Values it omits fall back to host CSS, or to TabUI's
defaults. Setting a theme doesn't recreate the editor.

A CSS-only setup doesn't need `setTheme()`: a rule such as
`.dark .tu-editor { --tu-color-background: #1b1b1f; }` switches with the host
app's own dark-mode class.

## Theme tokens

These tokens are the public styling API. Renaming or removing one is a
breaking change and is noted in the release notes. Class names are internal and
may change in any release.

| Token                                | Config field                         | Default                 | Use                                                                       |
| ------------------------------------ | ------------------------------------ | ----------------------- | ------------------------------------------------------------------------- |
| `--tu-color-background`              | `ui.colors.background`               | `#f0f0f0`               | Editor background                                                         |
| `--tu-color-surface`                 | `ui.colors.surface`                  | `#ffffff`               | Panels and controls                                                       |
| `--tu-color-surface-alt`             | `ui.colors.surfaceAlt`               | `#e0e0e0`               | Secondary surfaces                                                        |
| `--tu-color-border`                  | `ui.colors.border`                   | `#cccccc`               | Borders and the bend-editor grid                                          |
| `--tu-color-text`                    | `ui.colors.text`                     | `#333333`               | Interface text and icons                                                  |
| `--tu-color-text-muted`              | `ui.colors.textMuted`                | faded interface text    | Placeholders and secondary labels                                         |
| `--tu-color-hover`                   | `ui.colors.hover`                    | `#d1d1d1`               | Hovered controls                                                          |
| `--tu-color-applied`                 | `ui.colors.applied`                  | `#21212114`             | Active or applied controls                                                |
| `--tu-color-accent`                  | `ui.colors.accent`                   | selection stroke        | Focused inputs                                                            |
| `--tu-color-backdrop`                | `ui.colors.backdrop`                 | `rgb(0 0 0 / 0.35)`     | Behind modal dialogs                                                      |
| `--tu-shadow-color`                  | `ui.colors.shadow`                   | `#000000`               | Base color of shadows; `transparent` removes them                         |
| `--tu-radius`                        | `ui.radius`                          | `8px`                   | Corner radius; smaller and larger radii scale from it                     |
| `--tu-font-family`                   | `ui.fonts.default.family`            | `system-ui, sans-serif` | Interface font                                                            |
| `--tu-font-size`                     | `ui.fonts.default.size`              | `1rem`                  | Interface font size; headings scale from it                               |
| `--tu-score-name-font-family`        | `ui.fonts.scoreName.family`          | interface font          | Score title font                                                          |
| `--tu-score-name-font-size`          | `ui.fonts.scoreName.size`            | 2.25 × interface size   | Score title size                                                          |
| `--tu-focus-outline`                 | `ui.focusOutline`                    | `2px solid` text color  | Outline of focused controls                                               |
| `--tu-padding`                       | `ui.padding`                         | `1rem`                  | Space inside the editor's outer edge                                      |
| `--tu-gap`                           | `ui.gap`                             | `0.5rem`                | Space between panels                                                      |
| `--tu-transition-duration`           | `ui.transitionDuration`              | `0.3s`                  | Hover and state transitions; `0s` with reduced motion                     |
| `--tu-notation-font-family`          | `notation.fonts.notation`            | `system-ui, sans-serif` | Notation text                                                             |
| `--tu-notation-stroke-width`         | `notation.strokeWidth`               | `1`                     | Notation lines; thicker lines are 1.5 times this                          |
| `--tu-notation-ink`                  | `notation.colors.ink`                | `#000000`               | Notation lines and symbols                                                |
| `--tu-notation-text`                 | `notation.colors.text`               | `#000000`               | Fret numbers and labels                                                   |
| `--tu-notation-bar-number`           | `notation.colors.barNumber`          | subdued notation text   | Bar numbers                                                               |
| `--tu-notation-note-background`      | `notation.colors.noteBackground`     | `#ffffff`               | Behind fret numbers                                                       |
| `--tu-notation-selection-stroke`     | `notation.colors.selectionStroke`    | `#f97316`               | Selection outline                                                         |
| `--tu-notation-selection-fill`       | `notation.colors.selectionFill`      | `#ffffff80`             | Selection fill                                                            |
| `--tu-notation-selection-block-fill` | `notation.colors.selectionBlockFill` | `#80808080`             | Fill of a multi-beat selection; the config's `selectionFill` also sets it |
| `--tu-notation-cursor`               | `notation.colors.cursor`             | `#7e22ce`               | Editing and playback cursor                                               |
| `--tu-notation-danger`               | `notation.colors.danger`             | `#dc2626`               | Overfilled and underfilled bars                                           |

Notation font sizes and spacing are layout settings, not tokens. See
[Layout and panels](embedding.md#layout-and-panels).

Choose contrasting colors for text and backgrounds, and for the selection and
cursor against the notation background.

## Icons

### Bundled icons

Default SVG icons are bundled as data URLs, so no public asset folder or
external hosting is needed. Icons take the interface text color
([`--tu-color-text`](#theme-tokens)).

**All default icons are 100% made by me in Inkscape.**

### Custom and hosted icons

To use externally hosted or custom icons, set `assets.baseUrl` to their public
folder URL. That folder must contain the matching `img` subfolder. An omitted or
empty base URL uses bundled icons. The original SVG files are still exported
under `@atikincode/tabui/assets/*`.

TabUI uses each icon as a CSS mask and paints it in the theme color, so a custom
icon needs only a shape: draw it in one solid color on a transparent background.
Its own colors are ignored.

Apps with a Content Security Policy must allow `data:` in `img-src` to display
bundled icons, or use a permitted external icon base URL instead.
