from faster_whisper import WhisperModel
from pydub import AudioSegment
import os
import time
# Load model once (adjust model size: "base", "small", "medium", etc.)
model = WhisperModel("base", compute_type="float32", cpu_threads=1)


def preprocess_audio(input_path="sample.wav", output_path="sample_16k.wav"):
    from pydub.exceptions import CouldntDecodeError
    try:
        audio = AudioSegment.from_file(input_path)
    except CouldntDecodeError:
        raise ValueError(f"❌ Cannot decode {input_path}. Ensure it's a valid audio file.")
    audio = audio.set_channels(1)
    audio = audio.set_frame_rate(16000)
    audio.export(output_path, format="wav")
    print(f"✅ Audio processed and saved to {output_path}")
    return output_path

def transcribe_audio(filepath: str = "sample.wav"):
    processed_path = preprocess_audio(filepath)

    print("🎙️ Starting transcription...")
    start = time.time()
    segments, _ = model.transcribe(processed_path)
    print(f"⏱️ Transcription took {time.time() - start:.2f} seconds")

    transcript = " ".join([segment.text for segment in segments])
    print("✅ Transcription complete.")
    return transcript