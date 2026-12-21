// Test boundary only. This mirrors the existing ordinary report contract instead
// of returning the former session-summary schema or an invalid empty assessment.
export function ordinaryReportDouble(sources){
 if(!Array.isArray(sources)||!sources.length)throw Error('The ordinary provider double requires eligible sources.');
 return {summary:'Synthetic source-bound review.',headline:{first:'Answer review',second:'A point to retain'},primaryTurnId:sources[0].turnId,suggestions:[{turnId:sources[0].turnId,title:'Describe the observed check',action:'Keep distinguishing the check from its observed result.'}],skills:[],answers:sources.map(s=>({turnId:s.turnId,status:'Supported',heading:'Verification boundary',skill:'Verification boundary',observation:s.text,highlight:'',keep:'Keep distinguishing the check from its observed result.',whatWorked:s.text.length<=240?s.text:'',improvement:'',why:'A named check makes the verification boundary explicit.',stronger:'',exercise:''}))};
}
