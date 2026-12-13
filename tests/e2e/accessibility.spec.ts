import { expect, test } from "@playwright/test";

for (const theme of ["paper", "midnight"]) {
  test(`top buttons match voice button interaction styles in ${theme}`, async ({
    page,
  }) => {
    await page.goto(`/tabui/?fixture=empty&theme=${theme}`);
    // Compare static interaction states instead of transient transition frames.
    await page.addStyleTag({
      content:
        "#tabui-editor .tu-icon-button, #tabui-editor .tu-icon-button .tu-icon {" +
        " transition: none !important; animation: none !important; }",
    });
    const editor = page.locator("#tabui-editor");
    const loop = editor.getByRole("button", { name: "Loop", exact: true });
    const voice = editor.getByRole("button", { name: "Voice 1", exact: true });
    const styles = (button: typeof loop) =>
      button.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          radius: style.borderRadius,
          background: style.backgroundColor,
          shadow: style.boxShadow,
          outline: style.outline,
          outlineWidth: style.outlineWidth,
          outlineOffset: style.outlineOffset,
        };
      });

    await loop.click();
    await page.mouse.move(0, 0);
    await expect(loop).toHaveAttribute("aria-pressed", "true");
    const selected = await styles(voice);
    await expect.poll(() => styles(loop)).toEqual(selected);

    await voice.hover();
    const selectedHover = await styles(voice);
    await loop.hover();
    await expect(loop).toHaveCSS("background-color", selectedHover.background);
    await loop.click();
    await expect(loop).toHaveAttribute("aria-pressed", "false");
    const otherVoice = editor.getByRole("button", {
      name: "Voice 2",
      exact: true,
    });
    await otherVoice.hover();
    await expect(otherVoice).toHaveCSS(
      "transform",
      "matrix(1.1, 0, 0, 1.1, 0, 0)"
    );
    await expect(otherVoice).not.toHaveCSS(
      "background-color",
      selected.background
    );
    const hover = await styles(otherVoice);
    await loop.hover();
    await expect(loop).toHaveCSS("background-color", hover.background);
    await page.mouse.move(0, 0);
    await loop.click();
    await expect(loop).toHaveAttribute("aria-pressed", "true");
    await loop.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(loop).toBeFocused();
    const focused = await styles(loop);
    await voice.focus();
    await expect(voice).toHaveCSS("border-radius", focused.radius);
    await expect(voice).toHaveCSS("outline", focused.outline);
    await expect(voice).toHaveCSS("outline-width", focused.outlineWidth);
    await expect(voice).toHaveCSS("outline-offset", focused.outlineOffset);
    expect(focused.outline).not.toContain("none");
    expect(focused.outlineWidth).toBe("2px");
    await expect(loop.locator(".tu-icon")).toHaveCSS(
      "border-radius",
      focused.radius
    );
  });
}

test("announces the tempo when it opens and changes", async ({ page }) => {
  await page.goto("/tabui/?fixture=empty");
  const editor = page.locator("#tabui-editor");
  await editor.getByRole("button", { name: "Tempo", exact: true }).click();
  const dialog = editor.getByRole("dialog", { name: "Tempo", exact: true });
  const region = dialog.getByRole("status");
  const increase = dialog.getByRole("button", {
    name: "Increase tempo by 1 BPM",
    exact: true,
  });
  await expect(region).toHaveText("Tempo 120 beats per minute");
  await expect(region).toHaveAttribute("aria-live", "polite");
  await expect(region).toHaveAttribute("aria-atomic", "true");
  await increase.focus();
  await page.keyboard.press("Space");
  await expect(region).toHaveText("Tempo 121 beats per minute");
});

