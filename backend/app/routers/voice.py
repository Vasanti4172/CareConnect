from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel, Field
from app.core.dependencies import get_current_patient
from app.models.user import User
from app.services.indian_language_provider import speech_to_text, text_to_speech

router=APIRouter(prefix="/voice",tags=["Multilingual Voice"])

class TTSRequest(BaseModel):
    text: str=Field(min_length=1,max_length=2500)
    language: str=Field(pattern="^(en|te|hi|ta|ml)$")

@router.post("/stt")
async def stt(language: str=Form("en"),file: UploadFile=File(...),current_user: User=Depends(get_current_patient)):
    audio=await file.read(12*1024*1024+1)
    await file.close()
    if not audio or len(audio)>12*1024*1024: raise HTTPException(413,"Audio must be between 1 byte and 12 MB.")
    try: return {"transcript":speech_to_text(audio,file.filename or "recording.webm",file.content_type or "audio/webm",language),"language":language,"provider":"sarvam"}
    except (RuntimeError,ValueError) as exc: raise HTTPException(503,str(exc)) from exc

@router.post("/tts")
def tts(data:TTSRequest,current_user:User=Depends(get_current_patient)):
    try: return Response(content=text_to_speech(data.text,data.language),media_type="audio/mpeg",headers={"Cache-Control":"no-store"})
    except (RuntimeError,ValueError) as exc: raise HTTPException(503,str(exc)) from exc
