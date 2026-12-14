# 프로젝트 폴더 트리를 생성하고 기존 파일을 확장자별로 분류·이동하는 CLI 스크립트
import argparse, json, os, re, shutil, sys, unicodedata
from datetime import datetime
from pathlib import Path

PRESETS = {
    "design": {
        "label": "디자인",
        "tree": [
            "00_자료", "01_기획", "02_레퍼런스",
            "03_소스/이미지", "03_소스/폰트", "03_소스/로고",
            "04_작업파일/ai", "04_작업파일/psd", "04_작업파일/indd",
            "04_작업파일/98_history",
            "05_시안", "06_최종납품", "99_보관",
        ],
        "ext": {
            ".ai": "04_작업파일/ai", ".eps": "04_작업파일/ai", ".svg": "04_작업파일/ai",
            ".psd": "04_작업파일/psd", ".psb": "04_작업파일/psd",
            ".indd": "04_작업파일/indd", ".idml": "04_작업파일/indd",
            ".jpg": "03_소스/이미지", ".jpeg": "03_소스/이미지", ".png": "03_소스/이미지",
            ".tif": "03_소스/이미지", ".tiff": "03_소스/이미지", ".webp": "03_소스/이미지",
            ".otf": "03_소스/폰트", ".ttf": "03_소스/폰트", ".woff": "03_소스/폰트", ".woff2": "03_소스/폰트",
            ".pdf": "00_자료", ".doc": "00_자료", ".docx": "00_자료", ".hwp": "00_자료",
            ".xlsx": "00_자료", ".pptx": "00_자료", ".key": "00_자료",
            ".txt": "01_기획", ".md": "01_기획",
        },
    },
    "video": {
        "label": "영상",
        "tree": [
            "00_자료", "01_기획", "02_레퍼런스",
            "03_촬영원본/영상", "03_촬영원본/사진",
            "04_오디오/음악", "04_오디오/효과음", "04_오디오/나레이션",
            "05_그래픽",
            "06_프로젝트/premiere", "06_프로젝트/aftereffects", "06_프로젝트/resolve",
            "06_프로젝트/98_history",
            "07_렌더", "08_최종납품", "99_보관",
        ],
        "ext": {
            ".mp4": "03_촬영원본/영상", ".mov": "03_촬영원본/영상", ".mxf": "03_촬영원본/영상",
            ".avi": "03_촬영원본/영상", ".mkv": "03_촬영원본/영상", ".braw": "03_촬영원본/영상",
            ".r3d": "03_촬영원본/영상", ".insv": "03_촬영원본/영상",
            ".jpg": "03_촬영원본/사진", ".jpeg": "03_촬영원본/사진", ".png": "03_촬영원본/사진",
            ".dng": "03_촬영원본/사진", ".raw": "03_촬영원본/사진", ".cr2": "03_촬영원본/사진",
            ".arw": "03_촬영원본/사진", ".nef": "03_촬영원본/사진",
            ".wav": "04_오디오/음악", ".mp3": "04_오디오/음악", ".aiff": "04_오디오/음악",
            ".aif": "04_오디오/음악", ".flac": "04_오디오/음악", ".m4a": "04_오디오/음악",
            ".aep": "06_프로젝트/aftereffects",
            ".prproj": "06_프로젝트/premiere", ".psd": "05_그래픽", ".ai": "05_그래픽",
            ".drp": "06_프로젝트/resolve",
            ".srt": "01_기획", ".txt": "01_기획", ".md": "01_기획",
            ".doc": "00_자료", ".docx": "00_자료", ".hwp": "00_자료", ".pdf": "00_자료",
        },
    },
    "illust": {
        "label": "일러스트",
        "tree": [
            "00_자료", "01_기획", "02_레퍼런스", "03_스케치", "04_러프",
            "05_선화", "06_채색", "07_작업파일", "07_작업파일/98_history",
            "08_최종", "99_보관",
        ],
        "ext": {
            ".clip": "07_작업파일", ".psd": "07_작업파일", ".psb": "07_작업파일",
            ".procreate": "07_작업파일", ".sai2": "07_작업파일", ".kra": "07_작업파일",
            ".xcf": "07_작업파일", ".ai": "07_작업파일",
            ".png": "08_최종", ".jpg": "08_최종", ".jpeg": "08_최종",
            ".tif": "08_최종", ".tiff": "08_최종", ".webp": "08_최종",
            ".txt": "01_기획", ".md": "01_기획",
            ".pdf": "00_자료", ".doc": "00_자료", ".docx": "00_자료", ".hwp": "00_자료",
        },
    },
    "mediaart": {
        "label": "미디어아트",
        "tree": [
            "00_자료", "01_기획", "02_레퍼런스",
            "03_코드/src", "03_코드/lib", "03_코드/98_history",
            "04_셰이더",
            "05_에셋/텍스처", "05_에셋/모델", "05_에셋/폰트",
            "06_사운드",
            "07_출력물/캡처", "07_출력물/렌더",
            "08_도큐멘테이션", "09_전시자료", "99_보관",
        ],
        "ext": {
            ".py": "03_코드/src", ".js": "03_코드/src", ".ts": "03_코드/src",
            ".html": "03_코드/src", ".css": "03_코드/src", ".cs": "03_코드/src",
            ".cpp": "03_코드/src", ".h": "03_코드/src", ".pde": "03_코드/src",
            ".toe": "03_코드/src", ".maxpat": "03_코드/src", ".json": "03_코드/lib",
            ".glsl": "04_셰이더", ".frag": "04_셰이더", ".vert": "04_셰이더",
            ".shader": "04_셰이더", ".hlsl": "04_셰이더", ".wgsl": "04_셰이더",
            ".png": "05_에셋/텍스처", ".jpg": "05_에셋/텍스처", ".jpeg": "05_에셋/텍스처",
            ".exr": "05_에셋/텍스처", ".hdr": "05_에셋/텍스처", ".tga": "05_에셋/텍스처",
            ".obj": "05_에셋/모델", ".fbx": "05_에셋/모델", ".gltf": "05_에셋/모델",
            ".glb": "05_에셋/모델", ".blend": "05_에셋/모델", ".stl": "05_에셋/모델",
            ".ply": "05_에셋/모델", ".abc": "05_에셋/모델",
            ".otf": "05_에셋/폰트", ".ttf": "05_에셋/폰트",
            ".wav": "06_사운드", ".mp3": "06_사운드", ".aiff": "06_사운드",
            ".aif": "06_사운드", ".flac": "06_사운드",
            ".mp4": "07_출력물/렌더", ".mov": "07_출력물/렌더",
            ".md": "08_도큐멘테이션", ".txt": "08_도큐멘테이션",
            ".pdf": "00_자료", ".doc": "00_자료", ".docx": "00_자료", ".hwp": "00_자료",
        },
    },
}

