from functools import lru_cache
from pathlib import Path
import os
from typing import List, Optional
from enum import Enum
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

class Environment(str, Enum):
    LOCAL = "local"
    STAGING = "staging"
    PROD = "prod"
    DEV = "dev"

class StorageBackend(str, Enum):
    S3 = "s3"
    LOCAL = "local"

def _mask(value: Optional[str]) -> str:
    return "***" if value else "<unset>"


class Settings(BaseSettings):
    """Application configuration loaded from environment variables.

    Defaults are set relative to the repository root so the backend works
    out of the box when running locally alongside the existing Node API
    data directories.
    """

    # Fail closed: an unset ENVIRONMENT means prod (API key required, docs off).
    env: Environment = Field(default=Environment.PROD, alias="ENVIRONMENT")
    # The API-key check is skipped only when ENVIRONMENT=local AND ALLOW_INSECURE_LOCAL=1.
    allow_insecure_local: bool = Field(default=False, alias="ALLOW_INSECURE_LOCAL")
    storage_backend: StorageBackend = Field(
        default=StorageBackend.LOCAL, alias="STORAGE_BACKEND"
    )

    # local storage root for development
    local_data_root: Optional[str] = Field(default="", alias="LOCAL_DATA_ROOT")

    # s3 bucket stuff
    data_lake_bucket_name: Optional[str] = Field(
        default=None, alias="DATA_LAKE_BUCKET_NAME"
    )
    data_lake_bucket_name_object_uri: Optional[str] = Field(
        default=None, alias="DATA_LAKE_BUCKET_NAME_OBJECT_URI"
    )

    # CORS
    cors_allow_origins: List[str] = Field(default_factory=list, alias="CORS_ALLOW_ORIGINS")

    # Domain verification
    # Comma-separated or JSON list is supported by pydantic; prefer JSON in env for lists.
    allowed_hosts: List[str] = Field(default_factory=list, alias="ALLOWED_HOSTS")

    # api key
    api_key: str = Field(..., alias="API_KEY")
    api_key_header_name: str = Field(default="X-API-KEY", alias="API_KEY_HEADER_NAME")

    stripe_secret_key: str | None = Field(default=None, alias="STRIPE_SECRET_KEY")
    stripe_publishable_key: str | None = Field(
        default=None, alias="STRIPE_PUBLISHABLE_KEY"
    )
    frontend_url: str = Field(default="https://kokkaidoc.com", alias="FRONTEND_URL")

    # Allow list fields (e.g. List[str]) to be provided as comma-separated env vars.
    # This matches how CDK currently injects CORS_ALLOW_ORIGINS into the ECS task definition.
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        env_parse_delimiter=",",
    )

    @property
    def skip_api_key_check(self) -> bool:
        return self.env == Environment.LOCAL and self.allow_insecure_local

    @property
    def docs_enabled(self) -> bool:
        return self.env in (Environment.LOCAL, Environment.DEV)

    def __str__(self) -> str:
        return (
            f"\nenv={self.env}"
            f"\nstorage_backend={self.storage_backend}"
            f"\nlocal_data_root={self.local_data_root}"
            f"\ndata_lake_bucket_name={self.data_lake_bucket_name}"
            f"\ndata_lake_bucket_name_object_uri={self.data_lake_bucket_name_object_uri}"
            f"\ncors_allow_origins={self.cors_allow_origins}"
            f"\nallow_insecure_local={self.allow_insecure_local}"
            f"\napi_key={_mask(self.api_key)}"
            f"\napi_key_header_name={self.api_key_header_name}"
            f"\nstripe_secret_key={_mask(self.stripe_secret_key)}"
            f"\nstripe_publishable_key={self.stripe_publishable_key}"
            f"\nfrontend_url={self.frontend_url}"
        )

    def set_local_data_root(self, local_data_root: Path) -> None:
        self.local_data_root = local_data_root


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    settings = Settings()
    if settings.storage_backend == StorageBackend.LOCAL:
        if settings.local_data_root == "":
            print(
                "setting local data root to ",
                Path(os.path.dirname(__file__)).resolve().parents[3] / "s3_mirror",
            )
            settings.local_data_root = os.path.join(
                os.path.dirname(__file__), "..", "..", "..", "s3_mirror"
            )

    return settings
