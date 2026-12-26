import {TooltipHandler} from 'vega-typings';

import {createDefaultStyle, DEFAULT_OPTIONS, Options} from './defaults.js';
import {calculatePositionRelativeToCursor, calculatePositionRelativeToMark} from './position.js';

// The generated CSS targets the tooltip element ID. Removed sheets can be collected.
const tooltipIds = new WeakMap<CSSStyleSheet, string>();

function addDefaultStyle({id, styleId}: Required<Options>) {
  const sheets = document.adoptedStyleSheets;
  if (!sheets || document.getElementById(styleId) || sheets.some((sheet) => tooltipIds.get(sheet) === id)) {
    return;
  }

  const sheet = new CSSStyleSheet();
  sheet.replaceSync(createDefaultStyle(id));
  tooltipIds.set(sheet, id);
  document.adoptedStyleSheets = [...sheets, sheet];
}

/**
 * The tooltip handler class.
 */
export class Handler {
  /**
   * The handler function. We bind this to this function in the constructor.
   */
  public call: TooltipHandler;

  /**
   * Complete tooltip options.
   */
  private options: Required<Options>;

  /**
   * The tooltip html element.
   */
  private el: HTMLElement | null;

  /**
   * Pending timeout for hiding the tooltip.
   */
  private hideTimeout: ReturnType<typeof setTimeout> | null;

  /**
   * Create the tooltip handler and initialize the element and style.
   *
   * @param options Tooltip Options
   */
  constructor(options?: Options) {
    this.options = {...DEFAULT_OPTIONS, ...options};
    this.el = null;
    this.hideTimeout = null;

    // bind this to call
    this.call = this.tooltipHandler.bind(this);

    if (!this.options.disableDefaultStyle) {
      addDefaultStyle(this.options);
    }
  }

  /**
   * The tooltip handler function.
   */
  private tooltipHandler(handler: any, event: MouseEvent, item: any, value: any) {
    // append a div element that we use as a tooltip unless it already exists
    this.el = document.getElementById(this.options.id);
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.setAttribute('id', this.options.id);
      this.el.classList.add('vg-tooltip');

      const tooltipContainer = document.fullscreenElement ?? document.body;
      tooltipContainer.appendChild(this.el);
    }

    // hide tooltip for null, undefined, or empty string values
    if (value == null || value === '') {
      if (this.options.hideDelay > 0 && this.el.classList.contains('visible')) {
        if (this.hideTimeout === null) {
          const el = this.el;
          this.hideTimeout = setTimeout(() => {
            this.hideTimeout = null;
            el.classList.remove('visible', `${this.options.theme}-theme`);
          }, this.options.hideDelay);
        }
      } else {
        this.el.classList.remove('visible', `${this.options.theme}-theme`);
      }
      return;
    }

    if (this.hideTimeout !== null) {
      clearTimeout(this.hideTimeout);
      this.hideTimeout = null;
    }

    // set the tooltip content
    this.el.innerHTML = this.options.formatTooltip(
      value,
      this.options.sanitize,
      this.options.maxDepth,
      this.options.baseURL,
    );

    // make the tooltip visible
    this.el.classList.add('visible', `${this.options.theme}-theme`);

    const {x, y} =
      this.options.anchor === 'mark'
        ? calculatePositionRelativeToMark(handler, event, item, this.el.getBoundingClientRect(), this.options)
        : calculatePositionRelativeToCursor(event, this.el.getBoundingClientRect(), this.options);

    this.el.style.top = `${y}px`;
    this.el.style.left = `${x}px`;
  }
}
