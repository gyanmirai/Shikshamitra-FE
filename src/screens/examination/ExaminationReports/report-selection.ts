export function resolveMultiSelectValues(selected: string[], previous: string[], ids: string[]) {
  const all = selected.includes('all');
  if (previous.includes('all')) return all ? selected.filter((id) => id !== 'all') : [];
  if (all) return ['all', ...ids];
  const chosen = new Set(selected);
  return selected.length === ids.length && ids.every((id) => chosen.has(id))
    ? ['all', ...ids]
    : selected;
}

export function getDisplayValues(values: string[]) {
  return values.includes('all') ? ['all'] : values;
}

export function getApiItems(response: unknown): unknown[] {
  if (Array.isArray(response)) return response;
  if (!response || typeof response !== 'object') return [];
  const data = 'data' in response ? response.data : undefined;
  if (data && typeof data === 'object' && 'items' in data && Array.isArray(data.items))
    return data.items;
  if ('items' in response && Array.isArray(response.items)) return response.items;
  if ('records' in response && Array.isArray(response.records)) return response.records;
  return Array.isArray(data) ? data : [];
}

type ReportExam = {
  id?: string;
  examId?: string;
  name?: string;
  examName?: string;
  examType?: string;
  examTypeId?: string;
  examTypeName?: string;
};

export function reportExams(response: unknown) {
  return getApiItems(response).filter(
    (item): item is ReportExam =>
      !!item && typeof item === 'object' && ('examId' in item || 'id' in item)
  );
}