ILLEGAL = r'[<>:"/\\|?]'
SKIP_NAMES = {".DS_Store", "Thumbs.db", "desktop.ini", ".localized"}


def sanitize(name: str) -> str:
    """폴더/파일명에서 OS 금지 문자를 제거하고 * 는 x 로 치환한다."""
    name = unicodedata.normalize("NFC", name).strip()
    name = name.replace("*", "x").replace("×", "x")
    name = re.sub(ILLEGAL, "-", name)
    name = re.sub(r"\s+", " ", name).rstrip(". ")
    return name or "untitled"


def get_preset(key: str):
    if key not in PRESETS:
        sys.exit(f"[오류] 알 수 없는 프리셋 '{key}'. 사용 가능: {', '.join(PRESETS)}")
    return PRESETS[key]


def render_tree(preset_key: str, project: str) -> str:
    lines = [project + "/"]
    seen = set()
    for path in get_preset(preset_key)["tree"]:
        parts = path.split("/")
        for depth in range(len(parts)):
            sub = "/".join(parts[: depth + 1])
            if sub in seen:
                continue
            seen.add(sub)
            lines.append("  " * (depth + 1) + "└ " + parts[depth] + "/")
    return "\n".join(lines)


def cmd_plan(a):
    print(render_tree(a.preset, sanitize(a.name)))


def cmd_create(a):
    preset = get_preset(a.preset)
    root = Path(a.root).expanduser()
    if not root.is_dir():
        sys.exit(f"[오류] 상위 경로가 없다. {root}")
    project = root / sanitize(a.name)
    if project.exists() and not a.merge:
        sys.exit(f"[오류] 이미 존재한다. {project}\n   덮어쓰지 않았다. --merge 를 붙이면 기존 폴더에 병합한다.")
    made = []
    for rel in preset["tree"]:
        target = project / rel
        if not target.exists():
            made.append(str(target))
        target.mkdir(parents=True, exist_ok=True)
    print(f"[완료] {project}")
    print(f"  새로 만든 폴더 {len(made)}개")
    print(json.dumps({"project": str(project)}, ensure_ascii=False))


