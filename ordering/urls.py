from django.conf import settings
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve

from .views import spa_index


def health_view(request):
    return JsonResponse({"status": "ok"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("health", health_view, name="health"),
    path("health/", health_view, name="health-slash"),
    # Modern API used by the React app
    path("api/v1/", include("api.urls")),
    # Legacy DRF viewsets + API docs (kept for backwards compatibility)
    path("api/", include("ordering.api.urls")),
    # Serve user-uploaded media in production (Render has no separate web server)
    re_path(
        r"^media/(?P<path>.*)$",
        serve,
        {"document_root": settings.MEDIA_ROOT},
    ),
    # React single-page application (catch-all for client-side routing)
    re_path(r"^.*$", spa_index, name="spa"),
]
