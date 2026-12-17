from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):
    id: str
    original_filename: str
    category: str
    mime_type: str
    file_size: int
    processing_status: str
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DocumentDeleteResponse(BaseModel):
    message: str
    document_id: str