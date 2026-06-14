/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

/**
 * Transpiles plaintext caret exponents and subscripts into beautiful Unicode strings.
 * This ensures math notations look exactly like high-quality printed textbook math.
 */
export function formatMathSymbols(text: string): string {
  if (!text) return text;

  // Let's replace common patterns first
  let formatted = text;

  // Replace m/s^2 or s^2
  formatted = formatted.replace(/s\^2/g, 's²');
  formatted = formatted.replace(/m\/s\^2/g, 'm/s²');

  // Convert custom caret sequences, e.g., something^2 or x^2
  // Match a base character then a caret and a simple exponential digits/signs
  formatted = formatted.replace(/([a-zA-Z0-9x])\^([0-9+\-nxiy\(\)]+)/g, (_, base, exponent) => {
    return `${base}${toSuperscript(exponent)}`;
  });

  // Handle lone carets followed by digits if any exist
  formatted = formatted.replace(/\^([0-9+\-nxiy\(\)]+)/g, (_, exponent) => {
    return toSuperscript(exponent);
  });

  // Convert generic chemical formula subscripts
  formatted = formatted.replace(/\bCO2\b/g, 'CO₂');
  formatted = formatted.replace(/\bCH4\b/g, 'CH₄');
  formatted = formatted.replace(/\bH2O\b/g, 'H₂O');
  formatted = formatted.replace(/\bO2\b/g, 'O₂');

  return formatted;
}

/**
 * Maps standard characters to their superscript Unicode equivalents
 */
function toSuperscript(numStr: string): string {
  const map: Record<string, string> = {
    '0': '⁰',
    '1': '¹',
    '2': '²',
    '3': '³',
    '4': '⁴',
    '5': '⁵',
    '6': '⁶',
    '7': '⁷',
    '8': '⁸',
    '9': '⁹',
    '+': '⁺',
    '-': '⁻',
    '=': '⁼',
    '(': '⁽',
    ')': '⁾',
    'n': 'ⁿ',
    'x': 'ˣ',
    'y': 'ʸ',
    'i': 'ⁱ',
    't': 'ᵗ'
  };
  return numStr.split('').map(char => map[char] || char).join('');
}

/**
 * Parses normal text into inline JSX nodes for Bionic Reading.
 * Bolds the first 45% of every word, very helpful for readers with ADHD/attention deficits.
 */
export function bionify(text: string): React.ReactNode {
  if (!text) return '';
  const tokens = text.split(/(\s+)/);
  return (
    <>
      {tokens.map((token, idx) => {
        if (/^\s+$/.test(token)) {
          return token;
        }
        if (token.length <= 1) {
          return token;
        }
        // Skip code tags or markdown symbols to prevent styling corruption
        if (token.includes('`') || token.includes('*') || token.includes('#') || token.includes('|') || token.includes('[') || token.includes(']') || token.includes('(') || token.includes(')')) {
          return token;
        }
        const boldLength = Math.ceil(token.length * 0.45);
        const boldPart = token.substring(0, boldLength);
        const restPart = token.substring(boldLength);
        return (
          <span key={idx} className="inline text-current">
            <strong className="font-extrabold text-current">{boldPart}</strong>
            <span className="text-current">{restPart}</span>
          </span>
        );
      })}
    </>
  );
}
