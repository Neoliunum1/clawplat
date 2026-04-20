# -*- coding: utf-8 -*-
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from datetime import datetime
from pathlib import Path

_SCRIPT_DIR = Path(__file__).parent.resolve()
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))

from uploader.xiaohongshu_uploader.main import xiaohongshu_cookie_gen


def _read_status(status_file: Path) -> dict:
    if not status_file.exists():
        return {}
    try:
        return json.loads(status_file.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _write_status(status_file: Path, payload: dict) -> None:
    current = _read_status(status_file)
    current.update({k: v for k, v in payload.items() if v not in (None, "")})
    current["updated_at"] = datetime.now().isoformat(timespec="seconds")
    status_file.parent.mkdir(parents=True, exist_ok=True)
    status_file.write_text(json.dumps(current, ensure_ascii=False, indent=2), encoding="utf-8")


async def _run(args: argparse.Namespace) -> int:
    status_file = Path(args.status_file)

    def on_qrcode(qrcode_info: dict):
        _write_status(
            status_file,
            {
                "session_id": args.session_id,
                "account_id": args.account_id,
                "status": "pending",
                "message": "请使用小红书 App 扫描二维码登录",
                "qr_image": qrcode_info.get("image_data_url", ""),
            },
        )

    _write_status(
        status_file,
        {
            "session_id": args.session_id,
            "account_id": args.account_id,
            "status": "starting",
            "message": "正在打开小红书登录页",
        },
    )

    result = await xiaohongshu_cookie_gen(
        account_file=args.cookie_file,
        qrcode_callback=on_qrcode,
        headless=args.headless,
    )

    qrcode_info = result.get("qrcode") or {}
    final_status = "logged_in" if result.get("success") else result.get("status", "failed")
    payload = {
        "session_id": args.session_id,
        "account_id": args.account_id,
        "status": final_status,
        "message": result.get("message", ""),
        "current_url": result.get("current_url", ""),
        "qr_image": qrcode_info.get("image_data_url", ""),
    }
    if not result.get("success"):
        payload["error"] = result.get("message", "登录失败")
    _write_status(status_file, payload)
    return 0 if result.get("success") else 1


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="OpenClaw 小红书扫码登录 worker")
    parser.add_argument("--session-id", required=True)
    parser.add_argument("--account-id", required=True)
    parser.add_argument("--cookie-file", required=True)
    parser.add_argument("--status-file", required=True)
    parser.add_argument("--headless", action="store_true", default=True)
    parser.add_argument("--headed", dest="headless", action="store_false")
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    try:
        return asyncio.run(_run(args))
    except Exception as exc:
        _write_status(
            Path(args.status_file),
            {
                "session_id": args.session_id,
                "account_id": args.account_id,
                "status": "failed",
                "error": str(exc),
                "message": str(exc),
            },
        )
        print(json.dumps({"success": False, "error": str(exc)}, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
