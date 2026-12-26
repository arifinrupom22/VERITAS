"""Live smoke test for the Neon-backed API (create, link, run, cleanup).

Start the API with DATABASE_URL set, then run from the repository root:

    apps/api/.venv/Scripts/python scripts/verify_neon.py

The script creates a temporary project, mock connection and evaluation run,
checks that deleting the connection clears the project link on the server, and
removes every temporary row before exiting. Demo data is left unchanged.
"""

from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
import uuid
from contextlib import closing

from migrate_to_neon import env_value

API = "http://127.0.0.1:8000/api/v1"


def call(method: str, path: str, body: dict | None = None) -> tuple[int, object]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    request = urllib.request.Request(
        API + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json", "Accept": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            text = response.read().decode("utf-8")
            return response.status, (json.loads(text) if text else None)
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8") or "{}"
        try:
            return exc.code, json.loads(raw)
        except ValueError:
            return exc.code, {"detail": raw}


def check(condition: bool, label: str, detail: object = "") -> None:
    if condition:
        print(f"PASS  {label}")
        return
    print(f"FAIL  {label}: {detail}")
    raise SystemExit(1)


def main() -> None:
    from app.core.database import Database

    url = env_value("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is empty in .env.")
    database = Database(url=url)

    def counts() -> dict[str, int]:
        with closing(database.connect()) as connection:
            result = {}
            for table in ("connections", "projects", "runs"):
                row = connection.execute(f"SELECT COUNT(*) AS n FROM {table}").fetchone()
                result[table] = int(row["n"])
            return result

    before = counts()
    print(f"Neon row counts before: {before}")

    status, health = call("GET", "/health")
    check(status == 200 and isinstance(health, dict) and health.get("status") == "ok", "health")

    suffix = uuid.uuid4().hex[:8]
    created_project_id: str | None = None
    project_id: str | None = None
    connection_id: str | None = None

    try:
        status, project = call(
            "POST",
            "/projects",
            {
                "name": f"Neon verify {suffix}",
                "description": "Temporary project created by scripts/verify_neon.py.",
                "appType": "Chat assistant",
                "environment": "Development",
            },
        )
        check(status == 201 and isinstance(project, dict), "create project", project)
        assert isinstance(project, dict)
        project_id = project["id"]
        created_project_id = project_id

        status, connection = call(
            "POST",
            "/connections",
            {
                "name": f"Neon verify mock {suffix}",
                "provider": "mock",
                "endpoint": "mock://success",
            },
        )
        check(status == 201 and isinstance(connection, dict), "create mock connection", connection)
        assert isinstance(connection, dict)
        connection_id = connection["id"]

        status, linked = call(
            "PUT", f"/projects/{project_id}/connection", {"connectionId": connection_id}
        )
        check(
            status == 200
            and isinstance(linked, dict)
            and linked.get("connectionId") == connection_id,
            "link connection to project",
            linked,
        )

        status, run = call(
            "POST",
            "/evaluations/runs",
            {"project_id": project_id, "connection_id": connection_id},
        )
        check(status == 201 and isinstance(run, dict), "run evaluation (write run)", run)
        assert isinstance(run, dict)
        check(run.get("score") == 50 and run.get("is_simulated") is True, "sandbox run score", run)

        status, fetched = call("GET", f"/evaluations/runs/{run['id']}")
        check(status == 200 and fetched.get("id") == run["id"], "fetch recorded run", fetched)

        status, _ = call("DELETE", f"/connections/{connection_id}")
        check(status == 204, "delete connection")
        connection_id = None

        status, after_delete = call("GET", f"/projects/{project_id}")
        check(
            status == 200 and after_delete.get("connectionId") is None,
            "project link cleared on server",
            after_delete,
        )

        status, _ = call("DELETE", f"/projects/{project_id}")
        check(status == 204, "delete project")
        project_id = None
    finally:
        if connection_id:
            call("DELETE", f"/connections/{connection_id}")
        if project_id:
            call("DELETE", f"/projects/{project_id}")
        if created_project_id:
            with closing(database.connect()) as connection:
                connection.execute("DELETE FROM runs WHERE project_id = ?", (created_project_id,))
                connection.commit()

    after = counts()
    print(f"Neon row counts after:  {after}")
    check(after == before, "Neon rows restored (no test data left)", (before, after))
    print("Neon verification complete.")


if __name__ == "__main__":
    sys.exit(main())
