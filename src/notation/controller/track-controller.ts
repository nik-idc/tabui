import { PlaybackState, ScorePlayer } from "../../player";
import {
  MAX_PITCH_SHIFT_SEMITONES,
  MIN_PITCH_SHIFT_SEMITONES,
} from "../../player/playback-constants";
import type { PlaybackOptions } from "../../player";
import {
  Track,
  MasterBar,
  Bar,
  Beat,
  BeatGuitarTechnique,
  BeatGuitarTechniqueType,
  type SetBeatTechniqueOptions,
  StrokeDirection,
  AccentType,
  NoteDuration,
  Dynamic,
  DynamicDirection,
  BarRepeatStatusChange,
  TechniqueType,
  VoiceNumber,
  Score,
  MusicInstrument,
  TrackInstrumentChangeMode,
  ScoreLimits,
  DEFAULT_SCORE_LIMITS,
} from "../model";
import { TrackElement, BeatElement, NoteElement } from "./element";
import { TrackControllerEditor } from "./editor/track-controller-editor";
import { Rect } from "../../shared";
import {
  SelectionCursor,
  SelectedMoveDirection,
} from "./selection/selection-cursor";
import type { SetTechniqueOptions } from "../model/editor/set-technique-options";
import { EditorLayoutDimensions } from "./editor-layout-dimensions";
import { ScoreLayoutPlanner } from "./layout/score-layout-plan";
import { TabUILayoutMode } from "../../config/tabui-config";

/**
 * Class that handles editing, playing & calculating geometry of a track
 */
export class TrackController {
  /** Track object to get data from */
  readonly track: Track;
  /** Layout dimensions */
  readonly layoutDimensions: EditorLayoutDimensions;

  /** Track element */
  private _trackElement: TrackElement;
  /** Track controller editor */
  private _trackControllerEditor: TrackControllerEditor;
  /** Optional score-wide player provided by the owning runtime. */
  private readonly _scorePlayer?: ScorePlayer;

  /**
   * Class that handles editing, playing & calculating geometry of a track
   * @param track Track
   */
  constructor(
    track: Track,
    layoutDimensions: EditorLayoutDimensions,
    scorePlayer?: ScorePlayer,
    editingEnabled: boolean = true,
    scoreLayoutPlanner?: ScoreLayoutPlanner,
    layoutMode: TabUILayoutMode = TabUILayoutMode.Wrapped,
    limits: ScoreLimits = DEFAULT_SCORE_LIMITS
  ) {
    this.track = track;
    this.layoutDimensions = layoutDimensions;

    this._trackElement = new TrackElement(
      this.track,
      this.layoutDimensions,
      scoreLayoutPlanner,
      layoutMode
    );
    this._trackControllerEditor = new TrackControllerEditor(
      this._trackElement,
      editingEnabled,
      limits
    );
    this._scorePlayer = scorePlayer;

    this._trackControllerEditor.selectFirstNote();
  }

  /** Called after every change to the saved score, including undo and redo. */
  public set onScoreEdited(listener: () => void) {
    this._trackControllerEditor.onScoreEdited = listener;
  }

  /**
   * Starts player
   */
  public startPlayer(): void {
    if (this._scorePlayer === undefined) {
      return;
    }

    const selection =
      this._trackControllerEditor.selectionManager.selectionAsBeats;
    const playbackOptions: PlaybackOptions = { startBeat: selection[0] };
    if (this._trackControllerEditor.selectionManager.hasSelectionAnchor) {
      this._scorePlayer.setSelectionLoopSection(
        selection[0],
        selection[selection.length - 1]
      );
      playbackOptions.loopEndBeat = selection[selection.length - 1];
    } else {
      this._scorePlayer.clearSelectionLoopSection();
    }

    if (selection[0] !== undefined) {
      this._trackControllerEditor.selectFirstNote(selection[0]);
    }
    void this._scorePlayer.start(playbackOptions);
  }

  /**
   * Stops player
   */
  public stopPlayer(): void {
    this._scorePlayer?.stop();
  }

  /** Returns the score-wide metronome state, if playback is configured. */
  public get metronomeEnabled(): boolean {
    return this._scorePlayer?.metronomeEnabled ?? false;
  }

