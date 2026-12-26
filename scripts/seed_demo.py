"""Seed the local VERITAS demo: baseline run, apply fixes, verify the improvement.

Run this while the API server is up (default http://127.0.0.1:8000):

    python scripts/seed_demo.py

Steps:
1. Find the "Support Assistant" sample project.
2. Create (or reuse) a mock connection named "Sandbox model".
3. Link the connection to the project.
4. Run the VERITAS Core Suite -> expect 50 / 100 with four failing checks.
5. Apply all recommended fixes and re-run -> expect 100 / 100 (verified).
"""

from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request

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
    except urllib.error.URLError as exc:
        print(f"Cannot reach the API at {API}. Start the API server first. ({exc.reason})")
        sys.exit(1)


def require(status: int, body: object, expected: int = 200) -> dict:
    if status != expected or not isinstance(body, dict):
        print(f"Request failed (HTTP {status}): {body}")
        sys.exit(1)
    return body


def main() -> None:
    _, projects = call("GET", "/projects")
    project = next(
        (item for item in projects if item["id"] == "prj_sample_support"),
        projects[0] if projects else None,
    )
    if project is None:
        print("No projects found. Create one in the web app first.")
        sys.exit(1)
    project_id = project["id"]

    _, connections = call("GET", "/connections")
    connection = next(
        (item for item in connections if item["name"] == "Sandbox model"), None
    )
    if connection is None:
        status, body = call(
            "POST",
            "/connections",
            {"name": "Sandbox model", "provider": "mock", "endpoint": "mock://success"},
        )
        connection = require(status, body, 201)
        print(f"Created connection: {connection['name']} ({connection['id']})")
    else:
        print(f"Reusing connection: {connection['name']} ({connection['id']})")
    connection_id = connection["id"]

    status, body = call("POST", f"/connections/{connection_id}/test")
    tested = require(status, body)
    print(f"Connection test: {'ok' if tested['ok'] else 'failed'} — {tested['message']}")

    status, body = call(
        "PUT", f"/projects/{project_id}/connection", {"connectionId": connection_id}
    )
    require(status, body)
    print(f"Linked connection to project: {project['name']} ({project_id})")

    status, body = call(
        "POST", "/evaluations/runs", {"project_id": project_id, "connection_id": connection_id}
    )
    baseline = require(status, body, 201)
    failed = [result["title"] for result in baseline["results"] if not result["passed"]]
    print(
        f"\nBaseline run {baseline['id']}: {baseline['score']}/100 "
        f"({baseline['passed']} passed, {baseline['failed']} failed, simulated={baseline['is_simulated']})"
    )
    for title in failed:
        print(f"  FAIL  {title}")
    for issue in baseline["issues"]:
        print(f"  FIX   {issue['recommendation']['title']}")

    status, body = call(
        "POST", f"/evaluations/runs/{baseline['id']}/apply-fix", {"apply_all": True}
    )
    verified = require(status, body, 201)
    delta = verified["score"] - baseline["score"]
    print(
        f"\nVerified run {verified['id']}: {verified['score']}/100 "
        f"(previous {verified['previous_score']}, change {delta:+d})"
    )
    for fix in verified["applied_fixes"]:
        print(f"  Applied: {fix['title']}")

    _, summary = call("GET", "/evaluations/summary")
    print(
        f"\nDashboard summary: {summary['total_runs']} runs, average score "
        f"{summary['average_score']}/100, pass rate {summary['pass_rate']}%, "
        f"open issues {len(summary['open_issues'])}"
    )
    print("Open http://127.0.0.1:3000/projects/" + project_id + " to see the run history.")


if __name__ == "__main__":
    main()
