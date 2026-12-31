/**
 * Safe KaTeX rendering helper with inline LaTeX, rich prose splitting ($...$ / $$...$$),
 * scientific-number formatting, and graceful offline textbook HTML / plain-text fallback.
 */
import { renderOfflineTexToHtml } from '../share/math-core.js?v=13';

function hasKatex() {
  return typeof window !== 'undefined' && window.katex && typeof window.katex.render === 'function';
}

const SUP_DIGITS = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '−': '⁻' };
const SUB_DIGITS = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '−': '₋' };

function mapScriptChars(str, map) {
  return [...str].map((ch) => map[ch] ?? ch).join('');
}

function readBalancedGroup(str, startIdx) {
  if (str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i += 1) {
    if (str[i] === '{') depth += 1;
    else if (str[i] === '}') {
      depth -= 1;
      if (depth === 0) return { content: str.slice(startIdx + 1, i), end: i + 1 };
    }
  }
  return null;
}

/**
 * Clean readable plain-text fallback when KaTeX CDN is offline or unavailable.
 */
export function plainFallbackFromTex(texString) {
  let s = String(texString ?? '');
  if (!s) return '';
  s = s.replace(/\^\\circ|\^\{\\circ\}/g, '°');
  s = s.replace(/\\%/g, '%');
  s = s.replace(/\\left|\\right/g, '');
  s = s.replace(/\{,\}/g, ',');
  s = s.replace(/\\bar\{\\rho\}/g, 'ρ̄');
  s = s.replace(/\\bar\{([^{}]+)\}/g, '$1̄');
  s = s.replace(/\\(?:mathrm|text|operatorname)\{([^{}]*)\}/g, '$1');
  s = s.replace(/\\(?:quad|qquad)/g, ' ');
  s = s.replace(/\\[,;:\s]/g, ' ');
  s = s.replace(/\\!/g, '');
  const cmds = {
    lambda: 'λ', sigma: 'σ', odot: '⊙', oplus: '⊕', times: '×', cdot: '·',
    approx: '≈', pm: '±', le: '≤', ge: '≥', varphi: 'φ', phi: 'φ',
    alpha: 'α', mu: 'μ', prime: '′', circ: '°', propto: '∝',
    implies: '⇒', iff: '⇔', to: '→', rightarrow: '→', leftarrow: '←',
    pi: 'π', Delta: 'Δ', rho: 'ρ', tau: 'τ', star: '★',
    log: 'log', sin: 'sin', cos: 'cos', tan: 'tan', ln: 'ln',
    max: 'max', min: 'min', exp: 'exp',
  };
  // Balanced-brace \frac{num}{den} replacement (arbitrary nesting)
  for (let pass = 0; pass < 6 && s.includes('\\frac{'); pass += 1) {
    const idx = s.indexOf('\\frac{');
    const num = readBalancedGroup(s, idx + 5);
    if (!num) break;
    let denStart = num.end;
    while (s[denStart] === ' ') denStart += 1;
    const den = readBalancedGroup(s, denStart);
    if (!den) break;
    s = s.slice(0, idx) + `(${num.content})/(${den.content})` + s.slice(den.end);
  }
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
  s = s.replace(/\\([A-Za-z]+)/g, (m, cmd) => (cmd === 'frac' ? m : (cmds[cmd] ?? cmd)));
  s = s.replace(/\^\{([^{}]+)\}/g, (_, g) => mapScriptChars(g, SUP_DIGITS));
  s = s.replace(/\^([0-9+\-])/g, (_, ch) => SUP_DIGITS[ch] ?? ch);
  s = s.replace(/_\{([^{}]+)\}/g, (_, g) => {
    const mapped = mapScriptChars(g, SUB_DIGITS);
    return /^[0-9+\-−]+$/.test(g) ? mapped : `_${g}`;
  });
  s = s.replace(/_⊙/g, '⊙');
  s = s.replace(/_([0-9])/g, (_, ch) => SUB_DIGITS[ch] ?? `_${ch}`);
  s = s.replace(/\{([^{}]+)\}/g, '$1');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

export function renderLatexToHtml(texString, displayMode = false) {
  const normalized = String(texString ?? '')
    .replace(/\\text\{-\}/g, '−')
    .replace(/\\!/g, '');
  return renderOfflineTexToHtml(normalized, displayMode);
}

export function renderLatex(el, texString, displayMode = true) {
  if (!el) return;
  if (hasKatex()) {
    window.katex.render(texString, el, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
    });
    return;
  }
  if ((typeof HTMLElement !== 'undefined' && el instanceof HTMLElement) || (el && typeof el.innerHTML === 'string')) {
    el.innerHTML = renderLatexToHtml(texString, displayMode);
    el.classList?.add('has-offline-math');
    return;
  }
  el.textContent = plainFallbackFromTex(texString);
}

