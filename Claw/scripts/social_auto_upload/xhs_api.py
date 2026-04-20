# -*- coding: utf-8 -*-
"""
OpenClaw 小红书 API 封装
将 social-auto-upload 的核心功能封装为可被 Go 后端调用的 Python API。

使用方式:
    python -m scripts.social_auto_upload.xhs_api login  --account my_acc [--headless]
    python -m scripts.social_auto_upload.xhs_api check  --account my_acc
    python -m scripts.social_auto_upload.xhs_api upload-note --account my_acc --images a.jpg b.jpg --title "标题" --note "正文" [--tags "tag1,tag2"] [--schedule "2026-04-20 16:00"]
    python -m scripts.social_auto_upload.xhs_api upload-video --account my_acc --file video.mp4 --title "标题" --desc "描述" [--tags "tag1,tag2"]

所有路径都相对于本项目目录，无需指定外部路径。
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Sequence

# 确保 conf.py 的 BASE_DIR 被正确设置
# 通过在 sys.path 中插入本目录来解决 import 问题
_SCRIPT_DIR = Path(__file__).parent.resolve()
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))

from conf import BASE_DIR
from uploader.xiaohongshu_uploader.main import (
    XIAOHONGSHU_PUBLISH_STRATEGY_IMMEDIATE,
    XIAOHONGSHU_PUBLISH_STRATEGY_SCHEDULED,
    XiaoHongShuNote,
    XiaoHongShuVideo,
    cookie_auth,
    xiaohongshu_setup,
)

SCHEDULE_FORMAT = "%Y-%m-%d %H:%M"


def resolve_account_file(account_name: str) -> Path:
    """根据账号名生成 cookie 文件路径，优先使用后端 data/cookies 目录。"""
    raw_path = Path(account_name)
    if raw_path.is_absolute() and raw_path.exists():
        return raw_path

    repo_root = BASE_DIR.parent.parent
    candidates = [
        repo_root / "data" / "cookies" / f"{account_name}.json",
        BASE_DIR / "cookies" / f"{account_name}.json",
        BASE_DIR / "cookies" / f"xiaohongshu_{account_name}.json",
    ]

    for candidate in candidates:
        if candidate.exists():
            candidate.parent.mkdir(exist_ok=True)
            return candidate

    primary = candidates[0]
    primary.parent.mkdir(parents=True, exist_ok=True)
    return primary


def parse_tags(raw_tags: str | None) -> list[str]:
    if not raw_tags:
        return []
    return [t.strip().lstrip("#") for t in raw_tags.split(",") if t.strip()]


# ========== 核心 API 函数 ==========

async def xhs_login(account_name: str, headless: bool = True) -> dict:
    """小红书扫码登录"""
    account_file = resolve_account_file(account_name)
    result = await xiaohongshu_setup(
        str(account_file), handle=True, return_detail=True, headless=headless
    )
    return result


async def xhs_check(account_name: str) -> bool:
    """检查小红书 Cookie 是否有效"""
    account_file = resolve_account_file(account_name)
    if not account_file.exists():
        return False
    return await cookie_auth(str(account_file))


async def xhs_upload_note(
    account_name: str,
    image_paths: list[str],
    title: str,
    note: str,
    tags: list[str] = None,
    schedule: str = None,
    headless: bool = True,
) -> dict:
    """发布小红书图文笔记"""
    account_file = resolve_account_file(account_name)
    is_ready = await xiaohongshu_setup(str(account_file), handle=False)
    if not is_ready:
        return {
            "success": False,
            "error": f"Cookie 不存在或已过期，请先登录: {account_file}",
        }

    publish_date = 0
    strategy = XIAOHONGSHU_PUBLISH_STRATEGY_IMMEDIATE
    if schedule:
        publish_date = datetime.strptime(schedule, SCHEDULE_FORMAT)
        strategy = XIAOHONGSHU_PUBLISH_STRATEGY_SCHEDULED

    app = XiaoHongShuNote(
        image_paths=image_paths,
        title=title,
        note=note,
        tags=tags or [],
        publish_date=publish_date,
        account_file=str(account_file),
        publish_strategy=strategy,
        headless=headless,
    )
    try:
        await app.main()
        return {"success": True, "message": "图文笔记发布成功"}
    except Exception as e:
        return {"success": False, "error": str(e)}


async def xhs_upload_video(
    account_name: str,
    video_path: str,
    title: str,
    desc: str = "",
    tags: list[str] = None,
    thumbnail_path: str = None,
    schedule: str = None,
    headless: bool = True,
) -> dict:
    """发布小红书视频"""
    account_file = resolve_account_file(account_name)
    is_ready = await xiaohongshu_setup(str(account_file), handle=False)
    if not is_ready:
        return {
            "success": False,
            "error": f"Cookie 不存在或已过期，请先登录: {account_file}",
        }

    publish_date = 0
    strategy = XIAOHONGSHU_PUBLISH_STRATEGY_IMMEDIATE
    if schedule:
        publish_date = datetime.strptime(schedule, SCHEDULE_FORMAT)
        strategy = XIAOHONGSHU_PUBLISH_STRATEGY_SCHEDULED

    app = XiaoHongShuVideo(
        title=title,
        file_path=video_path,
        tags=tags or [],
        publish_date=publish_date,
        account_file=str(account_file),
        desc=desc,
        thumbnail_path=thumbnail_path,
        publish_strategy=strategy,
        headless=headless,
    )
    try:
        await app.main()
        return {"success": True, "message": "视频发布成功"}
    except Exception as e:
        return {"success": False, "error": str(e)}


# ========== CLI 入口 ==========


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="xhs_api", description="OpenClaw 小红书 API")
    actions = parser.add_subparsers(dest="action", required=True)

    # login
    login_p = actions.add_parser("login", help="扫码登录小红书")
    login_p.add_argument("--account", required=True)
    login_p.add_argument("--headless", action="store_true", default=True)
    login_p.add_argument("--headed", dest="headless", action="store_false")

    # check
    check_p = actions.add_parser("check", help="检查 Cookie 有效性")
    check_p.add_argument("--account", required=True)

    # upload-note
    note_p = actions.add_parser("upload-note", help="发布图文笔记")
    note_p.add_argument("--account", required=True)
    note_p.add_argument("--images", required=True, nargs="+")
    note_p.add_argument("--title", required=True)
    note_p.add_argument("--note", default="")
    note_p.add_argument("--tags", default="")
    note_p.add_argument("--schedule", default="")
    note_p.add_argument("--headless", action="store_true", default=True)

    # upload-video
    video_p = actions.add_parser("upload-video", help="发布视频")
    video_p.add_argument("--account", required=True)
    video_p.add_argument("--file", required=True)
    video_p.add_argument("--title", required=True)
    video_p.add_argument("--desc", default="")
    video_p.add_argument("--tags", default="")
    video_p.add_argument("--thumbnail", default="")
    video_p.add_argument("--schedule", default="")
    video_p.add_argument("--headless", action="store_true", default=True)

    return parser


async def dispatch(args: argparse.Namespace) -> int:
    if args.action == "login":
        result = await xhs_login(args.account, headless=args.headless)
        print(json.dumps(result, ensure_ascii=False, default=str))
        return 0 if result.get("success") else 1

    if args.action == "check":
        is_valid = await xhs_check(args.account)
        print(json.dumps({"valid": is_valid}))
        return 0 if is_valid else 1

    if args.action == "upload-note":
        result = await xhs_upload_note(
            account_name=args.account,
            image_paths=args.images,
            title=args.title,
            note=args.note,
            tags=parse_tags(args.tags),
            schedule=args.schedule or None,
            headless=args.headless,
        )
        print(json.dumps(result, ensure_ascii=False))
        return 0 if result["success"] else 1

    if args.action == "upload-video":
        result = await xhs_upload_video(
            account_name=args.account,
            video_path=args.file,
            title=args.title,
            desc=args.desc,
            tags=parse_tags(args.tags),
            thumbnail_path=args.thumbnail or None,
            schedule=args.schedule or None,
            headless=args.headless,
        )
        print(json.dumps(result, ensure_ascii=False))
        return 0 if result["success"] else 1

    return 1


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(list(argv) if argv is not None else None)
    try:
        return asyncio.run(dispatch(args))
    except Exception as exc:
        print(json.dumps({"success": False, "error": str(exc)}, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
