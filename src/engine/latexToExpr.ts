/**
 * Converts MathLive / textbook LaTeX strings into clean ASCII math expressions
 * understood by mathParser.ts. Also passes through plain expressions like
 * "-0.2x^2 + 1.6x" or "2sin(pi*x/3)" unchanged.
 */

function readBalancedGroup(
  src: string,
  startIdx: number,
  openChar = '{',
  closeChar = '}',
): { content: string; endIdx: number } | null {
  if (src[startIdx] !== openChar) return null;
  let depth = 0;
  let i = startIdx;
  while (i < src.length) {
    if (src[i] === openChar) depth++;
    else if (src[i] === closeChar) {
      depth--;
      if (depth === 0) {
        return { content: src.slice(startIdx + 1, i), endIdx: i + 1 };
      }
    }
    i++;
  }
  // Unclosed group: take remainder gracefully so live typing doesn't crash
  return { content: src.slice(startIdx + 1), endIdx: src.length };
}

function skipSpaces(src: string, idx: number): number {
  let i = idx;
  while (i < src.length && /\s/.test(src[i])) i++;
  return i;
}

/**
 * Recursively translates LaTeX constructs (\frac, \sqrt, \left|...\right|, etc.)
 * into standard parenthesized expressions.
 */
export function latexToExpression(raw: string): string {
  if (!raw || !raw.trim()) return '';

  let s = raw.trim();

  // Strip MathLive placeholder markers like \placeholder{}
  s = s.replace(/\\placeholder\{[^}]*\}/g, '');
  // Strip spacing commands \, \; \: \! \quad \qquad
  s = s.replace(/\\(?:,|;|:|!|quad|qquad|\s)/g, ' ');
  // Normalize \exponentialE and \mathrm{e}
  s = s.replace(/\\exponentialE\b/g, 'e');
  s = s.replace(/\\mathrm\{([^}]*)\}/g, '$1');
  s = s.replace(/\\operatorname\{([^}]*)\}/g, '$1');
  // Normalize \left| ... \right| and \lvert ... \rvert into abs(...)
  s = s.replace(/\\left\s*\|/g, '\\ABSOPEN ');
  s = s.replace(/\\right\s*\|/g, '\\ABSCLOSE ');
  s = s.replace(/\\lvert\b/g, '\\ABSOPEN ');
  s = s.replace(/\\rvert\b/g, '\\ABSCLOSE ');

  // Convert \ABSOPEN ... \ABSCLOSE (supports nesting)
  while (s.includes('\\ABSOPEN')) {
    const openIdx = s.lastIndexOf('\\ABSOPEN');
    const closeIdx = s.indexOf('\\ABSCLOSE', openIdx);
    if (closeIdx === -1) {
      s = s.slice(0, openIdx) + 'abs(' + s.slice(openIdx + 8) + ')';
    } else {
      const inner = s.slice(openIdx + 8, closeIdx);
      s = s.slice(0, openIdx) + `abs(${inner})` + s.slice(closeIdx + 9);
    }
  }

  // Normalize \left( \right) and \left[ \right]
  s = s.replace(/\\left\s*\(/g, '(');
  s = s.replace(/\\right\s*\)/g, ')');
  s = s.replace(/\\left\s*\[/g, '(');
  s = s.replace(/\\right\s*\]/g, ')');
  s = s.replace(/\\left\s*\\lfloor/g, 'floor(');
  s = s.replace(/\\right\s*\\rfloor/g, ')');
  s = s.replace(/\\left\s*\\lceil/g, 'ceil(');
  s = s.replace(/\\right\s*\\rceil/g, ')');

  // Walk string to handle \frac{a}{b}, \sqrt[n]{a}, \sqrt{a}, ^{...}
  const transform = (input: string): string => {
    let out = '';
    let i = 0;
    while (i < input.length) {
      if (input.startsWith('\\frac', i)) {
        let j = skipSpaces(input, i + 5);
        const num = readBalancedGroup(input, j);
        if (num) {
          j = skipSpaces(input, num.endIdx);
          const den = readBalancedGroup(input, j);
          if (den) {
            out += `((${transform(num.content)})/(${transform(den.content)}))`;
            i = den.endIdx;
            continue;
          }
        }
      }

      if (input.startsWith('\\sqrt', i)) {
        let j = skipSpaces(input, i + 5);
        let rootDegree: string | null = null;
        if (input[j] === '[') {
          const deg = readBalancedGroup(input, j, '[', ']');
          if (deg) {
            rootDegree = transform(deg.content).trim();
            j = skipSpaces(input, deg.endIdx);
          }
        }
        const arg = readBalancedGroup(input, j);
        if (arg) {
          const inner = transform(arg.content);
          if (rootDegree === '3') {
            out += `cbrt(${inner})`;
          } else if (rootDegree && rootDegree !== '2') {
            out += `((${inner})^(1/(${rootDegree})))`;
          } else {
            out += `sqrt(${inner})`;
          }
          i = arg.endIdx;
          continue;
        }
      }

      if (input[i] === '^') {
        const j = skipSpaces(input, i + 1);
        if (input[j] === '{') {
          const exp = readBalancedGroup(input, j);
          if (exp) {
            out += `^(${transform(exp.content)})`;
            i = exp.endIdx;
            continue;
          }
        }
      }

      out += input[i];
      i++;
    }
    return out;
  };

  s = transform(s);

  // Replace LaTeX operators & function commands
  s = s
    .replace(/\\cdot\b/g, '*')
    .replace(/\\times\b/g, '*')
    .replace(/\\div\b/g, '/')
    .replace(/\\pi\b/g, ' pi ')
    .replace(/\\arcsin\b/g, 'asin')
    .replace(/\\arccos\b/g, 'acos')
    .replace(/\\arctan\b/g, 'atan')
    .replace(/\\sin\b/g, 'sin')
    .replace(/\\cos\b/g, 'cos')
    .replace(/\\tan\b/g, 'tan')
    .replace(/\\ln\b/g, 'ln')
    .replace(/\\log\b/g, 'log')
    .replace(/\\exp\b/g, 'exp')
    .replace(/\\abs\b/g, 'abs');

  // Remove any remaining stray braces used for grouping in LaTeX (e.g. {x})
  s = s.replace(/\{/g, '(').replace(/\}/g, ')');

  // Collapse excess whitespace
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}
