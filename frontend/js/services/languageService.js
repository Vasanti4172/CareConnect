import { API_BASE_URL, getToken } from "../config/api.js";

const LOCALES={en:"en-IN",te:"te-IN",hi:"hi-IN",ta:"ta-IN",ml:"ml-IN"};
let recorder=null, stream=null, activeAudio=null; let activeAudioResolve = null;
let recordingTimer = null;
export function getSpeechSupport(){
 return {textToSpeech:true,speechToText:Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)};
}
export function stopSpeaking() {
    if (activeAudio) {
        activeAudio.pause();
        activeAudio.currentTime = 0;
    }

    // Resolve the pending playback promise and release the audio URL.
    if (activeAudioResolve) {
        activeAudioResolve();
    }

    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
}

export function stopListening() {
    if (recordingTimer) {
        clearTimeout(recordingTimer);
        recordingTimer = null;
    }

    if (recorder && recorder.state !== "inactive") {
        recorder.stop();
    }
}
async function sarvamSpeak(text, language) {
    const response = await fetch(`${API_BASE_URL}/voice/tts`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({
            text: String(text).slice(0, 300),
            language
        })
    });

    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || "Sarvam voice is unavailable.");
    }

    const url = URL.createObjectURL(await response.blob());
    const audio = new Audio(url);

    activeAudio = audio;

    await new Promise((resolve, reject) => {
        let settled = false;

        const finish = (error = null) => {
            if (settled) return;
            settled = true;

            audio.onended = null;
            audio.onerror = null;

            if (activeAudio === audio) {
                activeAudio = null;
                activeAudioResolve = null;
            }

            URL.revokeObjectURL(url);

            if (error) reject(error);
            else resolve();
        };

        activeAudioResolve = () => finish();

        audio.onended = () => finish();
        audio.onerror = () => finish(
            new Error("Unable to play generated speech.")
        );

        audio.play().catch(error => finish(error));
    });
}
export async function speakText(text,language="en"){
 if(!text?.trim()) throw new Error("There is no text available to read.");
 stopSpeaking();
 try{return await sarvamSpeak(text,language);}
 catch(providerError){
  if(!("speechSynthesis" in window)) throw providerError;
  const voices=window.speechSynthesis.getVoices();
  const voice=voices.find(v=>v.lang.toLowerCase().startsWith(language));
  if(!voice) throw new Error(`${providerError.message} No compatible device voice is available; text remains available.`);
  const utterance=new SpeechSynthesisUtterance(text);utterance.lang=LOCALES[language]||"en-IN";utterance.voice=voice;utterance.rate=.9;
  await new Promise((resolve,reject)=>{utterance.onend=resolve;utterance.onerror=()=>reject(providerError);window.speechSynthesis.speak(utterance);});
 }
}
async function sarvamListen(blob,language){
 const form=new FormData();
 form.append("language",language);
 const uploadBlob = new Blob([blob], { type: "audio/webm" });
form.append("file", uploadBlob, "careconnect-recording.webm");
 const response=await fetch(`${API_BASE_URL}/voice/stt`,{method:"POST",headers:{Authorization:`Bearer ${getToken()}`},body:form});
 const data=await response.json().catch(()=>({}));
 if(!response.ok) throw new Error(data.detail||"Sarvam speech recognition is unavailable.");
 return String(data.transcript||"").trim();
}
function browserListen(language){
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Recognition) return Promise.reject(new Error("Speech recognition is unavailable. Please type your question."));
 return new Promise((resolve,reject)=>{
  const recognition=new Recognition();let transcript="";
  recognition.lang=LOCALES[language]||"en-IN";recognition.continuous=true;recognition.interimResults=true;
  recognition.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)transcript+=e.results[i][0].transcript+" ";};
  recognition.onerror=()=>{recorder=null;reject(new Error("Browser speech recognition failed. Please type your question."));};
  recognition.onend=()=>{recorder=null;transcript.trim()?resolve(transcript.trim()):reject(new Error("No speech was recognized."));};
  recorder=recognition;recognition.start();
 });
}
export async function listenVoice(language="en"){
 if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return browserListen(language);
 if(recorder) throw new Error("Speech recording is already active.");
 try{
  stream=await navigator.mediaDevices.getUserMedia({audio:true});
  const mime=MediaRecorder.isTypeSupported("audio/webm;codecs=opus")?"audio/webm;codecs=opus":"audio/webm";
  recorder=new MediaRecorder(stream,{mimeType:mime});const active=recorder;const parts=[];
  const result=new Promise((resolve,reject)=>{
   active.ondataavailable=e=>{if(e.data?.size)parts.push(e.data);};
   active.onerror=()=>reject(new Error("Microphone recording failed."));
   active.onstop=async()=>{
    if (recordingTimer) {
    clearTimeout(recordingTimer);
    recordingTimer = null;
}
    try{
     const blob=new Blob(parts,{type:active.mimeType||"audio/webm"});
     if(!blob.size) throw new Error("No audio was recorded.");
     try{resolve(await sarvamListen(blob,language));}
     catch(error){if(["en","hi"].includes(language)){try{resolve(await browserListen(language));}catch{reject(error);}}else reject(error);}
    }catch(error){reject(error);}
    finally{stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null;}
   };
  });
  recorder.start();
  recordingTimer = setTimeout(() => {
    if (recorder === active && active.state === "recording") {
        active.stop();
    }
}, 10000);
  return await result;
 }catch(error){stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null;throw error;}
}
