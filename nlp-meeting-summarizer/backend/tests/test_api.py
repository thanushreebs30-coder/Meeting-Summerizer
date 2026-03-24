import requests

def test_zoom_webhook():
    response = requests.post("http://localhost:8000/zoom/webhook", json={"transcript": "Test meeting"})
    assert response.status_code == 200