test("announces only the changed bar after tempo confirmation", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  await editor.locator('[id^="note-rect-"]').first().click();
  await editor.getByRole("button", { name: "Tempo", exact: true }).click();
  const dialog = editor.getByRole("dialog", { name: "Tempo", exact: true });
  await dialog.getByRole("button", { name: "Increase tempo by 1 BPM" }).click();
  await dialog.getByRole("button", { name: "Confirm", exact: true }).click();

  await expect(dialog).toBeHidden();
  await expect(editor.locator(".tu-announcement-host")).toHaveText(
    "Bar 1, 4/4, 91 BPM, Beat 1, quarter, String 1, empty."
  );
});

test("does not automatically announce unchanged or cancelled tempo", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  const announcement = editor.locator(".tu-announcement-host");
  for (const change of [false, true]) {
    await editor.getByRole("button", { name: "Tempo", exact: true }).click();
    const dialog = editor.getByRole("dialog", { name: "Tempo", exact: true });
    if (change) {
      await dialog
        .getByRole("button", { name: "Increase tempo by 1 BPM" })
        .click();
    }
    await dialog
      .getByRole("button", { name: change ? "Cancel" : "Confirm", exact: true })
      .click();
    await expect(dialog).toBeHidden();
    // Include deferred announcement and animation-frame work before checking silence.
    await page.clock.runFor(100);
    await expect(announcement).toHaveText("");
  }
});

test("icon buttons expose state and are focusable", async ({ page }) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  await editor.locator('[id^="note-rect-"]').first().click();
  await page.keyboard.press("5");
  for (const name of ["Play", "Loop", "Palm Mute", "Bend"]) {
    const button = editor.getByRole("button", { name, exact: true });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await button.focus();
    await expect(button).toBeFocused();
  }
  for (const name of ["Loop", "Palm Mute"]) {
    const button = editor.getByRole("button", { name, exact: true });
    await button.focus();
    await page.keyboard.press("Space");
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(button).toHaveAttribute("aria-pressed", "false");
  }

  const firstBar = editor.getByRole("button", { name: "First bar" });
  await expect(firstBar).toHaveJSProperty("tabIndex", 0);
  await firstBar.focus();
  await expect(firstBar).toBeFocused();
});

for (const fixture of ["empty", "feature_showcase"] as const) {
  test(`announces notation on ${fixture} skip-link entrance`, async ({
    page,
  }) => {
    await page.goto(`/tabui/?fixture=${fixture}`);
    const editor = page.locator("#tabui-editor");
    const notation = editor.locator(".tu-notation-viewport");
    const status = editor.getByRole("status");
    await expect(status).toHaveText("");

    const skipLink = editor.getByRole("link", { name: "Skip to notation" });
    await skipLink.focus();
    await page.keyboard.press("Enter");

    await expect(notation).toBeFocused();
    await expect(status).toHaveText(
      fixture === "empty"
        ? "Track Track 1, Bar 1, 4/4, 120 BPM, Beat 1, quarter, String 1, rest."
        : "Track Clean rhythm, Bar 1, 4/4, 90 BPM, Beat 1, quarter, String 1, empty."
    );
  });

  test(`announces notation on ${fixture} Tab entrance`, async ({ page }) => {
    await page.goto(`/tabui/?fixture=${fixture}`);
    const editor = page.locator("#tabui-editor");
    const notation = editor.locator(".tu-notation-viewport");
    const status = editor.getByRole("status");
    await expect(status).toHaveText("");

    await notation.evaluate((element) => {
      const before = document.createElement("button");
      before.textContent = "Before notation";
      element.before(before);
    });
    await page.getByRole("button", { name: "Before notation" }).focus();
    await page.keyboard.press("Tab");

    await expect(notation).toBeFocused();
    await expect(status).toHaveText(
      fixture === "empty"
        ? "Track Track 1, Bar 1, 4/4, 120 BPM, Beat 1, quarter, String 1, rest."
        : "Track Clean rhythm, Bar 1, 4/4, 90 BPM, Beat 1, quarter, String 1, empty."
    );
  });
}