export function renderInlineTex(el, texString) {
  renderLatex(el, texString, false);
}

/**
 * Format a finite number as compact LaTeX (using \times 10^{n} for very small/large values).
 */
export function formatNumberTex(value, unitTex = '', digits = 3) {
  if (!Number.isFinite(value)) return '\\text{—}';
  const abs = Math.abs(value);
  let numTex;
  if (abs === 0) {
    numTex = '0';
  } else if (abs >= 1e-2 && abs < 1e4) {
    numTex = value.toLocaleString('en-US', { maximumSignificantDigits: digits + 1 });
  } else {
    const expStr = value.toExponential(Math.max(0, digits - 1));
    const [mantissa, expPart] = expStr.split('e');
    const expNum = Number.parseInt(expPart, 10);
    numTex = `${mantissa} \\times 10^{${expNum}}`;
  }
  return unitTex ? `${numTex}\\ ${unitTex}` : numTex;
}

/**
 * Safely render Thai/English prose containing $$...$$ (display), $...$ (inline) math,
 * and balanced **...** Markdown bold segments into DOM nodes without innerHTML.
 */
function appendRichMathSegments(parent, source) {
  const tokenRegex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  let lastIdx = 0;
  let match;

  while ((match = tokenRegex.exec(source)) !== null) {
    if (match.index > lastIdx) {
      parent.appendChild(document.createTextNode(source.slice(lastIdx, match.index)));
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      const inner = token.slice(2, -2).trim();
      const block = document.createElement('div');
      block.className = 'rich-math-block';
      renderLatex(block, inner, true);
      parent.appendChild(block);
    } else {
      const inner = token.slice(1, -1).trim();
      const span = document.createElement('span');
      span.className = 'rich-math-inline';
      renderLatex(span, inner, false);
      parent.appendChild(span);
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < source.length) {
    parent.appendChild(document.createTextNode(source.slice(lastIdx)));
  }
}

export function renderRichMath(el, text) {
  if (!el) return;
  const source = String(text ?? '');
  el.replaceChildren();

  const boldRegex = /\*\*([\s\S]+?)\*\*/g;
  let lastIdx = 0;
  let match;

  while ((match = boldRegex.exec(source)) !== null) {
    if (match.index > lastIdx) {
      appendRichMathSegments(el, source.slice(lastIdx, match.index));
    }
    const strong = document.createElement('strong');
    appendRichMathSegments(strong, match[1]);
    el.appendChild(strong);
    lastIdx = boldRegex.lastIndex;
  }

  if (lastIdx < source.length) {
    appendRichMathSegments(el, source.slice(lastIdx));
  }
}

export function renderStaticMathLabels(root = document) {
  const inlineNodes = root.querySelectorAll('[data-tex-inline]');
  for (const node of inlineNodes) {
    const tex = node.getAttribute('data-tex-inline') ?? '';
    if (tex) renderLatex(node, tex, false);
  }
  const displayNodes = root.querySelectorAll('[data-tex]');
  for (const node of displayNodes) {
    const tex = node.getAttribute('data-tex') ?? '';
    const display = node.getAttribute('data-display') !== 'false';
    if (tex) renderLatex(node, tex, display);
  }
  const latexNodes = root.querySelectorAll('[data-latex]');
  for (const node of latexNodes) {
    const tex = node.getAttribute('data-latex') ?? '';
    const display = node.getAttribute('data-latex-display') === 'true';
    if (tex) renderLatex(node, tex, display);
  }
  const richNodes = root.querySelectorAll('[data-rich-math]');
  for (const node of richNodes) {
    const raw = node.getAttribute('data-rich-math') ?? node.textContent ?? '';
    if (!node.hasAttribute('data-rich-math-src')) {
      node.setAttribute('data-rich-math-src', raw);
    }
    renderRichMath(node, node.getAttribute('data-rich-math-src'));
  }
}

export function renderAllLatexNodes(root = document) {
  renderStaticMathLabels(root);
}

export function onKatexReady(callback) {
  if (typeof window === 'undefined' || typeof callback !== 'function') return;
  if (hasKatex()) {
    callback();
    return;
  }

  let called = false;
  const invoke = () => {
    if (called || !hasKatex()) return;
    called = true;
    callback();
  };

  const katexScript = typeof document !== 'undefined'
    ? document.querySelector('script[src*="katex"]')
    : null;
  if (katexScript) {
    katexScript.addEventListener('load', invoke, { once: true });
  }
  window.addEventListener('load', invoke, { once: true });
}

const MATH_MACROS = Object.freeze({
  lambda: '\u03bb',
  Delta: '\u0394',
  varphi: '\u03c6',
  phi: '\u03c6',
  pi: '\u03c0',
  odot: '\u2609',
  times: '\u00d7',
  to: '\u2192',
  rightarrow: '\u2192',
  leftarrow: '\u2190',
  approx: '\u2248',
  le: '\u2264',
  ge: '\u2265',
  pm: '\u00b1',
  prime: '\u2032',
});

const UPRIGHT_OPS = new Set(['log', 'sin', 'cos', 'tan', 'ln', 'exp', 'max', 'min']);

function readBraceGroup(str, idx) {
  if (str[idx] !== '{') {
    if (str[idx] === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(str.slice(idx));
      return m ? [m[0], idx + m[0].length] : ['', idx + 1];
    }
    return [str[idx] ?? '', idx + 1];
  }
  let depth = 0;
  let end = idx;
  while (end < str.length) {
    if (str[end] === '{') depth += 1;
    else if (str[end] === '}') {
      depth -= 1;
      if (depth === 0) return [str.slice(idx + 1, end), end + 1];
    }
    end += 1;
  }
  return [str.slice(idx + 1), str.length];
}

function parseMathSegment(expr, tokens, script = 'normal', forceRoman = false) {
  let i = 0;
  const push = (text, style, scr = script) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.style === style && prev.script === scr) {
      prev.text += text;
    } else {
      tokens.push({ text, style, script: scr });
    }
  };

  while (i < expr.length) {
    const ch = expr[i];
    if (ch === '{') {
      const [inner, nextI] = readBraceGroup(expr, i);
      parseMathSegment(inner, tokens, script, forceRoman);
      i = nextI;
      continue;
    }
    if (ch === '_' || ch === '^') {
      const nextScript = ch === '_' ? 'sub' : 'sup';
      const [inner, nextI] = readBraceGroup(expr, i + 1);
      parseMathSegment(inner, tokens, nextScript, forceRoman);
      i = nextI;
      continue;
    }
    if (ch === '\\') {
      const spaceEsc = /^\\[,;:!\s]/.exec(expr.slice(i));
      if (spaceEsc) {
        push(' ', forceRoman ? 'math-rm' : 'prose');
        i += spaceEsc[0].length;
        continue;
      }
      const cmdMatch = /^\\([A-Za-z]+)/.exec(expr.slice(i));
      if (cmdMatch) {
        const cmd = cmdMatch[1];
        i += cmdMatch[0].length;
        if (cmd === 'mathrm' || cmd === 'text' || cmd === 'operatorname') {
          while (expr[i] === ' ') i += 1;
          const [inner, nextI] = readBraceGroup(expr, i);
          parseMathSegment(inner, tokens, script, true);
          i = nextI;
        } else if (cmd === 'quad') {
          push('  ', 'math-rm');
        } else if (UPRIGHT_OPS.has(cmd)) {
          push(cmd, 'math-rm');
        } else if (Object.prototype.hasOwnProperty.call(MATH_MACROS, cmd)) {
          const sym = MATH_MACROS[cmd];
          const isItalicGreek = sym === '\u03bb' || sym === '\u03c6' || sym === '\u03c0';
          push(sym, !forceRoman && isItalicGreek ? 'math-it' : 'math-rm');
        }
        continue;
      }
      i += 1;
      continue;
    }

    if (ch === ' ') {
      push(' ', 'math-rm');
      i += 1;
      continue;
    }
    if (ch === '-') {
      push('\u2212', 'math-rm');
      i += 1;
      continue;
    }

    const isItalicVar = !forceRoman && /[A-Za-z\u03bb\u03c6\u03c0]/.test(ch);
    push(ch, isItalicVar ? 'math-it' : 'math-rm');
    i += 1;
  }
}

