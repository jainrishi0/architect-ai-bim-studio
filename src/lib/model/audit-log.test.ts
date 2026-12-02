import {describe,it,expect} from 'vitest';
import {appendAuditEntry,auditHistoryCsv,parseAuditHistory} from './audit-log';

describe('persistent change audit log',()=>{
  it('appends newest entries first and enforces a bounded history',()=>{
    const first=appendAuditEntry([],{id:'1',createdAt:'2026-01-01T00:00:00Z',source:'manual-batch',summary:'Batch A',commandCount:2,changedElementIds:['w1','w1']});
    const next=appendAuditEntry(first,{id:'2',createdAt:'2026-01-02T00:00:00Z',source:'ai-proposal',summary:'Proposal B',commandCount:1,changedElementIds:['r1']},1);
    expect(next).toHaveLength(1);
    expect(next[0].id).toBe('2');
    expect(first[0].changedElementIds).toEqual(['w1']);
  });
  it('loads only valid local-storage records and exports escaped CSV',()=>{
    const parsed=parseAuditHistory([{id:'valid',createdAt:'2026-01-01',source:'ai-proposal',summary:'Added "room"',commandCount:1,changedElementIds:['r1']},{id:'bad'}]);
    expect(parsed).toHaveLength(1);
    expect(auditHistoryCsv(parsed)).toContain('""room""');
  });
  it('rejects invalid audit inputs',()=>{
    expect(()=>appendAuditEntry([],{source:'manual-batch',summary:' ',commandCount:0,changedElementIds:[]})).toThrow();
    expect(parseAuditHistory(null)).toEqual([]);
  });
});
