// ILSE expression language uses decimal numbers, named inputs, arithmetic and an allowlist.
const functions = {
  sin: [Math.sin, 1], cos: [Math.cos, 1], tan: [Math.tan, 1], asin: [Math.asin, 1],
  acos: [Math.acos, 1], atan: [Math.atan, 1], atan2: [Math.atan2, 2],
  sqrt: [Math.sqrt, 1], abs: [Math.abs, 1], exp: [Math.exp, 1],
  ln: [Math.log, 1], log: [Math.log10, 1], log2: [Math.log2, 1],
  min: [Math.min, 2], max: [Math.max, 2], floor: [Math.floor, 1], ceil: [Math.ceil, 1],
  round: [Math.round, 1], clamp: [(x, lo, hi) => Math.min(Math.max(x, lo), hi), 3]
};
const constants = { pi: Math.PI, e: Math.E, g: 9.80665, c: 299792458 };
const own = (object, key) => Object.hasOwn(object, key);
const operators = {
  '+': [1, (a,b)=>a+b], '-': [1, (a,b)=>a-b], '*': [2, (a,b)=>a*b],
  '/': [2, (a,b)=>a/b], '%': [2, (a,b)=>a%b], '^': [3, (a,b)=>a**b]
};

export function compile(source, names = []) {
  if (typeof source !== 'string' || source.length > 512 || !source.trim()) {
    throw new Error('Expression must contain 1–512 characters.');
  }
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[a-z][a-z0-9_]*|[+*/%^(),-]|[^\s]/gi);
  let index = 0;
  function expression(priority = 0, depth = 0) {
    if (depth > 40) throw new Error('Expression is nested too deeply.');
    const token = tokens[index++];
    let node;
    if (token === '+' || token === '-') {
      const argument = expression(3, depth + 1);
      node = values => token === '-' ? -argument(values) : argument(values);
    } else if (token === '(') {
      node = expression(0, depth + 1);
      if (tokens[index++] !== ')') throw new Error('Expected closing parenthesis.');
    } else if (token && /^(\d|\.)/.test(token) && Number.isFinite(Number(token))) {
      node = () => Number(token);
    } else if (own(functions, token)) {
      if (tokens[index++] !== '(') throw new Error('Expected function arguments.');
      const [fn, arity] = functions[token];
      const args = [expression(0, depth + 1)];
      while (tokens[index] === ',') {
        index++;
        args.push(expression(0, depth + 1));
      }
      if (tokens[index++] !== ')' || args.length !== arity) throw new Error('Invalid function arguments.');
      node = values => finite(fn(...args.map(arg => arg(values))));
    } else if (own(constants, token)) {
      node = () => constants[token];
    } else if (names.includes(token)) {
      node = values => finite(own(values, token) ? values[token] : NaN);
    } else {
      throw new Error('Unknown token.');
    }
    while (own(operators, tokens[index]) && operators[tokens[index]][0] >= priority) {
      const operator = tokens[index++];
      const [precedence, apply] = operators[operator];
      const right = expression(operator === '^' ? precedence : precedence + 1, depth + 1);
      const left = node;
      node = values => finite(apply(left(values), right(values)));
    }
    return node;
  }
  const run = expression();
  if (index !== tokens.length) throw new Error('Unexpected token.');
  return (values = {}) => finite(run(values));
}

function finite(number) {
  if (!Number.isFinite(number)) throw new Error('The result is outside the finite domain.');
  return number;
}

export function run(model, values) {
  const safe = Object.create(null);
  for (const field of model.fields) {
    const value = values[field.key];
    if (!Number.isFinite(value) || value < field.min || value > field.max ||
        (field.step === 1 && !Number.isInteger(value))) {
      throw new Error('Input outside the model domain.');
    }
    safe[field.key] = value;
  }
  return model.calculate(safe);
}

export function defaults(model) {
  return Object.fromEntries(model.fields.map(field => [field.key, field.value]));
}

export function samples(model, values, count = 64) {
  if (!Number.isInteger(count) || count < 2 || count > 1024) throw new Error('Invalid sample size.');
  const field = model.fields[0];
  const size = field.step === 1 ? Math.min(count, field.max - field.min + 1) : count;
  return Array.from({length: size}, (_, index) => {
    const sample = index === size - 1 ? field.max : field.min + (field.max - field.min) * index / (size - 1);
    const x = field.step === 1 ? Math.round(sample) : sample;
    try {
      return {x, y: run(model, {...values, [field.key]: x})};
    } catch {
      return {x, y: null};
    }
  });
}

export function format(value, locale = 'ar') {
  if (value === null) return '—';
  const absolute = Math.abs(value);
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-IQ-u-nu-latn' : 'en', {
    maximumSignificantDigits: 6, notation: absolute && (absolute < 0.001 || absolute >= 1e7) ? 'scientific' : 'standard'
  }).format(Object.is(value, -0) ? 0 : value);
}
