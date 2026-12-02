import assert from 'node:assert/strict';
import { validateMissionCandidates } from '../ai.js';
import worker from '../worker/src/index.js';

const weather = {
  current: { isSevere: false },
  daily: { tempMax: 22, precipProbMax: 20 }
};
const baseMission = { ruleId: 'OUTDOOR_WALK', category: 'outdoor_walk', durationMinutes: 10 };
const valid = {
  title: '駅まで歩く',
  description: '近所をゆっくり歩く',
  reason: '気温が穏やかです',
  category: 'outdoor_walk',
  durationMinutes: 10,
  safetyNote: '無理をしない'
};

assert.equal(validateMissionCandidates([valid], weather, baseMission).length, 1);
assert.throws(
  () => validateMissionCandidates([{ ...valid, category: 'outdoor_walk' }], { ...weather, current: { isSevere: true } }, baseMission),
  /unsafe outdoor/
);
assert.throws(
  () => validateMissionCandidates([valid], weather, baseMission, { environment: 'indoor' }),
  /indoor preference/
);
assert.throws(
  () => validateMissionCandidates([{ ...valid, durationMinutes: 60 }], weather, baseMission),
  /duration/
);

const preflightRes = await worker.fetch(
  new Request('https://example.workers.dev/api/missions', {
    method: 'OPTIONS',
    headers: { Origin: 'https://okc33.github.io' }
  }),
  { ALLOWED_ORIGIN: 'https://okc33.github.io' }
);
assert.equal(preflightRes.status, 204);
assert.equal(preflightRes.body, null);
assert.equal(preflightRes.headers.get('Access-Control-Allow-Origin'), 'https://okc33.github.io');

const localPreflightRes = await worker.fetch(
  new Request('https://example.workers.dev/api/missions', {
    method: 'OPTIONS',
    headers: { Origin: 'http://localhost:8000' }
  }),
  { ALLOWED_ORIGIN: 'https://okc33.github.io' }
);
assert.equal(localPreflightRes.status, 204);
assert.equal(localPreflightRes.headers.get('Access-Control-Allow-Origin'), 'http://localhost:8000');

const disallowedHealthRes = await worker.fetch(
  new Request('https://example.workers.dev/api/health', {
    method: 'GET',
    headers: { Origin: 'https://evil.example' }
  }),
  { ALLOWED_ORIGIN: 'https://okc33.github.io' }
);
assert.equal(disallowedHealthRes.status, 200);
assert.equal(disallowedHealthRes.headers.get('Access-Control-Allow-Origin'), 'https://okc33.github.io');

console.log('AI candidate validation tests passed');
