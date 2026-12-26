import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HR_DIRECTOR_ACCOUNT_ID,
  authenticateLocalAccount,
  buildDefaultAccountsSkeleton,
  createCredentialHash,
  findUsernameConflict,
  getWilayaAccountId,
  hasConfiguredHrDirector,
  verifyAccountPassword,
} from './auth';
import {
  addDaysIso,
  evaluateDispatch,
  evaluateDispatches,
  filterDispatchesForWilaya,
  generateDispatchesCsv,
  getOverdueDispatches,
} from './dispatches';
import type { PostalDispatch } from '../types/domain';

test('buildDefaultAccountsSkeleton creates 1 HR director + 58 wilaya accounts', () => {
  const accounts = buildDefaultAccountsSkeleton();
  assert.equal(accounts.length, 59);
  assert.equal(accounts[0].id, HR_DIRECTOR_ACCOUNT_ID);
  assert.equal(accounts[0].role, 'hr_director');
  assert.equal(hasConfiguredHrDirector(accounts), false);
  for (let i = 1; i <= 58; i += 1) {
    const code = String(i).padStart(2, '0');
    const acc = accounts.find((a) => a.id === getWilayaAccountId(code));
    assert.ok(acc, `Missing account for wilaya ${code}`);
    assert.equal(acc.role, 'upw_director');
    assert.equal(acc.wilayaCode, code);
  }
});

test('password hashing verifies matching password and rejects wrong password', async () => {
  const accounts = buildDefaultAccountsSkeleton();
  const hrCred = await createCredentialHash('DirPass#2026');
  const w16Cred = await createCredentialHash('Algiers16!');

  accounts[0] = { ...accounts[0], ...hrCred };
  const idx16 = accounts.findIndex((a) => a.id === getWilayaAccountId('16'));
  accounts[idx16] = { ...accounts[idx16], username: 'alger16', ...w16Cred };

  assert.equal(hasConfiguredHrDirector(accounts), true);
  assert.equal(await verifyAccountPassword(accounts[0], 'DirPass#2026'), true);
  assert.equal(await verifyAccountPassword(accounts[0], 'wrongpass'), false);

  const loginOk = await authenticateLocalAccount(accounts, 'ALGER16', 'Algiers16!');
  assert.equal(loginOk.ok, true);
  if (loginOk.ok) {
    assert.equal(loginOk.session.role, 'upw_director');
    assert.equal(loginOk.session.wilayaCode, '16');
  }

  const unconfigured = await authenticateLocalAccount(accounts, 'upw31', 'anything');
  assert.equal(unconfigured.ok, false);

  const conflict = findUsernameConflict(accounts, 'alger16', HR_DIRECTOR_ACCOUNT_ID);
  assert.ok(conflict);
  assert.equal(conflict.wilayaCode, '16');
});

test('evaluateDispatch correctly flags overdue, critical, due_soon, and delivered dispatches', () => {
  const today = '2026-12-18';
  const base: Omit<PostalDispatch, 'id' | 'dispatchedDate' | 'maxDurationDays' | 'status' | 'deliveredDate'> = {
    trackingCode: 'AP-T-1',
    type: 'بريد مسجل',
    originWilayaCode: '16',
    originOffice: 'القباضة الرئيسية',
    destWilayaCode: '31',
    destOffice: 'وهران المركزي',
    notes: '',
  };

  const critical = evaluateDispatch(
    { ...base, id: 'd1', dispatchedDate: addDaysIso(today, -8), maxDurationDays: 3, status: 'قيد الإرسال' },
    today,
  );
  assert.equal(critical.isOverdue, true);
  assert.equal(critical.overdueDays, 5);
  assert.equal(critical.severity, 'critical');

  const overdue = evaluateDispatch(
    { ...base, id: 'd2', dispatchedDate: addDaysIso(today, -4), maxDurationDays: 2, status: 'قيد الإرسال' },
    today,
  );
  assert.equal(overdue.isOverdue, true);
  assert.equal(overdue.overdueDays, 2);
  assert.equal(overdue.severity, 'overdue');

  const dueSoon = evaluateDispatch(
    { ...base, id: 'd3', dispatchedDate: addDaysIso(today, -2), maxDurationDays: 3, status: 'قيد الإرسال' },
    today,
  );
  assert.equal(dueSoon.isOverdue, false);
  assert.equal(dueSoon.remainingDays, 1);
  assert.equal(dueSoon.severity, 'due_soon');

  const deliveredLate = evaluateDispatch(
    {
      ...base,
      id: 'd4',
      dispatchedDate: addDaysIso(today, -10),
      maxDurationDays: 3,
      deliveredDate: addDaysIso(today, -5),
      status: 'مستلمة',
    },
    today,
  );
  assert.equal(deliveredLate.isOverdue, false);
  assert.equal(deliveredLate.deliveredLateDays, 2);
  assert.equal(deliveredLate.severity, 'delivered');

  const list = [dueSoon, deliveredLate, overdue, critical];
  const sorted = evaluateDispatches(list, today);
  assert.equal(sorted[0].id, 'd1');
  assert.equal(sorted[1].id, 'd2');
  assert.equal(getOverdueDispatches(list, today).length, 2);
  assert.equal(filterDispatchesForWilaya(list, '31').length, 4);
  assert.equal(filterDispatchesForWilaya(list, '25').length, 0);

  const csv = generateDispatchesCsv(list, today);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('AP-T-1'));
});
