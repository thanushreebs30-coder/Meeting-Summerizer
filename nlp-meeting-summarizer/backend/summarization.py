from backend.models.t5_model import summarize
from backend.websocket_server import notify_frontend
from backend.action_extraction import extract_action_items
import asyncio

def summarize_text(text):
    """Summarize transcriptions"""
    return summarize(text)

# Optional: real-time summarization and frontend notification
async def summarize_text_and_notify(text):
    summary = summarize(text)
    actions = extract_action_items(summary)

    # Send the summary to all connected WebSocket clients
    await notify_frontend({
        "summary": summary,
        "actions": actions
    })


    return summary

# Optional: For testing/demo, simulate multiple updates
async def summarize_stream_demo():
    texts = [
        "The meeting started with introductions.",
        "We discussed the quarterly roadmap.",
        "Action items were assigned to the team."
    ]
    for chunk in texts:
        summary = summarize(chunk)
        await notify_frontend(summary)
        await asyncio.sleep(5)  # Simulate time delay between updates