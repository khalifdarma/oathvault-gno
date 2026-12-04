import asyncio
import os
import subprocess
import sys

# Reuse edge-tts installed on D: from Codegeist pipeline
sys.path.insert(0, r"D:\hackathon\projects\codegeist-2026\.media-libs")

import edge_tts
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

ROOT = r"D:\hackathon\projects\oathvault-gno"
SHOTS = os.path.join(ROOT, "docs", "screenshots")
OUT_DIR = os.path.join(ROOT, "media")
TMP_DIR = os.path.join(OUT_DIR, "tmp_segments")
os.makedirs(TMP_DIR, exist_ok=True)

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = "en-US-AndrewNeural"
W, H = 1920, 1080

FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_REG = r"C:\Windows\Fonts\segoeui.ttf"
FONT_MONO = r"C:\Windows\Fonts\consolab.ttf"


def load_font(path, size):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def fit_screenshot(img_path, box_w, box_h):
    im = Image.open(img_path).convert("RGB")
    iw, ih = im.size
    # Prefer crisp top-aligned width fit so tall full-page screenshots stay razor-sharp
    scale = box_w / iw
    new_w = box_w
    new_h = int(ih * scale)
    resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)
    if new_h > box_h:
        resized = resized.crop((0, 0, box_w, box_h))
    else:
        canvas = Image.new("RGB", (box_w, box_h), (247, 245, 240))
        y_off = (box_h - new_h) // 2
        canvas.paste(resized, (0, y_off))
        resized = canvas
    return resized


def make_title_card(out_path, badge, title, subtitle, bullets):
    img = Image.new("RGB", (W, H), (14, 17, 21))
    draw = ImageDraw.Draw(img)

    # Top accent hairline
    draw.rectangle([0, 0, W, 8], fill=(74, 222, 128))
    # Subtle grid box on right
    draw.rounded_rectangle([1260, 150, 1810, 930], radius=16, fill=(22, 27, 34), outline=(43, 52, 66), width=2)

    f_badge = load_font(FONT_MONO, 26)
    f_title = load_font(FONT_BOLD, 76)
    f_sub = load_font(FONT_REG, 34)
    f_b = load_font(FONT_REG, 30)
    f_mono = load_font(FONT_MONO, 24)

    # Badge pill
    draw.rounded_rectangle([110, 150, 560, 206], radius=10, fill=(18, 43, 29), outline=(74, 222, 128), width=2)
    draw.text((134, 163), badge, fill=(134, 239, 172), font=f_badge)

    draw.text((110, 245), title, fill=(243, 244, 246), font=f_title)
    # Wrap subtitle cleanly
    y = 365
    for line in subtitle:
        draw.text((110, y), line, fill=(184, 193, 206), font=f_sub)
        y += 48

    y += 35
    for b in bullets:
        draw.rounded_rectangle([110, y + 12, 126, y + 28], radius=3, fill=(74, 222, 128))
        draw.text((150, y), b, fill=(243, 244, 246), font=f_b)
        y += 62

    # Right summary ledger card
    draw.text((1305, 195), "LIVE ONYX-1 PROOF", fill=(134, 239, 172), font=f_badge)
    stats = [
        ("Network", "Gno.land onyx-1"),
        ("Pure Package", "p/.../oathmath"),
        ("Escrow Realm", "r/.../oathvault"),
        ("Live Txs", "18 committed"),
        ("Deposited", "12.000001 GNOT"),
        ("Locked TVL", "5.300000 GNOT"),
        ("Vault Balance", "5.300000 GNOT"),
        ("Solvency", "100% BACKED (0 dust)"),
    ]
    sy = 270
    for k, v in stats:
        draw.text((1305, sy), k, fill=(148, 160, 178), font=f_mono)
        draw.text((1305, sy + 28), v, fill=(243, 244, 246), font=load_font(FONT_MONO, 26))
        draw.line([(1305, sy + 68), (1765, sy + 68)], fill=(43, 52, 66), width=1)
        sy += 80

    img.save(out_path, "PNG")


def make_slide(out_path, shot_path, step_label, heading, caption):
    img = Image.new("RGB", (W, H), (14, 17, 21))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, W, 6], fill=(74, 222, 128))

    f_step = load_font(FONT_MONO, 22)
    f_head = load_font(FONT_BOLD, 34)
    f_cap = load_font(FONT_REG, 24)

    draw.rounded_rectangle([54, 26, 260, 68], radius=8, fill=(18, 43, 29), outline=(74, 222, 128), width=1)
    draw.text((70, 34), step_label, fill=(134, 239, 172), font=f_step)
    draw.text((284, 24), heading, fill=(243, 244, 246), font=f_head)
    draw.text((54, 78), caption, fill=(184, 193, 206), font=f_cap)

    frame_x, frame_y, frame_w, frame_h = 54, 124, 1812, 912
    shot = fit_screenshot(shot_path, frame_w, frame_h)
    img.paste(shot, (frame_x, frame_y))
    draw.rectangle([frame_x, frame_y, frame_x + frame_w, frame_y + frame_h], outline=(43, 52, 66), width=2)

    img.save(out_path, "PNG")


def make_cover_banner():
    # Crisp 1500x1000 (3:2) cover banner for DoraHacks & README
    cw, ch = 1500, 1000
    img = Image.new("RGB", (cw, ch), (247, 245, 240))
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, cw, 12], fill=(20, 83, 45))

    f_badge = load_font(FONT_MONO, 24)
    f_title = load_font(FONT_BOLD, 64)
    f_sub = load_font(FONT_REG, 28)

    draw.rounded_rectangle([64, 48, 480, 96], radius=8, fill=(231, 244, 236))
    draw.text((84, 59), "GNO.LAND ONYX-1 LIVE REALM", fill=(20, 83, 45), font=f_badge)
    draw.text((64, 112), "OathVault", fill=(22, 22, 20), font=f_title)
    draw.text(
        (64, 192),
        "Milestone ugnot Escrow, SHA-256 Proofs, Zero-Dust Arbiter Splits & Live Solvency",
        fill=(75, 74, 68),
        font=f_sub,
    )

    shot = fit_screenshot(os.path.join(SHOTS, "03-cockpit-light.png"), 1372, 700)
    img.paste(shot, (64, 250))
    draw.rectangle([64, 250, 64 + 1372, 250 + 700], outline=(184, 176, 158), width=3)
    out = os.path.join(SHOTS, "cover-banner.png")
    img.save(out, "PNG")
    print("[COVER]", out)


SLIDES = [
    {
        "id": "01_intro",
        "kind": "title",
        "badge": "GNO.LAND ONYX-1 LIVE",
        "title": "OathVault",
        "subtitle": [
            "Milestone-Gated Native ugnot Escrow on Gno.land",
            "With SHA-256 Proofs, Zero-Dust Arbiter Splits & Live Solvency",
        ],
        "bullets": [
            "Reusable pure Gno library: gno.land/p/.../oathmath",
            "Stateful multi-route realm: gno.land/r/.../oathvault",
            "18 live onyx-1 transactions proving all 5 lifecycle states",
            "Zero-backend Companion Cockpit querying onyx-1 RPC live",
        ],
        "narration": (
            "Meet OathVault, a milestone-gated native ugnot escrow protocol deployed live on the Gno.land onyx-1 testnet. "
            "Simple invoice contracts settle in one transfer with no deliverables, no dispute protection, and no timeout recovery. "
            "OathVault solves this with a composable pure Gno math package, a stateful multi-route realm, and a zero-backend companion cockpit reading chain state directly from RPC."
        ),
    },
    {
        "id": "02_gnoweb_ledger",
        "kind": "shot",
        "shot": "01-gnoweb-live.png",
        "step": "01 / GNOWEB LIVE",
        "heading": "Multi-Route gnoweb Ledger & Live Solvency Proof",
        "caption": "https://onyx.testnets.gno.land/r/g1y0llaukthdxqpgs8s35nrwknyx94sd0vm9n94s/oathvault",
        "narration": (
            "Here is the live OathVault realm rendered directly by gnoweb on onyx-1. "
            "Every render computes live on-chain solvency using banker.NewReadonlyBanker against the realm's derived vault address. "
            "Across five live escrows and eighteen committed transactions, five point three zero GNOT of locked liabilities match five point three zero GNOT held in the vault bank to the exact micro-GNOT."
        ),
    },
    {
        "id": "03_gnoweb_escrow",
        "kind": "shot",
        "shot": "02-gnoweb-escrow.png",
        "step": "02 / DOSSIER ROUTE",
        "heading": "On-Chain SHA-256 Deliverable Proofs & Audit Trail",
        "caption": "Route :escrow/1 shows milestones, cryptographic artifact hashes, txlink actions, and immutable events.",
        "narration": (
            "Drilling into Escrow number one on the escrow slash one route reveals three funded tranches totaling four GNOT. "
            "Milestone zero was delivered with a release link and a sixty-four-character SHA-256 artifact digest, then released by the buyer for one point two GNOT. "
            "Milestone one is already submitted and ready for buyer release via one-click gnoweb txlink buttons, backed by an immutable block-stamped audit log."
        ),
    },
    {
        "id": "04_cockpit_light",
        "kind": "shot",
        "shot": "03-cockpit-light.png",
        "step": "03 / WEB COCKPIT",
        "heading": "Zero-Backend Companion Cockpit Querying onyx-1 RPC",
        "caption": "Reads Render('api/state.json') and cross-checks bank/balances independently in the browser.",
        "narration": (
            "OathVault also ships a static companion web cockpit hosted on GitHub Pages with no backend proxy or cached mocks. "
            "It queries onyx-1 JSON-RPC directly for both the realm's state JSON endpoint and the chain's raw bank balance module, verifying that vault funds match realm liabilities in real time. "
            "Users can filter escrows, inspect every SHA-256 deliverable proof, or connect Adena Wallet to release tranches directly."
        ),
    },
    {
        "id": "05_cockpit_dark_split",
        "kind": "shot",
        "shot": "04-cockpit-dark-resolved.png",
        "step": "04 / ZERO-DUST SPLIT",
        "heading": "Odd-ugnot Dispute Settlement & Dark Mode",
        "caption": "Escrow #2 settled 3,000,001 ugnot at 7000 bps: 2.100000 GNOT contractor + 0.900001 GNOT buyer (0 dust).",
        "narration": (
            "Switching to dark mode and inspecting Escrow number two demonstrates our reusable oathmath package in action. "
            "This contract was intentionally funded with an odd amount: three million and one micro-GNOT. "
            "When the buyer raised a dispute, the neutral arbiter executed ResolveDispute at seven thousand basis points. "
            "Using 128-bit math slash bits arithmetic, two point one GNOT went to the contractor and zero point nine zero zero zero zero one GNOT refunded to the buyer, conserving every single micro-GNOT with zero stranded dust."
        ),
    },
    {
        "id": "06_arbiter_docket",
        "kind": "shot",
        "shot": "05-arbiter-docket.png",
        "step": "05 / ARBITER DOCKET",
        "heading": "Dedicated Arbiter Docket & Block-Height Timeout Refunds",
        "caption": "Escrow #3 is live on :arbiter with one-click split links; Escrow #5 proved live timeout refunds at block #1623748.",
        "narration": (
            "The Arbiter Docket surfaces every frozen dispute in one view. "
            "Escrow number three is currently frozen live on onyx-1 so judges can inspect the dispute reason and pre-filled ruling txlinks. "
            "And when no dispute is active, Escrow number five proved our block-height timeout safeguard live on-chain by refunding one full GNOT to the buyer once its ten-block deadline passed."
        ),
    },
    {
        "id": "07_builder_sim",
        "kind": "shot",
        "shot": "06-builder-simulator.png",
        "step": "06 / CREATE & VERIFY",
        "heading": "Interactive Escrow Builder, gnokey CLI & Split Simulator",
        "caption": "Build 1-to-6 tranche contracts for Adena Wallet, gnoweb txlink, or gnokey CLI in seconds.",
        "narration": (
            "Finally, the Create Escrow and Split Simulator workspace lets any builder assemble up to six milestone tranches, verify exact OriginSend funding, and execute via Adena Wallet, a pre-filled gnoweb txlink, or a copy-ready gnokey command. "
            "All source code, unit tests, threat model, and live onyx-1 transaction proofs are open source under MIT. Thank you for reviewing OathVault."
        ),
    },
]


