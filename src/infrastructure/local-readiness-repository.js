import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { ReadinessRepository } from '../application/readiness-repository.js';
export class LocalReadinessRepository extends ReadinessRepository {
  #queue=Promise.resolve();
  constructor(file){super();this.file=resolve(file);}
  async update(fn){
    const next=this.#queue.then(async()=>{
      let data; try{data=JSON.parse(await readFile(this.file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;data={schemaVersion:1,accounts:{},feedback:[]};}
      const result=await fn(data);
      await mkdir(dirname(this.file),{recursive:true,mode:0o700}); const temp=`${this.file}.${randomUUID()}.tmp`;
      await writeFile(temp,JSON.stringify(data),{mode:0o600}); await rename(temp,this.file); return result;
    });this.#queue=next.catch(()=>{});return next;
  }
}
