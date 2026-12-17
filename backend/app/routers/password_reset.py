import hashlib,hmac,secrets,smtplib
from datetime import datetime,timedelta,timezone
from email.message import EmailMessage
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,EmailStr,Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import hash_password
from app.db.session import get_db
from app.models.user import User
from app.models.password_reset_otp import PasswordResetOTP
router=APIRouter(prefix="/auth/password-reset",tags=["Password Reset OTP"])
class RequestOTP(BaseModel): email:EmailStr
class ConfirmReset(BaseModel): email:EmailStr; otp:str=Field(pattern=r"^[0-9]{6}$"); new_password:str=Field(min_length=8,max_length=128)
def digest(code): return hmac.new(settings.JWT_SECRET_KEY.encode(),code.encode(),hashlib.sha256).hexdigest()
def send_email(to,code):
    host=settings.SMTP_HOST; username=settings.SMTP_USERNAME; password=settings.SMTP_PASSWORD; sender=settings.SMTP_FROM or username
    if not all([host,username,password,sender]): raise HTTPException(503,"Email OTP is not configured. Add SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD and SMTP_FROM to backend/.env.")
    msg=EmailMessage(); msg["Subject"]="CareConnect password reset code"; msg["From"]=sender; msg["To"]=to; msg.set_content(f"Your CareConnect password reset code is {code}. It expires in 10 minutes. Do not share this code.")
    try:
        with smtplib.SMTP(host,settings.SMTP_PORT,timeout=15) as server: server.starttls(); server.login(username,password); server.send_message(msg)
    except Exception as exc: raise HTTPException(503,"Could not send reset email. Check SMTP configuration.") from exc
@router.post("/request")
def request(data:RequestOTP,db:Session=Depends(get_db)):
    if not all([settings.SMTP_HOST, settings.SMTP_USERNAME, settings.SMTP_PASSWORD, settings.SMTP_FROM or settings.SMTP_USERNAME]):
        raise HTTPException(503,"Email OTP is not configured. Add SMTP settings to backend/.env.")
    user=db.scalar(select(User).where(User.email==str(data.email).lower()))
    if not user: return {"message":"If the account exists, a reset code will be sent to its registered email."}
    now=datetime.now(timezone.utc); last=db.scalar(select(PasswordResetOTP).where(PasswordResetOTP.user_id==user.id,PasswordResetOTP.used_at.is_(None)).order_by(PasswordResetOTP.created_at.desc()))
    if last and (now-last.created_at).total_seconds()<60: raise HTTPException(429,"Please wait one minute before requesting another code.")
    code=f"{secrets.randbelow(1000000):06d}"; row=PasswordResetOTP(user_id=user.id,code_hash=digest(code),expires_at=now+timedelta(minutes=10)); db.add(row); db.commit()
    try: send_email(user.email,code)
    except Exception: db.delete(row); db.commit(); raise
    return {"message":"A password reset code has been sent to the registered email. It expires in 10 minutes."}
@router.post("/confirm")
def confirm(data:ConfirmReset,db:Session=Depends(get_db)):
    user=db.scalar(select(User).where(User.email==str(data.email).lower()))
    if not user: raise HTTPException(400,"Invalid or expired reset code.")
    row=db.scalar(select(PasswordResetOTP).where(PasswordResetOTP.user_id==user.id,PasswordResetOTP.used_at.is_(None)).order_by(PasswordResetOTP.created_at.desc()))
    now=datetime.now(timezone.utc)
    if not row or row.expires_at<now or row.attempts>=5: raise HTTPException(400,"Invalid or expired reset code.")
    if not hmac.compare_digest(row.code_hash,digest(data.otp)): row.attempts+=1; db.commit(); raise HTTPException(400,"Invalid or expired reset code.")
    row.used_at=now; user.hashed_password=hash_password(data.new_password); db.commit(); return {"message":"Password updated successfully. Sign in using your new password."}
