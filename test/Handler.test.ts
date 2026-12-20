/**
 * @vitest-environment jsdom
 */

import {Item} from 'vega-typings/types';
import {DEFAULT_OPTIONS, Handler} from '../src/index.js';
import {expect, describe, it, beforeEach} from 'vitest';

describe('Handler', () => {
  it('instantiates a tooltip handler', () => {
    const handler = new Handler();

    expect(handler).toBeInstanceOf(Handler);
    expect(typeof handler.call).toBe('function');
    expect(document.head.querySelector(`style#${DEFAULT_OPTIONS.styleId}`)).not.toBeNull();
  });

  it('renders tooltip element', () => {
    const handler = new Handler({});

    handler.call(handler, new MouseEvent(''), {} as Item<any>, 'foo');

    expect(document.querySelector(`#${DEFAULT_OPTIONS.id}`)).not.toBeNull();
  });

  describe('options', () => {
    beforeEach(() => {
      document.body.innerHTML = '';
      document.head.innerHTML = '';
    });

    describe('disableDefaultStyle', () => {
      it('does not add a <style> element to the document head if `disableDefaultStyle` is true', () => {
        new Handler({disableDefaultStyle: true});
        expect(document.head.querySelector(`style#${DEFAULT_OPTIONS.styleId}`)).toBeNull();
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
      const pageSheet = new CSSStyleSheet();
      Object.defineProperty(document, 'adoptedStyleSheets', {value: [pageSheet], configurable: true, writable: true});
      try {
        const options = {useAdoptedStyleSheets: true};
        new Handler({...options, disableDefaultStyle: true});
        expect(document.adoptedStyleSheets).toHaveLength(1);
        new Handler(options);
        new Handler(options);
        new Handler({...options, id: 'other-tooltip'});

        const sheets = document.adoptedStyleSheets;
        expect(sheets).toHaveLength(3);
        expect(sheets[0]).toBe(pageSheet);
        expect(sheets[1].cssRules[0].cssText).toContain(`#${DEFAULT_OPTIONS.id}`);
        expect(sheets[2].cssRules[0].cssText).toContain('#other-tooltip');
        expect(document.head.querySelector('style')).toBeNull();
      } finally {
        Reflect.deleteProperty(document, 'adoptedStyleSheets');
      }
    });

    it('respects a style element already supplied by the page', () => {
      const style = document.createElement('style');
      style.id = DEFAULT_OPTIONS.styleId;
      document.head.append(style);
      new Handler({useAdoptedStyleSheets: true});
      expect(document.head.querySelectorAll('style')).toHaveLength(1);
      expect(document.head.firstChild).toBe(style);
    });

    it('falls back to a style element when adoption is unavailable', () => {
      new Handler({useAdoptedStyleSheets: true, styleId: 'custom'});
      expect(document.head.querySelector('style#custom')).not.toBeNull();
    });

    describe('styleId', () => {
      it('adds a <style> element with the specified `id` to the document head', () => {
        new Handler({styleId: 'foo'});
        expect(document.head.querySelector('style#foo')).not.toBeNull();
      });
    });
  });
});
