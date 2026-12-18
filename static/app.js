
const $ = id => document.getElementById(id);

let history = [];
let imageData = null;
let cameraStream = null;
let lastAnswer = "";
let conversationId = null;
let recognition = null;
let isGenerating = false;

let sessions = [];
let activeSession = null;


// --------------------------------------------------
// API HEADERS
// --------------------------------------------------

function authHeaders() {
    const result = {};
    const token = $("token")?.value.trim();

    if (token) {
        result.Authorization = `Bearer ${token}`;
    }

    return result;
}

function headers() {
    const result = {
        ...authHeaders()
    };

    if (conversationId) {
        result["X-Conversation-ID"] = conversationId;
    }

    return result;
}


// --------------------------------------------------
// SESSION MANAGEMENT
// --------------------------------------------------

function createSession() {
    const session = {
        id: crypto.randomUUID(),
        title: "New conversation",
        conversationId: null,
        history: [],
        messages: [],
        lastAnswer: ""
    };

    sessions.unshift(session);
    activeSession = session;
    conversationId = session.id;

    return session;
}

createSession();


function updateActiveSession() {
    if (!activeSession) return;

    activeSession.conversationId = conversationId;
    activeSession.history = [...history];
    activeSession.lastAnswer = lastAnswer;
}


async function loadConversations() {
    try {
        const response = await fetch("/api/conversations", {
            headers: authHeaders()
        });

        if (!response.ok) {
            throw new Error("Could not load conversations.");
        }

        const data = await response.json();

        const existingSessions = new Map(
            sessions.map(session => [session.id, session])
        );

        const loadedSessions = data.conversations.map(item => {
            const existing = existingSessions.get(item.id);

            return existing || {
                id: item.id,
                title: item.title,
                conversationId: item.id,
                history: [],
                messages: [],
                lastAnswer: ""
            };
        });

        // Keep the current empty conversation available locally.
        const currentIsSaved = loadedSessions.some(
            session => session.id === activeSession?.id
        );

        if (activeSession && !currentIsSaved &&
            activeSession.messages.length === 0) {
            loadedSessions.unshift(activeSession);
        }

        sessions = loadedSessions;

        const updatedActive = sessions.find(
            session => session.id === activeSession?.id
        );

        if (updatedActive) {
            activeSession = updatedActive;
        }

        renderConversationHistory();

    } catch (error) {
        console.error("Conversation loading error:", error);
    }
}


