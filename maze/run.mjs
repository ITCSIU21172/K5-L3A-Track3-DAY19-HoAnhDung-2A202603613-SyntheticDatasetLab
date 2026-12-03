import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { grade, prompt, reset, shortestPath, verify, withChoices } from "./env.mjs";

const DEFAULT_MODEL = "qwen2.5:0.5b";
const OLLAMA = "http://127.0.0.1:11434";
const TEMPERATURE = 0.65;

function positiveInteger(value, name) {
  const number = Number(value);
  if (!/^\d+$/u.test(value) || !Number.isSafeInteger(number) || number < 1) {
    throw new Error(`--${name} phải là số nguyên dương.`);
  }
  return number;
}

async function requestJson(url, request = {}) {
  const response = await fetch(url, {
    ...request,
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function postJson(body, headers = {}) {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  };
}

async function connect(source, model) {
  if (source === "api") {
    const endpoint = process.env.MAZE_API_BASE_URL;
    const key = process.env.MAZE_API_KEY;
    if (!endpoint || !key) throw new Error("Hãy đặt MAZE_API_BASE_URL và MAZE_API_KEY trước khi dùng API.");
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
      throw new Error("MAZE_API_BASE_URL phải là URL HTTPS gốc của API, không kèm thông tin đăng nhập.");
    }
    url.pathname = url.pathname.replace(/\/+$/u, "") + "/chat/completions";
    return async (task) => {
      const result = await requestJson(url, {
        ...postJson({
          model, messages: [{ role: "user", content: prompt(task) }], temperature: TEMPERATURE,
        }, { Authorization: `Bearer ${key}` }),
        redirect: "error",
      });
      return result.choices?.[0]?.message?.content;
    };
  }

  const { models } = await requestJson(OLLAMA + "/api/tags");
  if (!models.some(({ name }) => name === model || name === `${model}:latest`)) {
    throw new Error(`Chưa có model ${model}. Hãy chạy: ollama pull ${model}`);
  }
  return async (task, samplingSeed) => {
    const body = {
      model, prompt: prompt(task), stream: false,
      options: { temperature: TEMPERATURE, seed: samplingSeed, num_predict: 48 },
    };
    if (task.choices) {
      body.format = {
        type: "object",
        properties: { choice: { type: "string", enum: Object.keys(task.choices) } },
        required: ["choice"],
        additionalProperties: false,
      };
    }
    const result = await requestJson(OLLAMA + "/api/generate", postJson(body));
    return result.response;
  };
}

async function runModel(source, model, tasks, attempts) {
  const generate = await connect(source, model);
  const records = [];
  for (const task of tasks) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      const samplingSeed = (task.seed * 1009 + attempt) % 2147483647;
      const record = { task, attempt };
      if (source === "ollama") record.samplingSeed = samplingSeed;
      try {
        const output = await generate(task, samplingSeed);
        if (typeof output !== "string") throw new Error("Model không trả về văn bản.");
        record.output = output;
        record.verdict = grade(task, output);
      } catch (error) {
        record.error = error.cause?.message ?? error.message;
      }
      records.push(record);
      console.log(`${task.id} / lượt ${attempt}: ${record.verdict?.status ?? "ERROR"} (${record.verdict?.reason ?? record.error})`);
    }
  }
  return records;
}

async function importResponses(path, tasks, attempts) {
  const input = await readFile(path, "utf8");
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const seen = new Set();
  return input.replace(/^\uFEFF/u, "").split(/\r?\n/u).filter((line) => line.trim()).map((line, index) => {
    const row = JSON.parse(line);
    const { taskId, attempt, output } = row ?? {};
    const task = tasksById.get(taskId);
    const key = `${taskId}/${attempt}`;
    if (!task || !Number.isInteger(attempt) || attempt < 1 || attempt > attempts
      || typeof output !== "string" || seen.has(key)) {
      throw new Error(`Mẫu JSONL số ${index + 1} trùng lượt hoặc có taskId, attempt, output không hợp lệ.`);
    }
    seen.add(key);
    return { task, attempt, output, verdict: grade(task, output) };
  });
}

