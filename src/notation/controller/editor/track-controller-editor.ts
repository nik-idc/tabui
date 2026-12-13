import {
  AccentType,
  Beat,
  BeatGuitarTechnique,
  BeatGuitarTechniqueType,
  type SetBeatTechniqueOptions,
  StrokeDirection,
  NoteDuration,
  Dynamic,
  DynamicDirection,
  Bar,
  BarRepeatStatusChange,
  TechniqueType,
  MasterBarData,
  MasterBar,
  TupletSettings,
  VoiceNumber,
  ScoreEditor,
  Score,
  isReleaseDate,
  Track,
  MusicInstrument,
  GuitarTechniqueType,
  TrackInstrumentChangeMode,
  MAX_TRACK_STAVES,
  DEFAULT_SCORE_LIMITS,
  ScoreLimits,
} from "../../model";
import type { SetTechniqueOptions } from "../../model/editor/set-technique-options";
import { TrackElement } from "../element";
import { BeatElement } from "../element/beat/beat-element";
import { NoteElement } from "../element/note/note-element";
import { TabNoteSlotElement } from "../element/note/tab-note-slot-element";
import {
  MoveRightResult,
  SelectedMoveDirection,
  MoveRightOutput,
} from "../selection/selection-cursor";
import { SelectionManager } from "../selection/selection-manager";
import {
  CommandManager,
  AppendBeatCommand,
  AppendBarCommand,
  SetFretCommand,
  SetDotsCommand,
  SetDurationCommand,
  SetDynamicCommand,
  DynamicEditKind,
  type DynamicEdit,
  SetTupletCommand,
  SetTempoCommand,
  SetTimeSigCommand,
  SetRepeatStatusCommand,
  SetTechniqueCommand,
  SetBeatTechniqueCommand,
  InsertBeatsCommand,
  InsertBeatCommand,
  ReplaceBeatsCommand,
  SetRestCommand,
  RemoveBeatsCommand,
  PrependBarCommand,
  InsertBarCommand,
  RemoveBarsCommand,
  AddStaffCommand,
  RemoveStaffCommand,
  ShiftPitchCommand,
  Command,
  AffectedModel,
} from "./command";
import { SelectionHistoryCommand } from "./command/selection-history-command";
import type { Note } from "../../model";
import type {
  SelectionCursor,
  SelectionHistorySnapshot,
} from "../selection/selection-cursor";
import {
  deserializeClipboard,
  serializeClipboardBeats,
  serializeClipboardNote,
} from "../../format/tabui/clipboard-serialization";
import { GuitarNote } from "../../model/guitar-note";
import type { Guitar } from "../../model/instrument/guitar/guitar";

/**
 * Class responsible for managing editing & element state
 */
export class TrackControllerEditor {
  editingEnabled: boolean;
  /** Called after every change to the saved score, including undo and redo. */
  onScoreEdited: () => void = () => {};
  /** Command manager for model edits wrapped with selection history. */
  private readonly _commandManager: CommandManager;

  /** Track element */
  private _trackElement: TrackElement;
  /** Selection manager */
  private _selectionManager: SelectionManager;
  /** Score size limits that edits must not exceed. */
  private readonly _limits: ScoreLimits;

  /**
   * Class responsible for managing editing & element state
   * @param trackElement Track element
   * @param limits Score size limits that edits must not exceed.
   */
  constructor(
    trackElement: TrackElement,
    editingEnabled: boolean = true,
    limits: ScoreLimits = DEFAULT_SCORE_LIMITS
  ) {
    this.editingEnabled = editingEnabled;
    this._limits = limits;
    this._trackElement = trackElement;
    this._selectionManager = new SelectionManager(this._trackElement.track);
    this._commandManager = new CommandManager();
  }

  private getAffectedMasterBarIndices(
    affectedModels: AffectedModel[]
  ): number[] | null {
    if (affectedModels.length === 0) {
      return null;
    }

    const masterBarIndices = Array.from(
      new Set(affectedModels.map((model) => model.masterBarIndex))
    ).sort((a, b) => a - b);

    return masterBarIndices;
  }

  private applyCommandUpdate(command: Command | undefined): void {
    if (command === undefined) {
      return;
    }

    const masterBarIndices = this.getAffectedMasterBarIndices(
      command.affectedModels
    );
    if (masterBarIndices === null) {
      return;
    }
    this._trackElement.update({ affectedMasterBarIndices: masterBarIndices });
  }

  /** Applies the model update and completes the selection change. */
  private completeCommand(command: Command, completion?: () => void): void {
    this.applyCommandUpdate(command);
    completion?.();
    this.onScoreEdited();
  }

  public executeCommand<T extends Command>(
    command: T,
    completion?: () => void,
    selectionBefore?: SelectionHistorySnapshot
  ): T {
    if (!this.editingEnabled) {
      return command;
    }
    const wrappedCommand = new SelectionHistoryCommand(
      command,
      this._selectionManager,
      () => this.completeCommand(command, completion),
      selectionBefore
    );
    this._commandManager.execute(wrappedCommand);
    return command;
  }

  /** True when editing is allowed and there is an edit to undo. */
  public get canUndo(): boolean {
    return this.editingEnabled && this._commandManager.canUndo;
  }

  /** True when editing is allowed and there is an edit to redo. */
  public get canRedo(): boolean {
    return this.editingEnabled && this._commandManager.canRedo;
  }

  public undoCommand(): void {
    if (!this.editingEnabled) {
      return;
    }
    const command = this._commandManager.undo();
    this.applyCommandUpdate(command);
    if (command !== undefined) {
      this.onScoreEdited();
    }
  }

  public redoCommand(): void {
    if (!this.editingEnabled) {
      return;
    }
    const command = this._commandManager.redo();
    this.applyCommandUpdate(command);
    if (command !== undefined) {
      this.onScoreEdited();
    }
  }

