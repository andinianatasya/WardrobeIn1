class ApiError(Exception):
    """Galat yang diubah menjadi respons JSON {"detail": ...} oleh main.py."""
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status, self.detail = status, detail
