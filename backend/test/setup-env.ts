// Test environment: uses a separate Postgres database (schema is dropped & re-created on every run).
process.env.NODE_ENV = 'test';
process.env.DB_HOST = process.env.DB_HOST || 'localhost';
process.env.DB_PORT = process.env.DB_PORT || '5432';
process.env.DB_USER = process.env.DB_USER || 'crm';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'crm';
process.env.DB_NAME = process.env.TEST_DB_NAME || 'crm_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
