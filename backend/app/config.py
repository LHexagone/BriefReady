from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables / backend/.env."""

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    rate_limit_per_minute: int = 15
    max_input_chars: int = 10000
    max_upload_chars: int = 25000
    max_upload_files: int = 3
    max_file_size_bytes: int = 5 * 1024 * 1024
    briefready_mock_mode: bool = False

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.allowed_origins.split(",") if o.strip()]


settings = Settings()