  public setMetronomeEnabled(enabled: boolean): void {
    this._scorePlayer?.setMetronomeEnabled(enabled);
  }

  public get pitchShiftSemitones(): number {
    return this._scorePlayer?.pitchShiftSemitones ?? 0;
  }

  public setPitchShiftSemitones(semitones: number): void {
    this._scorePlayer?.setPitchShiftSemitones(semitones);
  }

  /** Moves the playback pitch by `delta` semitones; false when it would leave the allowed range. */
  public shiftPlaybackPitch(delta: number): boolean {
    const value = this.pitchShiftSemitones + delta;
    if (
      value < MIN_PITCH_SHIFT_SEMITONES ||
      value > MAX_PITCH_SHIFT_SEMITONES
    ) {
      return false;
    }
    this.setPitchShiftSemitones(value);
    return true;
  }

  /** Seeks active playback and moves the edit cursor to the provided beat. */
  public restartPlayerFromBeat(beat: Beat): void {
    const scorePlayer = this._scorePlayer;
    if (
      scorePlayer === undefined ||
      scorePlayer.playbackState === PlaybackState.Idle
    ) {
      return;
    }

    this._trackControllerEditor.selectFirstNote(beat);
    scorePlayer.clearSelectionLoopSection();
    void scorePlayer.start({ startBeat: beat });
  }

  private getBarPlaybackStartBeat(
    bar: Bar,
    preferredVoiceNumber: VoiceNumber
  ): Beat | undefined {
    const preferredVoice = bar.getVoiceBar(preferredVoiceNumber);
    const preferredBeat = preferredVoice?.beats.find((beat) =>
      preferredVoice.beatPlayable(beat)
    );
    if (preferredBeat !== undefined) {
      return preferredBeat;
    }

    for (const voiceBar of bar.voiceBarsAsArray) {
      const beat = voiceBar.beats.find((candidate) =>
        voiceBar.beatPlayable(candidate)
      );
      if (beat !== undefined) {
        return beat;
      }
    }
    return undefined;
  }

  private getTrackPlaybackStartBeat(
    preferredBar: Bar,
    preferredVoiceNumber: VoiceNumber
  ): Beat | undefined {
    const preferredBeat = this.getBarPlaybackStartBeat(
      preferredBar,
      preferredVoiceNumber
    );
    if (preferredBeat !== undefined) {
      return preferredBeat;
    }

    const masterBarIndex = preferredBar.staff.bars.indexOf(preferredBar);
    for (const staff of this.track.staves) {
      if (staff === preferredBar.staff) {
        continue;
      }

      const beat = this.getBarPlaybackStartBeat(
        staff.bars[masterBarIndex],
        preferredVoiceNumber
      );
      if (beat !== undefined) {
        return beat;
      }
    }
    return undefined;
  }

  private extendSelectionToBar(bar: Bar): boolean {
    const end = this._trackControllerEditor.selectionManager.selectionEndBeat;
    if (end === undefined) {
      return false;
    }

    const beat = bar.getVoiceBar(end.voiceBar.voiceNumber)?.beats[0];
    if (beat === undefined) {
      return false;
    }

    this._trackControllerEditor.selectionManager.selectBeat(beat);
    return true;
  }

  /** Selects the first bar and seeks active playback to it. */
  public selectFirstBar(): void {
    const scorePlayer = this._scorePlayer;
    if (
      scorePlayer === undefined ||
      scorePlayer.playbackState === PlaybackState.Idle
    ) {
      const end = this._trackControllerEditor.selectionManager.selectionEndBeat;
      if (end !== undefined) {
        this.extendSelectionToBar(end.voiceBar.bar.staff.bars[0]);
        return;
      }
      this._trackControllerEditor.selectFirstBar();
      return;
    }

    const playbackAnchorBeat = scorePlayer.playbackAnchorBeat;
    if (playbackAnchorBeat === undefined) {
      return;
    }

    const currentBar = playbackAnchorBeat.voiceBar.bar;
    const firstBar = currentBar.staff.bars[0];
    const firstBeat = this.getTrackPlaybackStartBeat(
      firstBar,
      playbackAnchorBeat.voiceBar.voiceNumber
    );
    if (firstBeat !== undefined && firstBeat !== playbackAnchorBeat) {
      this.restartPlayerFromBeat(firstBeat);
    }
  }

