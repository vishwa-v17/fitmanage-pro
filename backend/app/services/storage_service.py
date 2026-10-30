import os
import uuid
import mimetypes
from typing import Optional
from fastapi import UploadFile, HTTPException, status
from backend.app.config import settings

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_FILE_SIZE = 5 * 1024 * 1024 # 5 MB

class StorageService:
    def __init__(self):
        self.use_s3 = bool(
            settings.PHOTO_STORAGE_BUCKET and 
            settings.PHOTO_STORAGE_ACCESS_KEY and 
            settings.PHOTO_STORAGE_SECRET_KEY
        )
        self.s3_client = None
        if self.use_s3:
            try:
                import boto3
                session = boto3.session.Session()
                client_kwargs = {
                    "aws_access_key_id": settings.PHOTO_STORAGE_ACCESS_KEY,
                    "aws_secret_access_key": settings.PHOTO_STORAGE_SECRET_KEY,
                    "region_name": settings.PHOTO_STORAGE_REGION,
                }
                if settings.PHOTO_STORAGE_ENDPOINT:
                    client_kwargs["endpoint_url"] = settings.PHOTO_STORAGE_ENDPOINT
                self.s3_client = session.client("s3", **client_kwargs)
            except Exception as e:
                print(f"Warning: Failed to initialize S3 client: {e}. Falling back to persistent local storage.")
                self.use_s3 = False

    async def upload_photo(self, file: UploadFile) -> str:
        """
        Validates and uploads a member profile photo.
        Returns the persistent URL / storage path.
        """
        # Validate MIME type
        content_type = file.content_type
        if not content_type or content_type not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid file type '{content_type}'. Only JPEG, PNG, and WebP images are allowed."
            )
            
        # Read content and validate size
        contents = await file.read()
        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File size exceeds the 5MB limit."
            )

        # Generate unique safe filename
        extension = mimetypes.guess_extension(content_type) or ".jpg"
        if extension == ".jpe":
            extension = ".jpg"
        unique_filename = f"member_{uuid.uuid4().hex}{extension}"

        # If S3 configured, upload to S3 object storage
        if self.use_s3 and self.s3_client:
            try:
                self.s3_client.put_object(
                    Bucket=settings.PHOTO_STORAGE_BUCKET,
                    Key=f"members/{unique_filename}",
                    Body=contents,
                    ContentType=content_type,
                )
                if settings.PHOTO_STORAGE_ENDPOINT:
                    return f"{settings.PHOTO_STORAGE_ENDPOINT.rstrip('/')}/{settings.PHOTO_STORAGE_BUCKET}/members/{unique_filename}"
                return f"https://{settings.PHOTO_STORAGE_BUCKET}.s3.{settings.PHOTO_STORAGE_REGION}.amazonaws.com/members/{unique_filename}"
            except Exception as e:
                print(f"S3 upload error: {e}. Falling back to local storage.")
                # Fallback to local storage below

        # Persistent local disk storage
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        file_path = os.path.join(settings.UPLOAD_DIR, unique_filename)
        with open(file_path, "wb") as f:
            f.write(contents)

        return f"/uploads/photos/{unique_filename}"

storage_service = StorageService()

