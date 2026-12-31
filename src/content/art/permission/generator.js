const rows = 167;
const width = 300;
const height = 210;

function stream(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
  };
}

function settle(signal, stiffness, top = 1, bottom = 1) {
  const last = signal.length - 1;
  const weights = new Float64Array(signal.length);
  for (let index = 0; index <= last; index++) {
    const above = index === 0 ? top : weights[index - 1];
    const below = index === last ? bottom : 0;
    const inverse = 1 / (2 + stiffness - above - below);
    weights[index] = inverse;
    signal[index] = (stiffness * signal[index] + (signal[index - 1] ?? 0)) * inverse;
  }
  for (let index = last - 1; index >= 0; index--) {
    signal[index] += weights[index] * signal[index + 1];
  }
  return signal;
}

function relay(origin, along, random) {
  const signed = () => 2 * random() - 1;
  const slope = signed() * 1.2;
  const duration = 22 + random() * 42;
  function travel(direction) {
    let center = along;
    let drift = direction * slope;
    let span = duration;
    const responses = [];
    for (let row = origin; row >= 0 && row < rows; row += direction) {
      if (row !== origin && random() < 0.014) break;
      if (direction === 1 || row !== origin) {
        responses.push({ row, center, span, dx: signed(), dy: signed() });
      }
      center += drift;
      drift = 0.985 * drift + signed() * 0.065;
      span = Math.min(60, Math.max(16, span + signed() * 0.6));
    }
    return responses;
  }

  const downward = travel(1);
  const chain = travel(-1).reverse().concat(downward);
  const top = chain[0].row === 0 ? 0.97 : 0;
  const bottom = chain.at(-1).row === rows - 1 ? 0.97 : 0;
  const tension = values => settle(values, 0.00165, top, bottom);
  const horizontal = tension(tension(chain.map(point => point.dx)));
  const vertical = tension(tension(chain.map(point => point.dy)));
  const centers = settle(chain.map(point => point.center), 0.04);
  const spans = settle(chain.map(point => point.span), 0.006);
  return chain.map(({ row }, index) => ({
    row, center: centers[index], span: spans[index],
    dx: 740 * horizontal[index], dy: 740 * vertical[index],
  }));
}

function simulate(seed) {
  const random = stream(seed);
  const chains = [];
  for (let row = 0; row < rows; row++) {
    for (let along = 55; along < 260; along++) {
      if (random() > 0.00043) continue;
      const responses = relay(row, along, random);
      const strength = responses.reduce((total, point) => total + point.dx ** 2 + point.dy ** 2, 0);
      chains.push({ row, responses, strength });
    }
  }
  return chains.sort((first, second) => second.strength - first.strength);
}

function trace(chains) {
  const lines = Array.from({ length: rows }, () => []);
  for (const { responses } of chains) {
    for (const response of responses) lines[response.row].push(response);
  }
  return lines.map((responses, row) => {
    const knots = [0, width];
    for (const { center, span } of responses) {
      for (const position of [center - span, center, center + span]) {
        if (position > 0 && position < width) knots.push(position);
      }
    }
    return knots.sort((first, second) => first - second).map(position => {
      let horizontal = position;
      let vertical = row * height / (rows - 1);
      const edge = Math.min(1, position / 40, (width - position) / 35);
      for (const { center, span, dx, dy } of responses) {
        const weight = Math.max(0, 1 - Math.abs(position - center) / span) * edge;
        horizontal += dx * weight;
        vertical += dy * weight;
      }
      return [horizontal, vertical];
    });
  });
}

function frame(...drawings) {
  const points = drawings.flat(2);
  const horizontal = points.map(point => point[0]);
  const vertical = points.map(point => point[1]);
  const left = Math.min(...horizontal);
  const top = Math.min(...vertical);
  const right = Math.max(...horizontal);
  const bottom = Math.max(...vertical);
  const scale = Math.min(310 / (right - left), 234 / (bottom - top));
  return ([xCoord, yCoord]) => [
    177.8 + scale * (xCoord - (left + right) / 2),
    139.7 + scale * (yCoord - (top + bottom) / 2)
  ].map(coord => coord.toFixed(3)).join(' ');
}

function render(lines, project) {
  const paths = lines.map(line => '<path d="M' + line.map(project).join('L') + '"/>');
  return '<g stroke="black" fill="none" stroke-width="0.45" stroke-linejoin="round">' + paths.join('\n') + '</g>';
}

export function generate(requested, compare = false) {
  const seed = requested == null ? Math.floor(Math.random() * 4294967296) : Number(requested) >>> 0;
  const chains = simulate(seed);
  const full = trace(chains);
  const alternate = trace(chains.slice(1));
  const project = frame(full, alternate);
  const removed = compare && chains[0];
  const drawing = render(removed ? alternate : full, project);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="14in" height="11in" viewBox="0 0 355.6 279.4" data-seed="${seed}">
${drawing}
</svg>`;
  const caption = removed
    ? `decision on line ${removed.row + 1} removed · ${removed.responses.length} lines in chain`
    : `${rows} lines · ${chains.length} starting decision${chains.length === 1 ? '' : 's'}`;
  return { seed, svg, caption };
}
