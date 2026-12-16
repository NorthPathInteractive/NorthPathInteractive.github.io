import { KokoroTTS } from "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js";
let model;
self.onmessage=async({data:{passage,voice,speed}})=>{
 try{
 if(!model){self.postMessage({status:"Downloading and initializing Kokoro (WASM)."});model=await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX",{dtype:"q8",device:"wasm"});}
 self.postMessage({status:"Generating narration on your device…"});
 const audio=await model.generate(passage,{voice,speed});
 const wav=audio.toWav();self.postMessage({wav});
 }catch(e){self.postMessage({error:"Kokoro: "+(e?.message||String(e))});}
};