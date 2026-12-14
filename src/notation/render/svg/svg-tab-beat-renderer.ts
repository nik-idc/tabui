import {
  createSVGCircle,
  createSVGG,
  createSVGLine,
  createSVGImage,
  createSVGRect,
} from "../../../shared";
import { BeatElement, TrackController } from "../../controller";
import { SVGNoteRenderer } from "./svg-note-renderer";
import { SVGBeatRenderer } from "./svg-beat-renderer";
import { TabBeatElement } from "../../controller/element/beat/tab-beat-element";
import { resolveAssetUrl } from "../../../assets";
import { DURATION_TO_NAME } from "../../model/note-duration";
import type { ResolvedAssetConfig } from "../../../assets";

/**
 * Class for rendering a beat element using SVG
 */
export class SVGTabBeatRenderer implements SVGBeatRenderer {
  /** Track controller */
  readonly trackController: TrackController;
  /** Beat element */
  beatElement: TabBeatElement;

  /** Container SVG group */
  private _containerGroupSVG?: SVGGElement;

  /** Beat duration SVG line */
  private _durationStemSVG?: SVGLineElement;
  /** Beat duration SVG flag lines*/
  private _durationFlagsSVG?: SVGLineElement[];
  /** Beat first dot SVG circle */
  private _dot1CircleSVG?: SVGCircleElement;
  /** Beat second dot SVG circle */
  private _dot2CircleSVG?: SVGCircleElement;
  /** Beat selection rectangle */
  private _beatSelectionSVG?: SVGRectElement;
  /** Rest symbol: an ink rect masked by the rest image, so it takes the ink color. */
  private _restSVG?: {
    group: SVGGElement;
    image: SVGImageElement;
    symbol: SVGRectElement;
  };
  readonly assetsPath: ResolvedAssetConfig;

  /** Any events attached to the rendered group */
  private _attachedEvents: Map<string, EventListener> = new Map();

  /**
   * Class for rendering a beat element using SVG
   * @param trackController Track controller
   * @param beatElement Beat element
   * @param assetsPath Assets paths
   */
  constructor(
    trackController: TrackController,
    beatElement: TabBeatElement,
    assetsPath: ResolvedAssetConfig
  ) {
    this.trackController = trackController;
    this.beatElement = beatElement;
    this.assetsPath = assetsPath;

    this._attachedEvents = new Map();
  }

  /**
   * Ensures renderer's container group exists and returns it.
   * @returns Renderer's container SVG group element
   */
  public ensureContainerGroup(): SVGGElement {
    if (this._containerGroupSVG !== undefined) {
      return this._containerGroupSVG;
    }

    const beatUUID = this.beatElement.beat.uuid;
    this._containerGroupSVG = createSVGG();
    this._containerGroupSVG.setAttribute("id", `beat-${beatUUID}`);
    return this._containerGroupSVG;
  }

  public detachContainerGroup(): void {
    if (this._containerGroupSVG === undefined) {
      return;
    }

    this.detachAllMouseEvents();

    this._containerGroupSVG.parentNode?.removeChild(this._containerGroupSVG);
  }

  public updateElementReference(element: TabBeatElement): void {
    this.beatElement = element;
  }

  /**
   * Renders the group element which will contain all the
   * data about the beat
   */
  private renderGroup(): void {
    this.ensureContainerGroup();
  }

