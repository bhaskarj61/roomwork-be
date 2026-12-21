// No candidate/domain keywords: only compare an audio item with its original playback.
export const normalSpeech=text=>String(text??'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function playbackEcho(text,question){const a=normalSpeech(text),b=normalSpeech(question);return Boolean(a&&b&&(a===b||(a.split(' ').length>=3&&b.includes(a))));}
