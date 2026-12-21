import {stagingPreflight} from '../src/staging/preflight.js';
const result=stagingPreflight(process.env);console.log(JSON.stringify(result,null,2));if(!result.configurationReady)process.exitCode=1;
