// Shared acquisition vocabulary. Kept byte-identical in web/API by regression test.
export const adCampaigns=['ik_search_01','ik_frontend_01','ik_react_01','ik_backend_01','ik_fullstack_01'];
export const acquisitionChannels=['google_ads','organic_search','linkedin','whatsapp','instagram','youtube','reddit','referral','direct','unknown'];
export const channelLabel=channel=>channel==='google_ads'?'Google Ads':channel.replaceAll('_',' ');
export function validSource(channel,campaign,medium){
 if(channel==='google_ads')return medium==='cpc'&&(campaign==='none'||adCampaigns.includes(campaign));
 if(adCampaigns.includes(campaign)||medium==='cpc')return false;
 return ['none','launch','practice_card'].includes(campaign)&&['none','organic_social','share'].includes(medium);
}
