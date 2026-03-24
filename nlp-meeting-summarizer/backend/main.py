from fastapi import FastAPI, WebSocket, WebSocketDisconnect, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import os
import asyncio
from typing import List

# ✅ Import your NLP modules
from backend.speech_to_text import transcribe_audio
from backend.summarization import summarize_text
from backend.action_extraction import extract_action_items

app = FastAPI(title="NLP Meeting Summarizer")

# ✅ Enable CORS for your frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # You can restrict this later (e.g. ["http://localhost:5500"])
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ Track all active WebSocket connections
active_connections: List[WebSocket] = []

# -------------------------------
# ROOT ENDPOINT
# -------------------------------
@app.get("/main")
async def root():
    return {"message": "✅ NLP Meeting Summarizer API is running."}


# -------------------------------
# RUN LOCAL AUDIO (manual test)
# -------------------------------
@app.get("/run-local-audio")
async def run_local_audio():
    try:
        audio_path = "sample.wav"
        transcript = transcribe_audio(audio_path)
        summary = summarize_text(transcript)
        action_items = extract_action_items(transcript)

        return {
            "transcript": transcript,
            "summary": summary,
            "action_items": action_items
        }
    except Exception as e:
        return {"error": str(e)}


# -------------------------------
# UPLOAD AND PROCESS AUDIO FILE
# -------------------------------
@app.post("/process-audio/")
async def process_audio(file: UploadFile = File(...)):
    try:
        os.makedirs("temp", exist_ok=True)
        file_location = f"temp/{file.filename}"

        # Save uploaded file
        with open(file_location, "wb") as buffer:
            buffer.write(await file.read())

        print(f"[INFO] Audio file '{file.filename}' uploaded successfully.")

        # Step 1: Transcription
        transcript = transcribe_audio(file_location)
        print("[INFO] Audio transcription completed.")

        # Step 2: Summarization
        summary = summarize_text(transcript)
        print("[INFO] Text summarization completed.")

        # Step 3: Action Item Extraction
        action_items = extract_action_items(transcript)
        print("[INFO] Action item extraction completed.")

        # Step 4: Broadcast live results to all WebSocket clients
        await notify_frontend(summary, transcript, action_items)

        # Step 5: Return response to frontend
        return {
            "status": "success",
            "message": f"Audio '{file.filename}' processed successfully.",
            "transcript": transcript,
            "summary": summary,
            "action_items": action_items
        }

    except Exception as e:
        print(f"[ERROR] {str(e)}")
        return {"status": "error", "message": str(e)}


# -------------------------------
# WEBSOCKET ENDPOINT
# -------------------------------
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)
    print("✅ WebSocket client connected.")

    try:
        # Send initial acknowledgment
        await websocket.send_json({"message": "Connected to NLP Summarizer WebSocket."})

        # Keep-alive loop (every 10 seconds)
        while True:
            if websocket.client_state.name != "CONNECTED":
                print("⚠️ Client disconnected, stopping WebSocket loop.")
                break

            # Optional: keep connection alive
            await websocket.send_json({"ping": "alive"})
            await asyncio.sleep(10)

    except WebSocketDisconnect:
        print("⚠️ WebSocket client disconnected.")
        if websocket in active_connections:
            active_connections.remove(websocket)
    except Exception as e:
        print(f"❌ WebSocket error: {e}")
    finally:
        if websocket in active_connections:
            active_connections.remove(websocket)
        print("🔒 WebSocket connection closed gracefully.")


# -------------------------------
# BROADCAST FUNCTION
# -------------------------------
async def notify_frontend(summary=None, transcript=None, action_items=None):
    """
    Broadcast live NLP results (summary, transcript, action items)
    to all connected frontend clients.
    """
    message = {
        "summary": summary,
        "transcript": transcript,
        "action_items": action_items,
    }

    disconnected_clients = []

    for connection in active_connections:
        try:
            await connection.send_json(message)
        except Exception as e:
            print(f"⚠️ Failed to send message to WebSocket client: {e}")
            disconnected_clients.append(connection)

    # Remove disconnected clients
    for client in disconnected_clients:
        if client in active_connections:
            active_connections.remove(client)


# -------------------------------
# RUN SERVER
# -------------------------------
if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
