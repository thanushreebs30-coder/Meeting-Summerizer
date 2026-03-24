document.addEventListener("DOMContentLoaded", () => {
  const transcriptEl = document.getElementById("transcript");
  const summaryEl = document.getElementById("summary");
  const actionItemsContainer = document.getElementById("actionItems");
  const audioInput = document.getElementById("audioInput");
  const submitBtn = document.getElementById("submitBtn");

  if (!transcriptEl || !summaryEl || !actionItemsContainer || !submitBtn || !audioInput) {
    console.error("❌ One or more elements not found in the DOM.");
    return;
  }

  let lastTranscript = transcriptEl.innerText || "";
  let lastSummary = summaryEl.innerText || "";
  let lastActionItems = []; // array of {person,task}

  const hasText = (v) => (typeof v === "string" && v.trim().length > 0);

  // 🔹 Setup WebSocket for live updates (defensive)
  const socket = new WebSocket("ws://127.0.0.1:8000/ws");

  socket.onopen = () => console.log("✅ WebSocket connected to backend.");
  socket.onerror = (error) => console.error("❌ WebSocket error:", error);
  socket.onclose = (ev) => console.warn("⚠️ WebSocket connection closed.", ev);

  socket.onmessage = (event) => {
    // Log raw event data for debugging
    console.debug("WS raw message:", event.data);

    // Try parse JSON, but accept plain text fallback
    let payload;
    try {
      payload = JSON.parse(event.data);
    } catch (err) {
      // If backend occasionally sends plain text, treat as transcript text
      payload = { transcript: String(event.data) };
    }

    // Ignore heartbeat/empty messages
    const isEmptyPayload = (p) => {
      if (p === null || p === undefined) return true;
      // if object has no keys or all values empty
      if (typeof p === "object") {
        const keys = Object.keys(p);
        if (keys.length === 0) return true;
        // check if all keys are empty/heartbeat
        return keys.every(k => {
          const v = p[k];
          if (v === null || v === undefined) return true;
          if (typeof v === "string") return v.trim() === "";
          if (Array.isArray(v)) return v.length === 0;
          if (typeof v === "object") return Object.keys(v).length === 0;
          return false;
        });
      }
      // other types (string) — check emptiness
      if (typeof p === "string") return p.trim() === "";
      return false;
    };

    if (isEmptyPayload(payload)) {
      console.debug("WS: ignoring empty/heartbeat payload.");
      return;
    }

    console.log("📨 Live update from backend:", payload);
    updateDisplayPartial(payload);
  };

  // 🔹 Submit audio via REST endpoint
  submitBtn.addEventListener("click", async () => {
    if (!audioInput.files.length) {
      alert("Please select an audio file first.");
      return;
    }

    const file = audioInput.files[0];
    const formData = new FormData();
    formData.append("file", file);

    // Reset display for new upload (intentional reset when user explicitly starts new job)
    transcriptEl.innerText = "⏳ Processing audio...";
    summaryEl.innerText = "⏳ Generating summary...";
    actionItemsContainer.innerHTML = `<p class="text-muted">Detecting action items...</p>`;

    // reset last-known values
    lastTranscript = "";
    lastSummary = "";
    lastActionItems = [];

    submitBtn.disabled = true;
    submitBtn.innerText = "Processing...";

    try {
      console.log("📤 Sending audio file to backend:", file.name);
      const response = await fetch("http://127.0.0.1:8000/process-audio/", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to process audio file.");
      }

      const data = await response.json();
      console.log("✅ Received response:", data);

      // update only fields provided in response (do not clear others)
      updateDisplayPartial(data);

      // optional success feedback
      alert(`✅ "${file.name}" processed successfully!`);

    } catch (err) {
      console.error("❌ Error:", err);
      alert("⚠️ Error processing the audio file. Check backend logs.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerText = "Submit Audio";
    }
  });

  // 🔹 Update only the fields that are present and non-empty in the incoming data
  function updateDisplayPartial(data) {
    // Transcript
    if (hasText(data.transcript)) {
      lastTranscript = data.transcript;
      transcriptEl.innerText = lastTranscript;
    } else {
      // if data has transcript explicitly set to empty string (rare), ignore it
      // do nothing so transcript remains the last known one
      console.debug("updateDisplayPartial: no transcript in payload; preserving lastTranscript.");
    }

    // Summary
    if (hasText(data.summary)) {
      lastSummary = data.summary;
      summaryEl.innerText = lastSummary;
    } else {
      console.debug("updateDisplayPartial: no summary in payload; preserving lastSummary.");
    }

    // Action items: accept array of items if provided
    if (Array.isArray(data.action_items) && data.action_items.length > 0) {
      lastActionItems = data.action_items.slice();
      renderActionItems(lastActionItems);
    } else {
      // If payload explicitly provided an empty action_items array (meaning "none"), show that message.
      // But if the property is missing, preserve previous action items.
      if (Object.prototype.hasOwnProperty.call(data, "action_items")) {
        // explicit empty array: show "No action items identified."
        actionItemsContainer.innerHTML = `<p class="text-muted">No action items identified.</p>`;
        lastActionItems = [];
      } else {
        console.debug("updateDisplayPartial: no action_items in payload; preserving lastActionItems.");
      }
    }
  }

  // PDF Download Feature
  document.getElementById("downloadBtn").addEventListener("click", function() {
    const summary = document.getElementById("summary").innerText.trim();
    const transcript = document.getElementById("transcript").innerText.trim();
    const actionItems = Array.from(document.querySelectorAll("#actionItems li"))
      .map(li => li.innerText)
      .join("\n");

    // Create formatted content dynamically (no <pre> tag to avoid cutoff)
    const content = `
      <div style="font-family: Arial, sans-serif; padding: 20px;">
        <h1 style="text-align:center;">📝 NLP Meeting Summary Report</h1>
        <hr style="margin: 20px 0;">

        <h2>📄 Live Summary</h2>
        <p style="white-space: pre-wrap; line-height: 1.6;">${summary}</p>

        <h2>🗒️ Transcript</h2>
        <p style="white-space: pre-wrap; line-height: 1.5; text-align: justify;">${transcript}</p>

        <h2>✅ Action Items</h2>
        <ul style="line-height: 1.6;">
          ${actionItems
            .split("\n")
            .map(item => `<li>${item}</li>`)
            .join("")}
        </ul>

        <hr style="margin: 30px 0;">
        <p style="text-align:center; font-size: 0.9rem; color: gray;">
          Generated by NLP Meeting Summarizer<br>
          Developed by <b>Lekhana R,Nishath Anjum,Syed Saqeeb,ThanuShree B S</b>, Ghousia College of Engineering
        </p>
      </div>
    `;

    const element = document.createElement("div");
    element.innerHTML = content;

    // PDF generation settings
    const opt = {
      margin: 10,
      filename: "Meeting_Summary.pdf",
      image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, scrollY: 0 },
      jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    };

    // Use html2pdf and ensure page breaks are added automatically
    html2pdf()
      .from(element)
      .set(opt)
      .toPdf()
      .get('pdf')
      .then(pdf => {
        const totalPages = pdf.internal.getNumberOfPages();
        for (let i = 1; i <= totalPages; i++) {
          pdf.setPage(i);
          pdf.setFontSize(10);
          pdf.text(
            `Page ${i} of ${totalPages}`,
            pdf.internal.pageSize.getWidth() - 40,
            pdf.internal.pageSize.getHeight() - 10
          );
        }
      })
      .save();
  });

  function renderActionItems(items) {
    actionItemsContainer.innerHTML = ""; // clear container
    const ul = document.createElement("ul");
    ul.className = "list-group";
    items.forEach(item => {
      const li = document.createElement("li");
      li.className = "list-group-item";
      // Defensive: item may be either string or object
      if (typeof item === "string") {
        li.innerText = item;
      } else {
        const person = item.person || item.owner || "Someone";
        const task = item.task || item.task_text || item.text || "do something";
        li.innerText = `${person} should ${task}`;
      }
      ul.appendChild(li);
    });
    actionItemsContainer.appendChild(ul);
  }
});
document.addEventListener("DOMContentLoaded", () => {
  // Elements
  const transcriptEl = document.getElementById("transcript");
  const summaryEl = document.getElementById("summary");
  const actionItemsContainer = document.getElementById("actionItems");
  const audioInput = document.getElementById("audioInput");
  const submitBtn = document.getElementById("submitBtn");
  const statusBadge = document.getElementById("statusBadge");
  const summaryWrap = document.getElementById("summaryWrap");
  const transcriptWrap = document.getElementById("transcriptWrap");
  const downloadBtn = document.getElementById("downloadBtn");
  const aiBot = document.getElementById("aiBot");
  const themeToggle = document.getElementById("themeToggle");

  if (!transcriptEl || !summaryEl || !actionItemsContainer || !submitBtn || !audioInput) {
    console.error("❌ Missing DOM elements.");
    return;
  }

  // local state
  let lastTranscript = transcriptEl.innerText || "";
  let lastSummary = summaryEl.innerText || "";
  let lastActionItems = [];

  const hasText = v => typeof v === "string" && v.trim().length > 0;

  // Load theme from localStorage
  const userTheme = localStorage.getItem("nls_theme") || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? "dark" : "light");
  setTheme(userTheme);
  themeToggle.checked = (userTheme === "dark");
  themeToggle.addEventListener("change", () => {
    setTheme(themeToggle.checked ? "dark" : "light");
  });

  // Theme helper
  function setTheme(name) {
    if (name === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("nls_theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("nls_theme", "light");
    }
  }

  // -----------------------
  // WebSocket (live updates)
  // -----------------------
  // NOTE: replace URL if your backend listens elsewhere
  let wsUrl = "ws://127.0.0.1:8000/ws";
  try {
    const socket = new WebSocket(wsUrl);

    socket.onopen = () => console.log("✅ WebSocket connected to backend.");
    socket.onerror = err => console.error("❌ WebSocket error:", err);
    socket.onclose = ev => console.warn("⚠️ WebSocket connection closed.", ev);

    socket.onmessage = (event) => {
      console.debug("WS raw message:", event.data);
      let payload;
      try { payload = JSON.parse(event.data); } 
      catch (err) { payload = { transcript: String(event.data) }; }

      // ignore empty heartbeat messages
      if (isEmptyPayload(payload)) return;
      updateDisplayPartial(payload);
    };
  } catch (e) {
    console.warn("WebSocket not available:", e);
  }

  function isEmptyPayload(p) {
    if (p === null || p === undefined) return true;
    if (typeof p === "object") {
      const keys = Object.keys(p);
      if (keys.length === 0) return true;
      return keys.every(k => {
        const v = p[k];
        if (v === null || v === undefined) return true;
        if (typeof v === "string") return v.trim() === "";
        if (Array.isArray(v)) return v.length === 0;
        if (typeof v === "object") return Object.keys(v).length === 0;
        return false;
      });
    }
    if (typeof p === "string") return p.trim() === "";
    return false;
  }

  // -----------------------
  // Submit audio (REST)
  // -----------------------
  submitBtn.addEventListener("click", async () => {
    if (!audioInput.files.length) {
      alert("Please select an audio file first.");
      return;
    }

    const file = audioInput.files[0];
    const formData = new FormData();
    formData.append("file", file);

    // show skeleton loaders & status
    showLoading(true);

    // reset last values
    lastTranscript = "";
    lastSummary = "";
    lastActionItems = [];

    submitBtn.disabled = true;
    submitBtn.innerText = "Processing...";

    try {
      console.log("📤 Sending audio file to backend:", file.name);
      const resp = await fetch("http://127.0.0.1:8000/process-audio/", {
        method: "POST",
        body: formData
      });

      if (!resp.ok) throw new Error("Failed to process audio file.");

      const data = await resp.json();
      console.log("✅ Received response:", data);
      updateDisplayPartial(data);

      // optional feedback
      statusBadge.classList.remove("d-none");
      statusBadge.innerText = "Done ✓";
      setTimeout(()=> statusBadge.classList.add("d-none"), 1800);

    } catch (err) {
      console.error("Error:", err);
      alert("Error processing the audio file. Check backend logs.");
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerText = "Submit Audio";
      showLoading(false);
    }
  });

  // -----------------------
  // Update only provided fields
  // -----------------------
  function updateDisplayPartial(data) {
    // Transcript
    if (hasText(data.transcript)) {
      lastTranscript = data.transcript;
      transcriptEl.innerText = lastTranscript;
    }

    // Summary
    if (hasText(data.summary)) {
      lastSummary = data.summary;
      summaryEl.innerText = lastSummary;
    }

    // Action items
    if (Array.isArray(data.action_items) && data.action_items.length > 0) {
      lastActionItems = data.action_items.slice();
      renderActionItems(lastActionItems);
    } else if (Object.prototype.hasOwnProperty.call(data, "action_items")) {
      actionItemsContainer.innerHTML = `<p class="small text-muted">No action items identified.</p>`;
      lastActionItems = [];
    }

    // update word counts
    updateWordCounts();
  }

  // -----------------------
  // Render action items
  // -----------------------
  function renderActionItems(items) {
    actionItemsContainer.innerHTML = "";
    const ul = document.createElement("ul");
    ul.className = "list-group";

    items.forEach(item => {
      const li = document.createElement("li");
      li.className = "list-group-item";
      if (typeof item === "string") {
        li.innerText = item;
      } else {
        const person = item.person || item.owner || "Someone";
        const task = item.task || item.task_text || item.text || "do something";
        li.innerText = `${person} should ${task}`;
      }
      ul.appendChild(li);
    });

    actionItemsContainer.appendChild(ul);
  }

  // -----------------------
  // Word count utilities
  // -----------------------
  function countWords(text) {
    if (!text || text.trim() === "") return 0;
    return text.trim().split(/\s+/).length;
  }

  function updateWordCounts() {
    document.getElementById("summaryCount").innerText = countWords(summaryEl.innerText);
    document.getElementById("transcriptCount").innerText = countWords(transcriptEl.innerText);

    let actionText = "";
    document.querySelectorAll("#actionItems li").forEach(li => { actionText += " " + li.innerText; });
    document.getElementById("actionCount").innerText = countWords(actionText);
  }

  // -----------------------
  // PDF download
  // -----------------------
  downloadBtn.addEventListener("click", () => {
    const summary = summaryEl.innerText.trim();
    const transcript = transcriptEl.innerText.trim();
    const actionItems = Array.from(document.querySelectorAll("#actionItems li")).map(li => li.innerText).join("\n");

    const content = `
      <div style="font-family:Inter, Arial; padding:20px;">
        <h1 style="text-align:center">NLP Meeting Summary</h1>
        <h2>Summary</h2>
        <p style="white-space:pre-wrap">${escapeHtml(summary)}</p>
        <h2>Transcript</h2>
        <p style="white-space:pre-wrap">${escapeHtml(transcript)}</p>
        <h2>Action Items</h2>
        <ul>${actionItems.split("\n").map(i => `<li>${escapeHtml(i)}</li>`).join("")}</ul>
      </div>
    `;

    const opt = { margin:10, filename: "Meeting_Summary.pdf", html2canvas:{scale:2}, jsPDF:{unit:"mm", format:"a4"} };
    html2pdf().from(content).set(opt).save();
  });

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (m)=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[m]));
  }

  // -----------------------
  // Loading skeleton helpers
  // -----------------------
  function showLoading(enabled) {
    // show/hide skeleton styles on wrappers
    const className = "content-loading";
    if (enabled) {
      summaryWrap && summaryWrap.classList.add(className);
      transcriptWrap && transcriptWrap.classList.add(className);
    } else {
      summaryWrap && summaryWrap.classList.remove(className);
      transcriptWrap && transcriptWrap.classList.remove(className);
    }
  }

  // -----------------------
  // Floating AI Bot behaviour
  // -----------------------
  aiBot.addEventListener("click", () => {
    // Simple quick action: open small compose prompt
    const prompt = prompt("Ask the meeting summarizer (example: 'List action items'):");
    if (!prompt) return;

    // Quick local simulation: if "action" keyword, show a fake quick reply while waiting for backend
    showLoading(true);
    setTimeout(() => {
      // In production, send to backend endpoint; here we simulate
      updateDisplayPartial({ summary: "Quick AI reply: (simulated) " + prompt, transcript: lastTranscript });
      showLoading(false);
    }, 900);
  });

  // initial word counts
  updateWordCounts();
});
