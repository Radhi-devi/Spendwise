from rest_framework import permissions


class IsOwner(permissions.BasePermission):
    """Ensure the authenticated user owns the requested object."""

    def has_object_permission(self, request, view, obj):
        owner = getattr(obj, "user", None)
        if owner is None and hasattr(obj, "goal"):
            owner = obj.goal.user
        return owner == request.user