async def synth_audio(text, out_mp3):
    comm = edge_tts.Communicate(text, VOICE, rate="+4%")
    await comm.save(out_mp3)


def probe_duration(mp3_path):
    res = subprocess.run(
        [FFMPEG, "-i", mp3_path],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    for line in res.stderr.splitlines():
        if "Duration:" in line:
            t = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = t.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 10.0


async def main():
    make_cover_banner()
    seg_files = []
    total_dur = 0.0

    for item in SLIDES:
        img_path = os.path.join(TMP_DIR, f"{item['id']}.png")
        mp3_path = os.path.join(TMP_DIR, f"{item['id']}.mp3")
        mp4_path = os.path.join(TMP_DIR, f"{item['id']}.mp4")

        if item["kind"] == "title":
            make_title_card(img_path, item["badge"], item["title"], item["subtitle"], item["bullets"])
        else:
            make_slide(
                img_path,
                os.path.join(SHOTS, item["shot"]),
                item["step"],
                item["heading"],
                item["caption"],
            )

        await synth_audio(item["narration"], mp3_path)
        dur = probe_duration(mp3_path) + 0.55
        total_dur += dur
        print(f"[SEG] {item['id']} ({dur:.2f}s)")

        subprocess.run(
            [
                FFMPEG,
                "-y",
                "-loop",
                "1",
                "-i",
                img_path,
                "-i",
                mp3_path,
                "-c:v",
                "libx264",
                "-tune",
                "stillimage",
                "-pix_fmt",
                "yuv420p",
                "-r",
                "30",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-t",
                f"{dur:.2f}",
                "-shortest",
                mp4_path,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        seg_files.append(mp4_path)

    concat_txt = os.path.join(TMP_DIR, "concat.txt")
    with open(concat_txt, "w", encoding="utf-8") as f:
        for sf in seg_files:
            f.write(f"file '{sf.replace(chr(92), '/')}'\n")

    final_mp4 = os.path.join(OUT_DIR, "oathvault-gnome-tavern-demo.mp4")
    subprocess.run(
        [
            FFMPEG,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            concat_txt,
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            final_mp4,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    size_mb = os.path.getsize(final_mp4) / (1024 * 1024)
    print(f"[DONE] {final_mp4} | {total_dur:.1f}s | {size_mb:.2f} MB")


if __name__ == "__main__":
    asyncio.run(main())
