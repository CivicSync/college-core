import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { legacyPaths, resolveLegacyRoute } from '../dist/index.js';

const courseId = '6669446aca43f4f89fb5d6b7';
const programmeId = '6669446aca43f4f89fb5d6b8';
const tabId = '6669446aca43f4f89fb5d6b9';
const parentId = '6669446aca43f4f89fb5d6ba';
const departmentId = '6669446aca43f4f89fb5d6bb';

function parameters(path, search = '') {
  const destination = resolveLegacyRoute(path, search);
  assert.ok(destination, path);
  const url = new URL(destination, 'https://college.example');
  assert.equal(url.pathname, '/explore');
  return Object.fromEntries(url.searchParams);
}

test('Chowpatty academic index, typed programmes and direct programme links resolve', () => {
  assert.ok(legacyPaths.includes('academic/course'));
  assert.equal(resolveLegacyRoute('/academic/course/'), '/academics');
  assert.equal(resolveLegacyRoute('/academic/course', '?source=bookmark', { academicsPath: '/study' }), '/study?source=bookmark');
  assert.deepEqual(parameters(`/academic/course/type/${courseId}`), { module: 'course', id: courseId });
  assert.deepEqual(parameters('/academic/course/type/B.Com%20(A%26F)/about'), { module: 'course', id: 'B.Com (A&F)', programme: 'about' });
  assert.deepEqual(parameters(`/academic/course/type/${courseId}/${programmeId}`), { module: 'course', id: courseId, programme: programmeId });
  assert.deepEqual(parameters(`/oneacademic/course/${programmeId}`, '?q=Commerce'), { module: 'course', programme: programmeId, q: 'Commerce' });
  assert.deepEqual(parameters(`/academic-course/${courseId}`), { module: 'course', id: courseId });
});

test('legacy custom and syllabus tabs use the same academic detail route', () => {
  const detail = { module: 'academic-tab', id: tabId };
  assert.deepEqual(parameters(`/academic/course/custom/${tabId}`), detail);
  assert.deepEqual(parameters(`/academic/course/syllabus/${tabId}`), detail);
  assert.deepEqual(parameters(`/academic/course/custom/nested/${tabId}/level/${parentId}`, '?id=stale&parent_key=stale'), {
    ...detail, parent_key: parentId,
  });
  assert.equal(resolveLegacyRoute(`/academic/course/custom/nested/${tabId}/${parentId}`), null);
  assert.equal(resolveLegacyRoute('/academic/course/type/invalid%ZZ'), null);
  assert.equal(resolveLegacyRoute('/academic/course/unknown'), null);
});

test('Chowpatty department types, custom content and individual department tabs keep their identities', () => {
  assert.deepEqual(parameters('/department/type/Senior%20College'), { module: 'departments', type: 'Senior College' });
  const detail = { module: 'module', id: tabId, is_flow: 'INSTITUTE', module_type: 'DEPARTMENT' };
  assert.deepEqual(parameters(`/department/custom/${tabId}`, '?parent_key=stale'), { ...detail, parent_key: '' });
  assert.deepEqual(parameters(`/department/custom/nested/${tabId}/level/${parentId}`), { ...detail, parent_key: parentId });
  assert.deepEqual(parameters(`/onedepartment/${departmentId}`, '?q=Computer%20Science'), {
    module: 'department', id: departmentId, q: 'Computer Science',
  });
  assert.deepEqual(parameters(`/onedepartment/${departmentId}/tab/syllabus`), { module: 'department', id: departmentId, tab: 'syllabus' });
  assert.deepEqual(parameters(`/onedepartment/${departmentId}/tab/faculty`), { module: 'faculty', id: departmentId, tab: 'faculty' });
  assert.deepEqual(parameters(`/onedepartment/${departmentId}/tab/activity`), {
    module: 'activities', sid: departmentId, flow: 'DEPARTMENT', tab: 'activity',
  });
  assert.deepEqual(parameters(`/department/redirect/${departmentId}`, '?tab=faculties'), { module: 'faculty', id: departmentId, tab: 'faculties' });
  assert.equal(resolveLegacyRoute('/department/type'), null);
  assert.equal(resolveLegacyRoute(`/onedepartment/${departmentId}/unknown/faculty`), null);
});

test('legacy route resolver can run inline from the static Hosting bridge', () => {
  const pathname = `/academic/course/custom/nested/${tabId}/level/${parentId}`;
  const search = '?source=bookmark';
  const destination = runInNewContext(`(${resolveLegacyRoute.toString()})(pathname, search)`, {
    pathname, search, URLSearchParams,
  });
  assert.equal(destination, resolveLegacyRoute(pathname, search));
});
