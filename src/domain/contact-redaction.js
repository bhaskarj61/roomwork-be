// Conservative local contact removal; never infer a person's name from prose.
export function redactContacts(value='') {
 const original=String(value),lines=original.split(/\r?\n/);
 const text=lines.filter(line=>!/^\s*(?:e-?mail|phone|mobile|telephone|contact|address|linkedin|github profile|portfolio|personal website)\s*[:：]/i.test(line)).join('\n')
 .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'')
 .replace(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in|github\.com|gitlab\.com|about\.me|linktr\.ee)\/[\w./?=%+#~-]+/gi,'')
 .replace(/(?:mailto|tel):[^\s<>]+/gi,'')
 .replace(/(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-])\d{3}[\s.-]\d{4}\b/g,'')
 .replace(/\+\d[\d ()-]{8,17}\d/g,'')
 .replace(/^\s*\d{10}\s*$/gm,'')
 .replace(/[ \t]+$/gm,'').replace(/\n{3,}/g,'\n\n').trim();
 return {text,removed:text!==original.trim()};
}
