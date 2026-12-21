import { latexToExpression } from './latexToExpr';

export type AstNode =
  | { type: 'number'; value: number }
  | { type: 'constant'; name: 'pi' | 'e' }
  | { type: 'variable'; name: 'x' }
  | { type: 'unary'; op: '-' | '+'; operand: AstNode }
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: AstNode; right: AstNode }
  | { type: 'call'; name: SupportedFn; arg: AstNode };

export type SupportedFn =
  | 'sin'
  | 'cos'
  | 'tan'
  | 'asin'
  | 'acos'
  | 'atan'
  | 'abs'
  | 'sqrt'
  | 'cbrt'
  | 'ln'
  | 'log'
  | 'exp'
  | 'floor'
  | 'ceil'
  | 'round'
  | 'sign';

const SUPPORTED_FNS = new Set<string>([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'abs',
  'sqrt',
  'cbrt',
  'ln',
  'log',
  'exp',
  'floor',
  'ceil',
  'round',
  'sign',
]);

type Token =
  | { type: 'number'; value: number }
  | { type: 'ident'; value: string }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' }
  | { type: 'lparen' }
  | { type: 'rparen' };

export interface ParseResult {
  ok: true;
  ast: AstNode;
  evaluate: (x: number) => number;
  latex: string;
}

export interface ParseError {
  ok: false;
  error: string;
}

export type MathParseOutput = ParseResult | ParseError;

function normalizeInput(raw: string): string {
  let s = raw.trim();
  // Allow users to optionally type "y = ..." or "f(x) = ..."
  s = s.replace(/^(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '');
  s = s
    .replace(/×|·|⋅/g, '*')
    .replace(/÷/g, '/')
    .replace(/−|–|—/g, '-')
    .replace(/π/g, 'pi')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/√\s*\(/g, 'sqrt(')
    .replace(/√\s*([a-zA-Z0-9_.]+)/g, 'sqrt($1)')
    .replace(/\|([^|]+)\|/g, 'abs($1)');
  return s;
}

function tokenize(input: string): { ok: true; tokens: Token[] } | ParseError {
  const rawTokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        if (input[i] === '.') dotCount++;
        numStr += input[i];
        i++;
      }
      if (dotCount > 1 || numStr === '.') {
        return { ok: false, error: `Số không hợp lệ: "${numStr}"` };
      }
      rawTokens.push({ type: 'number', value: Number(numStr) });
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < input.length && /[a-zA-Z]/.test(input[i])) {
        ident += input[i];
        i++;
      }
      const lower = ident.toLowerCase();
      // Handle compact tokens like "pix" -> "pi" * "x" or "sinx" -> "sin(x)"
      if (lower === 'x' || lower === 'pi' || lower === 'e' || SUPPORTED_FNS.has(lower)) {
        rawTokens.push({ type: 'ident', value: lower });
      } else if (lower.startsWith('pi') && lower.length > 2) {
        rawTokens.push({ type: 'ident', value: 'pi' });
        const rest = lower.slice(2);
        if (rest === 'x' || rest === 'e' || SUPPORTED_FNS.has(rest)) {
          rawTokens.push({ type: 'ident', value: rest });
        } else {
          return { ok: false, error: `Không nhận diện được ký hiệu "${ident}"` };
        }
      } else {
        return { ok: false, error: `Không nhận diện được hàm hoặc biến "${ident}"` };
      }
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      rawTokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    if (ch === '(' || ch === '[') {
      rawTokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')' || ch === ']') {
      rawTokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    return { ok: false, error: `Ký tự không hợp lệ: "${ch}"` };
  }

  // Insert implicit multiplication tokens where mathematically standard:
  // 2x, 2sin(x), 2(x+1), (x-1)(x+2), x(x+1), pi x, x sin(x), etc.
  const tokens: Token[] = [];
  for (let idx = 0; idx < rawTokens.length; idx++) {
    const curr = rawTokens[idx];
    if (tokens.length > 0) {
      const prev = tokens[tokens.length - 1];
      const prevIsValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !SUPPORTED_FNS.has(prev.value));

      const currStartsValue =
        curr.type === 'number' ||
        curr.type === 'lparen' ||
        curr.type === 'ident';

      if (prevIsValue && currStartsValue) {
        tokens.push({ type: 'op', value: '*' });
      }
    }
    tokens.push(curr);
  }

  return { ok: true, tokens };
}

