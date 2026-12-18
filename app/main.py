
import json
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from app.config import settings
from app.agent import graph


ROOT = Path(__file__).resolve().parent.parent
DATABASE_PATH = ROOT / "medical_chatbot.db"


# --------------------------------------------------
# DATABASE
# --------------------------------------------------

def get_db():
    connection = sqlite3.connect(
        str(DATABASE_PATH),
        timeout=30
    )

    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():

    with get_db() as connection:

        connection.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS conversation_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                sources TEXT DEFAULT '[]',
                created_at TEXT NOT NULL,
                FOREIGN KEY (conversation_id)
                    REFERENCES conversations(id)
                    ON DELETE CASCADE
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            idx_conversation_messages
            ON conversation_messages(conversation_id, id)
        """)


initialize_database()


def current_time():
    return datetime.now(timezone.utc).isoformat()


def save_message(conversation_id, role, content, sources=None):

    timestamp = current_time()

    with get_db() as connection:

        existing = connection.execute(
            "SELECT id FROM conversations WHERE id = ?",
            (conversation_id,)
        ).fetchone()

        if existing is None:

            title = (
                content[:60] + "..."
                if len(content) > 60
                else content
            )

            connection.execute(
                """
                INSERT INTO conversations
                (id, title, created_at, updated_at)
                VALUES (?, ?, ?, ?)
                """,
                (
                    conversation_id,
                    title,
                    timestamp,
                    timestamp
                )
            )

        elif role == "user":

            message_count = connection.execute(
                """
                SELECT COUNT(*) AS total
                FROM conversation_messages
                WHERE conversation_id = ?
                """,
                (conversation_id,)
            ).fetchone()["total"]

            if message_count == 0:

                title = (
                    content[:60] + "..."
                    if len(content) > 60
                    else content
                )

                connection.execute(
                    """
                    UPDATE conversations
                    SET title = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (title, timestamp, conversation_id)
                )

        connection.execute(
            """
            INSERT INTO conversation_messages
            (conversation_id, role, content, sources, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                conversation_id,
                role,
                content,
                json.dumps(sources or []),
                timestamp
            )
        )

        connection.execute(
            """
            UPDATE conversations
            SET updated_at = ?
            WHERE id = ?
            """,
            (timestamp, conversation_id)
        )


# --------------------------------------------------
# FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="Medical Agentic AI Chatbot",
    version="1.1.0",
    description="An educational medical chatbot powered by local AI."
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in settings.allowed_origins.split(",")
        if origin.strip()
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-Conversation-ID"
    ],
)


app.mount(
    "/static",
    StaticFiles(directory=ROOT / "static"),
    name="static"
)


# --------------------------------------------------
# REQUEST MODEL
# --------------------------------------------------

class ChatRequest(BaseModel):

    message: str = Field(
        min_length=1,
        max_length=4000
    )

    history: list[dict[str, str]] = Field(
        default_factory=list,
        max_length=10
    )

    image_data: str | None = None


# --------------------------------------------------
# AUTHENTICATION
# --------------------------------------------------

def auth(authorization: str | None):

    if settings.api_token:

        expected = f"Bearer {settings.api_token}"

        if not secrets.compare_digest(
            authorization or "",
            expected
        ):

            raise HTTPException(
                status_code=401,
                detail="Invalid API token"
            )


# --------------------------------------------------
# FRONTEND
# --------------------------------------------------

@app.get("/", response_class=HTMLResponse)
def home():

    index_file = ROOT / "templates" / "index.html"

    if not index_file.exists():

        raise HTTPException(
            status_code=404,
            detail="Frontend index.html not found"
        )

    return index_file.read_text(encoding="utf-8")


# --------------------------------------------------
# HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
def health():

    index_path = Path(settings.faiss_index_path)
    metadata_path = index_path.with_suffix(".json")

    return {
        "status": "ok",
        "llm": "ollama",
        "model": settings.ollama_model,
        "vector_store": "faiss",
        "faiss_index_available": (
            index_path.exists() and metadata_path.exists()
        ),
        "voice": "browser",
        "vision": "not_configured",
        "conversation_storage": "sqlite"
    }


# --------------------------------------------------
# LIST CONVERSATIONS
# --------------------------------------------------

@app.get("/api/conversations")
def list_conversations(
    authorization: str | None = Header(default=None)
):

    auth(authorization)

    with get_db() as connection:

        rows = connection.execute(
            """
            SELECT
                id,
                title,
                created_at,
                updated_at
            FROM conversations
            ORDER BY updated_at DESC
            """
        ).fetchall()

    return {
        "conversations": [
            dict(row) for row in rows
        ]
    }


# --------------------------------------------------
# GET ONE CONVERSATION
# --------------------------------------------------

@app.get("/api/conversations/{conversation_id}")
def get_conversation(
    conversation_id: str,
    authorization: str | None = Header(default=None)
):

    auth(authorization)

    with get_db() as connection:

        conversation = connection.execute(
            """
            SELECT *
            FROM conversations
            WHERE id = ?
            """,
            (conversation_id,)
        ).fetchone()

        if conversation is None:

            raise HTTPException(
                status_code=404,
                detail="Conversation not found"
            )

        rows = connection.execute(
            """
            SELECT
                role,
                content,
                sources,
                created_at
            FROM conversation_messages
            WHERE conversation_id = ?
            ORDER BY id ASC
            """,
            (conversation_id,)
        ).fetchall()

    messages = []

    for row in rows:

        messages.append({
            "role": row["role"],
            "content": row["content"],
            "sources": json.loads(row["sources"] or "[]"),
            "created_at": row["created_at"]
        })

    return {
        "conversation": dict(conversation),
        "messages": messages
    }


# --------------------------------------------------
# DELETE CONVERSATION
# --------------------------------------------------

@app.delete("/api/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: str,
    authorization: str | None = Header(default=None)
):

    auth(authorization)

    with get_db() as connection:

        result = connection.execute(
            """
            DELETE FROM conversations
            WHERE id = ?
            """,
            (conversation_id,)
        )

        if result.rowcount == 0:

            raise HTTPException(
                status_code=404,
                detail="Conversation not found"
            )

        connection.execute(
            """
            DELETE FROM conversation_messages
            WHERE conversation_id = ?
            """,
            (conversation_id,)
        )

    return {
        "status": "deleted",
        "conversation_id": conversation_id
    }


# --------------------------------------------------
# CHAT STREAMING
# --------------------------------------------------

@app.post("/api/chat")
def chat(
    payload: ChatRequest,
    authorization: str | None = Header(default=None),
    conversation_id: str | None = Header(
        default=None,
        alias="X-Conversation-ID"
    )
):

    auth(authorization)

    if payload.image_data:

        raise HTTPException(
            status_code=501,
            detail="Image analysis is not enabled yet."
        )

    message = payload.message.strip()

    if not message:

        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    history = [
        item
        for item in payload.history
        if (
            item.get("role") in ("user", "assistant")
            and isinstance(item.get("content"), str)
        )
    ][:10]

    thread_id = conversation_id or str(uuid4())

    config = {
        "configurable": {
            "thread_id": thread_id
        }
    }

    # Save the user's message before generating the response.
    save_message(
        thread_id,
        "user",
        message
    )

    def generate():

        sources = []
        answer_parts = []

        try:

            events = graph.stream(
                {
                    "question": message,
                    "history": history,
                    "image_description": "",
                    "kb": [],
                    "answer": ""
                },
                config=config,
                stream_mode=["custom", "updates"]
            )

            for mode, chunk in events:

                if mode == "custom":

                    if chunk.get("type") == "token":

                        answer_parts.append(
                            chunk.get("content", "")
                        )

                        yield (
                            "data: "
                            + json.dumps(chunk)
                            + "\n\n"
                        )

                elif mode == "updates":

                    if "retrieve" in chunk:

                        sources = chunk["retrieve"].get(
                            "kb", []
                        )

            answer = "".join(answer_parts)

            source_data = [
                {
                    "type": "pdf",
                    "page": item["page"],
                    "score": item["score"]
                }
                for item in sources
            ]

            # Save the assistant response.
            if answer:

                save_message(
                    thread_id,
                    "assistant",
                    answer,
                    source_data
                )

            yield (
                "data: "
                + json.dumps({
                    "type": "done",
                    "sources": source_data,
                    "conversation_id": thread_id
                })
                + "\n\n"
            )

        except Exception as exc:

            print(
                "Chat streaming error:",
                repr(exc),
                flush=True
            )

            yield (
                "data: "
                + json.dumps({
                    "type": "error",
                    "content": (
                        "AI service failed. Check Ollama, "
                        "the installed model, and the FAISS index."
                    )
                })
                + "\n\n"
            )

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )
