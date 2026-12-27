import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {QuestionDeliveries} from '../../interview-coach-web/src/interview/question-deliveries.js';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../../interview-coach-web/src/interview/controller.js', import.meta.url), 'utf8');
function setup() {
  const sent = []; const track = { enabled: true }; const elements = {};
  let finished = 0;
  const c = vm.createContext({ questionDeliveries:new QuestionDeliveries(), closingInterview:false, endingPractice:false, closingResponseId:null, clock:null, candidateTurnTimer:null, queuedCandidateTurn:{text:'answer'}, microphoneStream:{getAudioTracks:()=>[track]}, interviewerResponseActive:false, interviewerResponsePending:false, nextInterviewerTurnCountsAsQuestion:true, interviewerVoiceStyle:'Natural', closingFallbackTimer:null, realtimeChannel:{readyState:'open',send:s=>sent.push(JSON.parse(s))}, clearInterval(){}, clearTimeout(){}, setTimeout(){return 1;}, $:id=>elements[id]??={}, setConnectionState(){}, finishPractice(){finished++;c.endingPractice=true;}, candidateSpeaking:false });
  vm.runInContext(source.slice(source.indexOf('function beginGracefulClose('),source.indexOf('function completeCandidateTurnAfterPause(')),c);
  vm.runInContext(source.slice(source.indexOf('function handleRealtimeEvent('),source.indexOf('function showReconnect(')),c);
  return {c,sent,track,finished:()=>finished};
}
test('closing is requested once and stops microphone input',()=>{const {c,sent,track}=setup();c.beginGracefulClose();c.beginGracefulClose();assert.equal(sent.length,1);assert.equal(sent[0].type,'response.create');assert.equal(track.enabled,false);assert.equal(c.queuedCandidateTurn,null);});
test('only closing response playback completion opens report',()=>{const {c,finished}=setup();c.beginGracefulClose();c.closingResponseId='closing';c.handleRealtimeEvent({type:'output_audio_buffer.stopped',response_id:'previous'});assert.equal(finished(),0);c.handleRealtimeEvent({type:'output_audio_buffer.stopped',response_id:'closing'});assert.equal(finished(),1);});
test('candidate speech during closing cannot request another goodbye',()=>{const {c,sent}=setup();c.beginGracefulClose();c.handleRealtimeEvent({type:'conversation.item.input_audio_transcription.completed',transcript:'But my time is not over'});assert.equal(sent.length,1);});
