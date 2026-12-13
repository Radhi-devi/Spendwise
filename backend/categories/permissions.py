from rest_framework import permissions


class IsCategoryOwnerOrReadOnlySystem(permissions.BasePermission):
    """Allow reading system or own categories; only allow modifying own custom categories."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return obj.user is None or obj.user == request.user
        return obj.user == request.user and not obj.is_system
