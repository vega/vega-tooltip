import {escapeHTML} from '../src/defaults.js';
import {expect, test} from 'vitest';

test('escapeHTML escapes HTML', () => {
  expect(escapeHTML('<div>hello</div>')).toBe('&lt;div&gt;hello&lt;/div&gt;');
  expect(escapeHTML('a & "b" \'c\'')).toBe('a &amp; &quot;b&quot; &#39;c&#39;');
});
