DROP TABLE IF EXISTS benchmark_records;

CREATE TABLE benchmark_records (
  id BIGSERIAL PRIMARY KEY,
  test_id VARCHAR(100) NOT NULL,
  request_id VARCHAR(100) NOT NULL,
  value INTEGER NOT NULL,
  description TEXT,
  sent_at TIMESTAMP,
  service_instance VARCHAR(100) NOT NULL,
  db_created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_benchmark_request UNIQUE (test_id, request_id)
);

CREATE OR REPLACE FUNCTION insert_benchmark_record(
  p_test_id VARCHAR,
  p_request_id VARCHAR,
  p_value INTEGER,
  p_description TEXT,
  p_sent_at TIMESTAMP,
  p_service_instance VARCHAR
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO benchmark_records (
    test_id,
    request_id,
    value,
    description,
    sent_at,
    service_instance
  )
  VALUES (
    p_test_id,
    p_request_id,
    p_value,
    p_description,
    p_sent_at,
    p_service_instance
  );
END;
$$ LANGUAGE plpgsql;