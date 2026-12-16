from django.conf import settings
from django.http import HttpResponse, JsonResponse


def spa_index(request):
    """Serve the built React single-page application."""
    if request.path.startswith(("/api/", "/admin/", "/static/", "/media/")):
        return JsonResponse({"detail": "Not found."}, status=404)

    index_file = settings.FRONTEND_DIST / "index.html"
    if index_file.exists():
        return HttpResponse(
            index_file.read_text(encoding="utf-8"),
            content_type="text/html; charset=utf-8",
        )

    return HttpResponse(
        """
        <!doctype html>
        <html>
          <head><title>InFOODsys</title></head>
          <body style="font-family: system-ui; padding: 40px; line-height: 1.6">
            <h1>InFOODsys frontend is not built yet</h1>
            <p>Run the following commands from the project root, then reload this page:</p>
            <pre>cd frontend
npm install
npm run build</pre>
            <p>Or run <code>npm run dev</code> inside <code>frontend/</code> for live development.</p>
          </body>
        </html>
        """,
        status=503,
    )
