from fastapi import APIRouter, Request
from backend.speech_to_text import transcribe_audio
from backend.summarization import summarize_text
from backend.websocket_server import notify_frontend
import requests

import tempfile

router = APIRouter()

@router.post("/zoom/webhook")
async def zoom_webhook(request: Request):
    """Handles Zoom webhook containing audio download link"""
    data = await request.json()
    print("Zoom webhook data:", data)

    # Assuming Zoom sends audio download URL
    audio_url = data.get("audio_url") or data.get("payload", {}).get("download_url")

    if audio_url:
        # Download audio file from Zoom
        response = requests.get(audio_url)
        if response.status_code == 200:
            # Save to temp file
            with tempfile.NamedTemporaryFile(delete=False, suffix=".m4a") as tmp_file:
                tmp_file.write(response.content)
                audio_path = tmp_file.name

            # Transcribe audio using Whisper
            transcription = transcribe_audio(audio_path)
            print("Transcription:", transcription)

            # Summarize
            summary = summarize_text(transcription)
            print("Summary:", summary)

            # Notify frontend via WebSocket
            await notify_frontend(summary)

            return {"message": "Processed audio and sent summary"}
        
    data = await request.json()
    print("Zoom Webhook Received:", data)

    # ✅ Handle real-time transcript update
    transcript_text = data.get("payload", {}).get("content")

    if transcript_text:
        # 🔁 Process transcript in real time
        summary = summarize_text(transcript_text)
        action_items = extract_action_items(transcript_text)

        # 🔔 Notify frontend (optional)
        await notify_frontend({
            "summary": summary,
            "actions": action_items
        })

        return {"message": "Live transcript processed."}
    return {"message": "No valid audio URL received"}