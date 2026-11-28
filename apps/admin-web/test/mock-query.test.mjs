import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { queryRows } from '../lib/mock-query.ts';

const data = JSON.parse(readFileSync(new URL('../../../fixtures/mock-data.json', import.meta.url), 'utf8'));

test('student search, status filter and pagination use shared fixture', () => {
  const text = (student) => `${student.studentCode} ${student.fullName} ${student.faculty}`;
  const status = (student) => student.status;
  const result = queryRows(data.students, { query: 'SV20260001', filter: 'ACTIVE', page: 1, size: 12, text, status });
  assert.equal(result.total, 1);
  assert.equal(result.items[0].id, data.meta.demoStudentId);
  const suspended = queryRows(data.students, { query: '', filter: 'SUSPENDED', page: 1, size: 12, text, status });
  assert.equal(suspended.total, 6);
  const secondPage = queryRows(data.students, { query: '', filter: 'ALL', page: 2, size: 12, text, status });
  assert.equal(secondPage.total, 100);
  assert.equal(secondPage.pages, 9);
  assert.equal(secondPage.items.length, 12);
  assert.equal(secondPage.items[0].studentCode, 'SV20260013');
  const sorted = queryRows(data.students, { query: '', filter: 'ALL', page: 1, size: 12, text, compare: (a, b) => b.studentCode.localeCompare(a.studentCode), where: (item) => item.status === 'ACTIVE' });
  assert.equal(sorted.items[0].studentCode, 'SV20260090');
  assert.equal(queryRows(data.students, { query: 'không tồn tại', filter: 'ALL', page: 1, size: 12, text, status }).total, 0);
});
