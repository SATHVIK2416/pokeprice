#!/usr/bin/env python3
"""
fetch_digital_scans.py — Download clean Pokémon card scans from the TCGdex API.

TCGdex is a free, open-source Pokémon TCG database that provides high-quality
card artwork for every card ever printed. This script crawls all available sets
and cards, downloading the clean 2D scans to a structured directory.

Directory structure:
    training/data/{set_id}_{set_name}/
        {card_number}_{card_name}.png

Usage:
    python fetch_digital_scans.py                          # full crawl
    python fetch_digital_scans.py --sets base1,base2       # specific sets only
    python fetch_digital_scans.py --limit-sets 5            # first N sets
    python fetch_digital_scans.py --limit-cards-per-set 10  # sample mode

Requirements:
    pip install requests tqdm aiohttp aiofiles
"""

import argparse
import asyncio
import ipaddress
import json
import logging
import os
import re
import socket
import sys
import time
from functools import lru_cache
from pathlib import Path
from typing import Optional
from urllib.parse import urlsplit

import aiofiles
import aiohttp
import requests
from tqdm.asyncio import tqdm_asyncio

# ──────────────────────────────────────────────────────────────────────
# Configuration
# ──────────────────────────────────────────────────────────────────────

TCGDEX_API_BASE = "https://api.tcgdex.net/v2/en"
DATA_DIR = Path(__file__).resolve().parent / "data"

# TCGdex rate-limits politely; keep concurrency reasonable
MAX_CONCURRENT_DOWNLOADS = 8
REQUEST_TIMEOUT = 30  # seconds
RETRY_COUNT = 3
RETRY_DELAY = 1.0  # seconds
MAX_JSON_BYTES = 8 * 1024 * 1024
MAX_IMAGE_BYTES = 20 * 1024 * 1024
ALLOWED_IMAGE_HOSTS = frozenset({"assets.tcgdex.net"})


@lru_cache(maxsize=64)
def _host_is_safe(host: str) -> bool:
    try:
        addresses = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    except OSError:
        return False
    for address in addresses:
        try:
            ip = ipaddress.ip_address(address[4][0])
        except ValueError:
            return False
        if (
            ip.is_private
            or ip.is_loopback
            or ip.is_link_local
            or ip.is_reserved
            or ip.is_multicast
            or ip.is_unspecified
        ):
            return False
    return bool(addresses)


def _is_allowed_image_url(url: str) -> bool:
    try:
        parsed = urlsplit(url)
    except ValueError:
        return False
    if parsed.scheme != "https" or not parsed.hostname:
        return False
    try:
        if parsed.username or parsed.password or parsed.port not in (None, 443):
            return False
    except ValueError:
        return False
    host = parsed.hostname.lower().rstrip(".")
    return host in ALLOWED_IMAGE_HOSTS and _host_is_safe(host)


def _safe_component(value: object, max_length: int = 96) -> str:
    text = re.sub(r"[^A-Za-z0-9_-]+", "_", str(value or ""))
    text = text.strip("._-")[:max_length]
    if not text or set(text) <= {".", "_", "-"}:
        return ""
    return text


def _inside(root: Path, candidate: Path) -> bool:
    try:
        return os.path.commonpath([str(root.resolve()), str(candidate.resolve())]) == str(
            root.resolve()
        )
    except (OSError, ValueError):
        return False


def _read_capped_response(response, max_bytes: int) -> bytes:
    content_length = response.headers.get("Content-Length")
    if content_length:
        try:
            length = int(content_length)
        except (TypeError, ValueError) as exc:
            raise ValueError("invalid content length") from exc
        if length > max_bytes:
            raise ValueError("response too large")
    body = bytearray()
    for chunk in response.iter_content(chunk_size=64 * 1024):
        if not chunk:
            continue
        body.extend(chunk)
        if len(body) > max_bytes:
            raise ValueError("response too large")
    return bytes(body)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[logging.StreamHandler(sys.stdout)],
)
logger = logging.getLogger(__name__)


# ──────────────────────────────────────────────────────────────────────
# TCGdex API helpers (sync — used for discovery)
# ──────────────────────────────────────────────────────────────────────

def fetch_json(url: str, timeout: int = REQUEST_TIMEOUT) -> dict | list:
    """Fetch JSON from a fixed TCGdex URL with retries and a response cap."""
    parsed = urlsplit(url)
    if parsed.scheme != "https" or parsed.hostname != "api.tcgdex.net":
        raise ValueError("Unexpected metadata host")
    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError("Unexpected metadata URL") from exc
    if parsed.username or parsed.password or port not in (None, 443):
        raise ValueError("Unexpected metadata URL")
    for attempt in range(1, RETRY_COUNT + 1):
        try:
            with requests.get(
                url,
                timeout=timeout,
                allow_redirects=False,
                stream=True,
            ) as resp:
                if 300 <= resp.status_code < 400:
                    raise requests.RequestException("redirect response rejected")
                resp.raise_for_status()
                return json.loads(_read_capped_response(resp, MAX_JSON_BYTES))
        except (requests.RequestException, ValueError, TypeError) as exc:
            if attempt == RETRY_COUNT:
                raise
            logger.warning("Retry %d/%d for metadata: %s", attempt, RETRY_COUNT, type(exc).__name__)
            time.sleep(RETRY_DELAY * attempt)
    raise RuntimeError("Unreachable metadata endpoint")