test("announces the selected context when entering notation with the mouse", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  const notation = editor.locator(".tu-notation-viewport");
  const note = editor.locator('[id^="note-rect-"]:visible').first();

  await note.click();

  await expect(notation).toBeFocused();
  await expect(editor.getByRole("status")).toHaveText(
    "Track Clean rhythm, Bar 1, 4/4, 90 BPM, " +
      "Beat 1, quarter, String 1, empty."
  );
});

test("announces the repeat count when a step button gets focus", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=empty");
  const editor = page.locator("#tabui-editor");
  await editor.getByRole("button", { name: "Repeat End", exact: true }).click();
  const dialog = editor.getByRole("dialog", { name: "Repeat count" });
  const region = dialog.getByRole("status");
  const increase = dialog.getByRole("button", {
    name: "Increase repeat count by 1",
    exact: true,
  });
  await increase.press("Space");
  await expect(region).toHaveText("Repeat count 3");
  const input = dialog.getByRole("spinbutton", { name: "Repeat count" });
  await input.fill("4");
  await expect(region).toHaveText("Repeat count 3");
  await increase.focus();
  await expect(region).toHaveText("Repeat count 4");
  await expect(increase).toBeFocused();
});

test("Tab and Shift+Tab move through and out of editor controls", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  const firstBar = editor.getByRole("button", { name: "First bar" });
  const previousBar = editor.getByRole("button", { name: "Prev bar" });

  await firstBar.focus();
  await page.keyboard.press("Tab");
  await expect(previousBar).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(firstBar).toBeFocused();

  await page.evaluate(() => {
    const before = document.createElement("button");
    before.textContent = "Before editor";
    const after = document.createElement("button");
    after.textContent = "After editor";
    const editor = document.querySelector("#tabui-editor");
    editor?.before(before);
    editor?.after(after);
  });

  const beforeEditor = page.getByRole("button", { name: "Before editor" });
  const skipLink = editor.getByRole("link", { name: "Skip to notation" });
  await beforeEditor.focus();
  await page.keyboard.press("Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    editor.getByRole("button", { name: "Loop", exact: true })
  ).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(beforeEditor).toBeFocused();

  const tracks = editor.getByRole("button", { name: "Tracks" });
  const newTrack = editor.getByRole("button", { name: "New track" });
  await newTrack.focus();
  await page.keyboard.press("Tab");
  await expect(tracks).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(newTrack).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(editor.getByRole("button", { name: "Copy" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(newTrack).toBeFocused();

  const afterEditor = page.getByRole("button", { name: "After editor" });
  const tabStops = editor.locator(
    "button:visible:not(:disabled), input:visible:not(:disabled), " +
      "select:visible:not(:disabled), textarea:visible:not(:disabled), " +
      "[tabindex]:visible:not([tabindex='-1']), " +
      ".tu-notation-viewport:visible, summary:visible"
  );
  const tabStopCount = await tabStops.count();
  let exitedEditor = false;
  await page.exposeFunction("onEditorExit", () => {
    exitedEditor = true;
  });
  // Observe native focus once instead of resolving the exit button per Tab.
  await afterEditor.evaluate((element) => {
    element.addEventListener(
      "focusin",
      () => {
        const observer = window as unknown as Window & {
          onEditorExit: () => Promise<void>;
        };
        void observer.onEditorExit();
      },
      { once: true }
    );
  });
  for (let i = 0; i <= tabStopCount && !exitedEditor; i++) {
    await page.keyboard.press("Tab");
  }
  await expect(afterEditor).toBeFocused();
  // The score header fields come after the notation, top to bottom.
  const headerFields = ["Score name", "Artist", "Album", "Release date"].map(
    (name) => editor.getByRole("textbox", { name, exact: true })
  );
  for (const field of headerFields.toReversed()) {
    await page.keyboard.press("Shift+Tab");
    await expect(field).toBeFocused();
  }
  await page.keyboard.press("Shift+Tab");
  await expect(editor.locator(".tu-notation-viewport")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(editor.locator(".tu-notation-viewport")).toBeFocused();
  for (const field of headerFields) {
    await page.keyboard.press("Tab");
    await expect(field).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(afterEditor).toBeFocused();
});

test("basic controls expose accessible names and native behavior", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  const controls = editor.locator(
    "button:visible, input:visible, select:visible, textarea:visible"
  );
  const controlCount = await controls.count();
  expect(controlCount).toBeGreaterThan(0);
  for (let i = 0; i < controlCount; i++) {
    await expect(controls.nth(i)).toHaveAccessibleName(/\S/);
  }

  await expect(
    editor.getByRole("textbox", { name: "Score name" })
  ).toBeVisible();
  await expect(
    editor.getByRole("slider", { name: "Master volume" })
  ).toBeVisible();
  await expect(
    editor.getByRole("slider", { name: "Master panning" })
  ).toBeVisible();

  const tracks = editor.getByRole("button", { name: "Tracks" });
  await expect(tracks).toHaveAttribute("aria-expanded", "false");
  await tracks.focus();
  await page.keyboard.press("Space");
  await expect(tracks).toHaveAttribute("aria-expanded", "true");
  const expandedControlCount = await controls.count();
  expect(expandedControlCount).toBeGreaterThan(controlCount);
  for (let i = 0; i < expandedControlCount; i++) {
    await expect(controls.nth(i)).toHaveAccessibleName(/\S/);
  }

  for (const name of [
    "Clean rhythm",
    "Bass",
    "Clean lead",
    "Distortion rhythm",
    "Distortion lead",
  ]) {
    await expect(
      editor.getByRole("group", { name: `Track: ${name}`, exact: true })
    ).toBeVisible();
    await expect(
      editor.getByRole("slider", { name: `${name} volume` })
    ).toBeVisible();
    await expect(
      editor.getByRole("slider", { name: `${name} panning` })
    ).toBeVisible();
  }

  const rhythmTrack = editor.getByRole("group", {
    name: "Track: Clean rhythm",
    exact: true,
  });
  await expect(rhythmTrack).toHaveAttribute("aria-current", "true");
  await expect(
    editor.getByRole("textbox", { name: "Clean rhythm name", exact: true })
  ).toBeVisible();
  await expect(
    editor.getByRole("button", { name: "Move Clean rhythm up" })
  ).toBeDisabled();
  await rhythmTrack.focus();
  await page.keyboard.press("Tab");
  await expect(
    editor.getByRole("button", { name: "Move Clean rhythm down" })
  ).toBeFocused();
});

test("provides icon tooltips on hover and keyboard focus", async ({ page }) => {
  await page.goto("/tabui/?fixture=empty");
  const editor = page.locator("#tabui-editor");
  const play = editor.getByRole("button", { name: "Play", exact: true });
  // Firefox preserves this attr() expression; Chromium returns its resolved text.
  const tooltipContent = (button: typeof play) =>
    button.evaluate((element) => {
      const content = getComputedStyle(element, "::after").content;
      return content === "attr(data-tooltip)"
        ? JSON.stringify(element.getAttribute("data-tooltip"))
        : content;
    });

  await play.hover();
  await expect(play).toHaveAttribute("title", "Play");
  await expect(play).toHaveAttribute("data-tooltip", "Play");
  await expect
    .poll(() =>
      play.evaluate((element) => getComputedStyle(element, "::after").display)
    )
    .toBe("block");
  await page.mouse.move(0, 0);
  await page.keyboard.press("Tab");
  await play.focus();
  await expect(play).toBeFocused();
  await expect
    .poll(() =>
      play.evaluate((element) => getComputedStyle(element, "::after").display)
    )
    .toBe("block");
  await expect.poll(() => tooltipContent(play)).toBe('"Play"');

  for (const [name, tooltip] of [
    ["Tempo", "Tempo (m)"],
    ["Repeat End", "Repeat end (Shift+r)"],
    ["Time Signature", "Time Signature (Shift+m)"],
    ["Whole note", "1/1 note (+/−)"],
    ["Voice 1", "Voice 1 (Shift+v)"],
  ]) {
    const button = editor.getByRole("button", { name, exact: true });
    await button.hover();
    await expect(button).toHaveAttribute("title", tooltip);
    await expect(button).toHaveAttribute("data-tooltip", tooltip);
    await expect
      .poll(() =>
        button.evaluate(
          (element) => getComputedStyle(element, "::after").display
        )
      )
      .toBe("block");
    await page.mouse.move(0, 0);
    await page.keyboard.press("Tab");
    await button.focus();
    await expect(button).toBeFocused();
    await expect
      .poll(() =>
        button.evaluate(
          (element) => getComputedStyle(element, "::after").display
        )
      )
      .toBe("block");
    await expect
      .poll(() => tooltipContent(button))
      .toBe(JSON.stringify(tooltip));
    await expect(button).toHaveAccessibleName(name);
  }
});

test("new track string-count actions update per-string tuning labels", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=empty");
  const editor = page.locator("#tabui-editor");
  await editor.getByRole("button", { name: "New track" }).click();
  const dialog = editor.getByRole("dialog", { name: "New track" });
  const value = dialog.locator(".tu-nt-string-count-value");

  for (const action of [
    "Decrease string count by 1",
    "Increase string count by 1",
    "Increase string count by 1",
  ]) {
    await dialog.getByRole("button", { name: action, exact: true }).click();
  }
  await expect(value).toHaveText("Strings: 7");
  await expect(dialog.locator(".tu-nt-tuning-string")).toHaveCount(7);
  await dialog
    .getByRole("button", {
      name: "Raise string 7 by 1 semitone",
      exact: true,
    })
    .press("Space");
  await expect(dialog.getByRole("status")).toHaveText("String 7: C2");
  await dialog
    .getByRole("button", {
      name: "Raise string 1 by 1 semitone",
      exact: true,
    })
    .press("Space");
  await expect(dialog.getByRole("status")).toHaveText("String 1: F4");
});

test("announces tuning changes without moving keyboard focus", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  await editor.getByRole("button", { name: /^Tracks ·/ }).click();
  for (const opener of ["New track", "Clean rhythm settings"]) {
    await editor.getByRole("button", { name: /^Tracks ·/ }).click();
    await editor.getByRole("button", { name: opener, exact: true }).click();
    const dialog = editor.getByRole("dialog");
    const region = dialog.getByRole("status");
    const raise = dialog.getByRole("button", {
      name: "Raise string 1 by 1 semitone",
      exact: true,
    });
    if (opener === "Clean rhythm settings") {
      const keepFrets = dialog.getByRole("button", {
        name: "Keep frets",
        exact: true,
      });
      const transpose = dialog.getByRole("button", {
        name: "Transpose",
        exact: true,
      });
      await expect(keepFrets).toBeVisible();
      await expect(transpose).toBeVisible();
      await expect(keepFrets).toBeDisabled();
      await expect(transpose).toBeDisabled();
      await raise.click();
      await expect(keepFrets).toBeEnabled();
      await expect(transpose).toBeEnabled();
      await dialog
        .getByRole("button", {
          name: "Lower string 1 by 1 semitone",
          exact: true,
        })
        .click();
      await expect(keepFrets).toBeDisabled();
      await expect(transpose).toBeDisabled();
    }
    await raise.focus();
    await expect(region).toHaveText("String 1: E4");
    await page.keyboard.press("Space");
    await expect(region).toHaveText("String 1: F4");
    await expect(raise).toBeFocused();
    await dialog
      .getByRole("button", {
        name: "Lower all strings by 1 semitone",
        exact: true,
      })
      .click();
    // The showcase rhythm track is in drop D; a new track uses standard tuning.
    const lowString = opener === "New track" ? "D sharp 2" : "C sharp 2";
    await expect(region).toHaveText(
      `Tuning, strings 6 to 1: ${lowString}, G sharp 2, C sharp 3, F sharp 3, A sharp 3, E4`
    );
    await page.keyboard.press("Escape");
  }
});

test("names a delete confirmation with the track being deleted", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  await editor.getByRole("button", { name: /^Tracks ·/ }).click();
  const removeRhythm = editor.getByRole("button", {
    name: "Remove Clean rhythm",
    exact: true,
  });
  await removeRhythm.click();
  const dialog = editor.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName(
    'Are you sure you want to delete track "Clean rhythm"?'
  );
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(removeRhythm).toBeVisible();
  await expect(editor.locator('.tu-track-controls[role="group"]')).toHaveCount(
    5
  );
});