  public setScoreName(score: Score, name: string): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (score.name === name) {
      return true;
    }
    score.name = name;
    this.onScoreEdited();
    return true;
  }

  public setScoreArtist(score: Score, artist: string): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (score.artist === artist) {
      return true;
    }
    score.artist = artist;
    this.onScoreEdited();
    return true;
  }

  /** Sets the album; an empty name clears it. */
  public setScoreAlbum(score: Score, album: string): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    const value = album === "" ? null : album;
    if (score.album === value) {
      return true;
    }
    score.album = value;
    this.onScoreEdited();
    return true;
  }

  /**
   * Sets the release date; an empty string clears it.
   * @returns False when editing is off or the date is not an ISO partial date
   */
  public setScoreReleaseDate(score: Score, releaseDate: string): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    const value = releaseDate === "" ? null : releaseDate;
    if (value !== null && !isReleaseDate(value)) {
      return false;
    }
    if (score.releaseDate === value) {
      return true;
    }
    score.releaseDate = value;
    this.onScoreEdited();
    return true;
  }

  public setMasterVolume(score: Score, volume: number): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (score.masterVolume === volume) {
      return true;
    }
    score.masterVolume = volume;
    this.onScoreEdited();
    return true;
  }

  public setMasterPan(score: Score, pan: number): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (score.masterPan === pan) {
      return true;
    }
    score.masterPan = pan;
    this.onScoreEdited();
    return true;
  }

  /**
   * Adds a track at the end of the score.
   * @param staffCount Number of staves, from 1 through MAX_TRACK_STAVES.
   */
  public addTrack(
    score: Score,
    instrument: MusicInstrument,
    name: string,
    staffCount: number = 1
  ): Track | undefined {
    if (!this.editingEnabled) {
      return undefined;
    }
    if (score.tracks.length >= this._limits.maxTrackCount) {
      return undefined;
    }
    if (
      !Number.isInteger(staffCount) ||
      staffCount < 1 ||
      staffCount > MAX_TRACK_STAVES
    ) {
      throw Error(`${staffCount} is invalid staff count`);
    }
    const track = score.addTrack(instrument, name).tracks[0];
    while (track.staves.length < staffCount) {
      track.insertStaff(track.staves.length);
    }
    this.onScoreEdited();
    return track;
  }

  public removeTrack(score: Score, track: Track): Track | undefined {
    if (!this.editingEnabled) {
      return undefined;
    }
    const nextTrack = score.removeTrack(score.tracks.indexOf(track));
    this.onScoreEdited();
    return nextTrack;
  }

  public moveTrack(track: Track, targetIndex: number): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (track.score.tracks.indexOf(track) === targetIndex) {
      return true;
    }
    track.score.moveTrack(track, targetIndex);
    this.onScoreEdited();
    return true;
  }

  public setTrackName(track: Track, name: string): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (track.name === name) {
      return true;
    }
    track.name = name;
    this.onScoreEdited();
    return true;
  }

  public setTrackVolume(track: Track, volume: number): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (track.volume === volume) {
      return true;
    }
    track.volume = volume;
    this.onScoreEdited();
    return true;
  }

  public setTrackPan(track: Track, pan: number): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    if (track.pan === pan) {
      return true;
    }
    track.pan = pan;
    this.onScoreEdited();
    return true;
  }

  public toggleTrackMuted(track: Track): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    track.muted = !track.muted;
    this.onScoreEdited();
    return true;
  }

  public toggleTrackSoloed(track: Track): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    track.soloed = !track.soloed;
    this.onScoreEdited();
    return true;
  }

  public setTrackInstrument(
    track: Track,
    instrument: MusicInstrument,
    mode: TrackInstrumentChangeMode
  ): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    track.setInstrument(instrument, mode);
    this.onScoreEdited();
    return true;
  }

  /**
   * Selectes note using note element
   * @param noteElement
   */
  public selectNoteElement(noteElement: NoteElement): void {
    // Kinda weird idk - why not just selectNote?
    if (
      noteElement instanceof TabNoteSlotElement &&
      !noteElement.hasBackingNote
    ) {
      this._selectionManager.selectBeatCursor(
        noteElement.beatElement.beat,
        noteElement.stringNumber - 1
      );
      return;
    }

    if (noteElement.note === null) {
      return;
    }

    this._selectionManager.selectNote(noteElement.note);
  }

  /** Selects the first slot in the given beat, or the track's first beat. */
  public selectFirstNote(beat?: Beat): void {
    const selectedBeat =
      beat ??
      this._trackElement.track.staves[0].bars[0].getVoiceBar(1)?.beats[0];
    if (selectedBeat === undefined) {
      return;
    }

    this._selectionManager.selectBeatCursor(selectedBeat, 0);
  }

  private selectBeatCursor(beat: Beat): void {
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    this._selectionManager.selectBeatCursor(beat, noteIndex);
  }

  private selectedBeatIs(beat: Beat): boolean {
    return this._selectionManager.selectionAsBeats[0] === beat;
  }

  /** Selects the first beat in the first bar of the active voice. */
  public selectFirstBar(): boolean {
    const selectedBar = this.getSelectedBar();
    const firstBar = selectedBar.staff.bars[0];
    const activeVoiceNumber = this._selectionManager.activeVoiceNumber;
    const firstBeat = firstBar.getVoiceBar(activeVoiceNumber)?.beats[0];

    if (firstBeat !== undefined && !this.selectedBeatIs(firstBeat)) {
      this.selectBeatCursor(firstBeat);
      return true;
    }

    return false;
  }

  /** Selects the first beat in the previous bar of the active voice. */
  public selectPreviousBar(): boolean {
    const selectedBar = this.getSelectedBar();
    const previousBar = selectedBar.staff.getPrevBar(selectedBar);
    const previousBeat = previousBar?.getVoiceBar(
      this._selectionManager.activeVoiceNumber
    )?.beats[0];

    if (previousBeat !== undefined && !this.selectedBeatIs(previousBeat)) {
      this.selectBeatCursor(previousBeat);
      return true;
    }

    return false;
  }

  /** Selects the first beat in the next bar of the active voice. */
  public selectNextBar(): boolean {
    const selectedBar = this.getSelectedBar();
    const nextBar = selectedBar.staff.getNextBar(selectedBar);
    const activeVoiceNumber = this._selectionManager.activeVoiceNumber;
    const nextBeat = nextBar?.getVoiceBar(activeVoiceNumber)?.beats[0];

    if (nextBeat !== undefined && !this.selectedBeatIs(nextBeat)) {
      this.selectBeatCursor(nextBeat);
      return true;
    }

    return false;
  }

  /** Selects the first beat in the last bar of the active voice. */
  public selectLastBar(): boolean {
    const selectedBar = this.getSelectedBar();
    const lastBar = selectedBar.staff.bars[selectedBar.staff.bars.length - 1];
    const activeVoiceNumber = this._selectionManager.activeVoiceNumber;
    const firstBeat = lastBar.getVoiceBar(activeVoiceNumber)?.beats[0];

    if (firstBeat !== undefined && !this.selectedBeatIs(firstBeat)) {
      this.selectBeatCursor(firstBeat);
      return true;
    }

    return false;
  }

  /**
   * Handles added beat after moving right
   */
  private handleAddedBeat(
    selectionBefore: SelectionHistorySnapshot | undefined
  ): void {
    const selectionCursor = this._selectionManager.selectionCursor;
    if (selectionCursor === undefined) {
      throw Error("Handling added beat when selected note undefined");
    }

    this.executeCommand(
      new AppendBeatCommand(selectionCursor.voiceBar),
      undefined,
      selectionBefore
    );
  }

  /**
   * Handles added bar after moving right
   */
  private handleAddedBar(
    selectionBefore: SelectionHistorySnapshot | undefined
  ): void {
    const selectionCursor = this._selectionManager.selectionCursor;
    if (selectionCursor === undefined) {
      throw Error("Handling added beat when selected note undefined");
    }
    if (!this.canAddBar) {
      return;
    }
    this.executeCommand(
      new AppendBarCommand(
        selectionCursor.bar.staff.track.score,
        undefined,
        selectionCursor.voiceBar.voiceNumber
      ),
      () => selectionCursor.afterAddedBar(),
      selectionBefore
    );
  }

  /**
   *
   * @param moveRightOutput Output of a move right operation
   * @param selectionCursor Selected
   */
  private handleMoveRight(
    moveRightOutput: MoveRightOutput,
    selectionBefore: SelectionHistorySnapshot | undefined
  ): void {
    switch (moveRightOutput.result) {
      case MoveRightResult.Nothing:
        break;
      case MoveRightResult.AddedBeat:
        this.handleAddedBeat(selectionBefore);
        break;
      case MoveRightResult.AddedBar:
        this.handleAddedBar(selectionBefore);
        break;
      default:
        throw Error("Unexpected outcome after moving note right");
    }
  }

  private updateInsertedVoiceBar(bar: Bar, voiceNumber: VoiceNumber): boolean {
    if (!ScoreEditor.ensureVoiceBar(bar, voiceNumber)) {
      return false;
    }

    const affectedModels: AffectedModel[] = [
      {
        masterBarIndex: bar.staff.track.score.masterBars.indexOf(bar.masterBar),
        modelUUID: bar.uuid,
      },
    ];
    const masterBarIndices = this.getAffectedMasterBarIndices(affectedModels);
    if (masterBarIndices !== null) {
      this._trackElement.update({ affectedMasterBarIndices: masterBarIndices });
    }
    return true;
  }

  /** Moves the cursor left from its note or selected range. */
  private moveSelectedNoteLeft(): void {
    if (this._selectionManager.selectionAsBeats.length === 0) {
      return;
    }

    this._selectionManager.moveSelectedNoteLeft(this.editingEnabled);
    if (!this.editingEnabled) {
      return;
    }
    const selectionCursor = this._selectionManager.selectionCursor;
    if (selectionCursor === undefined) {
      throw Error("Can't move left, selected note is undefined");
    }
    this.updateInsertedVoiceBar(
      selectionCursor.bar,
      this._selectionManager.activeVoiceNumber
    );
  }

  /** Moves the cursor right from its note or selected range. */
  private moveSelectedNoteRight(): void {
    if (this._selectionManager.selectionAsBeats.length === 0) {
      return;
    }

    const selectionBefore = this.editingEnabled
      ? this._selectionManager.captureHistorySnapshot()
      : undefined;
    const moveRightResult = this._selectionManager.moveSelectedNoteRight(
      this.editingEnabled
    );
    this.handleMoveRight(moveRightResult, selectionBefore);
    if (!this.editingEnabled) {
      return;
    }
    const selectionCursor = this._selectionManager.selectionCursor;
    if (selectionCursor === undefined) {
      throw Error("Can't move right, selected note is undefined");
    }
    this.updateInsertedVoiceBar(
      selectionCursor.bar,
      this._selectionManager.activeVoiceNumber
    );
  }

  /**
   * Move selected note in specified direction
   * @param direction Move direction
   */
  public moveSelectedNote(direction: SelectedMoveDirection): void {
    switch (direction) {
      case SelectedMoveDirection.Left:
        this.moveSelectedNoteLeft();
        break;
      case SelectedMoveDirection.Right:
        this.moveSelectedNoteRight();
        break;
      case SelectedMoveDirection.Up:
        this._selectionManager.moveSelectedNoteUp();
        break;
      case SelectedMoveDirection.Down:
        this._selectionManager.moveSelectedNoteDown();
        break;
      default:
        break;
    }
  }

  /**
   * Set selected note's fret
   * @param newFret New fret value
   */
  public setSelectedNoteFret(newFret: number | null): void {
    if (!this.editingEnabled) {
      return;
    }
    const selectionCursor = this._selectionManager.selectionCursor;
    if (selectionCursor === undefined) {
      throw Error("Selected note is undefined");
    }
    this.executeCommand(
      new SetFretCommand(
        selectionCursor.beat,
        selectionCursor.noteIndex + 1,
        newFret
      )
    );
  }

  /** Returns the current beat or note selection for a pitch edit. */
  private getSelectedPitchTargets(): Beat[] | Note | null {
    const cursor = this._selectionManager.selectionCursor;
    if (cursor === undefined) {
      return this._selectionManager.selectionAsBeats;
    }
    return cursor.note;
  }

  /** Returns whether the current cursor or beat range has a valid pitch shift. */
  public canShiftSelectedPitch(semitones: number): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    const target = this.getSelectedPitchTargets();
    return target !== null && ScoreEditor.canShiftPitch(target, semitones);
  }

  /** Applies one atomic signed semitone shift to the current selection. */
  public shiftSelectedPitch(semitones: number): boolean {
    if (!this.editingEnabled) {
      return false;
    }
    const target = this.getSelectedPitchTargets();
    if (target === null || !ScoreEditor.canShiftPitch(target, semitones)) {
      return false;
    }
    const command = this.executeCommand(
      new ShiftPitchCommand(target, semitones)
    );
    return command.executed === true;
  }

  /**
   * Set dots
   * @param newDots New dots count
   */
  public setDots(newDots: number): void {
    if (!this.editingEnabled) {
      return;
    }
    const selection = this._selectionManager.selectionAsBeats;
    if (selection.length === 0) {
      throw Error("Selection length = 0");
    }
    this.executeCommand(new SetDotsCommand(selection, newDots));
  }

  /** Sets one beat's dots */
  public setBeatDots(beat: Beat, newDots: number): boolean {
    if (!this.editingEnabled || beat.dots === newDots) {
      return false;
    }
    this.executeCommand(new SetDotsCommand([beat], newDots));
    return true;
  }

  /**
   * Sets selection duration
   * @param newDuration New duration
   */
  public setDuration(newDuration: NoteDuration): void {
    if (!this.editingEnabled) {
      return;
    }
    const selection = this._selectionManager.selectionAsBeats;
    if (selection.length === 0) {
      throw Error("Selection length = 0");
    }

    this.executeCommand(new SetDurationCommand(selection, newDuration));
  }

  /**
   * Sets one dynamic on the selected beats, rests included.
   * @returns True if any beat changed.
   */
  public setSelectedDynamic(dynamic: Dynamic): boolean {
    const beats = this._selectionManager.selectionAsBeats;
    const isUnchanged = ScoreEditor.allBeatsHaveDynamic(beats, dynamic);
    if (!this.editingEnabled || isUnchanged) {
      return false;
    }
    return this.executeDynamicEdit(beats, {
      kind: DynamicEditKind.Set,
      dynamic,
    });
  }

  /**
   * Moves each selected beat's own dynamic one level, staying at ppp and fff.
   * @returns True if any beat changed.
   */
  public shiftSelectedDynamics(direction: DynamicDirection): boolean {
    const beats = this._selectionManager.selectionAsBeats;
    const canShift = ScoreEditor.canShiftDynamics(beats, direction);
    if (!this.editingEnabled || !canShift) {
      return false;
    }
    return this.executeDynamicEdit(beats, {
      kind: DynamicEditKind.Shift,
      direction,
    });
  }

  /** Runs a dynamic edit as one undoable command. */
  private executeDynamicEdit(beats: Beat[], edit: DynamicEdit): boolean {
    const command = this.executeCommand(
      new SetDynamicCommand(
        beats.map((b) => ScoreEditor.getBeatPosition(b)),
        edit
      )
    );
    return command.executed;
  }

  public setSelectedBeatRest(): void {
    if (!this.editingEnabled) {
      return;
    }
    const selection = this._selectionManager.selectionAsBeats;
    if (selection.length === 0) {
      throw Error("Selection length is 0");
    }

    const newRestState = !selection.every((beat) => beat.isRest());

    this.executeCommand(new SetRestCommand(selection, newRestState));
  }

  /**
   * Sets selection beat/beats tuplet
   * @param normalCount Normal count
   * @param tupletCount Tuplet count
   */
  public setSelectedBeatsTuplet(
    normalCount: number,
    tupletCount: number
  ): void {
    if (!this.editingEnabled) {
      return;
    }
    if (normalCount === tupletCount && normalCount !== 1) {
      return;
    }
    const selection = this._selectionManager.selectionAsBeats;
    if (selection.length === 0) {
      throw Error("Selection length = 0");
    }

    const settings: TupletSettings | null =
      normalCount === 1 && tupletCount === 1
        ? null
        : { normalCount, tupletCount };
    this.executeCommand(new SetTupletCommand(selection, settings));
  }

  /** Resolves a range, or the cursor's remaining section, before editing it. */
  private getBarEditTargets(
    // matches: (bar: MasterBar, first: MasterBar) => boolean
    isTempoEdit: boolean
  ): MasterBar[] {
    const selected = this._selectionManager.selectionAsBeats;
    if (selected.length === 0) {
      return [];
    }

    const bars = this._trackElement.track.score.masterBars;
    const first = selected[0].voiceBar.bar.masterBar;
    const startIndex = bars.indexOf(first);
    if (startIndex < 0) {
      return [];
    }

    if (this._selectionManager.selectionCursor === undefined) {
      const last = selected[selected.length - 1].voiceBar.bar.masterBar;
      return bars.slice(startIndex, bars.indexOf(last) + 1);
    }

    const targets: MasterBar[] = [];
    for (let index = startIndex; index < bars.length; index++) {
      const bar = bars[index];
      if (
        (isTempoEdit && !(bar.tempo === first.tempo)) ||
        (!isTempoEdit && !bar.isEqualTimeSig(first))
      ) {
        break;
      }

      targets.push(bars[index]);
    }
    return targets;
  }

  /** Bars affected by a tempo edit, stopping at the next original tempo change. */
  public getTempoEditBars(): MasterBar[] {
    return this.getBarEditTargets(true);
  }

  /** Bars affected by a meter edit, comparing numerator and denominator together. */
  public getTimeSignatureEditBars(): MasterBar[] {
    return this.getBarEditTargets(false);
  }

  /** Sets tempo for the selected bars or the cursor's remaining tempo section. */
  public setSelectedBarTempo(newTempo: number): void {
    if (!this.editingEnabled) {
      return;
    }
    const bars = this.getTempoEditBars();
    if (bars.every((v) => v.tempo === newTempo)) {
      return;
    }

    this.executeCommand(
      new SetTempoCommand(this._trackElement.track.score, bars, newTempo)
    );
  }

  /**
   * Sets meter for the selected bars or the cursor's remaining meter section.
   * @param beatsCount Beats count
   * @param duration Duration
   */
  public setSelectedBarTimeSignature(
    beatsCount?: number,
    duration?: NoteDuration
  ): void {
    if (!this.editingEnabled) {
      return;
    }
    if (beatsCount === undefined && duration === undefined) {
      throw Error("Set bar time signature with both values undefined");
    }

    const bars = this.getTimeSignatureEditBars();
    const isUnchanged = bars.every(
      (v) =>
        (beatsCount === undefined || v.beatsCount === beatsCount) &&
        (duration === undefined || v.duration === duration)
    );
    if (isUnchanged) {
      return;
    }

    this.executeCommand(
      new SetTimeSigCommand(
        this._trackElement.track.score,
        bars,
        beatsCount,
        duration
      )
    );
  }

  /**
   * Set selected bar repeat status
   * @param change Desired repeat status state
   */
  public setSelectedBarRepeatStatus(change: BarRepeatStatusChange): void {
    if (!this.editingEnabled) {
      return;
    }
    const selectionCursor = this._selectionManager.selectionCursor;
    if (selectionCursor === undefined) {
      throw Error(
        "Set selected bar repeat status called when selected note undefined"
      );
    }

    this.setRepeatStatus(selectionCursor.bar, change);
  }

  /** Sets a bar's repeat status in one command, preserving selection. */
  public setRepeatStatus(bar: Bar, change: BarRepeatStatusChange): boolean {
    if (!this.editingEnabled) {
      return false;
    }

    this.executeCommand(
      new SetRepeatStatusCommand(bar.masterBar, change, bar.staff.track)
    );
    return true;
  }

  /** Checks eligibility using the requested Tie source-search mode. */
  public canSetTechnique(
    type: TechniqueType,
    options: SetTechniqueOptions = {}
  ): boolean {
    const cursor = this._selectionManager.selectionCursor;
    return (
      this.editingEnabled &&
      ScoreEditor.canSetTechnique(
        cursor === undefined
          ? this._selectionManager.selectionAsBeats
          : [cursor.beat],
        type,
        cursor === undefined ? undefined : cursor.noteIndex + 1,
        options
      )
    );
  }

  /** Reports whether the cursor note or any selected beat has the technique. */
  public hasSelectedTechnique(type: TechniqueType): boolean {
    const cursor = this._selectionManager.selectionCursor;
    return cursor === undefined
      ? this._selectionManager.selectionAsBeats.some((b) =>
          b.hasTechnique(type)
        )
      : (cursor.note?.hasTechnique(type) ?? false);
  }

  /**
   * Sets technique
   * @param type Type of technique
   * @param options Optional Bend settings or Tie source-search mode.
   */
  public setTechnique(
    type: TechniqueType,
    options: SetTechniqueOptions = {}
  ): void {
    if (!this.editingEnabled) {
      return;
    }
    const selectionCursor = this._selectionManager.selectionCursor;
    if (type === GuitarTechniqueType.Tie) {
      const beats = this._selectionManager.selectionAsBeats;
      this.executeCommand(
        new SetTechniqueCommand(
          selectionCursor === undefined
            ? beats.map((b) => ScoreEditor.getBeatPosition(b))
            : [
                {
                  ...ScoreEditor.getBeatPosition(selectionCursor.beat),
                  stringNumber: selectionCursor.noteIndex + 1,
                },
              ],
          type,
          options
        )
      );
      return;
    }
    const selectionNotes = this.techniqueTargetNotes;
    if (selectionNotes.length === 0) {
      return;
    }

    this.executeCommand(
      new SetTechniqueCommand(
        ScoreEditor.getTechniqueTargetsForNotes(selectionNotes),
        type,
        options
      )
    );
  }

  /** Note technique targets: the cursor note, or the notes of the selected beats. */
  private get techniqueTargetNotes(): Note[] {
    const cursorNote = this._selectionManager.selectionCursor?.note;
    return cursorNote === null || cursorNote === undefined
      ? this._selectionManager.selectionAsBeats.flatMap((b) => b.notes ?? [])
      : [cursorNote];
  }

  /** Reports whether every target note that can have an accent has one of the kind. */
  public isSelectedAccentOfKind(kind: AccentType): boolean {
    return ScoreEditor.isAccentOfKind(this.techniqueTargetNotes, kind);
  }

  /** Toggles an accent of one kind on the target notes; see ScoreEditor.getAccentToggleOptions. */
  public toggleAccent(kind: AccentType): void {
    const options = ScoreEditor.getAccentToggleOptions(
      this.techniqueTargetNotes,
      kind
    );
    this.setTechnique(GuitarTechniqueType.Accent, options);
  }

  /** Beat technique targets: the cursor beat, or the selected beats when no cursor is set. */
  private get beatTechniqueTargets(): Beat[] {
    const cursor = this._selectionManager.selectionCursor;
    return cursor === undefined
      ? this._selectionManager.selectionAsBeats
      : [cursor.beat];
  }

  /** Checks whether editing is enabled and any target note beat can take or already has the technique. */
  public canSetBeatTechnique(type: BeatGuitarTechniqueType): boolean {
    return (
      this.editingEnabled &&
      ScoreEditor.canSetBeatTechnique(this.beatTechniqueTargets, type)
    );
  }

  /** Reports whether any target beat has the beat technique. */
  public hasSelectedBeatTechnique(type: BeatGuitarTechniqueType): boolean {
    return this.beatTechniqueTargets.some((b) => b.hasBeatTechnique(type));
  }

  /** Returns the technique of the first target beat that has it, to show its settings. */
  public getSelectedBeatTechnique<T extends BeatGuitarTechniqueType>(
    type: T
  ): BeatGuitarTechnique<T> | undefined {
    for (const beat of this.beatTechniqueTargets) {
      const technique = beat.getBeatTechnique(type);
      if (technique !== undefined) {
        return technique;
      }
    }
    return undefined;
  }

  /** Removes the beat technique from every target beat that has it. */
  public removeBeatTechnique(type: BeatGuitarTechniqueType): void {
    if (!this.editingEnabled) {
      return;
    }
    const targets = ScoreEditor.getBeatsWithBeatTechnique(
      this.beatTechniqueTargets,
      type
    );
    if (targets.length === 0) {
      return;
    }

    this.executeCommand(
      new SetBeatTechniqueCommand(
        targets.map((b) => ScoreEditor.getBeatPosition(b)),
        type
      )
    );
  }

  /** Toggles a stroke in one direction on the target beats; see ScoreEditor.getStrokeToggleOptions. */
  public toggleStroke(direction: StrokeDirection): void {
    const options = ScoreEditor.getStrokeToggleOptions(
      this.beatTechniqueTargets,
      direction
    );
    this.setBeatTechnique(BeatGuitarTechniqueType.Stroke, options);
  }

  /**
   * Adds, replaces, or removes a beat technique on the cursor beat or the selected beats.
   * @param type Beat technique type.
   * @param options Technique settings; omit them to remove the technique when every target beat has it.
   */
  public setBeatTechnique(
    type: BeatGuitarTechniqueType,
    options: SetBeatTechniqueOptions = {}
  ): void {
    if (!this.editingEnabled) {
      return;
    }
    const targets = this.beatTechniqueTargets;
    if (targets.length === 0) {
      return;
    }

    this.executeCommand(
      new SetBeatTechniqueCommand(
        targets.map((b) => ScoreEditor.getBeatPosition(b)),
        type,
        options
      )
    );
  }

  /**
   * Checks if note element is the selected element
   * @param noteElement Note element to check
   * @returns True if selected, false otherwise
   */
  public isNoteElementSelected(noteElement: NoteElement): boolean {
    return this._selectionManager.isNoteElementSelected(noteElement);
  }

  /**
   * Clears selection
   */
  public clearSelection(): void {
    this._selectionManager.clearSelection();
  }

  /**
   * Clears selected element
   */
  public clearSelectedNote(): void {
    this._selectionManager.clearSelectedNote();
  }

  /**
   * Syncs selection to current runtime structure after structural changes.
   */
  public syncSelection(): void {
    this._selectionManager.syncSelection();
  }

  /**
   * Selects beat
   * @param beatElement Beat element
   */
  public selectBeat(beatElement: BeatElement): void {
    this._selectionManager.selectBeat(beatElement.beat);
  }

  /** Returns a serialized snapshot of the current note or beat selection. */
  public copy(): string | undefined {
    const note = this._selectionManager.selectionCursor?.note;
    if (note instanceof GuitarNote) {
      return serializeClipboardNote(note);
    }

    return serializeClipboardBeats(
      this._selectionManager.selectionBeats as Beat<Guitar>[]
    );
  }

  /** Restores a cursor at the replacement destination. */
  private completeReplacement(
    destinationBar: Bar,
    destinationVoiceNumber: VoiceNumber,
    destinationIndex: number
  ): void {
    const voiceBar = destinationBar.getVoiceBar(destinationVoiceNumber);
    const beat =
      voiceBar?.beats[Math.min(destinationIndex, voiceBar.beats.length - 1)];
    if (beat !== undefined) {
      this._selectionManager.selectBeatCursor(beat, 0);
    }
  }

  private pasteBeats(
    clipboard: Beat<Guitar>[],
    selectionCursor: SelectionCursor | undefined,
    selectionBeats: Beat[]
  ): boolean {
    // Return if nothing to paste
    if (clipboard.length === 0) {
      return false;
    }

    const maxMasterBarCount = this._limits.maxMasterBarCount;
    if (selectionCursor !== undefined) {
      // Insert if currently not selecting
      const command = this.executeCommand(
        new InsertBeatsCommand(
          selectionCursor.bar,
          selectionCursor.beat,
          clipboard,
          this._selectionManager.activeVoiceNumber,
          maxMasterBarCount
        )
      );
      return command.executed !== false;
    } else {
      // Replace currently selected
      const firstDestination = selectionBeats[0];
      const destinationBar = firstDestination.voiceBar.bar;
      const destinationVoiceNumber = firstDestination.voiceBar.voiceNumber;
      const destinationIndex =
        firstDestination.voiceBar.beats.indexOf(firstDestination);
      const command = this.executeCommand(
        new ReplaceBeatsCommand(selectionBeats, clipboard, maxMasterBarCount),
        () =>
          this.completeReplacement(
            destinationBar,
            destinationVoiceNumber,
            destinationIndex
          )
      );
      return command.executed !== false;
    }
  }

  private pasteNote(
    clipboard: Pick<GuitarNote, "fret">,
    selectionCursor: SelectionCursor | undefined
  ): boolean {
    if (selectionCursor === undefined) {
      return false;
    }

    this.executeCommand(
      new SetFretCommand(
        selectionCursor.beat,
        selectionCursor.noteIndex + 1,
        clipboard.fret
      )
    );
    return true;
  }

  /** Pastes supported clipboard text; rejected input leaves the score and history unchanged. */
  public paste(text: string): boolean {
    if (!this.editingEnabled) {
      return false;
    }

    const selectionCursor = this._selectionManager.selectionCursor;
    const selectionBeats = this._selectionManager.selectionBeats;
    const destination = selectionCursor?.beat ?? selectionBeats[0];
    if (destination === undefined) {
      return false;
    }

    const clipboard = deserializeClipboard(text);
    if (clipboard instanceof Array) {
      if (
        clipboard[0].trackContext.instrument.maxPolyphony >
        destination.trackContext.instrument.maxPolyphony
      ) {
        return false;
      }

      return this.pasteBeats(clipboard, selectionCursor, selectionBeats);
    } else if (clipboard !== undefined) {
      return this.pasteNote(clipboard, selectionCursor);
    }
    return false;
  }

  /**
   * Delete selected beats
   */
  public deleteSelectedBeats(): void {
    if (!this.editingEnabled) {
      return;
    }
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    const selectionBeats = this._selectionManager.selectionAsBeats;
    const firstBeat = selectionBeats[0];
    const selectedBar = firstBeat.voiceBar.bar;
    const previousBeat = firstBeat.voiceBar.bar.staff.getPrevBeat(firstBeat);

    this.executeCommand(new RemoveBeatsCommand(selectionBeats), () =>
      this.completeBeatRemoval(
        selectedBar,
        previousBeat,
        firstBeat.voiceBar.voiceNumber,
        noteIndex
      )
    );
  }

  private getBeatAfterRemoval(
    selectedBar: Bar,
    previousBeat: Beat | null,
    removedVoiceNumber: VoiceNumber
  ): Beat {
    const removedVoiceBar = selectedBar.getVoiceBar(removedVoiceNumber);
    if (removedVoiceBar !== null && previousBeat !== null) {
      return previousBeat;
    } else if (removedVoiceBar !== null) {
      return removedVoiceBar.beats[0];
    }

    const remainingVoiceBars = selectedBar.voiceBarsAsArray;
    const lowerVoiceBar = remainingVoiceBars
      .filter((voiceBar) => voiceBar.voiceNumber < removedVoiceNumber)
      .at(-1);
    if (lowerVoiceBar !== undefined) {
      return lowerVoiceBar.beats[0];
    }

    const firstRemainingBeat = remainingVoiceBars[0]?.beats[0];
    if (firstRemainingBeat === undefined) {
      throw Error("Cannot find target beat after deletion");
    }

    return firstRemainingBeat;
  }

  /** Selects the recovery beat after removing one or more beats. */
  private completeBeatRemoval(
    selectedBar: Bar,
    previousBeat: Beat | null,
    removedVoiceNumber: VoiceNumber,
    noteIndex: number
  ): void {
    const targetBeat = this.getBeatAfterRemoval(
      selectedBar,
      previousBeat,
      removedVoiceNumber
    );
    this._selectionManager.clearSelection();
    this._selectionManager.selectBeatCursor(targetBeat, noteIndex);
  }

  private getSelectedBar(): Bar {
    const selectionCursor = this._selectionManager.selectionCursor;
    if (selectionCursor !== undefined) {
      return selectionCursor.bar;
    }

    const selectedBeat = this._selectionManager.selectionAsBeats[0];
    if (selectedBeat === undefined) {
      throw Error("Selected bar is undefined");
    }

    return selectedBeat.voiceBar.bar;
  }

  public setActiveVoiceNumber(voiceNumber: VoiceNumber): void {
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    const selectedBar = this.getSelectedBar();
    let voiceBar = selectedBar.getVoiceBar(voiceNumber);
    if (voiceBar === null && !this.editingEnabled) {
      return;
    }
    const voiceBarInserted = voiceBar === null;
    if (voiceBar === null) {
      voiceBar = selectedBar.insertVoiceBar(voiceNumber);
    }

    const targetBeat = voiceBar.beats[0];

    this._selectionManager.activeVoiceNumber = voiceNumber;
    this._selectionManager.clearSelection();
    this._selectionManager.selectBeatCursor(targetBeat, noteIndex);

    if (!voiceBarInserted) {
      return;
    }

    const affectedModels: AffectedModel[] = [
      {
        masterBarIndex: selectedBar.staff.track.score.masterBars.indexOf(
          selectedBar.masterBar
        ),
        modelUUID: selectedBar.uuid,
      },
    ];
    const masterBarIndices = this.getAffectedMasterBarIndices(affectedModels);
    if (masterBarIndices !== null) {
      this._trackElement.update({ affectedMasterBarIndices: masterBarIndices });
    }
  }

  private selectInsertedBeat(
    command: InsertBeatCommand,
    noteIndex: number
  ): void {
    const insertedBeat = command.insertBeatResult?.beats[0];
    if (insertedBeat === undefined) {
      throw Error("Cannot select inserted beat before command executes");
    }

    this._selectionManager.clearSelection();
    this._selectionManager.selectBeatCursor(insertedBeat, noteIndex);
  }

  public insertBeatBeforeSelected(): void {
    if (!this.editingEnabled) {
      return;
    }
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    const firstBeat = this._selectionManager.selectionAsBeats[0];
    const insertIndex = firstBeat.voiceBar.beats.indexOf(firstBeat);

    const command = new InsertBeatCommand(firstBeat.voiceBar, insertIndex);
    this.executeCommand(command, () =>
      this.selectInsertedBeat(command, noteIndex)
    );
  }

  /** Inserts and selects a beat after the anchor or current selection. */
  public insertBeatAfterSelected(anchor?: Beat): void {
    if (!this.editingEnabled) {
      return;
    }
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    const lastBeat =
      anchor ??
      this._selectionManager.selectionAsBeats[
        this._selectionManager.selectionAsBeats.length - 1
      ];
    const insertIndex = lastBeat.voiceBar.beats.indexOf(lastBeat) + 1;

    const command = new InsertBeatCommand(lastBeat.voiceBar, insertIndex);
    this.executeCommand(command, () =>
      this.selectInsertedBeat(command, noteIndex)
    );
  }

  public removeSelectedBeat(): void {
    if (!this.editingEnabled) {
      return;
    }
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    const selectionBeats = this._selectionManager.selectionAsBeats;
    const firstBeat = selectionBeats[0];
    const selectedBar = firstBeat.voiceBar.bar;
    const previousBeat = firstBeat.voiceBar.bar.staff.getPrevBeat(firstBeat);

    this.executeCommand(new RemoveBeatsCommand(selectionBeats), () =>
      this.completeBeatRemoval(
        selectedBar,
        previousBeat,
        firstBeat.voiceBar.voiceNumber,
        noteIndex
      )
    );
  }

  /**
   * Appends a bar to the track and all the score tracks
   * @param masterBarData Explicit settings; omitted inherits the last bar's tempo and meter without repeat markers.
   */
  public appendBar(masterBarData?: MasterBarData): void {
    if (!this.canAddBar) {
      return;
    }
    const command = new AppendBarCommand(
      this._trackElement.track.score,
      masterBarData,
      this._selectionManager.activeVoiceNumber
    );
    this.executeCommand(command, () => this.completeAppendedBar(command));
  }

  /** Selects the first beat in the bar created by an append command. */
  private completeAppendedBar(command: AppendBarCommand): void {
    const result = command.appendResult;
    const staff = this._trackElement.track.staves[0];
    const bar = result?.bars.get(staff.uuid);
    if (bar !== undefined) {
      this.selectFirstBeatInBar(bar);
    }
  }

  /**
   * Prepends a bar to the track and all the score tracks
   * @param masterBarData Explicit settings; omitted inherits the first bar's tempo and meter without repeats.
   */
  public prependBar(masterBarData?: MasterBarData): void {
    if (!this.canAddBar) {
      return;
    }
    this.executeCommand(
      new PrependBarCommand(
        this._trackElement.track.score,
        masterBarData,
        this._selectionManager.activeVoiceNumber
      )
    );
  }

  /**
   * Inserts a bar to the track at specified index and all the score tracks
   * @param masterBarData Explicit settings; omitted inherits nearby tempo and meter without repeats.
   */
  public insertBar(barIndex: number, masterBarData?: MasterBarData): void {
    if (!this.canAddBar) {
      return;
    }
    if (
      barIndex < 0 ||
      barIndex > this._trackElement.track.score.masterBars.length
    ) {
      throw Error(`Invalid bar index: '${barIndex}'`);
    }

    this.executeCommand(
      new InsertBarCommand(
        this._trackElement.track.score,
        barIndex,
        masterBarData,
        this._selectionManager.activeVoiceNumber
      )
    );
  }

  /**
   * Removes bar from the score
   * @param barIndex Index of the bar to remove
   */
  public removeBar(barIndex: number): void {
    if (!this.editingEnabled) {
      return;
    }
    if (
      barIndex < 0 ||
      barIndex >= this._trackElement.track.score.masterBars.length
    ) {
      throw Error(`Invalid bar index: '${barIndex}'`);
    }

    this.executeCommand(
      new RemoveBarsCommand(this._trackElement.track.score, barIndex)
    );
  }

  private getSelectedBarForInsert(isInsertBefore: boolean): Bar {
    if (isInsertBefore) {
      return this.getSelectedBar();
    }

    const selectionBeats = this._selectionManager.selectionAsBeats;
    const selectedBeat = selectionBeats[selectionBeats.length - 1];
    if (selectedBeat === undefined) {
      throw Error("Selected bar is undefined");
    }

    return selectedBeat.voiceBar.bar;
  }

  private selectFirstBeatInBar(bar: Bar): void {
    const activeVoiceNumber = this._selectionManager.activeVoiceNumber;
    const firstBeat = bar.voiceBars[activeVoiceNumber]?.beats[0];
    if (firstBeat === undefined) {
      throw Error("Can't select first beat in empty bar");
    }

    this._selectionManager.clearSelection();
    this._selectionManager.selectBeatCursor(firstBeat, 0);
  }

  public insertBarBeforeSelected(): void {
    if (!this.canAddBar) {
      return;
    }
    const selectedBar = this.getSelectedBarForInsert(true);
    const insertIndex = selectedBar.staff.track.score.masterBars.indexOf(
      selectedBar.masterBar
    );

    this.executeCommand(
      new InsertBarCommand(
        selectedBar.staff.track.score,
        insertIndex,
        undefined,
        this._selectionManager.activeVoiceNumber
      ),
      () => this.selectFirstBeatInBar(selectedBar.staff.bars[insertIndex])
    );
  }

  public insertBarAfterSelected(): void {
    if (!this.canAddBar) {
      return;
    }
    const selectedBar = this.getSelectedBarForInsert(false);
    const insertIndex = selectedBar.staff.track.score.masterBars.indexOf(
      selectedBar.masterBar
    );

    this.executeCommand(
      new InsertBarCommand(
        selectedBar.staff.track.score,
        insertIndex + 1,
        undefined,
        this._selectionManager.activeVoiceNumber
      ),
      () => this.selectFirstBeatInBar(selectedBar.staff.bars[insertIndex + 1])
    );
  }

  /** The beat that staff actions start from: the cursor beat, or the range start. */
  private getStaffActionBeat(): Beat | undefined {
    return (
      this._selectionManager.selectionCursor?.beat ??
      this._selectionManager.selectionAsBeats[0]
    );
  }

  /** True when editing is on and the score is below its bar limit. */
  public get canAddBar(): boolean {
    return (
      this.editingEnabled &&
      this._trackElement.track.score.masterBars.length <
        this._limits.maxMasterBarCount
    );
  }

  /** True when editing is on and the score is below its track limit. */
  public get canAddTrack(): boolean {
    return (
      this.editingEnabled &&
      this._trackElement.track.score.tracks.length < this._limits.maxTrackCount
    );
  }

  /** True when a staff can be added below the selected one. */
  public get canAddStaff(): boolean {
    return (
      this.editingEnabled &&
      this._trackElement.track.staves.length < MAX_TRACK_STAVES &&
      this.getStaffActionBeat() !== undefined
    );
  }

  /** True when the selected staff can be removed; a track keeps at least one. */
  public get canRemoveStaff(): boolean {
    return (
      this.editingEnabled &&
      this._trackElement.track.staves.length > 1 &&
      this.getStaffActionBeat() !== undefined
    );
  }

  /**
   * Adds an empty staff below the selected one and moves the cursor into it.
   * @returns False when no staff was added.
   */
  public addStaffBelowSelected(): boolean {
    const beat = this.getStaffActionBeat();
    if (!this.canAddStaff || beat === undefined) {
      return false;
    }

    const track = this._trackElement.track;
    const bar = beat.voiceBar.bar;
    const barIndex = bar.staff.bars.indexOf(bar);
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    const command = new AddStaffCommand(
      track,
      track.staves.indexOf(bar.staff) + 1,
      track.score.masterBars.indexOf(bar.masterBar)
    );
    this.executeCommand(command, () => {
      if (command.staff !== null) {
        this._selectionManager.selectInStaff(
          command.staff,
          barIndex,
          beat,
          noteIndex
        );
      }
    });
    return true;
  }

  /**
   * Removes the selected staff and moves the cursor to the nearest staff.
   * @returns False when no staff was removed.
   */
  public removeSelectedStaff(): boolean {
    const beat = this.getStaffActionBeat();
    if (!this.canRemoveStaff || beat === undefined) {
      return false;
    }

    const track = this._trackElement.track;
    const bar = beat.voiceBar.bar;
    const staffIndex = track.staves.indexOf(bar.staff);
    const barIndex = bar.staff.bars.indexOf(bar);
    const noteIndex = this._selectionManager.selectionCursor?.noteIndex ?? 0;
    const command = new RemoveStaffCommand(
      track,
      bar.staff,
      track.score.masterBars.indexOf(bar.masterBar)
    );
    this.executeCommand(command, () => {
      const nearest =
        track.staves[Math.min(staffIndex, track.staves.length - 1)];
      this._selectionManager.selectInStaff(nearest, barIndex, beat, noteIndex);
    });
    return command.executed;
  }

  public removeSelectedBar(): void {
    if (!this.editingEnabled) {
      return;
    }
    const selectedBeats = this._selectionManager.selectionAsBeats;
    const selectionCursor = this._selectionManager.selectionCursor;
    const score = this._trackElement.track.score;
    const bars =
      selectedBeats.length > 0
        ? selectedBeats.map((beat) => beat.voiceBar.bar)
        : selectionCursor !== undefined
          ? [selectionCursor.bar]
          : [];
    const selectedBarIndices = Array.from(
      new Set(
        bars
          .map((bar) => score.masterBars.indexOf(bar.masterBar))
          .filter((index) => index >= 0)
      )
    ).sort((a, b) => a - b);

    if (selectedBarIndices.length === 0) {
      throw Error("Selected bar is undefined");
    }

    const removableBarIndices =
      selectedBarIndices.length >= score.masterBars.length
        ? selectedBarIndices.slice(0, score.masterBars.length - 1)
        : selectedBarIndices;

    if (removableBarIndices.length === 0) {
      this._selectionManager.clearSelection();
      this.selectFirstNote();
      return;
    }

    const firstRemovedBarIndex = removableBarIndices[0];
    const selectedStaff = bars[0].staff;

    this.executeCommand(new RemoveBarsCommand(score, removableBarIndices), () =>
      this.completeRemovedBars(selectedStaff, firstRemovedBarIndex)
    );
  }

  /** Selects the recovery beat after removing the selected bars. */
  private completeRemovedBars(
    selectedStaff: Bar["staff"],
    firstRemovedBarIndex: number
  ): void {
    const activeVoiceNumber = this._selectionManager.activeVoiceNumber;
    // Anchor bar - bar **before** the first removed bar. Thus it is the last bar
    // whose index hasn't changed after the removal. Hence - anchor
    const anchorBar = selectedStaff.bars[firstRemovedBarIndex - 1];
    const anchorVoiceBar = anchorBar?.getVoiceBar(activeVoiceNumber);
    const beatIndex = (anchorVoiceBar?.beats.length ?? 1) - 1;
    const selectedTargetBeat =
      firstRemovedBarIndex > 0
        ? anchorVoiceBar?.beats[beatIndex]
        : selectedStaff.bars[0].getVoiceBar(1)?.beats[0];
    if (selectedTargetBeat === undefined) {
      throw Error("Can't select target beat in empty voice slot");
    }
    this._selectionManager.clearSelection();
    this._selectionManager.selectBeatCursor(selectedTargetBeat, 0);
  }

  public get selectionManager(): SelectionManager {
    return this._selectionManager;
  }
}
