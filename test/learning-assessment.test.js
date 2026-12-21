import test from 'node:test';
import assert from 'node:assert/strict';
import { learningAssessment } from '../src/domain/learning-assessment.js';
const attempt={id:'transfer',conceptId:'state-ownership',questionId:'new-scenario',rubricVersion:'concept-v1',phase:'transfer',kind:'independent',answer:'I would share the delivery address with the checkout owner and keep the tooltip local, verifying both panels update together.'};
const report=(score=4)=>({evidenceLevel:'useful',skillAssessment:{technical:{rating:score,evidenceTurnIds:['answer']},reasoning:{rating:score,evidenceTurnIds:['answer']}},answerFeedback:[{turnId:'answer',improvedAnswer:'A hypothetical example.'}],nextPractice:'Explain the trade-off.'});
test('fresh independent scenario can demonstrate transfer, while coaching cannot',()=>{
 assert.equal(learningAssessment(attempt,report(),[]).status,'demonstrated_transfer');
 assert.equal(learningAssessment({...attempt,kind:'coached',phase:'retry'},report(),[]).status,'assessed');
});
test('copied answer or model example never demonstrates transfer',()=>{
 const prior={...attempt,id:'earlier',phase:'retry'};
 assert.equal(learningAssessment(attempt,report(),[prior]).status,'assessed');
 assert.ok(learningAssessment(attempt,report(),[{...prior,answer:'Different',report:{answerFeedback:[{improvedAnswer:attempt.answer}]}}]).transferBlockedReason);
});
test('weak or unsupported evidence cannot promote progress',()=>{
 assert.equal(learningAssessment(attempt,report(2),[]).status,'assessed');
 const insufficient={...report(),evidenceLevel:'insufficient'};
 assert.equal(learningAssessment(attempt,insufficient,[]).score,null);
 const missing=report();missing.skillAssessment.reasoning.evidenceTurnIds=[];
 assert.equal(learningAssessment(attempt,missing,[]).status,'not_assessed');
});
test('comparison preserves negative changes and excludes incompatible rubrics',()=>{
 const prior={...attempt,id:'prior',assessment:{score:5}};
 assert.equal(learningAssessment(attempt,report(2),[prior]).comparison.change,-3);
 assert.equal(learningAssessment(attempt,report(),[{...prior,rubricVersion:'old'}]).comparison,null);
});
