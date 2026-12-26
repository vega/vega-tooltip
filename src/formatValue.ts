import {isArray, isObject, isString} from 'vega-util';

import {escapeHTML} from './escapeHTML.js';

type FormattedValue = {text: string} | {title?: string; image?: string; rows?: [string, string][]};

function formatContent(
  value: unknown,
  valueToString: (value: unknown) => string,
  maxDepth: number,
  baseURL?: string,
): FormattedValue {
  if (isArray(value)) {
    return {text: `[${value.map((v) => valueToString(isString(v) ? v : stringify(v, maxDepth))).join(', ')}]`};
  }

  if (isObject(value)) {
    const {title, image, ...rest} = value as Record<string, unknown>;
    const content: Exclude<FormattedValue, {text: string}> = {};

    if (title) {
      content.title = valueToString(title);
    }

    if (image) {
      content.image = new URL(String(image), baseURL || location.href).href;
    }

    const keys = Object.keys(rest);
    if (keys.length > 0) {
      content.rows = [];
      for (const key of keys) {
        let val = rest[key];

        // ignore undefined properties
        if (val === undefined) {
          continue;
        }

        if (isObject(val)) {
          val = stringify(val, maxDepth);
        }

        content.rows.push([valueToString(key), valueToString(val)]);
      }
    }

    return content;
  }

  return {text: valueToString(value)};
}

/**
 * Format the value to be shown in the tooltip.
 *
 * @param value The value to show in the tooltip.
 * @param valueToHtml Function to convert a single cell value to an HTML string
 */
export function formatValue(
  value: any,
  valueToHtml: (value: any) => string,
  maxDepth: number,
  baseURL?: string,
): string {
  const formatted = formatContent(value, valueToHtml, maxDepth, baseURL);
  if ('text' in formatted) {
    return formatted.text;
  }

  let content = '';
  if (formatted.title !== undefined) {
    content += `<h2>${formatted.title}</h2>`;
  }
  if (formatted.image !== undefined) {
    content += `<img src="${escapeHTML(formatted.image)}">`;
  }
  if (formatted.rows) {
    content += '<table>';
    for (const [key, val] of formatted.rows) {
      content += `<tr><td class="key">${key}</td><td class="value">${val}</td></tr>`;
    }
    content += '</table>';
  }

  return content || '{}'; // show empty object if there are no properties
}

/** Build the default tooltip without using an HTML parsing sink. */
export function formatValueAsDOM(value: unknown, maxDepth: number, baseURL: string, doc: Document): DocumentFragment {
  const formatted = formatContent(value, String, maxDepth, baseURL);
  const content = doc.createDocumentFragment();
  if ('text' in formatted) {
    content.append(formatted.text);
    return content;
  }

  if (formatted.title !== undefined) {
    const title = doc.createElement('h2');
    title.textContent = formatted.title;
    content.append(title);
  }
  if (formatted.image !== undefined) {
    const image = doc.createElement('img');
    image.src = formatted.image;
    content.append(image);
  }
  if (formatted.rows) {
    const table = doc.createElement('table');
    for (const [key, val] of formatted.rows) {
      // insertRow adds a tbody like the HTML parser did.
      const row = table.insertRow();
      const keyCell = row.insertCell();
      keyCell.className = 'key';
      keyCell.textContent = key;
      const valueCell = row.insertCell();
      valueCell.className = 'value';
      valueCell.textContent = val;
    }
    content.append(table);
  }
  if (!content.hasChildNodes()) {
    content.append('{}');
  }
  return content;
}

export function replacer(maxDepth: number) {
  const stack: any[] = [];

  return function (this: any, key: string, value: any) {
    if (typeof value !== 'object' || value === null) {
      return value;
    }
    const pos = stack.indexOf(this) + 1;
    stack.length = pos;
    if (stack.length > maxDepth) {
      return '[Object]';
    }
    if (stack.indexOf(value) >= 0) {
      return '[Circular]';
    }
    stack.push(value);
    return value;
  };
}

/**
 * Stringify any JS object to valid JSON
 */
export function stringify(obj: any, maxDepth: number) {
  return JSON.stringify(obj, replacer(maxDepth));
}
