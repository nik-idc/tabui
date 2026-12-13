import { Beat, BeatPasteOutput, Score, ScoreEditor } from "../../../model";
import {
  AffectedModel,
  Command,
  getAffectedModelsFromMasterBars,
} from "./command";

/** Replaces selected beats with a packed clipboard stream. */
export class ReplaceBeatsCommand implements Command {
  /** Selection input, released after execution. */
  private _beats: Beat[];
  /** Clipboard input, released after execution. */
  private _source: Beat[];
  /** Score containing the selected beats. */
  private readonly _score: Score;
  /** Fixed model state shared by undo and redo. */
  private _output: BeatPasteOutput | undefined;
  /** Most master bars the score may have after the paste. */
  private readonly _maxMasterBarCount: number;
  /** False when the paste was rolled back for exceeding the bar limit. */
  private _executed = false;

  /**
   * @param maxMasterBarCount Most master bars the score may have after the
   * paste; a paste that would create more is rolled back.
   */
  constructor(
    beats: Beat[],
    source: Beat[],
    maxMasterBarCount: number = Infinity
  ) {
    this._beats = beats;
    this._source = source;
    this._score = beats[0].voiceBar.bar.staff.track.score;
    this._maxMasterBarCount = maxMasterBarCount;
  }

  public get executed(): boolean {
    return this._executed;
  }

  execute(): void {
    if (this._output !== undefined) {
      throw Error("ReplaceBeatsCommand attempted to execute twice");
    }
    const output = ScoreEditor.replaceBeats(this._beats, this._source);
    this._beats = [];
    this._source = [];
    // A paste can spill beats into new bars, and we only know how many bars
    // it added after it runs. If the score now has too many bars, revert it.
    // A large paste over the limit does its work and then undoes it. That's
    // wasteful but fine for now.
    if (this._score.masterBars.length > this._maxMasterBarCount) {
      ScoreEditor.restoreBeforePaste(this._score, output);
      return;
    }
    this._output = output;
    this._executed = true;
  }

  undo(): void {
    if (this._output === undefined) {
      return;
    }

    ScoreEditor.restoreBeforePaste(this._score, this._output);
  }

  redo(): void {
    if (this._output === undefined) {
      return;
    }

    ScoreEditor.restoreAfterPaste(this._score, this._output);
  }

  public get affectedModels(): AffectedModel[] {
    if (this._output === undefined) {
      return [];
    }

    const bars = [
      ...this._output.before.map((s) => s.bar.masterBar),
      ...this._output.after.map((s) => s.bar.masterBar),
      ...this._output.neighborsBefore.map((s) => s.voiceBar.bar.masterBar),
    ].filter((b) => this._score.masterBars.includes(b));
    const indices = bars.map((b) => this._score.masterBars.indexOf(b));
    for (const index of indices) {
      for (const neighbor of [index - 1, index + 1]) {
        const bar = this._score.masterBars[neighbor];
        if (bar !== undefined) {
          bars.push(bar);
        }
      }
    }
    return getAffectedModelsFromMasterBars(this._score, [...new Set(bars)]);
  }
}