def discover_sets(max_sets: Optional[int] = None, set_filter: Optional[list[str]] = None) -> list[dict]:
    """Return metadata for all sets (or a filtered subset)."""
    logger.info("Discovering available sets from TCGdex ...")
    all_sets: list[dict] = fetch_json(f"{TCGDEX_API_BASE}/sets")

    if set_filter:
        filter_lower = {s.lower() for s in set_filter}
        all_sets = [s for s in all_sets if s.get("id", "").lower() in filter_lower]
        logger.info("Filtered to %d requested set(s).", len(all_sets))

    if max_sets:
        all_sets = all_sets[:max_sets]
        logger.info("Limited to first %d set(s).", max_sets)

    logger.info("Discovered %d set(s).", len(all_sets))
    return all_sets


def discover_cards_for_set(set_id: str) -> list[dict]:
    """Return all card metadata for a given set."""
    if not isinstance(set_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", set_id):
        return []
    logger.debug("Fetching card list for set %s ...", set_id)
    set_data = fetch_json(f"{TCGDEX_API_BASE}/sets/{set_id}")
    if isinstance(set_data, dict):
        cards = set_data.get("cards", [])
        return cards if isinstance(cards, list) else []
    return []


# ──────────────────────────────────────────────────────────────────────
# Async download helpers
# ──────────────────────────────────────────────────────────────────────

async def download_card_image(
    session: aiohttp.ClientSession,
    card: dict,
    set_name: str,
    set_dir: Path,
    semaphore: asyncio.Semaphore,
) -> bool:
    """
    Download a single card's high-resolution image.

    TCGdex provides images in two qualities:
        - image (low-res, always available)
        - image_high (preferred, may not exist for some cards)

    Returns True on success, False on failure.
    """
    card_id = card.get("id", "unknown") if isinstance(card, dict) else "unknown"
    image_url = (
        card.get("image_high") or card.get("image")
        if isinstance(card, dict)
        else None
    )

    if not image_url or not isinstance(image_url, str):
        logger.warning("No image URL for card %s — skipping", card_id)
        return False

    card_number = _safe_component(
        card.get("localId", card_id) if isinstance(card, dict) else card_id, 32
    )
    card_name = _safe_component(card.get("name", "Unknown") if isinstance(card, dict) else "Unknown", 96)
    if not card_number or not card_name:
        logger.warning("Unsafe card filename for %s — skipping", card_id)
        return False
    safe_name = f"{card_number}_{card_name}"
    filename = f"{safe_name}.png"
    filepath = set_dir / filename
    if not _inside(set_dir, filepath) or filepath.is_symlink():
        logger.warning("Unsafe output path for card %s — skipping", card_id)
        return False

    if image_url.startswith("//"):
        image_url = f"https:{image_url}"
    if "assets.tcgdex.net" in image_url and not image_url.lower().endswith(
        (".png", ".webp", ".jpg", ".jpeg")
    ):
        image_url = f"{image_url.rstrip('/')}/high.png"

    if not _is_allowed_image_url(image_url):
        logger.warning("Rejected non-TCGdex image URL for %s", card_id)
        return False

    async with semaphore:
        for attempt in range(1, RETRY_COUNT + 1):
            try:
                async with session.get(
                    image_url,
                    timeout=aiohttp.ClientTimeout(total=REQUEST_TIMEOUT),
                    allow_redirects=False,
                ) as resp:
                    if resp.status == 404:
                        logger.debug("Image not found (404) for %s — skipping", card_name)
                        return False
                    if 300 <= resp.status < 400:
                        logger.warning("Rejected image redirect for %s", card_id)
                        return False
                    resp.raise_for_status()
                    content_length = resp.headers.get("Content-Length")
                    if content_length:
                        try:
                            declared_length = int(content_length)
                        except (TypeError, ValueError):
                            logger.warning("Invalid image length for %s — skipping", card_id)
                            return False
                        if declared_length > MAX_IMAGE_BYTES:
                            logger.warning("Image too large for %s — skipping", card_id)
                            return False
                    data = bytearray()
                    async for chunk in resp.content.iter_chunked(64 * 1024):
                        if not chunk:
                            continue
                        data.extend(chunk)
                        if len(data) > MAX_IMAGE_BYTES:
                            logger.warning("Image too large for %s — skipping", card_id)
                            return False

                try:
                    async with aiofiles.open(filepath, "xb") as f:
                        await f.write(bytes(data))
                except FileExistsError:
                    logger.debug("Image already exists for %s", card_id)
                    return True

                logger.debug("Downloaded %s (%d bytes)", filename, len(data))
                return True

            except (aiohttp.ClientError, asyncio.TimeoutError, OSError, ValueError) as exc:
                if attempt == RETRY_COUNT:
                    logger.error(
                        "Failed to download %s after %d attempts: %s",
                        card_name,
                        RETRY_COUNT,
                        type(exc).__name__,
                    )
                    return False
                logger.debug("Retry %d/%d for %s ...", attempt, RETRY_COUNT, card_name)
                await asyncio.sleep(RETRY_DELAY * attempt)

    return False


async def download_set_images(
    session: aiohttp.ClientSession,
    set_info: dict,
    cards: list[dict],
    semaphore: asyncio.Semaphore,
    limit_cards: Optional[int] = None,
) -> tuple[int, int]:
    """Download all card images for one set. Returns (success, total)."""
    set_id = set_info.get("id", "unknown") if isinstance(set_info, dict) else "unknown"
    set_name_value = (
        set_info.get("name", set_id) if isinstance(set_info, dict) else set_id
    )
    safe_set_id = _safe_component(set_id, 32)
    safe_set_name = _safe_component(set_name_value, 64)
    if not safe_set_id or not safe_set_name:
        logger.warning("Skipping unsafe set metadata: %s", set_id)
        return 0, 0
    set_name = safe_set_name
    set_dir = DATA_DIR / f"{safe_set_id}_{safe_set_name}"
    if not _inside(DATA_DIR, set_dir):
        logger.warning("Skipping set path outside data directory: %s", set_id)
        return 0, 0
    set_dir.mkdir(parents=True, exist_ok=True)

    if limit_cards:
        cards = cards[:limit_cards]

    tasks = [
        download_card_image(session, card, set_name, set_dir, semaphore)
        for card in cards
    ]

    results = await tqdm_asyncio.gather(
        *tasks,
        desc=f"  {set_name}",
        unit="card",
    )

    success = sum(1 for r in results if r)
    total = len(results)
    logger.info("Set %s: %d/%d downloaded", set_name, success, total)
    return success, total


def save_manifest(sets_data: list[dict], total_cards: int) -> None:
    """Save a small manifest file describing what was downloaded."""
    manifest = {
        "source": "TCGdex API v2",
        "downloaded_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "total_sets": len(sets_data),
        "total_cards": total_cards,
        "sets": [
            {
                "id": s.get("id"),
                "name": s.get("name"),
                "card_count": s.get("cardCount", {}).get("official", 0),
            }
            for s in sets_data
        ],
    }
    manifest_path = DATA_DIR / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    logger.info("Manifest saved -> %s", manifest_path)


# ──────────────────────────────────────────────────────────────────────
# Main entry point
# ──────────────────────────────────────────────────────────────────────

async def main():
    parser = argparse.ArgumentParser(
        description="Download Pokémon card scans from TCGdex",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument(
        "--sets",
        type=str,
        nargs="*",
        help="Specific set IDs to download (e.g. base1 swsh1). Default: all sets.",
    )
    parser.add_argument(
        "--limit-sets",
        type=int,
        default=None,
        help="Limit to the first N sets. Useful for testing.",
    )
    parser.add_argument(
        "--limit-cards-per-set",
        type=int,
        default=None,
        help="Limit to the first N cards per set. Useful for testing.",
    )
    parser.add_argument(
        "--concurrency",
        type=int,
        default=MAX_CONCURRENT_DOWNLOADS,
        help=f"Max concurrent downloads (default: {MAX_CONCURRENT_DOWNLOADS}).",
    )
    args = parser.parse_args()

    # ── Discover sets ─────────────────────────────────────────────
    sets_data = discover_sets(
        max_sets=args.limit_sets,
        set_filter=args.sets if args.sets else None,
    )

    if not sets_data:
        logger.error("No sets found. Check your filters.")
        sys.exit(1)

    # ── Discover cards for each set ─────────────────────────────
    set_card_map: dict[str, tuple[dict, list[dict]]] = {}
    total_cards_discovered = 0

    for s in sets_data:
        set_id = s["id"]
        try:
            cards = discover_cards_for_set(set_id)
        except Exception as exc:
            logger.error("Failed to discover cards for set %s: %s", set_id, type(exc).__name__)
            continue

        set_card_map[set_id] = (s, cards)
        total_cards_discovered += len(cards)
        logger.info("Set %-20s -> %4d cards", s.get("name", set_id), len(cards))

    logger.info(
        "Total: %d sets, %d cards to download", len(set_card_map), total_cards_discovered
    )

    # ── Download images (async) ──────────────────────────────────
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    semaphore = asyncio.Semaphore(max(1, min(args.concurrency, MAX_CONCURRENT_DOWNLOADS)))

    async with aiohttp.ClientSession() as session:
        total_success = 0
        total_all = 0

        for set_id, (set_info, cards) in set_card_map.items():
            success, count = await download_set_images(
                session,
                set_info,
                cards,
                semaphore,
                limit_cards=args.limit_cards_per_set,
            )
            total_success += success
            total_all += count

    # ── Save manifest ────────────────────────────────────────────
    save_manifest(sets_data, total_success)

    logger.info(
        "Done. Downloaded %d/%d card images across %d set(s).",
        total_success,
        total_all,
        len(set_card_map),
    )


if __name__ == "__main__":
    asyncio.run(main())
