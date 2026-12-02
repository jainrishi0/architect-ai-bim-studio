export type AuditSource = 'ai-proposal' | 'manual-batch';
export interface AuditEntry {
  id: string;
  createdAt: string;
  source: AuditSource;
  summary: string;
  commandCount: number;
  changedElementIds: string[];
}
export interface AuditEntryInput {
  id?: string;
  createdAt?: string;
  source: AuditSource;
  summary: string;
  commandCount: number;
  changedElementIds: string[];
}

export function parseAuditHistory(value: unknown): AuditEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): AuditEntry[] => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return [];
    const record = item as Record<string, unknown>;
    if (typeof record.id !== 'string' || typeof record.createdAt !== 'string' ||
      (record.source !== 'ai-proposal' && record.source !== 'manual-batch') ||
      typeof record.summary !== 'string' || typeof record.commandCount !== 'number' ||
      !Number.isInteger(record.commandCount) || record.commandCount < 0 ||
      !Array.isArray(record.changedElementIds) || !record.changedElementIds.every(id => typeof id === 'string')) return [];
    return [{
      id: record.id, createdAt: record.createdAt, source: record.source, summary: record.summary,
      commandCount: record.commandCount, changedElementIds: record.changedElementIds.slice(0, 200) as string[]
    }];
  }).slice(0, 250);
}

export function appendAuditEntry(entries: AuditEntry[], input: AuditEntryInput, maxEntries = 250): AuditEntry[] {
  if (!Number.isInteger(maxEntries) || maxEntries < 1) throw new Error('Audit history limit must be a positive integer.');
  if (!Number.isInteger(input.commandCount) || input.commandCount < 0 ||
      !input.summary.trim() || !input.changedElementIds.every(id => typeof id === 'string')) {
    throw new Error('Audit entry requires a summary, a non-negative command count and string element IDs.');
  }
  const next: AuditEntry = {
    id: input.id ?? crypto.randomUUID(), createdAt: input.createdAt ?? new Date().toISOString(),
    source: input.source, summary: input.summary.trim().slice(0, 500), commandCount: input.commandCount,
    changedElementIds: [...new Set(input.changedElementIds)].slice(0, 200)
  };
  return [next, ...entries].slice(0, maxEntries);
}

export function auditHistoryCsv(entries: AuditEntry[]): string {
  const escape = (value: string | number) => '"' + String(value).replaceAll('"', '""') + '"';
  const rows = [['Timestamp','Source','Summary','Command count','Changed element IDs'],
    ...entries.map(entry => [entry.createdAt, entry.source, entry.summary, String(entry.commandCount), entry.changedElementIds.join('; ')])];
  return rows.map(row => row.map(escape).join(',')).join('\n');
}
