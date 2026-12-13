import type { ActivityNotification, RegisterNotification } from "./api/types";

/**
 * Search index for the activity/organization filters.
 *
 * The filters run on every keystroke over the full fetched dataset.
 * Lowercasing every company name and topic title per keystroke redoing
 * the same work; instead the searchable fields are lowercased once when
 * the data loads and joined into one haystack per row, so a keystroke is
 * a single `includes` per row.
 *
 * Semantics are identical to the previous inline filters in App.tsx:
 * an activity matches when the lowercased term is a substring of the
 * lowercased company name, a topic's contactTopicOther, or a topic
 * title; an organization matches on lowercased company name or on the
 * (case-sensitive, digit/dash) companyId. Fields are joined with '\n';
 * a term containing '\n' could match across the join, so such terms
 * fall back to the per-field check.
 */
export interface SearchEntry<T> {
  item: T;
  fields: string[];
  haystack: string;
}

export type SearchIndex<T> = SearchEntry<T>[];

function buildIndex<T>(
  items: T[],
  fieldsOf: (item: T) => string[],
): SearchIndex<T> {
  return items.map((item) => {
    const fields = fieldsOf(item);
    return { item, fields, haystack: fields.join("\n") };
  });
}

function filterIndex<T>(index: SearchIndex<T>, searchTerm: string): T[] {
  const lowerTerm = searchTerm.toLowerCase();
  const out: T[] = [];
  if (lowerTerm.includes("\n")) {
    for (const entry of index) {
      if (entry.fields.some((field) => field.includes(lowerTerm))) {
        out.push(entry.item);
      }
    }
    return out;
  }
  for (const entry of index) {
    if (entry.haystack.includes(lowerTerm)) {
      out.push(entry.item);
    }
  }
  return out;
}

export function buildActivityIndex(
  activities: ActivityNotification[],
): SearchIndex<ActivityNotification> {
  return buildIndex(activities, (a) => {
    const fields = [a.companyName.toLowerCase()];
    for (const topic of a.topics ?? []) {
      if (topic.contactTopicOther) {
        fields.push(topic.contactTopicOther.toLowerCase());
      }
      if (topic.title) {
        fields.push(topic.title.toLowerCase());
      }
    }
    return fields;
  });
}

export function filterActivities(
  index: SearchIndex<ActivityNotification>,
  searchTerm: string,
): ActivityNotification[] {
  return filterIndex(index, searchTerm);
}

export function buildOrgIndex(
  organizations: RegisterNotification[],
): SearchIndex<RegisterNotification> {
  return buildIndex(organizations, (o) => {
    const fields = [o.companyName.toLowerCase()];
    if (o.companyId) {
      // Not lowercased: the previous filter matched companyId as-is
      // against the lowercased term.
      fields.push(o.companyId);
    }
    return fields;
  });
}

export function filterOrgs(
  index: SearchIndex<RegisterNotification>,
  searchTerm: string,
): RegisterNotification[] {
  return filterIndex(index, searchTerm);
}
