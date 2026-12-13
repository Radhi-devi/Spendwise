from rest_framework.views import exception_handler


def custom_exception_handler(exc, context):
    """Normalize DRF error responses with a consistent envelope."""
    response = exception_handler(exc, context)
    if response is not None:
        if isinstance(response.data, dict) and "detail" in response.data:
            message = response.data["detail"]
        elif isinstance(response.data, dict):
            message = "Validation failed."
        else:
            message = "Request failed."
        response.data = {
            "status_code": response.status_code,
            "message": str(message),
            "errors": response.data,
        }
    return response
