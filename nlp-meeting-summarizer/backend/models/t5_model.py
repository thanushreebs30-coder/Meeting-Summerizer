from transformers import pipeline

summarizer = pipeline("summarization", model="t5-small", framework="pt")

def summarize(text):
    """Summarize meeting text"""
    summary = summarizer(text, max_length=150, min_length=5, do_sample=False)
    return summary[0]["summary_text"]