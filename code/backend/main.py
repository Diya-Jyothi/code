from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import joblib
import os
import logging
from pathlib import Path
from datetime import datetime

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(levelname)s | %(message)s',
    datefmt='%Y-%m-%d %H:%M:%S'
)
logger = logging.getLogger(__name__)

app = FastAPI(title="Comment Moderation API", version="1.0.0")

# CORS middleware for frontend communication
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load models
MODEL_DIR = Path(__file__).parent / "models"
model_en = None
model_hi = None

def load_models():
    global model_en, model_hi

    en_path = MODEL_DIR / "model_en.pkl"
    hi_path = MODEL_DIR / "model_hi.pkl"

    logger.info("Loading models...")

    if en_path.exists():
        model_en = joblib.load(en_path)
        logger.info(f"English model loaded successfully from {en_path}")
    else:
        logger.warning(f"English model not found at {en_path}")

    if hi_path.exists():
        model_hi = joblib.load(hi_path)
        logger.info(f"Hindi model loaded successfully from {hi_path}")
    else:
        logger.warning(f"Hindi model not found at {hi_path}")

# Load models on startup
@app.on_event("startup")
async def startup_event():
    load_models()

# Request/Response models
class CommentRequest(BaseModel):
    text: str
    language: str = "en"  # "en" for English, "hi" for Hindi

class ModerationResponse(BaseModel):
    text: str
    is_allowed: bool
    is_offensive: bool
    confidence: float
    message: str

class HealthResponse(BaseModel):
    status: str
    models_loaded: dict

@app.get("/", response_model=dict)
async def root():
    return {"message": "Comment Moderation API", "docs": "/docs"}

@app.get("/health", response_model=HealthResponse)
async def health_check():
    return HealthResponse(
        status="healthy",
        models_loaded={
            "english": model_en is not None,
            "hindi": model_hi is not None
        }
    )

@app.post("/moderate", response_model=ModerationResponse)
async def moderate_comment(request: CommentRequest):
    text = request.text.strip()
    language = request.language.lower()

    # Log incoming request
    logger.info("=" * 60)
    logger.info("INCOMING REQUEST")
    logger.info(f"Language: {language.upper()}")
    logger.info(f"Text: \"{text}\"")
    logger.info("-" * 60)

    if not text:
        logger.warning("Empty text received - rejecting request")
        raise HTTPException(status_code=400, detail="Comment text cannot be empty")

    # Select appropriate model
    if language == "hi":
        model = model_hi
        model_name = "Hindi"
    else:
        model = model_en
        model_name = "English"

    if model is None:
        logger.error(f"{model_name} model not loaded!")
        raise HTTPException(
            status_code=503,
            detail=f"{model_name} model not loaded. Please ensure model file exists."
        )

    try:
        # Get prediction (0 = neutral/safe, 1 = offensive/hate)
        prediction = model.predict([text])[0]

        # Get prediction probability if available
        confidence = 0.0
        if hasattr(model, 'predict_proba'):
            proba = model.predict_proba([text])[0]
            confidence = float(max(proba))

        is_offensive = bool(prediction == 1)
        is_allowed = not is_offensive

        if is_offensive:
            message = "This comment contains offensive or hateful content and cannot be posted."
        else:
            message = "Comment is appropriate and can be posted."

        # Log model response
        logger.info("MODEL RESPONSE")
        logger.info(f"Prediction: {prediction} ({'OFFENSIVE' if is_offensive else 'SAFE'})")
        logger.info(f"Confidence: {confidence:.2%}")
        logger.info(f"Allowed: {is_allowed}")
        logger.info(f"Message: {message}")
        logger.info("=" * 60)

        return ModerationResponse(
            text=text,
            is_allowed=is_allowed,
            is_offensive=is_offensive,
            confidence=confidence,
            message=message
        )

    except Exception as e:
        logger.error(f"Error during moderation: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error during moderation: {str(e)}")

@app.post("/batch-moderate")
async def batch_moderate(comments: list[CommentRequest]):
    """Moderate multiple comments at once"""
    results = []
    for comment in comments:
        try:
            result = await moderate_comment(comment)
            results.append(result)
        except HTTPException as e:
            results.append({
                "text": comment.text,
                "is_allowed": False,
                "is_offensive": False,
                "confidence": 0.0,
                "message": f"Error: {e.detail}"
            })
    return results

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
