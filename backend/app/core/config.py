from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    DATABASE_URL: str 
    JWT_SECRET: str
    JWT_ALGORITHM: str = "HS256"
    EVAL_TOKEN_EXPIRE_HOURS: int = 24

    CLERK_JWKS_URL: str
    GROQ_API_KEY: str
    GEMINI_API_KEY: str

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()