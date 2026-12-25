import os
from pathlib import Path

from sarvamai import SarvamAI


def load_api_key() -> str:
    key = os.environ.get("SARVAM_API_KEY", "").strip()
    if key:
        return key

    env_path = Path(__file__).with_name(".env")
    if env_path.exists():
        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, value = line.split("=", 1)
            if name.strip() == "SARVAM_API_KEY":
                key = value.strip().strip("\"'")
                if key:
                    return key

    raise SystemExit(
        "Missing SARVAM_API_KEY. Add `SARVAM_API_KEY=your_key` to .env or set it in your environment."
    )


def main() -> None:
    client = SarvamAI(api_subscription_key=load_api_key())
    response = client.chat.completions(
        model="sarvam-105b",
        messages=[
            {
                "role": "user",
                "content": "Say hello in one sentence and share one quick tip for learning a new skill.",
            }
        ],
    )
    print(response.choices[0].message.content)


if __name__ == "__main__":
    main()