test("reaches the track list after Paste and moves between rows with arrows", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  await editor.getByRole("button", { name: /^Tracks ·/ }).click();
  const rows = editor.locator(".tu-track-controls");
  await expect(rows.nth(1)).toBeVisible();
  await expect(rows.nth(0)).toHaveAttribute("aria-current", "true");

  await editor.getByRole("button", { name: "Paste", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(rows.nth(0)).toBeFocused();

  // Arrows move focus between rows without selecting a track.
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await expect(rows.nth(1)).toHaveAttribute("aria-current", "false");
  await expect(rows.nth(0)).toHaveAttribute("aria-current", "true");

  // They also work from a button inside a row.
  await rows.nth(1).locator(".tu-track-mute-button").focus();
  await page.keyboard.press("ArrowUp");
  await expect(rows.nth(0)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(rows.nth(0)).toBeFocused();
});

test("Alt+Up and Alt+Down move focus between editor sections", async ({
  page,
}) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  const notation = editor.locator(".tu-notation-viewport");
  await editor.locator('[id^="note-rect-"]').first().click();
  await expect(notation).toBeFocused();

  // Names the labeled group, or the control, that holds focus.
  const focusedSection = () =>
    page.evaluate(() => {
      const active = document.activeElement;
      if (active?.classList.contains("tu-notation-viewport")) {
        return "Notation";
      }
      return (
        active
          ?.closest("[role=group][aria-label]")
          ?.getAttribute("aria-label") ??
        active?.getAttribute("aria-label") ??
        ""
      );
    });

  const visited: string[] = [];
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Alt+ArrowDown");
    visited.push(await focusedSection());
  }
  expect(visited).toEqual([
    "Playback",
    "Score and editing",
    "Collapse side panel",
    "Fret",
    "Duration",
    "Beat",
    "Voices",
    "Techniques",
    "Measure",
    "Staff",
    "Score details",
    "Notation",
  ]);

  await page.keyboard.press("Alt+ArrowUp");
  expect(await focusedSection()).toBe("Score details");
  await page.keyboard.press("Alt+ArrowUp");
  expect(await focusedSection()).toBe("Staff");

  // Escape returns to the notation and reads the position.
  await page.keyboard.press("Escape");
  await expect(notation).toBeFocused();
  await expect(editor.getByRole("status")).toContainText("Track Clean rhythm");

  // An open track list is a section too.
  await editor.getByRole("button", { name: /^Tracks ·/ }).click();
  await editor.getByRole("button", { name: "Set selection anchor" }).focus();
  // Focus lands on the first track row.
  await page.keyboard.press("Alt+ArrowDown");
  expect(await focusedSection()).toBe("Track: Clean rhythm");
});

test("W reads a full recap of the selection", async ({ page }) => {
  await page.goto("/tabui/?fixture=feature_showcase");
  const editor = page.locator("#tabui-editor");
  await editor.locator('[id^="note-rect-"]').first().click();
  const status = editor.getByRole("status");

  await page.keyboard.press("w");
  await expect(status).toContainText("Track Clean rhythm, 1 of");
  await expect(status).toContainText("Staff 1 of 1, voice 1.");
  await expect(status).toContainText("Bar 1 of");
  await expect(status).toContainText("String 1, empty.");
});
