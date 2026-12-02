import {describe,it,expect} from 'vitest';
import {extractAnthropicMessageText,extractOpenAiResponseText,parseAiCommandProposal} from './command-proposal';

describe('AI command proposal parsing',()=>{
  it('extracts Responses API output text from the top-level convenience field',()=>{
    expect(extractOpenAiResponseText({output_text:'{"message":"ok","commands":[]}'})).toContain('"message"');
  });
  it('extracts Responses API output text from message content blocks',()=>{
    expect(extractOpenAiResponseText({output:[{type:'message',content:[{type:'output_text',text:'{"commands":[]}'}]}]})).toBe('{"commands":[]}');
  });
  it('extracts Anthropic Messages API text blocks',()=>{
    expect(extractAnthropicMessageText({content:[{type:'thinking',thinking:'ignore'},{type:'text',text:'{"commands":[]}'}]})).toBe('{"commands":[]}');
  });
  it('parses fenced JSON and enforces command count and envelope shape',()=>{
    expect(parseAiCommandProposal(' ```json\n{"message":"propose walls","commands":[{"type":"delete-wall","wallId":"w1"}]}\n```')).toEqual({
      message:'propose walls',commands:[{type:'delete-wall',wallId:'w1'}]
    });
    expect(()=>parseAiCommandProposal('not json')).toThrow();
    expect(()=>parseAiCommandProposal(JSON.stringify({commands:Array.from({length:41},()=>({type:'x'}))}))).toThrow();
    expect(()=>parseAiCommandProposal('{"commands":{}}')).toThrow();
  });
});
