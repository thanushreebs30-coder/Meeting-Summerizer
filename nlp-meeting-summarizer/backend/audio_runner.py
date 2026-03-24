from backend.speech_to_text import transcribe_audio
from backend.summarization import summarize_text
from backend.action_extraction import extract_action_items
from backend.websocket_server import notify_frontend

async def run_local_audio():
    audio_path = "sample.wav"  # Must exist in project root

    # Transcribe
    transcript = transcribe_audio(audio_path)

    # Summarize
    summary = summarize_text(transcript)

    # Extract Action Items
    action_items = extract_action_items(transcript)

    # Send summary to WebSocket-connected frontend
    await notify_frontend(summary)

    return {
        "transcript": transcript,
        "summary": summary,
        "action_items": action_items
    }