/**
 * Parse prose mixed with `$...$` LaTeX fragments into styled Canvas typography tokens.
 */
export function parseCanvasMathTokens(text) {
  const source = String(text ?? '');
  const tokens = [];
  const regex = /\$([^$\n]+?)\$/g;
  let lastIdx = 0;
  let match;

  while ((match = regex.exec(source)) !== null) {
    if (match.index > lastIdx) {
      tokens.push({ text: source.slice(lastIdx, match.index), style: 'prose', script: 'normal' });
    }
    parseMathSegment(match[1], tokens, 'normal', false);
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < source.length) {
    tokens.push({ text: source.slice(lastIdx), style: 'prose', script: 'normal' });
  }
  return tokens;
}

/**
 * Format a number in scientific notation as a LaTeX math string (e.g. `2.2 \times 10^{13}`).
 */
export function formatSciCanvasTex(value, digits = 1) {
  if (!Number.isFinite(value)) return '\\text{—}';
  if (value === 0) return '0';
  const abs = Math.abs(value);
  if (abs >= 1e-2 && abs < 1e4) {
    return value.toLocaleString('en-US', { maximumSignificantDigits: Math.max(2, digits + 1) });
  }
  const [mantissa, expPart] = value.toExponential(digits).split('e');
  const expNum = Number.parseInt(expPart, 10);
  return `${mantissa}\\times 10^{${expNum}}`;
}

