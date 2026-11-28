const assert = require('node:assert/strict');
const { test } = require('node:test');
require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');

test('health endpoint is available under the v1 API prefix', async () => {
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  await app.listen(0, '127.0.0.1');
  try {
    const address = app.getHttpServer().address();
    const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.success, true);
    assert.deepEqual(body.data, { status: 'ok' });
    assert.match(body.meta.requestId, /^req_[0-9a-f-]+$/);
    const absent = await fetch(`http://127.0.0.1:${address.port}/health`);
    assert.equal(absent.status, 404);
    const error = await absent.json();
    assert.equal(error.success, false);
    assert.equal(error.error.code, 'RESOURCE_NOT_FOUND');
    assert.equal(error.error.details, null);
    const custom = await fetch(`http://127.0.0.1:${address.port}/api/v1/health`, {
      headers: { 'X-Request-Id': 'test_request_123' },
    });
    assert.equal((await custom.json()).meta.requestId, 'test_request_123');
  } finally {
    await app.close();
  }
});
