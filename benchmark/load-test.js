const fs = require("fs");
const path = require("path");

const URL = "http://localhost:8080/api/benchmark";

const apiInstances = Number(process.argv[2] || 1);
const totalRequests = Number(process.argv[3] || 1000);
const concurrency = Number(process.argv[4] || 10);
const runNumber = process.argv[5] || "001";

const testId = `benchmark-api${apiInstances}-${totalRequests}-c${concurrency}-${runNumber}`;

const resultsDir = path.join(__dirname, "results");

if (!fs.existsSync(resultsDir)) {
  fs.mkdirSync(resultsDir, { recursive: true });
}

const csvFile = path.join(resultsDir, `${testId}.csv`);

const csvHeader = [
  "test_id",
  "request_id",
  "value",
  "description",
  "sent_at",
  "received_at",
  "client_elapsed_ms",
  "status_code",
  "status",
  "service_instance",
  "error",
].join(",");

const results = [];

function formatRequestId(i) {
  return `REQ-${String(i).padStart(6, "0")}`;
}

function csvEscape(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

async function sendRequest(i) {
  const requestId = formatRequestId(i);
  const sentAt = new Date().toISOString();
  const startTime = performance.now();

  const payload = {
    test_id: testId,
    request_id: requestId,
    value: i,
    description: "registro de prueba",
    sent_at: sentAt,
  };

  try {
    const response = await fetch(URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const receivedAt = new Date().toISOString();
    const elapsedMs = Math.round(performance.now() - startTime);

    let data = {};
    let error = "";

    try {
      data = await response.json();
    } catch {
      error = "No se pudo parsear la respuesta JSON";
    }

    results.push({
      test_id: testId,
      request_id: requestId,
      value: i,
      description: payload.description,
      sent_at: sentAt,
      received_at: receivedAt,
      client_elapsed_ms: elapsedMs,
      status_code: response.status,
      status: data.status || "error",
      service_instance: data.service_instance || "",
      error: response.ok ? error : data.message || error || "Error HTTP",
    });
  } catch (err) {
    const receivedAt = new Date().toISOString();
    const elapsedMs = Math.round(performance.now() - startTime);

    results.push({
      test_id: testId,
      request_id: requestId,
      value: i,
      description: payload.description,
      sent_at: sentAt,
      received_at: receivedAt,
      client_elapsed_ms: elapsedMs,
      status_code: 0,
      status: "error",
      service_instance: "",
      error: err.message,
    });
  }
}

async function runWithConcurrency() {
  let current = 1;

  async function worker() {
    while (current <= totalRequests) {
      const i = current;
      current++;
      await sendRequest(i);
    }
  }

  const workers = [];

  for (let i = 0; i < concurrency; i++) {
    workers.push(worker());
  }

  await Promise.all(workers);
}

function saveCsv() {
  const rows = results.map((r) =>
    [
      r.test_id,
      r.request_id,
      r.value,
      r.description,
      r.sent_at,
      r.received_at,
      r.client_elapsed_ms,
      r.status_code,
      r.status,
      r.service_instance,
      r.error,
    ]
      .map(csvEscape)
      .join(",")
  );

  fs.writeFileSync(csvFile, [csvHeader, ...rows].join("\n"), "utf8");
}

function printSummary(totalElapsedMs) {
  const success = results.filter((r) => r.status_code >= 200 && r.status_code < 300).length;
  const errors = totalRequests - success;

  const times = results.map((r) => r.client_elapsed_ms);
  const min = Math.min(...times);
  const max = Math.max(...times);
  const avg = times.reduce((acc, n) => acc + n, 0) / times.length;
  const rps = totalRequests / (totalElapsedMs / 1000);

  const instanceCount = {};

  for (const r of results) {
    const instance = r.service_instance || "sin_instancia";
    instanceCount[instance] = (instanceCount[instance] || 0) + 1;
  }

  console.log("\n===== RESULTADO DEL BENCHMARK =====");
  console.log(`Test ID: ${testId}`);
  console.log(`Instancias API: ${apiInstances}`);
  console.log(`Requests enviados: ${totalRequests}`);
  console.log(`Concurrencia: ${concurrency}`);
  console.log(`Exitosos: ${success}`);
  console.log(`Errores: ${errors}`);
  console.log(`Tiempo total: ${(totalElapsedMs / 1000).toFixed(2)} segundos`);
  console.log(`Requests/segundo: ${rps.toFixed(2)}`);
  console.log(`Tiempo promedio: ${avg.toFixed(2)} ms`);
  console.log(`Tiempo mínimo: ${min} ms`);
  console.log(`Tiempo máximo: ${max} ms`);

  console.log("\nDistribución por instancia:");
  for (const [instance, count] of Object.entries(instanceCount)) {
    console.log(`${instance}: ${count}`);
  }

  console.log(`\nCSV generado en: ${csvFile}`);
}

async function main() {
  console.log("Iniciando benchmark...");
  console.log(`URL: ${URL}`);
  console.log(`Test ID: ${testId}`);
  console.log(`Total requests: ${totalRequests}`);
  console.log(`Concurrencia: ${concurrency}`);

  const start = performance.now();

  await runWithConcurrency();

  const totalElapsedMs = performance.now() - start;

  results.sort((a, b) => a.value - b.value);

  saveCsv();
  printSummary(totalElapsedMs);
}

main();