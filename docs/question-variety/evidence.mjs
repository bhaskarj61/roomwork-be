import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import { capture } from './capture.mjs';
import { INTERVIEWER_VOICE_STYLE } from '../../src/domain/interviewer-voice.js';

// Evaluate the unchanged web follow-up envelope with offline director captures.
// This does not invoke a speaker, microphone, browser session or provider.
const controller = readFileSync(new URL('../../../interview-coach-web/src/interview/controller.js', import.meta.url), 'utf8');
const assignment = controller.split('\n').find(line => line.trim().startsWith('response.instructions ='));
if (!assignment) throw new Error('Could not locate the current web instruction envelope.');
for (const name of ['before', 'after']) {
  const evidence = JSON.parse(readFileSync(new URL(`./${name}.json`, import.meta.url), 'utf8'));
  for (const batch of evidence.batches) for (const run of batch.runs) {
    const context = { response: {}, decision: { instruction: run.instruction },
      interviewerVoiceStyle: INTERVIEWER_VOICE_STYLE,
      interviewReferenceContext: () => 'Fictional project context supplied by the offline harness.' };
    vm.runInNewContext(assignment, context);
    run.simulatedSpeakerInstruction = context.response.instructions;
  }
  evidence.speechVerification = 'Instructions only. No scripted spoken output and no live model speech.';
  writeFileSync(new URL(`./${name}.json`, import.meta.url), JSON.stringify(evidence, null, 2));
}
writeFileSync(new URL('./other-roles.json', import.meta.url), JSON.stringify({
  kind: 'Offline plans and actual director return values, not spoken exchanges',
  backend: capture('backend-engineer'), fullstack: capture('fullstack-engineer'),
}, null, 2));
