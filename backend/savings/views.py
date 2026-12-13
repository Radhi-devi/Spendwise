from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from config.permissions import IsOwner
from .models import SavingsGoal
from .serializers import SavingsContributionSerializer, SavingsGoalSerializer


class SavingsGoalViewSet(viewsets.ModelViewSet):
    serializer_class = SavingsGoalSerializer
    permission_classes = [IsAuthenticated, IsOwner]
    filterset_fields = ["status"]
    search_fields = ["name", "notes"]
    ordering_fields = ["target_date", "target_amount", "current_amount", "created_at"]

    def get_queryset(self):
        return (
            SavingsGoal.objects.filter(user=self.request.user)
            .prefetch_related("contributions__account")
        )

    @action(detail=True, methods=["post"], url_path="contribute")
    def contribute(self, request, pk=None):
        goal = self.get_object()
        serializer = SavingsContributionSerializer(
            data=request.data,
            context={"request": request, "goal": goal},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        goal.refresh_from_db()
        return Response(SavingsGoalSerializer(goal).data, status=status.HTTP_201_CREATED)