  /** Selects the previous bar and seeks active playback to it. */
  public selectPreviousBar(): void {
    const scorePlayer = this._scorePlayer;
    if (
      scorePlayer === undefined ||
      scorePlayer.playbackState === PlaybackState.Idle
    ) {
      const end = this._trackControllerEditor.selectionManager.selectionEndBeat;
      if (end !== undefined) {
        const previousBar = end.voiceBar.bar.staff.getPrevBar(end.voiceBar.bar);
        if (previousBar !== null) {
          this.extendSelectionToBar(previousBar);
        }
        return;
      }
      this._trackControllerEditor.selectPreviousBar();
      return;
    }

    const playbackAnchorBeat = scorePlayer.playbackAnchorBeat;
    if (playbackAnchorBeat === undefined) {
      return;
    }

    const currentBar = playbackAnchorBeat.voiceBar.bar;
    const previousBar = currentBar.staff.getPrevBar(currentBar);
    const previousBeat =
      previousBar === null
        ? undefined
        : this.getTrackPlaybackStartBeat(
            previousBar,
            playbackAnchorBeat.voiceBar.voiceNumber
          );
    if (previousBeat !== undefined) {
      this.restartPlayerFromBeat(previousBeat);
    }
  }

  /** Selects the next bar and seeks active playback to it. */
  public selectNextBar(): void {
    const scorePlayer = this._scorePlayer;
    if (
      scorePlayer === undefined ||
      scorePlayer.playbackState === PlaybackState.Idle
    ) {
      const end = this._trackControllerEditor.selectionManager.selectionEndBeat;
      if (end !== undefined) {
        const nextBar = end.voiceBar.bar.staff.getNextBar(end.voiceBar.bar);
        if (nextBar !== null) {
          this.extendSelectionToBar(nextBar);
        }
        return;
      }
      this._trackControllerEditor.selectNextBar();
      return;
    }

    const playbackAnchorBeat = scorePlayer.playbackAnchorBeat;
    if (playbackAnchorBeat === undefined) {
      return;
    }

    const currentBar = playbackAnchorBeat.voiceBar.bar;
    const nextBar = currentBar.staff.getNextBar(currentBar);
    const nextBeat =
      nextBar === null
        ? undefined
        : this.getTrackPlaybackStartBeat(
            nextBar,
            playbackAnchorBeat.voiceBar.voiceNumber
          );
    if (nextBeat !== undefined) {
      this.restartPlayerFromBeat(nextBeat);
    }
  }

  /** Selects the last bar and seeks active playback to it. */
  public selectLastBar(): void {
    const scorePlayer = this._scorePlayer;
    if (
      scorePlayer === undefined ||
      scorePlayer.playbackState === PlaybackState.Idle
    ) {
      const end = this._trackControllerEditor.selectionManager.selectionEndBeat;
      if (end !== undefined) {
        const bars = end.voiceBar.bar.staff.bars;
        this.extendSelectionToBar(bars[bars.length - 1]);
        return;
      }
      this._trackControllerEditor.selectLastBar();
      return;
    }

    const playbackAnchorBeat = scorePlayer.playbackAnchorBeat;
    if (playbackAnchorBeat === undefined) {
      return;
    }

    const currentBar = playbackAnchorBeat.voiceBar.bar;
    const lastBar = currentBar.staff.bars[currentBar.staff.bars.length - 1];
    const lastBeat = this.getTrackPlaybackStartBeat(
      lastBar,
      playbackAnchorBeat.voiceBar.voiceNumber
    );
    if (lastBeat !== undefined && lastBeat !== playbackAnchorBeat) {
      this.restartPlayerFromBeat(lastBeat);
    }
  }

  /**
   * Toggles player loop
   */
  public toggleLoop(): void {
    if (this._scorePlayer === undefined) {
      return;
    }

    this._scorePlayer.toggleLoop();
  }

  /** Applies current track playback-control state to active playback nodes. */
  public syncTrackPlaybackState(): void {
    this._scorePlayer?.syncTrackPlaybackState();
  }