  /**
   * Renders duration stem
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private renderDurationStem(): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to render beat duration when SVG group undefined");
    }

    const stemBarLocal = this.beatElement.durationStemLineBarLocal;
    if (stemBarLocal === undefined) {
      this.unrenderDurationStem();
      return;
    }

    const beatUUID = this.beatElement.beat.uuid;
    if (this._durationStemSVG === undefined) {
      this._durationStemSVG = createSVGLine();

      // Set id
      this._durationStemSVG.setAttribute("id", `beat-dur-stem-${beatUUID}`);
      this._durationStemSVG.setAttribute("stroke", "var(--tu-notation-ink)");

      // Add element to group SVG element
      this._containerGroupSVG.appendChild(this._durationStemSVG);
    }

    const x = `${stemBarLocal.x}`;
    const y1 = `${stemBarLocal.y1}`;
    const y2 = `${stemBarLocal.y2}`;
    this._durationStemSVG.setAttribute("x1", x);
    this._durationStemSVG.setAttribute("x2", x);
    this._durationStemSVG.setAttribute("y1", y1);
    this._durationStemSVG.setAttribute("y2", y2);
  }

  /**
   * Unrender duration stem
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private unrenderDurationStem(): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to unrender duration stem when SVG group undefined");
    }

    if (this._durationStemSVG === undefined) {
      return;
    }

    this._containerGroupSVG.removeChild(this._durationStemSVG);
    this._durationStemSVG = undefined;
  }

  /**
   * Renders a single duration flag
   * @param flagIndex Index of the flag
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private renderDurationFlag(flagIndex: number): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to render beat duration when SVG group undefined");
    }

    if (this._durationFlagsSVG === undefined) {
      throw Error("Tried to render beat duration when flags array undefined");
    }

    const flagLinesBarLocal = this.beatElement.durationFlagLinesBarLocal;
    if (flagLinesBarLocal === undefined) {
      return;
    }

    const beatUUID = this.beatElement.beat.uuid;
    if (this._durationFlagsSVG[flagIndex] === undefined) {
      this._durationFlagsSVG[flagIndex] = createSVGLine();

      // Set id
      this._durationFlagsSVG[flagIndex].setAttribute(
        "id",
        `beat-dur-flag-${flagIndex}-${beatUUID}`
      );
      this._durationFlagsSVG[flagIndex].setAttribute(
        "stroke",
        "var(--tu-notation-ink)"
      );

      // Add element to group SVG element
      this._containerGroupSVG.appendChild(this._durationFlagsSVG[flagIndex]);
    }

    const x1 = `${flagLinesBarLocal[flagIndex].x1}`;
    const x2 = `${flagLinesBarLocal[flagIndex].x2}`;
    const y = `${flagLinesBarLocal[flagIndex].y}`;
    this._durationFlagsSVG[flagIndex].setAttribute("x1", x1);
    this._durationFlagsSVG[flagIndex].setAttribute("x2", x2);
    this._durationFlagsSVG[flagIndex].setAttribute("y1", y);
    this._durationFlagsSVG[flagIndex].setAttribute("y2", y);
  }

  /**
   * Unrenders a single duration flag
   * @param flagIndex Index of the flag
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private unrenderDurationFlag(flagIndex: number): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to unrender beat duration when SVG group undefined");
    }

    if (this._durationFlagsSVG === undefined) {
      throw Error("Tried to unrender beat duration when flags array undefined");
    }

    if (this._durationFlagsSVG[flagIndex] === undefined) {
      return;
    }

    this._containerGroupSVG.removeChild(this._durationFlagsSVG[flagIndex]);
  }

  /**
   * Renders all duration flags
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private renderDurationFlags(): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to render duration flags when SVG group undefined");
    }

    this.unrenderDurationFlags();

    if (this.beatElement.durationFlagLines === undefined) {
      return;
    }

    if (this._durationFlagsSVG === undefined) {
      this._durationFlagsSVG = [];
    }

    for (let i = 0; i < this.beatElement.durationFlagLines.length; i++) {
      this.renderDurationFlag(i);
    }
  }

  /**
   * Unrenders all duration flags
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private unrenderDurationFlags(): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to unrender duration flags when SVG group undefined");
    }

    if (this._durationFlagsSVG === undefined) {
      return;
    }

    if (this._durationFlagsSVG.length === 0) {
      return;
    }

    for (let i = this._durationFlagsSVG.length - 1; i >= 0; i--) {
      this.unrenderDurationFlag(i);
    }
    this._durationFlagsSVG = undefined;
  }

  /**
   * Render dots
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private renderDotCircle(dot1: boolean): void {
    let dotCircle = dot1 ? this._dot1CircleSVG : this._dot2CircleSVG;

    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to render dot circle when SVG group undefined");
    }

    const beatUUID = this.beatElement.beat.uuid;
    if (dotCircle === undefined) {
      dotCircle = createSVGCircle();

      dotCircle.setAttribute("id", `beat-dot-${dot1 ? 1 : 2}-${beatUUID}`);
      dotCircle.setAttribute("fill", "var(--tu-notation-ink)");

      this._containerGroupSVG.appendChild(dotCircle);

      if (dot1) {
        this._dot1CircleSVG = dotCircle;
      } else {
        this._dot2CircleSVG = dotCircle;
      }
    }

    const circle = dot1
      ? this.beatElement.dot1CircleBarLocal
      : this.beatElement.dot2CircleBarLocal;
    if (circle === undefined) {
      throw Error("Tried to render dot circle when circle undefined");
    }
    dotCircle.setAttribute("cx", `${circle.centerX}`);
    dotCircle.setAttribute("cy", `${circle.centerY}`);
    dotCircle.setAttribute("r", `${circle.diameter / 2}`);
  }

  /**
   * Unrender duration stem
   * @deprecated Not needed - TabBeatRhythmElement now renders beat's rhythm
   */
  private unrenderDotCircle(dot1: boolean): void {
    const dotCircle = dot1 ? this._dot1CircleSVG : this._dot2CircleSVG;
    if (this._containerGroupSVG === undefined) {
      throw Error(
        "Tried to unrender duration dot circle when SVG group undefined"
      );
    }

    if (dotCircle === undefined) {
      return;
    }

    this._containerGroupSVG.removeChild(dotCircle);
    if (dot1) {
      this._dot1CircleSVG = undefined;
    } else {
      this._dot2CircleSVG = undefined;
    }
  }

