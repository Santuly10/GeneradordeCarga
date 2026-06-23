const express = require("express");
const os = require("os");
const { Pool } = require("pg");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const INSTANCE_NAME = process.env.INSTANCE_NAME || os.hostname();

const pool = new Pool({
  host: process.env.DB_HOST || "postgres",
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || "benchmark_db",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "postgres",
});

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    message: "API funcionando",
    instance: INSTANCE_NAME,
  });
});

app.post("/api/benchmark", async (req, res) => {
  try {
    const { test_id, request_id, value, description, sent_at } = req.body;

    if (!test_id || !request_id || value === undefined || !sent_at) {
      return res.status(400).json({
        status: "error",
        message: "Faltan datos obligatorios",
        service_instance: INSTANCE_NAME,
      });
    }

    await pool.query(
      "SELECT insert_benchmark_record($1, $2, $3, $4, $5, $6)",
      [
        test_id,
        request_id,
        value,
        description || "",
        sent_at,
        INSTANCE_NAME,
      ]
    );

    res.json({
      status: "ok",
      test_id,
      request_id,
      value,
      description: description || "",
      sent_at,
      service_instance: INSTANCE_NAME,
    });
  } catch (error) {
    console.error("Error en /api/benchmark:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        status: "error",
        message: "Request duplicado para este test_id",
        service_instance: INSTANCE_NAME,
      });
    }

    res.status(500).json({
      status: "error",
      message: "Error al insertar el registro",
      service_instance: INSTANCE_NAME,
    });
  }
});

app.listen(PORT, () => {
  console.log(`API escuchando en puerto ${PORT}`);
  console.log(`Instancia: ${INSTANCE_NAME}`);
});