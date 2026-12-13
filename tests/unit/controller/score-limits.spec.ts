import { TabUILayoutMode } from "../../../src/config/tabui-config";
import { TrackController } from "../../../src/notation/controller/track-controller";
import {
  Guitar,
  GuitarNote,
  NoteDuration,
  Score,
  ScoreLimits,
  VoiceBar,
} from "../../../src/notation/model";
import { createBeat } from "../model/helpers";
import { required } from "../required";
import { TEST_LAYOUT_DIMENSIONS } from "./helpers";

/** Creates an editing controller for the first track with the given limits. */
function createController(
  score: Score,
  limits: Partial<ScoreLimits>
): TrackController {
  return new TrackController(
    score.tracks[0],
    TEST_LAYOUT_DIMENSIONS,
    undefined,
    true,
    undefined,
    TabUILayoutMode.Wrapped,
    { maxMasterBarCount: 5000, maxTrackCount: 64, ...limits }
  );
}

/** Fills the first bar with one whole note, so pasting it needs a new bar. */
function fillFirstBar(score: Score): VoiceBar<Guitar> {
  const voiceBar = required(
    score.tracks[0].staves[0].bars[0].getVoiceBar(1)
  ) as VoiceBar<Guitar>;
  const beat = createBeat(voiceBar, NoteDuration.Whole);
  voiceBar.beats.splice(0, voiceBar.beats.length, beat);
  voiceBar.rebuildTiming();
  beat.makeBeatWithNotes();
  (required(beat.notes)[0] as GuitarNote).setFret(3);
  return voiceBar;
}

describe("score limits in the editor", () => {
  test("doesn't add bars past the bar limit", () => {
    const score = new Score();
    score.appendMasterBar();
    const controller = createController(score, { maxMasterBarCount: 2 });

    controller.appendBar();
    controller.insertBarBeforeSelected();
    controller.insertBarAfterSelected();

    expect(score.masterBars).toHaveLength(2);
    expect(controller.canUndo).toBe(false);
  });

  test("adds bars below the bar limit", () => {
    const score = new Score();
    const controller = createController(score, { maxMasterBarCount: 2 });

    controller.appendBar();

    expect(score.masterBars).toHaveLength(2);
    expect(controller.canUndo).toBe(true);
  });

  test("rolls back a paste that would go over the bar limit", () => {
    const score = new Score();
    const voiceBar = fillFirstBar(score);
    const controller = createController(score, { maxMasterBarCount: 1 });
    controller.trackElement.update();
    const beat = voiceBar.beats[0];
    controller.selectBeat(
      required(controller.trackElement.getBeatElement(beat))
    );
    const clipboard = required(controller.copy());
    controller.clearSelection();
    controller.selectNoteElement(
      required(controller.trackElement.getBeatElement(beat)).noteElements[0]
    );

    expect(controller.paste(clipboard)).toBe(false);

    expect(score.masterBars).toHaveLength(1);
    expect(voiceBar.beats).toEqual([beat]);
    expect((required(beat.notes)[0] as GuitarNote).fret).toBe(3);
    expect(controller.canUndo).toBe(false);
  });

  test("keeps a paste that creates a bar below the bar limit", () => {
    const score = new Score();
    const voiceBar = fillFirstBar(score);
    const controller = createController(score, { maxMasterBarCount: 2 });
    controller.trackElement.update();
    const beat = voiceBar.beats[0];
    controller.selectBeat(
      required(controller.trackElement.getBeatElement(beat))
    );
    const clipboard = required(controller.copy());
    controller.clearSelection();
    controller.selectNoteElement(
      required(controller.trackElement.getBeatElement(beat)).noteElements[0]
    );

    expect(controller.paste(clipboard)).toBe(true);

    expect(score.masterBars).toHaveLength(2);
    expect(controller.canUndo).toBe(true);
  });

  test("doesn't add tracks past the track limit", () => {
    const score = new Score();
    const controller = createController(score, { maxTrackCount: 1 });

    expect(controller.canAddTrack).toBe(false);
    expect(controller.addTrack(score, new Guitar(), "Second")).toBeUndefined();
    expect(score.tracks).toHaveLength(1);
  });
});