  /** Applies score-wide playback-control state to active playback nodes. */
  public syncMasterPlaybackState(): void {
    this._scorePlayer?.syncMasterPlaybackState();
  }

  /** True when the track can move to the target index now. */
  public canMoveTrack(track: Track, targetIndex: number): boolean {
    const tracks = track.score.tracks;
    return (
      this.canEdit &&
      tracks.includes(track) &&
      targetIndex >= 0 &&
      targetIndex < tracks.length
    );
  }

  public moveTrack(track: Track, targetIndex: number): boolean {
    if (!this.canMoveTrack(track, targetIndex)) {
      return false;
    }
    return this._trackControllerEditor.moveTrack(track, targetIndex);
  }

  public setScoreName(score: Score, name: string): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setScoreName(score, name);
  }

  public setScoreArtist(score: Score, artist: string): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setScoreArtist(score, artist);
  }

  /** Sets the album; an empty name clears it. */
  public setScoreAlbum(score: Score, album: string): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setScoreAlbum(score, album);
  }

  /**
   * Sets the release date; an empty string clears it.
   * @returns False during playback, in view-only mode, or for an invalid date
   */
  public setScoreReleaseDate(score: Score, releaseDate: string): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setScoreReleaseDate(score, releaseDate);
  }

  public setMasterVolume(score: Score, volume: number): boolean {
    const changed = this._trackControllerEditor.setMasterVolume(score, volume);
    if (changed) {
      this.syncMasterPlaybackState();
    }
    return changed;
  }

  public setMasterPan(score: Score, pan: number): boolean {
    const changed = this._trackControllerEditor.setMasterPan(score, pan);
    if (changed) {
      this.syncMasterPlaybackState();
    }
    return changed;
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
    if (this.playbackState !== PlaybackState.Idle) {
      return undefined;
    }
    return this._trackControllerEditor.addTrack(
      score,
      instrument,
      name,
      staffCount
    );
  }

  /** True when a track can be removed now; a score keeps at least one track. */
  public canRemoveTrack(score: Score): boolean {
    return this.canEdit && score.tracks.length > 1;
  }

  public removeTrack(score: Score, track: Track): Track | undefined {
    if (!this.canRemoveTrack(score) || !score.tracks.includes(track)) {
      return undefined;
    }
    return this._trackControllerEditor.removeTrack(score, track);
  }

  public setTrackName(track: Track, name: string): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setTrackName(track, name);
  }

  public setTrackVolume(track: Track, volume: number): boolean {
    const changed = this._trackControllerEditor.setTrackVolume(track, volume);
    if (changed) {
      this.syncTrackPlaybackState();
    }
    return changed;
  }

  public setTrackPan(track: Track, pan: number): boolean {
    const changed = this._trackControllerEditor.setTrackPan(track, pan);
    if (changed) {
      this.syncTrackPlaybackState();
    }
    return changed;
  }

  public toggleTrackMuted(track: Track): boolean {
    const changed = this._trackControllerEditor.toggleTrackMuted(track);
    if (changed) {
      this.syncTrackPlaybackState();
    }
    return changed;
  }

  public toggleTrackSoloed(track: Track): boolean {
    const changed = this._trackControllerEditor.toggleTrackSoloed(track);
    if (changed) {
      this.syncTrackPlaybackState();
    }
    return changed;
  }

  public setTrackInstrument(
    track: Track,
    instrument: MusicInstrument,
    mode: TrackInstrumentChangeMode
  ): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setTrackInstrument(
      track,
      instrument,
      mode
    );
  }

  /** True when undo would change the score now. */
  public get canUndo(): boolean {
    return (
      this.playbackState === PlaybackState.Idle &&
      this._trackControllerEditor.canUndo
    );
  }

  /** True when redo would change the score now. */
  public get canRedo(): boolean {
    return (
      this.playbackState === PlaybackState.Idle &&
      this._trackControllerEditor.canRedo
    );
  }

  /** Undo previous action */
  public undo(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.undoCommand();
  }

  /** Redo previous action */
  public redo(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.redoCommand();
  }

  /** Current score transport state. */
  public get playbackState(): PlaybackState {
    return this._scorePlayer?.playbackState ?? PlaybackState.Idle;
  }

  /** True while score transport is starting or playing. */
  public get isPlaybackActive(): boolean {
    return this.playbackState !== PlaybackState.Idle;
  }

  /** True while score playback is looped. */
  public get isLooped(): boolean {
    return this._scorePlayer?.isLooped ?? false;
  }

  public get editingEnabled(): boolean {
    return this._trackControllerEditor.editingEnabled;
  }

  /** True when score edits are allowed now: editing is on and playback is idle. */
  public get canEdit(): boolean {
    return this.editingEnabled && this.playbackState === PlaybackState.Idle;
  }

  /**
   * True when volume, pan, mute, and solo can change now. Unlike other edits,
   * they also work during playback.
   */
  public get canChangeMix(): boolean {
    return this.editingEnabled;
  }

  /**
   * True when selection actions (select all, ranges, copy) work now. They
   * also work in view-only mode.
   */
  public get canSelect(): boolean {
    return this.playbackState === PlaybackState.Idle;
  }

  /** Enables or disables all score mutations for this active track. */
  public setEditingEnabled(editingEnabled: boolean): void {
    this._trackControllerEditor.editingEnabled = editingEnabled;
  }

  /** Currently selected note, or undefined if no note is selected */
  public get selectionCursor(): SelectionCursor | undefined {
    return this._trackControllerEditor.selectionManager.selectionCursor;
  }

  /** Active endpoint of the current beat range. */
  public get selectionEndBeat(): Beat | undefined {
    return this._trackControllerEditor.selectionManager.selectionEndBeat;
  }

  /** True if a note is currently selected */
  public get hasSelectedNote(): boolean {
    return (
      this._trackControllerEditor.selectionManager.selectionCursor !== undefined
    );
  }

  /**
   * @deprecated Only returns drag selection beats. Selection cursor isn't taken into account
   * Selected beats as model objects
   */
  public get selectionBeats(): Beat[] {
    return this._trackControllerEditor.selectionManager.selectionBeats;
  }

  /**
   * Selected beats as model objects
   * Either drag selection beats or cursor's beat as array
   */
  public get selectionAsBeats(): Beat[] {
    return this._trackControllerEditor.selectionManager.selectionAsBeats;
  }

  /**
   * Set selected note's fret
   * @param newFret New fret value (null to clear)
   */
  public setSelectedNoteFret(newFret: number | null): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setSelectedNoteFret(newFret);
  }

  /** Reports whether the selected playable notes can move by this many semitones. */
  public canShiftSelectedPitch(semitones: number): boolean {
    return (
      this.playbackState === PlaybackState.Idle &&
      this._trackControllerEditor.canShiftSelectedPitch(semitones)
    );
  }

  /** Shifts selected playable notes by a signed number of semitones. */
  public shiftSelectedPitch(semitones: number): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.shiftSelectedPitch(semitones);
  }

  /**
   * Set duration for selected beats
   * @param newDuration New duration
   */
  public setDuration(newDuration: NoteDuration): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setDuration(newDuration);
  }

  /**
   * Sets one dynamic on the selected beats, rests included.
   * @returns True if any beat changed.
   */
  public setDynamic(dynamic: Dynamic): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setSelectedDynamic(dynamic);
  }

  /**
   * Moves each selected beat's own dynamic one level, staying at ppp and fff.
   * @returns True if any beat changed.
   */
  public shiftSelectedDynamics(direction: DynamicDirection): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.shiftSelectedDynamics(direction);
  }

  public setSelectedBeatRest(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setSelectedBeatRest();
  }

  /**
   * Set dot count for selected beats
   * @param newDots New dot count
   */
  public setDots(newDots: number): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setDots(newDots);
  }

  /** Sets one beat's dots without changing selection. */
  public setBeatDots(beat: Beat, newDots: number): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setBeatDots(beat, newDots);
  }

  /**
   * Set tuplet for selected beats
   * @param normalCount Normal count
   * @param tupletCount Tuplet count
   */
  public setSelectedBeatsTuplet(
    normalCount: number,
    tupletCount: number
  ): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setSelectedBeatsTuplet(
      normalCount,
      tupletCount
    );
  }

  /** Resolves the bars that the current tempo edit will affect. */
  public getTempoEditBars(): MasterBar[] {
    return this._trackControllerEditor.getTempoEditBars();
  }

  /** Resolves the bars that the current time-signature edit will affect. */
  public getTimeSignatureEditBars(): MasterBar[] {
    return this._trackControllerEditor.getTimeSignatureEditBars();
  }

  /** Sets tempo for the selected bars or the cursor's remaining tempo section. */
  public setSelectedBarTempo(newTempo: number): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setSelectedBarTempo(newTempo);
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
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setSelectedBarTimeSignature(
      beatsCount,
      duration
    );
  }

  /**
   * Set repeat status of the bar containing the selected note
   * @param change Desired repeat status state
   */
  public setSelectedBarRepeatStatus(change: BarRepeatStatusChange): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setSelectedBarRepeatStatus(change);
  }

  /** Sets a bar's repeat status without changing selection. */
  public setRepeatStatus(bar: Bar, change: BarRepeatStatusChange): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.setRepeatStatus(bar, change);
  }

  /** Checks technique eligibility while editing is allowed, using the requested Tie search mode. */
  public canSetTechnique(
    type: TechniqueType,
    options: SetTechniqueOptions = {}
  ): boolean {
    return (
      this.playbackState === PlaybackState.Idle &&
      this._trackControllerEditor.canSetTechnique(type, options)
    );
  }

  /** Reports applied technique state for the current cursor or beat selection. */
  public hasSelectedTechnique(type: TechniqueType): boolean {
    return this._trackControllerEditor.hasSelectedTechnique(type);
  }

  /**
   * Set technique on the selected note/beats
   * @param type Technique type
   * @param options Optional Bend settings or Tie source-search mode.
   */
  public setTechnique(
    type: TechniqueType,
    options: SetTechniqueOptions = {}
  ): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setTechnique(type, options);
  }

  /** Checks beat technique eligibility for the cursor beat or selected beats while editing is allowed. */
  public canSetBeatTechnique(type: BeatGuitarTechniqueType): boolean {
    return (
      this.playbackState === PlaybackState.Idle &&
      this._trackControllerEditor.canSetBeatTechnique(type)
    );
  }

  /** Reports whether the cursor beat or any selected beat has the beat technique. */
  public hasSelectedBeatTechnique(type: BeatGuitarTechniqueType): boolean {
    return this._trackControllerEditor.hasSelectedBeatTechnique(type);
  }

  /** Returns the technique of the cursor beat, or of the first selected beat that has it. */
  public getSelectedBeatTechnique<T extends BeatGuitarTechniqueType>(
    type: T
  ): BeatGuitarTechnique<T> | undefined {
    return this._trackControllerEditor.getSelectedBeatTechnique(type);
  }

  /** Removes the beat technique from the cursor beat or from every selected beat that has it. */
  public removeBeatTechnique(type: BeatGuitarTechniqueType): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.removeBeatTechnique(type);
  }

  /** Reports whether every cursor or selected note that can have an accent has one of the kind. */
  public isSelectedAccentOfKind(kind: AccentType): boolean {
    return this._trackControllerEditor.isSelectedAccentOfKind(kind);
  }

  /**
   * Toggles an accent of one kind on the cursor note or selected notes.
   * Removes the accents when all of them already have this kind; otherwise
   * sets this kind, switching the other kind directly.
   */
  public toggleAccent(kind: AccentType): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.toggleAccent(kind);
  }

  /**
   * Toggles a stroke in one direction on the cursor beat or selected beats.
   * Removes the strokes when all of them already go in this direction;
   * otherwise sets this direction and keeps the first stroke's duration and alignment.
   */
  public toggleStroke(direction: StrokeDirection): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.toggleStroke(direction);
  }

  /**
   * Adds, replaces, or removes a beat technique on the cursor beat or selected beats.
   * @param type Beat technique type.
   * @param options Technique settings; omit them to remove the technique when every target beat has it.
   */
  public setBeatTechnique(
    type: BeatGuitarTechniqueType,
    options: SetBeatTechniqueOptions = {}
  ): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setBeatTechnique(type, options);
  }

  /**
   * Move the selected note in the given direction
   * @param direction Move direction
   */
  public moveSelectedNote(direction: SelectedMoveDirection): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.moveSelectedNote(direction);
  }

  /** Moves the current cursor or range endpoint by one bar boundary. */
  /** Moves the cursor by one bar; during playback, seeks like the Prev/Next bar buttons. */
  public moveSelectionByBar(direction: SelectedMoveDirection): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      if (direction === SelectedMoveDirection.Left) {
        this.selectPreviousBar();
      } else if (direction === SelectedMoveDirection.Right) {
        this.selectNextBar();
      } else {
        return false;
      }
      return true;
    }

    return this._trackControllerEditor.selectionManager.moveSelectionByBar(
      direction
    );
  }

  /** Selects all beats in the current staff's active voice while playback is idle. */
  public selectAllBeats(): boolean {
    if (!this.canSelect) {
      return false;
    }

    return this._trackControllerEditor.selectionManager.selectAllBeats();
  }

  /** Extends the current selection by one beat in either direction. */
  public extendSelectionByBeat(direction: SelectedMoveDirection): boolean {
    if (!this.canSelect) {
      return false;
    }

    return this._trackControllerEditor.selectionManager.extendSelectionByBeat(
      direction
    );
  }

  /** Extends the current selection by one bar in either direction. */
  public extendSelectionByBar(direction: SelectedMoveDirection): boolean {
    if (!this.canSelect) {
      return false;
    }

    return this._trackControllerEditor.selectionManager.extendSelectionByBar(
      direction
    );
  }

  /** Returns clipboard text for the current selection, or undefined during playback; browser events write it to the system clipboard. */
  public copy(): string | undefined {
    if (!this.canSelect) {
      return undefined;
    }

    return this._trackControllerEditor.copy();
  }

  /** Pastes supported clipboard text at the current selection; returns false when rejected. */
  public paste(text: string): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }

    return this._trackControllerEditor.paste(text);
  }

  /**
   * Delete all selected beats
   */
  public deleteSelectedBeats(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.deleteSelectedBeats();
  }

  public insertBeatBeforeSelected(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.insertBeatBeforeSelected();
  }

  /** Inserts after an explicit anchor, or after the current selection. */
  public insertBeatAfterSelected(anchor?: Beat): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.insertBeatAfterSelected(anchor);
  }

  public removeSelectedBeat(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.removeSelectedBeat();
  }

  public setActiveVoiceNumber(voiceNumber: VoiceNumber): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.setActiveVoiceNumber(voiceNumber);
  }

  public insertBarBeforeSelected(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.insertBarBeforeSelected();
  }

  public insertBarAfterSelected(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.insertBarAfterSelected();
  }

  /** Appends a bar to every score track and selects its first beat. */
  public appendBar(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.appendBar();
  }

  /** True when a track can be added without going over the track limit. */
  public get canAddTrack(): boolean {
    return this.canEdit && this._trackControllerEditor.canAddTrack;
  }

  /** True when a staff can be added below the selected one. */
  public get canAddStaff(): boolean {
    return (
      this.playbackState === PlaybackState.Idle &&
      this._trackControllerEditor.canAddStaff
    );
  }

  /** True when the selected staff can be removed. */
  public get canRemoveStaff(): boolean {
    return (
      this.playbackState === PlaybackState.Idle &&
      this._trackControllerEditor.canRemoveStaff
    );
  }

  /** Adds an empty staff below the selected one; false when nothing changed. */
  public addStaffBelowSelected(): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.addStaffBelowSelected();
  }

  /** Removes the selected staff; false when nothing changed. */
  public removeSelectedStaff(): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.removeSelectedStaff();
  }

  /**
   * Moves the cursor to the same moment in the staff above or below.
   * @param offset -1 for the staff above, 1 for the staff below.
   */
  public moveSelectionToStaff(offset: -1 | 1): boolean {
    if (this.playbackState !== PlaybackState.Idle) {
      return false;
    }
    return this._trackControllerEditor.selectionManager.moveToStaff(offset);
  }

  public removeSelectedBar(): void {
    if (this.playbackState !== PlaybackState.Idle) {
      return;
    }
    this._trackControllerEditor.removeSelectedBar();
  }

  /**
   * Check if a note element is currently selected
   * @param noteElement Note element to check
   * @returns True if selected, false otherwise
   */
  public isNoteElementSelected(noteElement: NoteElement): boolean {
    return this._trackControllerEditor.isNoteElementSelected(noteElement);
  }

  /**
   * Select a note by its element
   * @param noteElement Note element to select
   */
  public selectNoteElement(noteElement: NoteElement): void {
    this._trackControllerEditor.selectNoteElement(noteElement);
  }

  /**
   * Select a beat element
   * @param beatElement Beat element to select
   */
  public selectBeat(beatElement: BeatElement): void {
    this._trackControllerEditor.selectBeat(beatElement);
  }

  /**
   * Clear the current selection
   */
  public clearSelection(): void {
    this._trackControllerEditor.clearSelection();
  }

  /** Anchors a beat range at the current cursor. */
  public setSelectionAnchor(): boolean {
    if (!this.canSelect) {
      return false;
    }

    return this._trackControllerEditor.selectionManager.setSelectionAnchor();
  }

  /** Clears the beat range and restores its anchor as the current cursor. */
  public clearSelectionRange(): boolean {
    if (!this.canSelect) {
      return false;
    }

    return this._trackControllerEditor.selectionManager.clearRange();
  }

  /** Whether a range anchor is available for extension. */
  public get hasSelectionAnchor(): boolean {
    return this._trackControllerEditor.selectionManager.hasSelectionAnchor;
  }

  /** Whether the current range was initiated with the anchor control. */
  public get hasExplicitSelectionAnchor(): boolean {
    return this._trackControllerEditor.selectionManager
      .hasExplicitSelectionAnchor;
  }

  /**
   * Returns an array of selection rectangles
   * @returns Array of selection rectangles
   */
  public getSelectionRects(): Rect[] {
    return this._trackElement.getSelectionRects(
      this._trackControllerEditor.selectionManager.selectionBeats
    );
  }

  /** Height of the controller window */
  public get windowHeight(): number {
    let trackWindowHeight = 0;
    const trackLineElements = this._trackElement.trackLineElements;
    for (const trackLineElement of trackLineElements) {
      trackWindowHeight += trackLineElement.boundingBox.height;
    }

    return trackWindowHeight;
  }

  /** Last started beat element of the player on the active track. */
  public get playerLastStartedBeatElement(): BeatElement | undefined {
    if (this._scorePlayer?.lastStartedBeat === undefined) {
      return undefined;
    }

    return this._trackElement.getBeatElement(this._scorePlayer.lastStartedBeat);
  }

  /** Last started active-track beat model, independent of materialization. */
  public get playerLastStartedBeat(): Beat | undefined {
    return this._scorePlayer?.lastStartedBeat;
  }

  /** Current Web Audio clock time used by playback cursor animation. */
  public get playerCurrentTime(): number | undefined {
    return this._scorePlayer?.currentTime;
  }

  /** Current playback generation used to invalidate stale cursor animation. */
  public get playerRunId(): number | undefined {
    return this._scorePlayer?.playbackRunId;
  }

  /** Runtime identity of this controller's score player. */
  public get playerUUID(): number | undefined {
    return this._scorePlayer?.uuid;
  }

  public getBeatElementByUUID(beatUUID: number): BeatElement | undefined {
    const beat = this.getBeatByUUID(beatUUID);
    return beat === undefined
      ? undefined
      : this._trackElement.getBeatElement(beat);
  }

  public getBeatByUUID(beatUUID: number): Beat | undefined {
    for (const staff of this.track.staves) {
      for (const bar of staff.bars) {
        for (const voiceBar of bar.voiceBarsAsArray) {
          const beat = voiceBar.beats.find((voiceBeat) => {
            return voiceBeat.uuid === beatUUID;
          });
          if (beat !== undefined) {
            return beat;
          }
        }
      }
    }

    return undefined;
  }

  /** Track element */
  public get trackElement(): TrackElement {
    return this._trackElement;
  }

  /** Current active voice number. */
  public get activeVoiceNumber(): VoiceNumber {
    return this._trackControllerEditor.selectionManager.activeVoiceNumber;
  }
}
