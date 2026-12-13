import { describe, expect, it } from 'vitest';
import type { ActivityNotification, RegisterNotification } from './api/types';
import {
  buildActivityIndex,
  buildOrgIndex,
  filterActivities,
  filterOrgs,
} from './search';

// Reference: the pre-index filter that lived in App.tsx, lowercasing every
// field on every keystroke. The indexed filter must return identical
// results for every term.
function referenceActivities(
  activities: ActivityNotification[],
  searchTerm: string,
): ActivityNotification[] {
  const lowerTerm = searchTerm.toLowerCase();
  return activities.filter((a) => {
    if (a.companyName.toLowerCase().includes(lowerTerm)) return true;
    if (a.topics) {
      return a.topics.some(
        (t) =>
          (t.contactTopicOther &&
            t.contactTopicOther.toLowerCase().includes(lowerTerm)) ||
          (t.title && t.title.toLowerCase().includes(lowerTerm)),
      );
    }
    return false;
  });
}

function referenceOrgs(
  organizations: RegisterNotification[],
  searchTerm: string,
): RegisterNotification[] {
  const lowerTerm = searchTerm.toLowerCase();
  return organizations.filter(
    (o) =>
      o.companyName.toLowerCase().includes(lowerTerm) ||
      (o.companyId && o.companyId.includes(lowerTerm)),
  );
}

// Deterministic PRNG so the generated cases are reproducible.
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = [
  'Energia',
  'Terveys',
  'Liikenne',
  'Ympäristö',
  'Metsä',
  'Lääke',
  'Älykäs',
  'Öljy',
  'Kauppa',
  'Satama',
  '',
  'Oy',
  '123',
  'a\nb',
];

function generate(seed: number) {
  const rnd = mulberry32(seed);
  const pick = () => WORDS[Math.floor(rnd() * WORDS.length)];
  const activities: ActivityNotification[] = Array.from(
    { length: 300 },
    (_, i) => ({
      id: i,
      diaryNumber: `D${i}`,
      companyName: `${pick()} ${pick()} Oy`,
      companyId: `${1000000 + i}-${i % 10}`,
      activityAmount: 'many',
      termId: 1,
      reportingStartDate: '',
      reportingEndDate: '',
      topics:
        rnd() < 0.1
          ? undefined
          : Array.from({ length: Math.floor(rnd() * 4) }, (_, j) => ({
              id: j,
              title: `${pick()} ja ${pick()}`,
              activityType: 'direct' as const,
              contactTopicType: 'other' as const,
              contactTopicOther: rnd() < 0.5 ? `${pick()} hanke` : undefined,
            })),
    }),
  );
  const orgs: RegisterNotification[] = activities.map((a) => ({
    id: a.id,
    diaryNumber: a.diaryNumber,
    companyName: a.companyName,
    companyId: a.companyId,
    mainIndustry: '',
    description: '',
    registrationDate: '',
  }));
  return { activities, orgs };
}

const TERMS = [
  '',
  'energia',
  'ENERGIA',
  'metsä',
  'ÄLY',
  'oy',
  '123',
  '1000001',
  'ei-osu-mihinkään',
  'a\nb',
  '\n',
  ' ',
  'ja',
];

describe('indexed search matches the reference filter', () => {
  it('activities: identical results over generated data and terms', () => {
    const { activities } = generate(20261213);
    const index = buildActivityIndex(activities);
    for (const term of TERMS) {
      expect(filterActivities(index, term).map((a) => a.id)).toEqual(
        referenceActivities(activities, term).map((a) => a.id),
      );
    }
  });

  it('organizations: identical results over generated data and terms', () => {
    const { orgs } = generate(20261213);
    const index = buildOrgIndex(orgs);
    for (const term of TERMS) {
      expect(filterOrgs(index, term).map((o) => o.id)).toEqual(
        referenceOrgs(orgs, term).map((o) => o.id),
      );
    }
  });
});
