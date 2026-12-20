import {Item} from 'vega-typings/types';
import {DEFAULT_OPTIONS, Handler} from '../src/index.js';
import {expect, describe, it, beforeEach} from 'vitest';

describe('Handler', () => {
  beforeEach(() => {
    document.adoptedStyleSheets = [];
    document.getElementById(DEFAULT_OPTIONS.styleId)?.remove();
    document.body.replaceChildren();
  });

  it('instantiates a tooltip handler', () => {
    const handler = new Handler();

    expect(handler).toBeInstanceOf(Handler);
    expect(typeof handler.call).toBe('function');
  });

  it('applies the adopted stylesheet when showing and hiding a tooltip', () => {
    const handler = new Handler();
    const event = new MouseEvent('mousemove');
    const item = {} as Item<any>;

    handler.call(handler, event, item, 'foo');
    const tooltip = document.getElementById(DEFAULT_OPTIONS.id)!;
    expect(getComputedStyle(tooltip).position).toBe('fixed');
    expect(getComputedStyle(tooltip).visibility).toBe('visible');

    handler.call(handler, event, item, null);
    expect(getComputedStyle(tooltip).visibility).toBe('hidden');
  });

  it('renders the tooltip without inline styles when adoption is unavailable', ({onTestFinished}) => {
    Object.defineProperty(document, 'adoptedStyleSheets', {value: undefined, configurable: true});
    onTestFinished(() => {
      Reflect.deleteProperty(document, 'adoptedStyleSheets');
    });
    const styles = document.styleSheets.length;
    const handler = new Handler();

    handler.call(handler, new MouseEvent(''), {} as Item<any>, 'foo');

    expect(document.styleSheets).toHaveLength(styles);
    expect(document.querySelector(`#${DEFAULT_OPTIONS.id}`)).not.toBeNull();
  });

  describe('options', () => {
    describe('disableDefaultStyle', () => {
      it('skips the default stylesheet when disabled', () => {
        new Handler({disableDefaultStyle: true});
        expect(document.adoptedStyleSheets).toHaveLength(0);
      });
    });

    describe('formatTooltip', () => {
      it('renders custom HTML returned by the supplied function', () => {
        const handler = new Handler({
          formatTooltip: (value, sanitize) => `<div class='foo'>${sanitize(value)}</div>`,
        });

        handler.call(handler, new MouseEvent(''), {} as Item<any>, 'bar');

        const tooltipEl = document.querySelector(`#${DEFAULT_OPTIONS.id}`);

        expect(tooltipEl).not.toBeNull();
        expect(tooltipEl?.querySelector('.foo')?.textContent).toBe('bar');
      });
    });

    it('adopts one sheet per tooltip element ID and preserves existing sheets', () => {
      const styles = document.styleSheets.length;
      const pageSheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [pageSheet];
      new Handler();
      new Handler();
      new Handler({id: 'other-tooltip'});

      const sheets = document.adoptedStyleSheets;
      expect(sheets).toHaveLength(3);
      expect(sheets[0]).toBe(pageSheet);
      expect(sheets[1].cssRules[0].cssText).toContain(`#${DEFAULT_OPTIONS.id}`);
      expect(sheets[2].cssRules[0].cssText).toContain('#other-tooltip');
      expect(document.styleSheets).toHaveLength(styles);
    });

    it('respects a style element already supplied by the page', () => {
      const style = document.createElement('style');
      style.id = DEFAULT_OPTIONS.styleId;
      document.head.append(style);
      new Handler();
      expect(document.adoptedStyleSheets).toHaveLength(0);
      expect(document.getElementById(DEFAULT_OPTIONS.styleId)).toBe(style);
    });
  });
});
