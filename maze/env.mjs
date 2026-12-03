export const MOVES = {
  U: [-1, 0],
  D: [1, 0],
  L: [0, -1],
  R: [0, 1],
};

function randomFor(seed) {
  let state = (Math.imul(seed - 1, 0x9e3779b9) + 1) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function neighbor(board, [row, col], direction) {
  const [dr, dc] = MOVES[direction];
  const next = [row + dr, col + dc];
  return { next, cell: board[next[0]]?.[next[1]] };
}

export function shortestPath(task) {
  const queue = [[task.start, ""]];
  const seen = new Set([task.start.join(",")]);
  for (const [position, path] of queue) {
    for (const direction of Object.keys(MOVES)) {
      const { next, cell } = neighbor(task.board, position, direction);
      if (cell === "G") return path + direction;
      if (cell !== "." || seen.has(next.join(","))) continue;
      seen.add(next.join(","));
      queue.push([next, path + direction]);
    }
  }
  return null;
}

export function reset(seed) {
  const random = randomFor(seed);
  const pick = () => Math.floor(random() * 25);
  const point = (index) => [Math.floor(index / 5), index % 5];
  while (true) {
    const start = pick();
    const goal = pick();
    if (start === goal) continue;
    const cells = Array.from({ length: 25 }, (_, i) => {
      if (i === start) return "S";
      if (i === goal) return "G";
      return random() < (seed % 2 ? 0.17 : 0.24) ? "#" : ".";
    });
    const board = Array.from({ length: 5 }, (_, row) =>
      cells.slice(row * 5, row * 5 + 5).join(""));
    const task = { id: `maze-${seed}`, seed, board, start: point(start), goal: point(goal), maxMoves: 20 };
    const solution = shortestPath(task);
    if (solution && solution.length >= 2 && solution.length <= task.maxMoves) return task;
  }
}

export function verify(task, output) {
  const trace = [task.start];
  const moves = output.trim();
  if (!/^[UDLR]+$/u.test(moves)) return { status: "FAIL", reason: "format", trace };
  if (moves.length > task.maxMoves) return { status: "FAIL", reason: "limit", trace };

  let position = task.start;
  for (let index = 0; index < moves.length; index++) {
    const { next, cell } = neighbor(task.board, position, moves[index]);
    if (cell === undefined || cell === "#") {
      return {
        status: "FAIL", reason: cell === "#" ? "wall" : "outside", trace,
        blocked: next, step: index + 1,
      };
    }
    position = next;
    trace.push(position);
  }
  return task.board[position[0]][position[1]] === "G"
    ? { status: "PASS", reason: "goal", trace }
    : { status: "FAIL", reason: "unfinished", trace };
}

export function withChoices(task) {
  const solution = shortestPath(task);
  const routes = [solution];
  for (let index = 0; index < solution.length && routes.length < 3; index++) {
    for (const direction of Object.keys(MOVES)) {
      if (direction === solution[index]) continue;
      const route = solution.slice(0, index) + direction + solution.slice(index + 1);
      if (verify(task, route).status === "FAIL") routes.push(route);
      if (routes.length === 3) break;
    }
  }
  const random = randomFor(task.seed + 131071);
  for (let index = routes.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [routes[index], routes[swap]] = [routes[swap], routes[index]];
  }
  return { ...task, choices: Object.fromEntries(routes.map((route, index) => ["ABC"[index], route])) };
}

export function grade(task, output) {
  if (!task.choices) return verify(task, output);
  let answer;
  try {
    answer = JSON.parse(output);
  } catch {
    answer = null;
  }
  const choice = answer?.choice;
  if (!["A", "B", "C"].includes(choice) || !task.choices[choice]) {
    return { status: "FAIL", reason: "choice_format", trace: [task.start] };
  }
  const route = task.choices[choice];
  return { ...verify(task, route), route };
}

export function prompt(task) {
  const instructions = [
    "Solve this 5x5 maze. S=start, G=goal, #=wall, .=open.",
    "Moves are U=up, D=down, L=left, R=right. Each move goes one cell.",
    `Stay inside the board and never cross a wall. End at G within ${task.maxMoves} moves.`,
  ];
  if (!task.choices) {
    return [...instructions, "Output only the uppercase moves with no spaces or punctuation, e.g. RDD.", ...task.board].join("\n");
  }
  const choices = Object.entries(task.choices).map(([label, route]) => `${label}: ${route}`);
  return [
    ...instructions, ...task.board, ...choices,
    'Choose the one valid route. Reply with only a JSON object with key "choice" and its letter.',
  ].join("\n");
}