function summarize(records) {
  const statusesByTask = new Map();
  let pass = 0;
  let fail = 0;
  let errors = 0;
  for (const { task, verdict } of records) {
    if (!statusesByTask.has(task.id)) statusesByTask.set(task.id, new Set());
    if (!verdict) {
      errors++;
      continue;
    }
    statusesByTask.get(task.id).add(verdict.status);
    if (verdict.status === "PASS") pass++;
    else fail++;
  }
  return {
    tasks: statusesByTask.size, mixedTasks: [...statusesByTask.values()].filter((set) => set.size === 2).length,
    attempts: records.length, pass, fail, errors, passRate: pass + fail ? pass / (pass + fail) : null,
  };
}

const here = (name) => new URL(name, import.meta.url);

async function renderReport(destination, data) {
  const [template, css, viewer] = await Promise.all(
    ["viewer.html", "viewer.css", "viewer.js"].map((file) => readFile(here(`./${file}`), "utf8")),
  );
  const json = JSON.stringify(data).replaceAll("<", "\\u003c");
  const html = template.replace("<!-- LAB_STYLE -->", () => `<style>${css}</style>`)
    .replace("<!-- LAB_PAYLOAD -->", () => [
      `<script id="lab-data" type="application/json">${json}</script>`,
      `<script>${viewer}</script>`,
    ].join("\n"));
  await writeFile(destination, html, "utf8");
}

async function main() {
  const { values } = parseArgs({
    options: {
      demo: { type: "boolean" },
      choices: { type: "boolean" },
      prepare: { type: "boolean" },
      responses: { type: "string" },
      model: { type: "string" },
      provider: { type: "string", default: "ollama" },
      tasks: { type: "string", default: "10" },
      attempts: { type: "string", default: "3" },
      "start-seed": { type: "string", default: "1" },
    },
  });
  if (values.demo) {
    const task = reset(1);
    const records = [shortestPath(task), "RRRR"].map((output, index) => ({
      task, attempt: index + 1, output, verdict: verify(task, output),
    }));
    await renderReport(here("./demo.html"), { source: "demo", records, summary: summarize(records) });
    console.log("Đã tạo maze/demo.html từ ca kiểm thử.");
    return;
  }

  const count = positiveInteger(values.tasks, "tasks");
  const attempts = positiveInteger(values.attempts, "attempts");
  const startSeed = positiveInteger(values["start-seed"], "start-seed");
  if (startSeed + count - 1 > 0xffffffff) throw new Error("Seed phải nằm trong khoảng 1 đến 4294967295.");
  const tasks = Array.from({ length: count }, (_, index) => {
    const task = reset(startSeed + index);
    return values.choices ? withChoices(task) : task;
  });
  if (values.prepare) {
    for (const task of tasks) console.log(`--- ${task.id} ---\n${prompt(task)}\n`);
    return;
  }
  if (!["ollama", "api"].includes(values.provider)) throw new Error("--provider phải là ollama hoặc api.");
  const source = values.responses ? "manual" : values.provider;
  const model = values.model ?? (source === "ollama" ? DEFAULT_MODEL : null);
  if (!model) throw new Error("Hãy chỉ định --model khi dùng API hoặc nhập phản hồi.");
  const records = values.responses
    ? await importResponses(values.responses, tasks, attempts)
    : await runModel(source, model, tasks, attempts);
  if (!records.length) throw new Error("Chưa có phản hồi để chấm.");
  const summary = summarize(records);
  const metadata = {
    source, model, mode: values.choices ? "choices" : "direct",
    temperature: source === "manual" ? null : TEMPERATURE,
    startSeed, requestedTasks: count, requestedAttemptsPerTask: attempts,
  };
  const timestamp = new Date().toISOString().replaceAll(":", "-");
  const directory = here(`./runs/${timestamp}/`);
  await mkdir(directory, { recursive: true });
  const file = (name) => new URL(name, directory);
  const asJsonl = (rows) => rows.map((row) => JSON.stringify({ ...metadata, ...row }) + "\n").join("");
  await Promise.all([
    writeFile(file("runs.jsonl"), asJsonl(records)),
    writeFile(file("dataset.jsonl"), asJsonl(records.filter(({ verdict }) => verdict?.status === "PASS"))),
    writeFile(file("summary.json"), JSON.stringify({ ...metadata, ...summary }, null, 2) + "\n"),
    renderReport(file("index.html"), { ...metadata, records, summary }),
  ]);
  console.log(JSON.stringify(summary));
  console.log(`Kết quả: maze/runs/${timestamp}/`);
  if (summary.errors === summary.attempts) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.cause?.message ?? error.message);
  process.exitCode = 1;
});