function renderConversationHistory() {
    const container = $("conversationList");

    if (!container) return;

    container.replaceChildren();

    const savedSessions = sessions.filter(
        session => session.messages.length > 0
    );

    if (savedSessions.length === 0) {
        const empty = document.createElement("p");
        empty.className = "composer-caption";
        empty.textContent = "Your conversations will appear here.";
        container.appendChild(empty);
        return;
    }

    savedSessions.forEach(session => {
        const wrapper = document.createElement("div");
        wrapper.className = "conversation-entry";

        const button = document.createElement("button");
        button.type = "button";
        button.className = "nav-item";

        const icon = document.createElement("span");
        icon.textContent = "◷";

        const title = document.createElement("span");
        title.textContent = session.title;
        title.className = "conversation-title";

        button.append(icon, title);

        if (session.id === activeSession?.id) {
            button.classList.add("active");
        }

        button.addEventListener("click", () => {
            restoreSession(session);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "conversation-delete";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete conversation";

        deleteButton.addEventListener("click", event => {
            event.stopPropagation();
            deleteConversation(session);
        });

        wrapper.append(button, deleteButton);
        container.appendChild(wrapper);
    });
}


async function restoreSession(session) {
    if (isGenerating) {
        alert("Please wait for the current response to finish.");
        return;
    }

    try {
        const response = await fetch(
            `/api/conversations/${encodeURIComponent(session.id)}`,
            {
                headers: authHeaders()
            }
        );

        if (!response.ok) {
            throw new Error("Could not restore this conversation.");
        }

        const data = await response.json();

        activeSession = session;
        conversationId = session.id;

        session.messages = data.messages.map(message => ({
            text: message.content,
            kind: message.role === "user" ? "user" : "bot",
            sources: message.sources || []
        }));

        history = data.messages
            .filter(message =>
                message.role === "user" ||
                message.role === "assistant"
            )
            .map(message => ({
                role: message.role,
                content: message.content
            }))
            .slice(-10);

        lastAnswer = "";

        for (let i = data.messages.length - 1; i >= 0; i--) {
            if (data.messages[i].role === "assistant") {
                lastAnswer = data.messages[i].content;
                break;
            }
        }

        session.history = [...history];
        session.lastAnswer = lastAnswer;
        session.conversationId = session.id;

        $("messages").replaceChildren();

        session.messages.forEach(message => {
            bubble(message.text, message.kind, message.sources);
        });

        showWelcome(session.messages.length === 0);
        switchView("assistant");
        renderConversationHistory();

    } catch (error) {
        alert(error.message);
        console.error(error);
    }
}


async function deleteConversation(session) {
    if (isGenerating) {
        alert("Please wait for the current response to finish.");
        return;
    }

    if (!confirm(`Delete "${session.title}" permanently?`)) {
        return;
    }

    try {
        const response = await fetch(
            `/api/conversations/${encodeURIComponent(session.id)}`,
            {
                method: "DELETE",
                headers: authHeaders()
            }
        );

        if (!response.ok) {
            throw new Error("Could not delete conversation.");
        }

        sessions = sessions.filter(
            item => item.id !== session.id
        );

        if (activeSession?.id === session.id) {
            history = [];
            lastAnswer = "";
            conversationId = null;

            $("messages").replaceChildren();
            $("message").value = "";

            createSession();
            showWelcome(true);
            switchView("assistant");
        }

        renderConversationHistory();

    } catch (error) {
        alert(error.message);
        console.error(error);
    }
}


// --------------------------------------------------
// NAVIGATION
// --------------------------------------------------

const views = {
    assistant: {
        element: "assistantView",
        title: "Medical AI Assistant",
        breadcrumb: "AI ASSISTANT"
    },

    knowledge: {
        element: "knowledgeView",
        title: "Knowledge Base",
        breadcrumb: "KNOWLEDGE BASE"
    },

    capabilities: {
        element: "capabilitiesView",
        title: "AI Capabilities",
        breadcrumb: "AI CAPABILITIES"
    },

    history: {
        element: "historyView",
        title: "Recent Conversations",
        breadcrumb: "YOUR CONVERSATIONS"
    },

    settings: {
        element: "settingsView",
        title: "Settings",
        breadcrumb: "SETTINGS"
    }
};


function switchView(viewName) {
    const selected = views[viewName];

    if (!selected) return;

    Object.values(views).forEach(view => {
        const element = $(view.element);
        if (element) element.hidden = true;
    });

    $(selected.element).hidden = false;

    $("pageTitle").textContent = selected.title;
    $("breadcrumbCurrent").textContent = selected.breadcrumb;

    document.querySelectorAll(".nav-item[data-view]").forEach(button => {
        const isActive = button.dataset.view === viewName;

        button.classList.toggle("active", isActive);

        if (isActive) {
            button.setAttribute("aria-current", "page");
        } else {
            button.removeAttribute("aria-current");
        }
    });

    if (viewName === "history") {
        loadConversations();
    }

    if (viewName === "assistant") {
        $("message").focus();
    }
}


document.querySelectorAll(".nav-item[data-view]").forEach(button => {
    button.addEventListener("click", () => {
        switchView(button.dataset.view);
    });
});


// --------------------------------------------------
// WELCOME SCREEN
// --------------------------------------------------

const welcomeHeading = document.querySelector(".welcome-heading");
const suggestions = document.querySelector(".suggestions");

function showWelcome(show) {
    if (welcomeHeading) welcomeHeading.hidden = !show;
    if (suggestions) suggestions.hidden = !show;
}


// --------------------------------------------------
// CHAT MESSAGE DISPLAY
// --------------------------------------------------

function addSources(element, sources) {
    if (!sources || !sources.length) return;

    const sourceContainer = document.createElement("div");
    sourceContainer.className = "sources";

    const heading = document.createElement("div");
    heading.className = "source-heading";
    heading.textContent = "REFERENCES";

    sourceContainer.appendChild(heading);

    sources.forEach(source => {
        const item = document.createElement("span");
        item.className = "source-chip";

        if (source.type === "pdf" || source.page) {
            item.textContent = `PDF · Page ${source.page}`;
        } else if (source.url) {
            item.textContent = source.url;
        } else {
            return;
        }

        sourceContainer.appendChild(item);
    });

    element.appendChild(sourceContainer);
}


function bubble(text, kind = "bot", sources = []) {
    const element = document.createElement("article");

    element.className = kind;
    element.textContent = text;

    addSources(element, sources);

    $("messages").appendChild(element);
    $("messages").scrollTop = $("messages").scrollHeight;

    return element;
}


function saveMessage(text, kind, sources = []) {
    if (!activeSession) return;

    activeSession.messages.push({
        text,
        kind,
        sources
    });

    if (
        kind === "user" &&
        activeSession.title === "New conversation"
    ) {
        activeSession.title =
            text.length > 35
                ? text.substring(0, 35) + "..."
                : text;
    }

    updateActiveSession();
}


// --------------------------------------------------
// TYPING INDICATOR
// --------------------------------------------------

function createTypingIndicator() {
    const element = document.createElement("article");
    element.className = "bot typing-message";

    const label = document.createElement("span");
    label.className = "typing-label";
    label.textContent = "MedGuide is thinking";

    const dots = document.createElement("div");
    dots.className = "typing-indicator";

    for (let i = 0; i < 3; i++) {
        const dot = document.createElement("span");
        dots.appendChild(dot);
    }

    element.appendChild(label);
    element.appendChild(dots);

    $("messages").appendChild(element);
    $("messages").scrollTop = $("messages").scrollHeight;

    return element;
}


// --------------------------------------------------
// SERVER STATUS
// --------------------------------------------------

async function check() {
    try {
        const response = await fetch("/api/health");
        const data = await response.json();

        $("status").textContent = response.ok
            ? `Local AI: ${data.model || "Connected"}`
            : "Backend unavailable";

    } catch {
        $("status").textContent = "Server offline";
    }
}

check();


// --------------------------------------------------
// SUGGESTED QUESTIONS
// --------------------------------------------------

document.querySelectorAll(".suggestion").forEach(button => {
    button.addEventListener("click", () => {
        if (isGenerating) return;

        const prompt = button.dataset.prompt;

        if (!prompt) return;

        switchView("assistant");

        $("message").value = prompt;
        $("message").focus();

        $("chatForm").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    });
});


// --------------------------------------------------
// IMAGE SELECTION
// --------------------------------------------------

function setImage(file) {
    if (!file) return;

    if (
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 5e6
    ) {
        alert("Use PNG, JPEG or WebP images under 5 MB.");
        return;
    }

    const reader = new FileReader();

    reader.onload = () => {
        imageData = reader.result;
        $("thumbnail").src = imageData;
        $("preview").hidden = false;
    };

    reader.readAsDataURL(file);
}


$("image").addEventListener("change", event => {
    setImage(event.target.files[0]);
});


$("remove").addEventListener("click", () => {
    imageData = null;

    $("preview").hidden = true;
    $("thumbnail").removeAttribute("src");
    $("image").value = "";
});


// --------------------------------------------------
// STREAMING CHAT
// --------------------------------------------------

$("chatForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (isGenerating) return;

    const message = $("message").value.trim();

    if (!message) return;

    if (imageData) {
        alert(
            "Image analysis is not configured yet. " +
            "Please remove the image before sending."
        );
        return;
    }

    if (!activeSession) {
        createSession();
    }

    // Ensure every new conversation has a stable backend ID.
    if (!conversationId) {
        conversationId = activeSession.id;
    }

    const priorHistory = history.slice(-8);

    showWelcome(false);

    bubble(message, "user");
    saveMessage(message, "user");

    $("message").value = "";
    $("send").disabled = true;

    isGenerating = true;

    const pending = createTypingIndicator();

    let answer = "";

    try {
        const response = await fetch("/api/chat", {
            method: "POST",

            headers: {
                ...headers(),
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message,
                history: priorHistory,
                image_data: null
            })
        });

        if (!response.ok) {
            let errorMessage = "Request failed";

            try {
                const data = await response.json();
                errorMessage = data.detail || errorMessage;
            } catch {}

            throw new Error(errorMessage);
        }

        if (!response.body) {
            throw new Error("Streaming is not supported.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";
        let sources = [];

        function processEvent(eventText) {
            const line = eventText
                .split(/\r?\n/)
                .find(line => line.startsWith("data: "));

            if (!line) return;

            const data = JSON.parse(line.slice(6));

            if (data.type === "token") {
                if (!answer) {
                    pending.replaceChildren();
                    pending.classList.remove("typing-message");
                }

                answer += data.content;
                pending.textContent = answer;

                $("messages").scrollTop =
                    $("messages").scrollHeight;
            }

            else if (data.type === "done") {
                conversationId = data.conversation_id;
                activeSession.conversationId = conversationId;
                sources = data.sources || [];

                if (sources.length) {
                    addSources(pending, sources);
                }
            }

            else if (data.type === "error") {
                throw new Error(data.content);
            }
        }


        while (true) {
            const { value, done } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const events = buffer.split(/\r?\n\r?\n/);

            buffer = events.pop() || "";

            for (const eventText of events) {
                processEvent(eventText);
            }
        }

        buffer += decoder.decode();

        if (buffer.trim()) {
            processEvent(buffer);
        }

        if (!answer) {
            throw new Error("The AI returned an empty response.");
        }

        lastAnswer = answer;

        history.push(
            { role: "user", content: message },
            { role: "assistant", content: answer }
        );

        saveMessage(answer, "bot", sources);
        updateActiveSession();

        // Refresh the sidebar from the SQLite database.
        await loadConversations();

    } catch (error) {
        pending.classList.remove("typing-message");

        if (answer) {
            pending.textContent =
                answer + "\n\nStreaming error: " + error.message;
        } else {
            pending.textContent =
                "Unable to generate a response. " + error.message;
        }

        console.error("Chat error:", error);

    } finally {
        $("send").disabled = false;
        isGenerating = false;

        $("messages").scrollTop =
            $("messages").scrollHeight;

        renderConversationHistory();

        $("message").focus();
    }
});


// --------------------------------------------------
// NEW CONVERSATION
// --------------------------------------------------

$("newChat").addEventListener("click", () => {
    if (isGenerating) {
        alert("Please wait for the current response to finish.");
        return;
    }

    history = [];
    lastAnswer = "";
    conversationId = null;

    imageData = null;

    $("messages").replaceChildren();
    $("message").value = "";

    $("preview").hidden = true;
    $("thumbnail").removeAttribute("src");
    $("image").value = "";

    window.speechSynthesis?.cancel();

    if (recognition) {
        recognition.stop();
    }

    createSession();

    showWelcome(true);
    switchView("assistant");

    $("message").focus();
    renderConversationHistory();
});


// --------------------------------------------------
// PROFILE MENU
// --------------------------------------------------

$("profileMenu").addEventListener("click", () => {
    switchView("settings");
});


// --------------------------------------------------
// VOICE INPUT
// --------------------------------------------------

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

if (SpeechRecognition) {
    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        $("mic").textContent = "Listening...";
        $("mic").disabled = true;
    };

    recognition.onresult = event => {
        const transcript = event.results[0][0].transcript;

        $("message").value = $("message").value
            ? $("message").value + " " + transcript
            : transcript;
    };

    recognition.onerror = event => {
        if (event.error !== "no-speech") {
            alert("Voice recognition error: " + event.error);
        }
    };

    recognition.onend = () => {
        $("mic").textContent = "♩ Voice";
        $("mic").disabled = false;
    };

    $("mic").addEventListener("click", () => {
        try {
            recognition.start();
        } catch {
            alert("Voice recognition could not start.");
        }
    });

} else {
    $("mic").addEventListener("click", () => {
        alert("Speech recognition is not supported by this browser.");
    });
}


// --------------------------------------------------
// VOICE OUTPUT
// --------------------------------------------------

$("listen").addEventListener("click", () => {
    if (!lastAnswer) {
        alert("Ask a question first.");
        return;
    }

    if (!("speechSynthesis" in window)) {
        alert("Speech synthesis is not supported.");
        return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(lastAnswer);

    speech.lang = "en-IN";
    speech.rate = 1;
    speech.pitch = 1;

    window.speechSynthesis.speak(speech);
});


// --------------------------------------------------
// CAMERA
// --------------------------------------------------

$("camera").addEventListener("click", async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
        alert("Camera access is unavailable. Use HTTPS or localhost.");
        return;
    }

    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: "environment"
            }
        });

        $("video").srcObject = cameraStream;
        $("video").hidden = false;
        $("cameraActions").hidden = false;

        await $("video").play();

    } catch (error) {
        alert("Camera unavailable: " + error.message);
    }
});


// --------------------------------------------------
// CLOSE CAMERA
// --------------------------------------------------

function closeCamera() {
    cameraStream?.getTracks().forEach(track => track.stop());

    cameraStream = null;

    $("video").srcObject = null;
    $("video").hidden = true;
    $("cameraActions").hidden = true;
}

$("closeCamera").addEventListener("click", closeCamera);


// --------------------------------------------------
// CAPTURE IMAGE
// --------------------------------------------------

$("snap").addEventListener("click", () => {
    const video = $("video");
    const canvas = $("canvas");

    if (!video.videoWidth || !video.videoHeight) {
        alert("Camera is not ready yet.");
        return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    canvas.getContext("2d").drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
    );

    canvas.toBlob(blob => {
        if (blob) {
            const file = new File(
                [blob],
                "camera.jpg",
                { type: "image/jpeg" }
            );

            setImage(file);
        }
    }, "image/jpeg", 0.85);

    closeCamera();
});


// --------------------------------------------------
// INITIALIZATION
// --------------------------------------------------

async function initializeApp() {
    renderConversationHistory();
    switchView("assistant");

    await loadConversations();
}

initializeApp();
