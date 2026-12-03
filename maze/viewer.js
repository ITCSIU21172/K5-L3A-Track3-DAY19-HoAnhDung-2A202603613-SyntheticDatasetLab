const byId = (id) => document.getElementById(id);
const { source, model, mode, records, summary } = JSON.parse(byId("lab-data").textContent);
const board = byId("board");
const select = byId("attempt");
const slider = byId("step");
const reasons = {
  goal: "Đường đi hợp lệ và kết thúc ở đích.",
  format: "Đầu ra phải là một chuỗi ký tự U, D, L, R viết hoa, liền nhau.",
  choice_format: "Phản hồi phải chứa lựa chọn A, B hoặc C theo định dạng JSON.",
  limit: "Đường đi vượt số bước tối đa.",
  wall: "Đường đi đâm vào tường.",
  outside: "Đường đi vượt ra ngoài bản đồ.",
  unfinished: "Đường đi chưa kết thúc ở đích.",
};

byId("source").textContent = source === "demo"
  ? "Ca kiểm thử verifier bằng lời giải tham chiếu và đường đi sai."
  : `${model} · ${mode === "choices" ? "Chọn đường đi" : "Tự tìm đường"}`;
const counters = [
  ["Bản đồ", summary.tasks], ["Lượt", summary.attempts],
  ["PASS", summary.pass], ["FAIL", summary.fail],
];
if (summary.errors) counters.push(["Lỗi gọi model", summary.errors]);
for (const [label, count] of counters) {
  const container = document.createElement("div");
  const term = document.createElement("dt");
  const value = document.createElement("dd");
  term.textContent = label;
  value.textContent = count;
  container.append(term, value);
  byId("metrics").append(container);
}

records.forEach(({ task, attempt, verdict }, index) => {
  const option = document.createElement("option");
  option.value = index;
  option.textContent = `${task.id} · Lượt ${attempt} · ${verdict?.status ?? "ERROR"}`;
  select.append(option);
});

function drawBoard() {
  const { task, verdict } = records[Number(select.value)];
  const step = Number(slider.value);
  const trace = verdict?.trace ?? [task.start];
  const current = trace[Math.min(step, trace.length - 1)];
  const trail = new Set(trace.slice(0, step + 1).map((point) => point.join(",")));
  const blocked = verdict?.step === step ? verdict.blocked.join(",") : null;
  byId("step-number").textContent = `${step}/${slider.max}`;
  board.replaceChildren();
  board.setAttribute("aria-label", `${task.id}. Vị trí hiện tại hàng ${current[0] + 1}, cột ${current[1] + 1}. Bước ${step}.`);
  task.board.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      const point = `${y},${x}`;
      const cell = document.createElement("div");
      cell.className = "cell";
      if (symbol === "S") cell.classList.add("start");
      if (symbol === "G") cell.classList.add("goal");
      if (symbol === "#") cell.classList.add("wall");
      if (symbol === "." && trail.has(point)) cell.classList.add("trail");
      if (point === current.join(",")) cell.classList.add("current");
      if (point === blocked) cell.classList.add("blocked");
      cell.textContent = point === blocked ? "×" : ["S", "G"].includes(symbol) ? symbol : "";
      board.append(cell);
    });
  });
}

function showAttempt() {
  const { task, verdict, output, error } = records[Number(select.value)];
  const status = verdict?.status ?? "ERROR";
  byId("status").textContent = status;
  byId("status").className = status.toLowerCase();
  byId("reason").textContent = verdict
    ? [reasons[verdict.reason], verdict.step && `Bước ${verdict.step}.`].filter(Boolean).join(" ")
    : error;
  byId("output").textContent = output || "∅";
  const options = byId("options");
  options.hidden = !task.choices;
  if (task.choices) {
    options.textContent = Object.entries(task.choices)
      .map(([label, route]) => `${label} · ${route}`).join("     ");
  }
  slider.max = verdict?.step ?? ((verdict?.trace.length ?? 1) - 1);
  slider.value = slider.max;
  slider.disabled = slider.max === "0";
  drawBoard();
}

select.addEventListener("change", showAttempt);
slider.addEventListener("input", drawBoard);
showAttempt();