/**
 * Draw mixed Thai prose and `$...$` LaTeX typography onto a 2D Canvas using KaTeX web fonts.
 */
export function drawCanvasMath(ctx, text, x, y) {
  const tokens = parseCanvasMathTokens(text);
  if (tokens.length === 0) return;

  const baseFont = ctx.font || '11px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif';
  const sizeMatch = /(\d+(?:\.\d+)?)px/.exec(baseFont);
  const baseSize = sizeMatch ? Number.parseFloat(sizeMatch[1]) : 11;
  const weightMatch = /^\s*(bold|[5-9]00)\b/.exec(baseFont);
  const weight = weightMatch ? weightMatch[1] : '400';
  const align = ctx.textAlign || 'left';

  const fontForToken = (tok) => {
    const scale = tok.script === 'normal' ? 1 : 0.74;
    const px = Math.max(7.5, baseSize * scale);
    if (tok.style === 'prose') {
      return `${weight} ${px.toFixed(1)}px "Noto Sans Thai", "Sarabun", "Kanit", sans-serif`;
    }
    const mathPx = (px * 1.06).toFixed(1);
    if (tok.style === 'math-it') {
      return `italic ${weight} ${mathPx}px "KaTeX_Math", "Times New Roman", Georgia, "Sarabun", "Kanit", serif`;
    }
    return `${weight} ${mathPx}px "KaTeX_Main", "Times New Roman", Georgia, "Sarabun", "Kanit", serif`;
  };

  ctx.save();
  ctx.textAlign = 'left';

  const measured = tokens.map((tok) => {
    const font = fontForToken(tok);
    ctx.font = font;
    return { ...tok, font, width: ctx.measureText(tok.text).width };
  });

  const totalW = measured.reduce((sum, m) => sum + m.width, 0);
  let cursorX = x;
  if (align === 'center') cursorX = x - totalW / 2;
  else if (align === 'right' || align === 'end') cursorX = x - totalW;

  for (const seg of measured) {
    let dy = 0;
    if (seg.script === 'sub') dy = baseSize * 0.27;
    else if (seg.script === 'sup') dy = -baseSize * 0.36;
    ctx.font = seg.font;
    ctx.fillText(seg.text, cursorX, y + dy);
    cursorX += seg.width;
  }

  ctx.restore();
}
