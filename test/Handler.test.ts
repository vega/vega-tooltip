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
      it.each([
        {name: 'text', value: '<img src=x onerror=alert(1)> &', html: '&lt;img src=x onerror=alert(1)&gt; &amp;'},
        {
          name: 'array',
          value: [0, '<b>name</b>', {nested: true}],
          html: '[0, &lt;b&gt;name&lt;/b&gt;, {"nested":true}]',
        },
        {name: 'empty object', value: {}, html: '{}'},
        {name: 'undefined field', value: {missing: undefined}, html: '<table></table>'},
        {
          name: 'structured tooltip',
          value: {
            title: '<em>title</em>',
            image: 'data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=',
            '<key>': '<script>',
            nested: {a: {b: 1}},
          },
          html:
            '<h2>&lt;em&gt;title&lt;/em&gt;</h2><img src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=">' +
            '<table><tbody><tr><td class="key">&lt;key&gt;</td><td class="value">&lt;script&gt;</td></tr>' +
            '<tr><td class="key">nested</td><td class="value">{"a":"[Object]"}</td></tr></tbody></table>',
        },
      ])('renders default $name without an HTML sink', ({value, html}) => {
        const handler = new Handler({maxDepth: 0});
        const event = new MouseEvent('');
        const item = {} as Parameters<Handler['call']>[2];
        handler.call(handler, event, item, 'previous');

        const innerHTML = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML')!;
        Object.defineProperty(Element.prototype, 'innerHTML', {
          ...innerHTML,
          set() {
            throw new TypeError('TrustedHTML required');
          },
        });
        try {
          handler.call(handler, event, item, value);
        } finally {
          Object.defineProperty(Element.prototype, 'innerHTML', innerHTML);
        }

        const tooltipEl = document.getElementById(DEFAULT_OPTIONS.id);
        expect(tooltipEl?.innerHTML).toBe(html);
      });

      it('preserves HTML supplied by a custom sanitizer', () => {
        const handler = new Handler({sanitize: (value) => `<strong>${String(value)}</strong>`});

        handler.call(handler, new MouseEvent(''), {} as Parameters<Handler['call']>[2], 'custom value');

        expect(document.getElementById(DEFAULT_OPTIONS.id)?.querySelector('strong')?.textContent).toBe('custom value');
      });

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
