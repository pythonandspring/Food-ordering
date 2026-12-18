from django.http import JsonResponse


class HealthCheckMiddleware:
    """Respond 200 to /health probes before Django's Host header or SSL checks run."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path in {"/health", "/health/"}:
            return JsonResponse({"status": "ok"})
        return self.get_response(request)