class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  parse(): AstNode {
    const expr = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error('Biểu thức thừa ký tự ở cuối');
    }
    return expr;
  }

  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    while (true) {
      const t = this.peek();
      if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
        this.consume();
        const right = this.parseMulDiv();
        left = { type: 'binary', op: t.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(): AstNode {
    let left = this.parseUnary();
    while (true) {
      const t = this.peek();
      if (t && t.type === 'op' && (t.value === '*' || t.value === '/')) {
        this.consume();
        const right = this.parseUnary();
        left = { type: 'binary', op: t.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  // Unary +/- binds looser than ^ so -x^2 === -(x^2)
  private parseUnary(): AstNode {
    const t = this.peek();
    if (t && t.type === 'op' && (t.value === '+' || t.value === '-')) {
      this.consume();
      const operand = this.parseUnary();
      return { type: 'unary', op: t.value, operand };
    }
    return this.parsePower();
  }

  // Right-associative: 2^3^2 === 2^(3^2), 2^-x === 2^(-x)
  private parsePower(): AstNode {
    const base = this.parsePrimary();
    const t = this.peek();
    if (t && t.type === 'op' && t.value === '^') {
      this.consume();
      const exponent = this.parseUnary();
      return { type: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  private parsePrimary(): AstNode {
    const t = this.peek();
    if (!t) {
      throw new Error('Biểu thức chưa hoàn chỉnh');
    }

    if (t.type === 'number') {
      this.consume();
      return { type: 'number', value: t.value };
    }

    if (t.type === 'ident') {
      this.consume();
      if (t.value === 'x') return { type: 'variable', name: 'x' };
      if (t.value === 'pi' || t.value === 'e') return { type: 'constant', name: t.value };

      if (SUPPORTED_FNS.has(t.value)) {
        const next = this.peek();
        if (next && next.type === 'lparen') {
          this.consume();
          const arg = this.parseAddSub();
          const close = this.peek();
          if (!close || close.type !== 'rparen') {
            throw new Error(`Thiếu dấu ngoặc đóng ')' cho hàm ${t.value}`);
          }
          this.consume();
          return { type: 'call', name: t.value as SupportedFn, arg };
        }
        // Allow shorthand like sin x
        const arg = this.parsePrimary();
        return { type: 'call', name: t.value as SupportedFn, arg };
      }
      throw new Error(`Không nhận diện được "${t.value}"`);
    }

    if (t.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub();
      const close = this.peek();
      if (!close || close.type !== 'rparen') {
        throw new Error("Thiếu dấu ngoặc đóng ')'");
      }
      this.consume();
      return inner;
    }

    throw new Error('Cú pháp biểu thức không hợp lệ');
  }
}

export function evaluateAst(node: AstNode, x: number): number {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'constant':
      return node.name === 'pi' ? Math.PI : Math.E;
    case 'variable':
      return x;
    case 'unary': {
      const v = evaluateAst(node.operand, x);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const l = evaluateAst(node.left, x);
      const r = evaluateAst(node.right, x);
      switch (node.op) {
        case '+':
          return l + r;
        case '-':
          return l - r;
        case '*':
          return l * r;
        case '/':
          return r === 0 ? Number.NaN : l / r;
        case '^':
          return Math.pow(l, r);
      }
    }
    case 'call': {
      const v = evaluateAst(node.arg, x);
      switch (node.name) {
        case 'sin':
          return Math.sin(v);
        case 'cos':
          return Math.cos(v);
        case 'tan':
          return Math.tan(v);
        case 'asin':
          return Math.asin(v);
        case 'acos':
          return Math.acos(v);
        case 'atan':
          return Math.atan(v);
        case 'abs':
          return Math.abs(v);
        case 'sqrt':
          return v < 0 ? Number.NaN : Math.sqrt(v);
        case 'cbrt':
          return Math.cbrt(v);
        case 'ln':
          return v <= 0 ? Number.NaN : Math.log(v);
        case 'log':
          return v <= 0 ? Number.NaN : Math.log10(v);
        case 'exp':
          return Math.exp(v);
        case 'floor':
          return Math.floor(v);
        case 'ceil':
          return Math.ceil(v);
        case 'round':
          return Math.round(v);
        case 'sign':
          return Math.sign(v);
      }
    }
  }
}

function precedence(node: AstNode): number {
  if (node.type === 'binary') {
    if (node.op === '+' || node.op === '-') return 1;
    if (node.op === '*' || node.op === '/') return 2;
    if (node.op === '^') return 4;
  }
  if (node.type === 'unary') return 3;
  return 5;
}

export function astToLatex(node: AstNode): string {
  switch (node.type) {
    case 'number':
      return Number.isInteger(node.value) ? String(node.value) : String(node.value);
    case 'constant':
      return node.name === 'pi' ? '\\pi' : 'e';
    case 'variable':
      return 'x';
    case 'unary': {
      const inner = astToLatex(node.operand);
      const wrap =
        node.operand.type === 'binary' &&
        (node.operand.op === '+' || node.operand.op === '-');
      return `${node.op}${wrap ? `\\left(${inner}\\right)` : inner}`;
    }
    case 'binary': {
      if (node.op === '/') {
        if (node.left.type === 'unary' && node.left.op === '-') {
          return `-\\frac{${astToLatex(node.left.operand)}}{${astToLatex(node.right)}}`;
        }
        return `\\frac{${astToLatex(node.left)}}{${astToLatex(node.right)}}`;
      }
      if (node.op === '^') {
        const leftLatex = astToLatex(node.left);
        const needParen =
          node.left.type === 'binary' || node.left.type === 'unary';
        return `${needParen ? `\\left(${leftLatex}\\right)` : leftLatex}^{${astToLatex(node.right)}}`;
      }
      const p = precedence(node);
      const leftStr =
        precedence(node.left) < p
          ? `\\left(${astToLatex(node.left)}\\right)`
          : astToLatex(node.left);
      const rightStr =
        precedence(node.right) < p ||
        (node.op === '-' &&
          node.right.type === 'binary' &&
          (node.right.op === '+' || node.right.op === '-'))
          ? `\\left(${astToLatex(node.right)}\\right)`
          : astToLatex(node.right);

      if (node.op === '*') {
        // Omit multiplication dot between number/constant and variable/call/paren when clean
        const omitDot =
          (node.left.type === 'number' || node.left.type === 'constant') &&
          (node.right.type === 'variable' ||
            node.right.type === 'call' ||
            node.right.type === 'constant' ||
            (node.right.type === 'binary' && node.right.op === '^' && node.right.left.type === 'variable'));
        return omitDot ? `${leftStr}${rightStr}` : `${leftStr} \\cdot ${rightStr}`;
      }
      return `${leftStr} ${node.op} ${rightStr}`;
    }
    case 'call': {
      const arg = astToLatex(node.arg);
      if (node.name === 'sqrt') return `\\sqrt{${arg}}`;
      if (node.name === 'cbrt') return `\\sqrt[3]{${arg}}`;
      if (node.name === 'abs') return `\\left|${arg}\\right|`;
      if (node.name === 'exp') return `e^{${arg}}`;
      if (node.name === 'floor') return `\\lfloor ${arg} \\rfloor`;
      if (node.name === 'ceil') return `\\lceil ${arg} \\rceil`;
      const latexFns: Record<string, string> = {
        sin: '\\sin',
        cos: '\\cos',
        tan: '\\tan',
        asin: '\\arcsin',
        acos: '\\arccos',
        atan: '\\arctan',
        ln: '\\ln',
        log: '\\log',
        round: '\\operatorname{round}',
        sign: '\\operatorname{sgn}',
      };
      return `${latexFns[node.name] ?? node.name}\\left(${arg}\\right)`;
    }
  }
}

export function parseMathExpression(raw: string): MathParseOutput {
  const fromLatex = raw.includes('\\') || raw.includes('{') ? latexToExpression(raw) : raw;
  const normalized = normalizeInput(fromLatex);
  if (!normalized) {
    return { ok: false, error: 'Hãy nhập công thức hàm số theo biến x (ví dụ: 0.5x hoặc sin(x))' };
  }

  const tokenized = tokenize(normalized);
  if (!tokenized.ok) {
    return tokenized;
  }

  try {
    const parser = new Parser(tokenized.tokens);
    const ast = parser.parse();
    return {
      ok: true,
      ast,
      evaluate: (x: number) => evaluateAst(ast, x),
      latex: astToLatex(ast),
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Cú pháp hàm số không hợp lệ',
    };
  }
}
