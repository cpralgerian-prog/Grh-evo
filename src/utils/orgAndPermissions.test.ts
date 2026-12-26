import test from 'node:test';
import assert from 'node:assert/strict';
import { ALGERIA_WILAYAS, CENTRAL_DIRECTORATES, getOfficesForWilaya } from '../data/algeriaWilayas';
import { DEFAULT_PERMISSIONS, hasPermission } from './permissions';

test('ALGERIA_WILAYAS contains all 58 official Algerian wilayas (01 to 58)', () => {
  assert.equal(ALGERIA_WILAYAS.length, 58);
  assert.equal(ALGERIA_WILAYAS[0].code, '01');
  assert.equal(ALGERIA_WILAYAS[0].name, 'أدرار');
  assert.equal(ALGERIA_WILAYAS[15].code, '16');
  assert.equal(ALGERIA_WILAYAS[15].name, 'الجزائر');
  assert.equal(ALGERIA_WILAYAS[30].code, '31');
  assert.equal(ALGERIA_WILAYAS[30].name, 'وهران');
  assert.equal(ALGERIA_WILAYAS[57].code, '58');
  assert.equal(ALGERIA_WILAYAS[57].name, 'المنيعة');
  const uniqueCodes = new Set(ALGERIA_WILAYAS.map((w) => w.code));
  assert.equal(uniqueCodes.size, 58);
});

test('Every wilaya has a UPW directorate and multiple postal offices', () => {
  assert.ok(CENTRAL_DIRECTORATES.length >= 6);
  for (const w of ALGERIA_WILAYAS) {
    assert.ok(w.directorateName.includes(w.name));
    assert.ok(w.offices.length >= 4);
    assert.ok(w.offices.some((o) => o.type === 'مديرية ولائية'));
    assert.ok(w.offices.some((o) => o.type === 'قباضة رئيسية'));
  }
});

test('getOfficesForWilaya merges custom offices cleanly', () => {
  const offices = getOfficesForWilaya('16', {
    '16': [{ id: 'custom-1', name: 'مكتب باب الزوار', code: '16020-BZ', type: 'مكتب فرعي' }],
  });
  assert.ok(offices.some((o) => o.name === 'مكتب باب الزوار'));
});

test('HR Director always retains all permissions even if overridden', () => {
  const locked = {
    ...DEFAULT_PERMISSIONS,
    hr_director: {
      ...DEFAULT_PERMISSIONS.hr_director,
      delete_records: false,
      manage_permissions: false,
    },
  };
  assert.equal(hasPermission(locked, 'hr_director', 'delete_records'), true);
  assert.equal(hasPermission(locked, 'hr_director', 'manage_permissions'), true);
  assert.equal(hasPermission(DEFAULT_PERMISSIONS, 'inspector', 'delete_records'), false);
  assert.equal(hasPermission(DEFAULT_PERMISSIONS, 'upw_director', 'manage_employees'), true);
  assert.equal(hasPermission(DEFAULT_PERMISSIONS, 'upw_director', 'manage_permissions'), false);
});
