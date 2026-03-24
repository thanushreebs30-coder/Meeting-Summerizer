import spacy
import re

nlp = spacy.load("en_core_web_sm")

ACTION_VERBS = [
    "review", "discuss", "finalize", "follow", "implement", "complete",
    "submit", "schedule", "email", "call", "organize", "assign", "send",
    "notify", "check", "analyze", "arrange"
]

def extract_action_items(text: str):
    doc = nlp(text)
    action_items = []

    for sent in doc.sents:
        sent_doc = nlp(sent.text.strip())

        for token in sent_doc:
            # If this is a verb and one of our action verbs
            if token.pos_ == "VERB" and token.lemma_ in ACTION_VERBS:
                # Extract subject (person responsible)
                subject = None
                for child in token.children:
                    if child.dep_ in ["nsubj", "nsubjpass"]:
                        subject = child.text
                        # If it's a named entity, even better
                        for ent in sent_doc.ents:
                            if ent.text == child.text and ent.label_ == "PERSON":
                                subject = ent.text
                                break

                # Fallback if no subject found
                if not subject:
                    for ent in sent_doc.ents:
                        if ent.label_ == "PERSON":
                            subject = ent.text
                            break

                # Get full task phrase
                task_span = sent_doc[token.left_edge.i : token.right_edge.i+1].text

                action_items.append({
                    "task": task_span,
                    "person": subject if subject else "Unassigned"
                })
    print("Action Items Output:", action_items)
    return action_items
    
