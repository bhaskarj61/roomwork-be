import {questionAssociations} from './question-association.js';
export function answerVersion(f){let h=2166136261;for(const c of JSON.stringify([f.excerpt,f.question,f.correction,f.improvedAnswer])){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return(h>>>0).toString(36);}
export function bookmarkSource(account,ref){const record=account?.reports.find(r=>r.id===ref.reportId),f=record?.report.answerFeedback?.find(f=>f.turnId===ref.turnId);if(!f?.excerpt||!f.question||answerVersion(f)!==ref.version||!questionAssociations([{speaker:'Alex',text:f.question},{id:'answer',speaker:'You',text:f.excerpt}]).has('answer'))return null;return f;}
export function validBookmarks(account){account.bookmarks=(account.bookmarks??[]).filter(ref=>bookmarkSource(account,ref));return account.bookmarks;}
