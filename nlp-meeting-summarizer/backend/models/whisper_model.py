from faster_whisper import WhisperModel

# Load the model (choose "tiny", "base", etc. for speed/accuracy tradeoff)
model = WhisperModel("base", device="cpu", compute_type="int8")

def whisper_transcribe(file_path):
    """
    Transcribe an audio file using Faster-Whisper.

    Parameters:
    - file_path (str): Path to the audio file

    Returns:
    - str: Transcribed text
    """
    segments, _ = model.transcribe(file_path)
    transcription = " ".join([segment.text for segment in segments])
    return transcription