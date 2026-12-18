# MedGuide AI — Medical Agentic Chatbot

An AI-powered medical information assistant built using **LangGraph, Retrieval-Augmented Generation (RAG), FastAPI, Ollama, and FAISS**. The application combines local language model inference with semantic retrieval from medical reference documents to provide contextual, conversational medical information.

> **Disclaimer:** MedGuide AI is an educational information tool, not a medical professional. It does not diagnose conditions, prescribe medications, or replace consultation with a qualified healthcare professional.

## Overview

MedGuide AI is designed to make medical information more accessible through a conversational interface.

The application uses a Retrieval-Augmented Generation (RAG) pipeline to retrieve relevant information from an indexed medical reference document and provide context-aware responses using a locally hosted Large Language Model (LLM).

The backend is powered by FastAPI, while LangGraph manages the retrieval and response-generation workflow. FAISS enables efficient semantic similarity search over embedded document chunks.

## Key Features

- **Conversational Medical Assistant:** Ask medical and health-related questions through a chat interface.
- **Retrieval-Augmented Generation:** Retrieves relevant passages from an indexed medical knowledge base before generating responses.
- **Semantic Search:** Uses Sentence Transformers embeddings and FAISS for similarity-based document retrieval.
- **Local LLM Inference:** Runs Qwen 2.5 through Ollama without requiring a paid LLM API.
- **LangGraph Workflow:** Organizes retrieval and response generation into a structured graph.
- **Conversation Memory:** Maintains conversational context and stores chat history using SQLite.
- **Streaming Responses:** Streams generated answers to the frontend.
- **Voice Input and Output:** Uses browser speech recognition and speech synthesis where supported.
- **Interactive Web Interface:** Built with HTML, CSS and JavaScript.
- **Local Knowledge Base:** Processes PDF documents and builds a searchable FAISS index.

## Technology Stack

| Component | Technology |
|---|---|
| Programming Language | Python |
| LLM | Qwen 2.5 (0.5B) |
| LLM Runtime | Ollama |
| AI Workflow | LangGraph |
| LLM Integration | LangChain |
| Embeddings | Sentence Transformers |
| Embedding Model | all-MiniLM-L6-v2 |
| Vector Database | FAISS |
| Backend | FastAPI |
| Database | SQLite |
| PDF Processing | PyMuPDF |
| Frontend | HTML, CSS, JavaScript |
| Voice | Web Speech API |

## System Architecture

```mermaid
flowchart TD
    A[User] --> B[Web Interface]
    B --> C[FastAPI Backend]
    C --> D[LangGraph Workflow]
    D --> E[Document Retrieval]
    E --> F[Sentence Transformer Embeddings]
    F --> G[FAISS Vector Index]
    G --> H[Relevant Context]
    H --> I[Q
