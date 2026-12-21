// Reviewer examples only. Never imported by runtime and never sent as expected
// answers or example conversations in a model request. Scripted boundary replies
// exercise integration; they do not establish live model intelligence.
const entry=(id,role,level,project,a,b,qa,qb,distinction)=>({id,role,level,project,a,b,qa,qb,distinction});
export const swaps=[
entry('S1','frontend-engineer','senior','Live trading grid shows market prices.', 'I reorder rows on every price update.','I freeze sorting while a row has keyboard focus.','Suppose price updates move a row. How would you preserve the selected instrument?','What tells keyboard users that the frozen sorting order no longer reflects current prices?','Moving instrument selection versus signalling a deliberately stale order.'),
entry('S2','frontend-engineer','mid','Theatre seat map shows availability.','I implemented selection when a seat changes availability.','I only tested keyboard navigation. Another team implemented selection.','Suppose a selected seat becomes unavailable. What should the customer see?','Where did you expect keyboard focus to move when the selected seat became unavailable?','Selection behavior versus reproducible keyboard focus testing.'),
entry('S3','backend-engineer','senior','Payroll export reads employee records in pages.','Each page reads current employee records.','Every page reads the same database snapshot.','Suppose employee records change during export. What would a later page contain?','What trade-off would you check before keeping that database snapshot open for a long export?','Changes during export versus snapshot lifetime/cost.'),
entry('S4','backend-engineer','mid','Telemetry import processes a file of readings.','We reject a whole file on the first invalid row.','We accept valid rows and send the rest to a review queue.','What cost does rejecting the whole file impose when one invalid row is corrected?','How would you reconcile reviewed rows with the valid rows already accepted?','Full retry cost versus accepted/reviewed reconciliation.'),
entry('S5','fullstack-engineer','senior','Field inspection app saves forms offline and synchronises them.','The last device to reconnect overwrites the form.','The API rejects stale revisions and returns both copies.','Suppose a device overwrites another form. How would the inspector discover lost edits?','How would the screen preserve both copies when the API rejects a stale revision?','Lost edits versus conflict UI retaining both copies.'),
entry('S6','fullstack-engineer','early','Student timetable shows changed classes.','I showed the changed class before the server replied.','I waited for confirmation before changing the timetable.','Suppose the server rejects the changed class. What does the student see?','What does the student see while the timetable waits for confirmation?','Rejection after optimistic display versus pending confirmation.'),
];
export const threads=[
{id:'FE',role:'frontend-engineer',project:'A local library app shows shelf maps on older devices.',turns:[
 ['I implemented image caching on slow devices.','What did image caching change for someone using a slow device?'],
 ['I should clarify. Another team designed the cache. I only built the error mapping.','Which error information did your mapping expose to the image display?'],
 ['The mapping exposes memory pressure separately from a missing image.','How did you verify that memory pressure stayed distinguishable from a missing image on a slow device?'],
 ['I reproduced memory pressure with a constrained emulator and checked the exposed error.','What observable result proved the memory pressure mapping worked on that device?']]},
{id:'BE',role:'backend-engineer',project:'Warehouse dispatch service uses a Luma pass.',turns:[
 ['Our warehouse uses a Luma pass before dispatch.','What does the Luma pass mean in this warehouse?'],
 ['Luma is a manual scan. I built a test harness, not the dispatch feature.','How did your test harness reproduce the manual scan?'],
 ['I also owned error mapping for duplicate manual scans.','What did your error mapping return for a duplicate manual scan?'],
 ['It returned the original dispatch reference; I tested two scans of the same package.','Suppose two scans arrive. How would you check whether another dispatch was triggered?']]},
{id:'FS',role:'fullstack-engineer',project:'Inspection app synchronises underground survey forms.',turns:[
 ['Inspectors had no signal underground. I implemented local form writes.','How did you know the local form write had completed without a signal?'],
 ['I returned a write result to the UI team. A separate worker uploaded the form later.','Suppose the worker fails overnight. What information does the write result still establish?'],
 ['I should clarify. I did not own uploads or the badge. I only exposed local storage errors.','Which local storage errors did your result distinguish?'],
 ['It distinguished storage exhaustion from invalid forms. I tested both failures before reconnecting.','What result distinguished storage exhaustion from an invalid form during that test?']]}
];
export const proposal=(question,id,target='consequence',sourceIds=[id])=>({move:'probe',question,sourceIds,target,subject:'candidate engineering work',constraint:question.replace(/\?/g,'').slice(0,90),hypothetical:/\bsuppose|what if/i.test(question),supersedes:[]});

export const weakOriginals=[{latest:'The mapping exposes memory pressure separately from a missing image.',previous:'Which error information did your mapping expose to the image display?',question:'Suppose memory pressure occurs on the slow device. What should the image display receive?'},{latest:'It returned the original dispatch reference; I tested two scans of the same package.',previous:'What did your error mapping return for a duplicate manual scan?',question:'What result established that two manual scans kept the original dispatch reference?'}];