def unique_path(dest: Path) -> Path:
    if not dest.exists():
        return dest
    stem, suf, n = dest.stem, dest.suffix, 2
    while True:
        cand = dest.with_name(f"{stem}_{n}{suf}")
        if not cand.exists():
            return cand
        n += 1


def cmd_sort(a):
    preset = get_preset(a.preset)
    src = Path(a.src).expanduser()
    dest_root = Path(a.dest).expanduser() if a.dest else src
    if not src.is_dir():
        sys.exit(f"[오류] 원본 폴더가 없다. {src}")
    if not dest_root.is_dir():
        sys.exit(f"[오류] 대상 폴더가 없다. {dest_root}")

    tree_dirs = {p.split("/")[0] for p in preset["tree"]}
    moves, skipped = [], []

    for entry in sorted(src.iterdir()):
        if entry.is_dir():
            if entry.name not in tree_dirs:
                skipped.append((entry.name, "폴더"))
            continue
        if entry.name in SKIP_NAMES or entry.name.startswith("."):
            continue
        sub = preset["ext"].get(entry.suffix.lower())
        if sub is None:
            skipped.append((entry.name, "미분류 확장자"))
            sub = "99_보관/_미분류"
        target_dir = dest_root / sub
        moves.append((entry, unique_path(target_dir / entry.name)))

    print(f"[분류 대상] {len(moves)}개 파일 → {dest_root}")
    for s, d in moves:
        print(f"  {s.name}  →  {d.relative_to(dest_root)}")
    if skipped:
        print(f"[건너뜀] {len(skipped)}개")
        for n, why in skipped:
            print(f"  {n}  ({why})")

    if not a.apply:
        print("\n※ 미리보기다. 실제로 옮기려면 --apply 를 붙여라.")
        return

    log = []
    for s, d in moves:
        d.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(s), str(d))
        log.append({"from": str(s), "to": str(d)})
    stamp = datetime.now().strftime("%y%m%d_%H%M%S")
    log_path = dest_root / f"_정리로그_{stamp}.json"
    log_path.write_text(json.dumps(log, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n[완료] {len(log)}개 이동")
    print(f"[되돌리기] python3 organize.py undo --log \"{log_path}\"")


def cmd_undo(a):
    log_path = Path(a.log).expanduser()
    if not log_path.is_file():
        sys.exit(f"[오류] 로그 파일이 없다. {log_path}")
    entries = json.loads(log_path.read_text(encoding="utf-8"))
    restored, missing = 0, []
    for e in reversed(entries):
        cur = Path(e["to"])
        if not cur.exists():
            missing.append(e["to"])
            continue
        orig = Path(e["from"])
        orig.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(cur), str(unique_path(orig)))
        restored += 1
    print(f"[되돌림] {restored}개 복구")
    if missing:
        print(f"[경고] {len(missing)}개는 원위치를 찾지 못했다 (이미 옮겨졌거나 삭제됨).")
        for m in missing:
            print(f"  {m}")


def main():
    p = argparse.ArgumentParser(description="프로젝트 폴더 생성 및 파일 분류")
    sp = p.add_subparsers(dest="cmd", required=True)

    q = sp.add_parser("plan", help="폴더 트리 미리보기")
    q.add_argument("--preset", required=True)
    q.add_argument("--name", required=True)
    q.set_defaults(func=cmd_plan)

    q = sp.add_parser("create", help="폴더 트리 생성")
    q.add_argument("--preset", required=True)
    q.add_argument("--name", required=True)
    q.add_argument("--root", required=True)
    q.add_argument("--merge", action="store_true")
    q.set_defaults(func=cmd_create)

    q = sp.add_parser("sort", help="기존 파일을 확장자별로 분류 이동")
    q.add_argument("--src", required=True)
    q.add_argument("--dest")
    q.add_argument("--preset", required=True)
    q.add_argument("--apply", action="store_true")
    q.set_defaults(func=cmd_sort)

    q = sp.add_parser("undo", help="정리로그로 이동 되돌리기")
    q.add_argument("--log", required=True)
    q.set_defaults(func=cmd_undo)

    a = p.parse_args()
    a.func(a)


if __name__ == "__main__":
    main()
