# Example usage (this could be invoked when the Zoom audio is ready)
# transcribed_text = transcribe_audio_whisper("meeting_audio.mp3")
import whisper

# Load Whisper model
model = whisper.load_model("base")

def transcribe_audio_whisper(audio_path):
    """Convert audio to text using OpenAI Whisper"""
    result = model.transcribe(audio_path)
    return result["text"]