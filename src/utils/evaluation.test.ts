import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrainingRecommendations,
  calculateWeightedScore,
  clampScore,
  classifyGrade,
  computeOverallAverage,
  computeRoleStats,
  generateEvaluationsCsv,
  validateBackupPayload,
} from './evaluation';
import { INITIAL_SEED_DATA } from '../data/seedData';

test('calculateWeightedScore computes accurate /20 weighted score', () => {
  const perfect = {
    discipline: 20,
    customerService: 20,
    financialAccuracy: 20,
    digitalServices: 20,
    securityCompliance: 20,
    teamwork: 20,
  };
  assert.equal(calculateWeightedScore(perfect), 20);

  const mixed = {
    discipline: 15, // 15 * 0.15 = 2.25
    customerService: 16, // 16 * 0.20 = 3.20
    financialAccuracy: 14, // 14 * 0.25 = 3.50
    digitalServices: 11, // 11 * 0.15 = 1.65
    securityCompliance: 15, // 15 * 0.15 = 2.25
    teamwork: 15, // 15 * 0.10 = 1.50
  };
  assert.equal(calculateWeightedScore(mixed), 14.35);
});

test('clampScore keeps scores strictly within [0, 20]', () => {
  assert.equal(clampScore(-4), 0);
  assert.equal(clampScore(25), 20);
  assert.equal(clampScore(Number.NaN), 0);
  assert.equal(clampScore(13.456), 13.46);
});

test('classifyGrade maps thresholds to Algerian /20 evaluation labels', () => {
  assert.equal(classifyGrade(17).label, 'ممتاز');
  assert.equal(classifyGrade(17).needsTraining, false);
  assert.equal(classifyGrade(14.5).label, 'جيد جداً');
  assert.equal(classifyGrade(12.2).label, 'جيد');
  assert.equal(classifyGrade(10.5).label, 'مقبول');
  assert.equal(classifyGrade(10.5).needsTraining, true);
  assert.equal(classifyGrade(8.9).label, 'يحتاج تكوين ومرافقة');
  assert.equal(classifyGrade(8.9).needsTraining, true);
});

test('buildTrainingRecommendations flags low criteria (<12) and sorts lowest first', () => {
  const recs = buildTrainingRecommendations(
    INITIAL_SEED_DATA.employees,
    INITIAL_SEED_DATA.evaluations,
    INITIAL_SEED_DATA.courses,
    INITIAL_SEED_DATA.enrollments,
    12,
  );
  assert.ok(recs.length >= 4);
  assert.ok(recs[0].score <= recs[recs.length - 1].score);
  const ccpRec = recs.find((r) => r.employeeId === 'emp-3' && r.criterionKey === 'financialAccuracy');
  assert.ok(ccpRec);
  assert.equal(ccpRec.alreadyEnrolled, true);
});

test('computeOverallAverage and computeRoleStats aggregate properly', () => {
  const avg = computeOverallAverage(INITIAL_SEED_DATA.evaluations);
  assert.ok(avg > 12 && avg < 16);
  const roleStats = computeRoleStats(INITIAL_SEED_DATA.employees, INITIAL_SEED_DATA.evaluations);
  assert.ok(roleStats.length === 5);
  const cashierRole = roleStats.find((r) => r.role === 'عون شباك');
  assert.equal(cashierRole?.employeeCount, 2);
});

test('generateEvaluationsCsv includes UTF-8 BOM and escaped Arabic headers', () => {
  const csv = generateEvaluationsCsv(INITIAL_SEED_DATA.employees, INITIAL_SEED_DATA.evaluations);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.ok(csv.includes('رقم التسجيل'));
  assert.ok(csv.includes('AP-2021-104'));
});

test('validateBackupPayload accepts valid AppDataState and rejects malformed objects', () => {
  assert.equal(validateBackupPayload(INITIAL_SEED_DATA), true);
  assert.equal(validateBackupPayload({ employees: 'bad' }), false);
  assert.equal(validateBackupPayload(null), false);
});
