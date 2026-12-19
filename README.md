 <div align="center">

# 🩺 MedGuide AI — Medical Agentic Chatbot

**An AI-powered, local-first medical information assistant built with LangGraph, RAG, FastAPI, Ollama, and FAISS.**

[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![LangGraph](https://img.shields.io/badge/LangGraph-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)](https://langchain-ai.github.io/langgraph/)
[![Ollama](https://img.shields.io/badge/Ollama-Qwen_2.5-000000?style=for-the-badge&logo=ollama&logoColor=white)](https://ollama.com/)
[![FAISS](https://img.shields.io/badge/FAISS-Vector_Search-0467DF?style=for-the-badge&logo=meta&logoColor=white)](https://github.com/facebookresearch/faiss)
[![SQLite](https://img.shields.io/badge/SQLite-Memory-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)

<p align="center">
  <a href="#-overview">Overview</a> •
  <a href="#-key-features">Features</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-installation--setup">Setup</a> •
  <a href="#-roadmap">Roadmap</a>
</p>

</div>

---

> ⚠️ **Medical Disclaimer:** MedGuide AI is an educational and experimental information tool, not a medical professional. It does not diagnose conditions, prescribe medications, or replace consultation with a qualified healthcare provider.

---
## 🖥️ Application Preview

### Main Dashboard

![MedGuide AI Main Dashboard](./screenshots/medguide-dashboard.png)

### Conversational AI Interface

![MedGuide AI Chat Interface](./screenshots/medguide-chat.png)

---

### Conversational AI Interface

<p align="center">
  <img src="screenshots/medguide-chat.png" alt="MedGuide AI Chat Interface" width="100%">
</p>
## 📌 Overview

**MedGuide AI** is a conversational medical information assistant designed to make reference-based medical information more accessible through an interactive web interface.

The application combines **Retrieval-Augmented Generation (RAG)** with a structured **LangGraph** workflow. It retrieves semantically relevant passages from an indexed medical reference PDF using **FAISS** and **Sentence Transformers**, then uses **Qwen 2.5** through **Ollama** to generate context-aware responses.

The project follows a local-first architecture, allowing language model inference and document retrieval to run locally without depending on paid LLM APIs.

## ✨ Key Features

| Feature | Description |
| :--- | :--- |
| 💬 **Conversational Medical Assistant** | Interactive chat interface for asking medical and health-related questions. |
| 📚 **Retrieval-Augmented Generation** | Retrieves relevant passages from a medical reference knowledge base to provide contextual answers. |
| 🔍 **Semantic Vector Search** | Uses `all-MiniLM-L6-v2` embeddings and FAISS for similarity-based document retrieval. |
| 🖥️ **Local LLM Inference** | Powered by Qwen 2.5 (0.5B) through Ollama without requiring a paid LLM API. |
| 🕸️ **LangGraph Workflow** | Organizes document retrieval and response generation through a structured state graph. |
| 🧠 **Persistent Conversation Memory** | Stores conversation history using SQLite and LangGraph checkpointing. |
| ⚡ **Streaming Responses** | Streams generated response tokens to the frontend as they become available. |
| 🎙️ **Voice Input & Output** | Supports browser-based speech recognition and speech synthesis where supported. |
| 📄 **PDF Knowledge Ingestion** | Extracts, chunks, embeds and indexes medical reference documents for semantic retrieval. |
| 🛡️ **Medical Safety Instructions** | Uses safety instructions to avoid presenting generated responses as confirmed diagnoses or prescriptions. |

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[👤 User] --> B[🌐 Web Interface<br/>HTML / CSS / JavaScript]
    B --> C[⚡ FastAPI Backend]
    C <--> L[(🗄️ SQLite<br/>Conversation History)]
    C --> D[🕸️ LangGraph Workflow]

    subgraph RAG["🔎 Retrieval-Augmented Generation"]
        D --> E[Retrieval Node]
        E --> F[Sentence Transformers<br/>all-MiniLM-L6-v2]
        F --> G[(📦 FAISS Vector Index)]
        G --> H[Top-K Relevant Context]
        H --> I[Answer Node<br/>Qwen 2.5 via Ollama]
    end

    I --> J[Generated Response]
    J --> K[⚡ Streaming to Frontend]
    K --> A

    subgraph INGEST["📄 Offline Document Ingestion"]
        M[Medical Reference PDF] --> N[PyMuPDF Extraction & Chunking]
        N --> F
    end
```

### 🔄 Workflow

1. **User Query:** The user submits a medical question through the web interface.
2. **Backend Processing:** FastAPI receives the request and passes it to the LangGraph workflow.
3. **Semantic Retrieval:** The question is embedded using Sentence Transformers and matched against the FAISS index.
4. **Context Construction:** The most relevant document passages and their page references are collected.
5. **Response Generation:** Qwen 2.5 generates a response using the question, retrieved context and available conversation history.
6. **Streaming:** The generated response is streamed back to the frontend.
7. **Conversation Storage:** Conversation messages and workflow checkpoints are maintained using SQLite.

## 🛠️ Tech Stack

| Category | Technology |
| :--- | :--- |
| Language | Python 3.12 |
| Backend Framework | FastAPI |
| AI Workflow Orchestration | LangGraph |
| LLM Integration | LangChain |
| Language Model | Qwen 2.5 (0.5B) |
| Local Inference Runtime | Ollama |
| Embedding Framework | Sentence Transformers |
| Embedding Model | all-MiniLM-L6-v2 |
| Vector Search | FAISS |
| Database | SQLite |
| PDF Processing | PyMuPDF |
| Frontend | HTML, CSS, JavaScript |
| Voice Interaction | Browser Web Speech API |
| Environment Management | uv |

## 📂 Project Structure

```text
Medical-Agentic-Chatbot/
│
├── app/
│   ├── __init__.py
│   ├── agent.py             # LangGraph workflow and LLM integration
│   ├── config.py            # Application configuration
│   ├── knowledge.py         # Embeddings and FAISS retrieval
│   └── main.py              # FastAPI application and API endpoints
│
├── data/
│   ├── Medical_book.pdf     # Medical reference document (local)
│   ├── faiss_index          # Generated FAISS vector index
│   └── faiss_index.json     # Retrieved document metadata
│
├── static/
│   ├── app.js               # Frontend interactions and API communication
│   └── style.css            # Application styling
│
├── templates/
│   └── index.html           # Main application interface
│
├── ingest.py                # PDF ingestion and indexing pipeline
├── requirements.txt         # Python dependencies
├── .env                     # Local environment variables (not committed)
├── .gitignore
└── README.md
```

## ⚙️ Installation & Setup

### Prerequisites

- Python 3.12
- Git
- Ollama
- Internet connection for initial dependency and embedding model downloads

### 1. Clone the Repository

```bash
git clone https://github.com/aryanpati31/Medical-Agentic-Chatbot.git

cd Medical-Agentic-Chatbot
```

### 2. Create a Virtual Environment

Using `uv`:

```bash
uv venv --python 3.12
```

Activate on Windows:

```powershell
.venv\Scripts\Activate.ps1
```

### 3. Install Dependencies

```bash
uv pip install -r requirements.txt
```

### 4. Install Ollama and Pull the Model

Download Ollama:

https://ollama.com/download

Pull the model:

```bash
ollama pull qwen2.5:0.5b
```

Ensure the Ollama service is running before starting the application.

### 5. Configure Environment Variables

Create a `.env` file in the project root:

```env
APP_NAME=Medical Agentic AI Chatbot
APP_ENV=development
DEBUG=True

OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen2.5:0.5b

EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2

VECTOR_STORE=faiss
FAISS_INDEX_PATH=data/faiss_index

DATABASE_URL=sqlite:///./medical_chatbot.db

API_TOKEN=

ALLOWED_ORIGINS=http://localhost:8000,http://127.0.0.1:8000
```

Keep `.env` private. Never commit API keys, tokens or other secrets to GitHub.

### 6. Prepare the Knowledge Base

The repository includes the generated FAISS index and metadata.

If you want to rebuild the index, place your medical reference PDF inside `data/` using the filename expected by `ingest.py`, then execute:

```bash
python ingest.py
```

This extracts the document text, creates overlapping chunks, generates embeddings and builds the FAISS index.

The embedding model is downloaded automatically the first time it is initialized, if it is not already cached.

### 7. Run the Application

Start the FastAPI server:

```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open the application:

**http://127.0.0.1:8000**

FastAPI API documentation:

**http://127.0.0.1:8000/docs**

## 🔧 Configuration

| Environment Variable | Description |
| :--- | :--- |
| `APP_NAME` | Application name |
| `APP_ENV` | Application environment |
| `DEBUG` | Debug mode |
| `OLLAMA_BASE_URL` | Ollama server URL |
| `OLLAMA_MODEL` | Model used for response generation |
| `EMBEDDING_MODEL` | Sentence Transformer embedding model |
| `FAISS_INDEX_PATH` | Location of the FAISS index |
| `DATABASE_URL` | SQLite database configuration |
| `API_TOKEN` | Optional API authentication token |
| `ALLOWED_ORIGINS` | Allowed CORS origins |

## 🛡️ Medical Safety & Limitations

MedGuide AI is designed for educational experimentation and should not be used for clinical decision-making.

- It does not provide confirmed diagnoses or prescribe medication.
- Generated responses may contain inaccuracies or incomplete information.
- Retrieved information is dependent on the quality and relevance of the indexed documents.
- The current knowledge base uses *The Gale Encyclopedia of Medicine (2002)*, a historical reference that may contain outdated medical information.
- Users should consult qualified healthcare professionals for medical concerns.
- Emergency symptoms require immediate professional medical assistance.

## 🚧 Current Limitations

- **Model Size:** Qwen 2.5 (0.5B) is a lightweight model with limited reasoning and medical knowledge capabilities.
- **Knowledge Base:** The current implementation uses a limited historical medical reference document.
- **Vision:** Image upload and camera interface elements exist, but image understanding is not currently implemented.
- **Voice:** Browser speech functionality depends on browser and device support.
- **Deployment:** The current local configuration depends on an accessible Ollama inference server. A public deployment requires a separately accessible inference environment.
- **Storage:** FAISS and SQLite currently use local storage; persistent storage needs to be configured for cloud deployment.

## 🗺️ Roadmap

- [ ] Integrate a vision-language model for image understanding.
- [ ] Expand the knowledge base using reliable and up-to-date medical sources.
- [ ] Improve retrieval quality through evaluation and tuning.
- [ ] Introduce multilingual voice interaction.
- [ ] Improve answer evaluation and source verification.
- [ ] Implement secure cloud deployment and remote inference.
- [ ] Add automated testing and performance monitoring.

## 👨‍💻 Author

**Aryan Pati**

B.Tech — Biomedical Engineering  
National Institute of Technology, Rourkela

- GitHub: [aryanpati31](https://github.com/aryanpati31)
- Project Repository: [Medical-Agentic-Chatbot](https://github.com/aryanpati31/Medical-Agentic-Chatbot)

---

<div align="center">

**Built with Python, LangGraph, RAG and Local LLMs.**

*Exploring the intersection of Agentic AI, intelligent information retrieval and healthcare technology.*

</div>
