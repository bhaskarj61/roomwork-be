import test from 'node:test';
import assert from 'node:assert/strict';
import {describesProject,detectSections} from '../src/application/open-project-preparation.js';
test('short verb stems retain described work without accepting identity headings',()=>{
 for(const value of ['A client used remote suggestions.','The app saved user edits.','Our tool added inspection notes.']){assert.equal(describesProject(value),true,value);assert.equal(detectSections(value).length,1,value);}
 for(const value of ['Senior Frontend Engineer','Projects:','Skills: React, Node, SQL','contact@example.test'])assert.equal(detectSections(value).length,0,value);
});
