import os
from pydantic import BaseModel


class Settings(BaseModel):
    PROJECT_NAME: str = "Faheem V2 Adversarial RL Engine"
    API_V1_STR: str = "/api/v1"
    RESET_PASSWORD: str = os.environ.get("AI_RESET_PASSWORD", "123123")

    # RL settings
    BASE_STEP_PENALTY: float = 0.01

    # Conversation Termination & Detector Wait Penalty
    MAX_TURNS: int = 8
    WAIT_PENALTY: float = 0.03
    DETECTOR_STOP_THRESHOLD: float = 0.56

    # Alternating Curriculum & Checkpoints (60% Detector <-> 55% Writer)
    SLIDING_WINDOW_SIZE: int = 10
    DETECTOR_TARGET_ACCURACY: float = 60.0
    WRITER_TARGET_ACCURACY: float = 55.0


settings = Settings()
