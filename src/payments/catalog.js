import {PLAN_CATALOG} from '../domain/plans.js';
// The historical catalogue remains intact for existing ledger/entitlement IDs.
export const launchPlans=()=>PLAN_CATALOG.filter(p=>['free_trial','starter'].includes(p.id));
export const starterOffer=()=>launchPlans().filter(p=>p.id==='starter').map(({id,name,pricePaise,interviewCredits,maxDurationSeconds})=>({id,name,pricePaise,interviewCredits,maxDurationSeconds}));
