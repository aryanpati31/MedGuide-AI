
import os
import certifi
from dotenv import load_dotenv
from pydantic_settings import BaseSettings, SettingsConfigDict

load_dotenv()

ssl_cert = os.environ.get("SSL_CERT_FILE")
if not ssl_cert or not os.path.exists(ssl_cert):
    os.environ["SSL_CERT_FILE"] = certifi.where()


class Settings(BaseSettings):
    app_name: str = "Medical Agentic AI Chatbot"
    app_env: str = "development"
    debug: bool = True

    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:1.5b"

    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"

    vector_store: str = "faiss"
    faiss_index_path: str = "data/faiss_index"

    database_url: str = "sqlite:///./medical_chatbot.db"
    api_token: str = ""

    allowed_origins: str = (
        "http://localhost:8000,http://127.0.0.1:8000"
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore"
    )


settings = Settings()
