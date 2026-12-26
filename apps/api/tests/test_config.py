from app.core.config import Settings


def make_settings(**overrides: object) -> Settings:
    return Settings(_env_file=None, **overrides)


def test_cors_origins_accepts_comma_separated_string(monkeypatch) -> None:
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    settings = make_settings(cors_origins="http://127.0.0.1:3000, http://localhost:3000")
    assert settings.cors_origins == ["http://127.0.0.1:3000", "http://localhost:3000"]


def test_cors_origins_accepts_json_array(monkeypatch) -> None:
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    settings = make_settings(cors_origins='["http://example.test"]')
    assert settings.cors_origins == ["http://example.test"]


def test_cors_origins_accepts_empty_string(monkeypatch) -> None:
    monkeypatch.delenv("CORS_ORIGINS", raising=False)
    settings = make_settings(cors_origins="")
    assert settings.cors_origins == []
