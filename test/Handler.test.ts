/**
 * @vitest-environment jsdom
 */

import {Item} from 'vega-typings/types';
import {DEFAULT_OPTIONS, Handler} from '../src/index.js';
import {expect, describe, it, beforeEach, afterEach, vi} from 'vitest';

describe('Handler', () => {
  it('instantiates a tooltip handler', () => {
    const handler = new Handler();

    expect(handler).toBeInstanceOf(Handler);
    expect(typeof handler.call).toBe('function');
  });

  it('renders the tooltip without inline styles when adoption is unavailable', ({onTestFinished}) => {
    Object.defineProperty(document, 'adoptedStyleSheets', {value: undefined, configurable: true});
    onTestFinished(() => {
      Reflect.deleteProperty(document, 'adoptedStyleSheets');
    });
    const handler = new Handler({});

    handler.call(handler, new MouseEvent(''), {} as Item<any>, 'foo');

    expect(document.head.querySelector('style')).toBeNull();
    expect(document.querySelector(`#${DEFAULT_OPTIONS.id}`)).not.toBeNull();
  });

  describe('options', () => {
    beforeEach(() => {
      document.body.innerHTML = '';
      document.head.innerHTML = '';
      Object.defineProperty(document, 'adoptedStyleSheets', {value: [], configurable: true, writable: true});
      return () => {
        Reflect.deleteProperty(document, 'adoptedStyleSheets');
      };
    });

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

    describe('hideDelay', () => {
      afterEach(() => {
        vi.useRealTimers();
      });

      it('hides immediately by default', () => {
        vi.useFakeTimers();
        const handler = new Handler();

        handler.call(handler, new MouseEvent(''), {} as Item<any>, 'bar');
        handler.call(handler, new MouseEvent(''), {} as Item<any>, null);

        const tooltipEl = document.querySelector(`#${DEFAULT_OPTIONS.id}`);
        expect(tooltipEl?.classList.contains('visible')).toBe(false);
      });

      it('keeps the tooltip visible until the delay elapses', () => {
        vi.useFakeTimers();
        const handler = new Handler({hideDelay: 200});

        handler.call(handler, new MouseEvent(''), {} as Item<any>, 'bar');
        handler.call(handler, new MouseEvent(''), {} as Item<any>, null);

        const tooltipEl = document.querySelector(`#${DEFAULT_OPTIONS.id}`);
        expect(tooltipEl?.classList.contains('visible')).toBe(true);

        vi.advanceTimersByTime(199);
        expect(tooltipEl?.classList.contains('visible')).toBe(true);

        vi.advanceTimersByTime(1);
        expect(tooltipEl?.classList.contains('visible')).toBe(false);
      });

      it('does not restart the delay while the value remains empty', () => {
        vi.useFakeTimers();
        const handler = new Handler({hideDelay: 200});

        handler.call(handler, new MouseEvent(''), {} as Item<any>, 'bar');
        handler.call(handler, new MouseEvent(''), {} as Item<any>, null);
        vi.advanceTimersByTime(100);
        handler.call(handler, new MouseEvent(''), {} as Item<any>, null);
        vi.advanceTimersByTime(100);

        const tooltipEl = document.querySelector(`#${DEFAULT_OPTIONS.id}`);
        expect(tooltipEl?.classList.contains('visible')).toBe(false);
      });

      it('cancels a pending hide when a new value arrives', () => {
        vi.useFakeTimers();
        const handler = new Handler({hideDelay: 200});

        handler.call(handler, new MouseEvent(''), {} as Item<any>, 'bar');
        handler.call(handler, new MouseEvent(''), {} as Item<any>, null);
        vi.advanceTimersByTime(100);
        handler.call(handler, new MouseEvent(''), {} as Item<any>, 'baz');
        vi.advanceTimersByTime(200);

        const tooltipEl = document.querySelector(`#${DEFAULT_OPTIONS.id}`);
        expect(tooltipEl?.classList.contains('visible')).toBe(true);
        expect(tooltipEl?.textContent).toBe('baz');
      });
    });

    it('adopts one sheet per tooltip element ID and preserves existing sheets', () => {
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
      expect(document.head.querySelector('style')).toBeNull();
    });

    it('respects a style element already supplied by the page', () => {
      const style = document.createElement('style');
      style.id = DEFAULT_OPTIONS.styleId;
      document.head.append(style);
      new Handler();
      expect(document.adoptedStyleSheets).toHaveLength(0);
      expect(document.head.firstChild).toBe(style);
    });
  });
});
