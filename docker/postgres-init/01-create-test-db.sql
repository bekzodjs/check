-- Runs once, on the first start of an empty Postgres volume.
-- Separate database for e2e tests (its schema is dropped and recreated on every test run).
CREATE DATABASE crm_test;
