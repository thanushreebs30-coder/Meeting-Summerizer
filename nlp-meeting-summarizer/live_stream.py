
import sounddevice as sd
import soundfile as sf
import queue
import tempfile
import asyncio
import numpy as np

from backend.speech_to_text import transcribe_audio
from backend.summarization import summarize_text
from backend.action_extraction import extract_action_items
from backend.websocket_server import notify_frontend

q = queue.Queue()

def audio_callback(indata, frames, time, status):
    if status:
        print(status)
    q.put(indata.copy())

async def stream_and_process():
    samplerate = 16000
    duration = 5  # seconds

    with sd.InputStream(samplerate=samplerate, channels=1, dtype='float32', callback=audio_callback):
        print("🎤 Listening... Press Ctrl+C to stop.")
        while True:
            frames = []

            for _ in range(int(samplerate / 1024 * duration)):
                data = q.get()
                frames.append(data)

            audio_chunk = np.concatenate(frames, axis=0)

            with tempfile.NamedTemporaryFile(delete=False, suffix=".wav") as f:
                sf.write(f.name, audio_chunk, samplerate)

                # Transcribe and summarize
                transcript = transcribe_audio(f.name)
                summary = summarize_text(transcript)
                action_items = extract_action_items(transcript)

                # Notify frontend
                await notify_frontend({
                    "summary": summary,
                    "actions": action_items
                })

            await asyncio.sleep(0.5)

if __name__ == "__main__":
    try:
        asyncio.run(stream_and_process())
    except KeyboardInterrupt:
        print("🛑 Stopped by user.")