  private renderRestRect(): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to render rest rect when SVG group undefined");
    }

    const rect = this.beatElement.restRectBarLocal;
    if (rect === null) {
      this.unrenderRestRect();
      return;
    }

    if (this._restSVG === undefined) {
      const restId = `beat-rest-${this.beatElement.beat.uuid}`;
      const group = createSVGG();
      group.setAttribute("id", restId);
      group.setAttribute("pointer-events", "none");
      const mask = document.createElementNS(
        "http://www.w3.org/2000/svg",
        "mask"
      );
      mask.id = `${restId}-mask`;
      mask.style.maskType = "alpha";
      const image = createSVGImage();
      mask.appendChild(image);
      const symbol = createSVGRect();
      symbol.classList.add("tu-rest-symbol");
      symbol.setAttribute("fill", "var(--tu-notation-ink)");
      symbol.setAttribute("mask", `url(#${mask.id})`);
      group.append(mask, symbol);
      this._containerGroupSVG.appendChild(group);
      this._restSVG = { group, image, symbol };
    }

    const duration = DURATION_TO_NAME[this.beatElement.beat.baseDuration];
    const { image, symbol } = this._restSVG;
    image.setAttribute(
      "href",
      resolveAssetUrl(this.assetsPath, `img/notes/rest-${duration}.svg`)
    );
    for (const element of [image, symbol]) {
      element.setAttribute("x", `${rect.x}`);
      element.setAttribute("y", `${rect.y}`);
      element.setAttribute("width", `${rect.width}`);
      element.setAttribute("height", `${rect.height}`);
    }
  }

  private unrenderRestRect(): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to unrender rest rect when SVG group undefined");
    }

    if (this._restSVG === undefined) {
      return;
    }

    this._containerGroupSVG.removeChild(this._restSVG.group);
    this._restSVG = undefined;
  }

  /**
   * Render a full beat
   */
  public render(): void {
    this.renderGroup();
    this.renderRestRect();
  }

  /**
   * Unrender all beat element's DOM element
   */
  public unrender(): void {
    if (this._containerGroupSVG === undefined) {
      return;
    }

    this.unrenderRestRect();
    return;

    this.unrenderDurationStem();
    this.unrenderDurationFlags();
    this.unrenderDotCircle(true);
    this.unrenderDotCircle(false);
  }

  /**
   * Attaches a mouse event to the beat element
   * @param eventType Type of event ('click', 'move' etc)
   * @param event Event handler itself
   */
  public attachMouseEvent<K extends keyof SVGElementEventMap>(
    eventType: K,
    eventHandler: (
      event: SVGElementEventMap[K],
      beatElement: BeatElement
    ) => void
  ): void {
    if (this._containerGroupSVG === undefined) {
      throw Error("Tried to add beat click event when SVG group undefined");
    }

    const listener = (event: Event) => {
      eventHandler(event as SVGElementEventMap[K], this.beatElement);
    };

    const attachedEvent = this._attachedEvents.get(eventType);
    if (attachedEvent !== undefined) {
      this._containerGroupSVG.removeEventListener(eventType, attachedEvent);
    }

    this._containerGroupSVG.addEventListener(eventType, listener);
    this._attachedEvents.set(eventType, listener);
  }

  public detachMouseEvent<K extends keyof SVGElementEventMap>(
    eventType: K
  ): void {
    if (this._containerGroupSVG === undefined) {
      return;
    }

    const listener = this._attachedEvents.get(eventType);
    if (listener === undefined) {
      return;
    }

    this._containerGroupSVG.removeEventListener(eventType, listener);
    this._attachedEvents.delete(eventType);
  }

  public detachAllMouseEvents(): void {
    if (this._containerGroupSVG === undefined) {
      this._attachedEvents.clear();
      return;
    }

    for (const [eventType, listener] of this._attachedEvents) {
      this._containerGroupSVG.removeEventListener(eventType, listener);
    }
    this._attachedEvents.clear();
  }

  public get noteRenderers(): SVGNoteRenderer[] {
    return Array.from(this.noteRenderers.values());
  }
}
