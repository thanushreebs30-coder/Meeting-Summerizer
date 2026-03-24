from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import List
import asyncio

router = APIRouter()
active_connections: List[WebSocket] = []

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_connections.append(websocket)
    try:
        while True:
            await asyncio.sleep(1)  # Keeps the connection alive
    except WebSocketDisconnect:
        active_connections.remove(websocket)

async def notify_frontend(summary, transcript=None, action_items=None):
    message = {
        "summary": summary,
        "transcript": transcript,
        "action_items": action_items,
    }
    for connection in active_connections:
        try:
            await connection.send_json(message)
        except Exception as e:from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import List
import asyncio

router = APIRouter()
active_connections: List[WebSocket] = []


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    WebSocket endpoint for real-time frontend updates.
    Keeps the connection alive and registers connected clients.
    """
    await websocket.accept()
    active_connections.append(websocket)
    print("✅ WebSocket client connected.")

    try:
        while True:
            # Keep-alive ping every few seconds (optional)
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


async def notify_frontend(summary=None, transcript=None, action_items=None):
    """
    Send real-time updates (summary, transcript, action items)
    to all connected frontend WebSocket clients.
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
            print(f"⚠️ Failed to send to client: {e}")
            disconnected_clients.append(connection)

    # Remove dead connections
    for client in disconnected_clients:
        if client in active_connections:
            active_connections.remove(client)

            print(f"Error sending to WebSocket client: {e}")