"""Unit and API tests for Phase 6 PDF structural forensics."""

from __future__ import annotations

import io
from pathlib import Path

import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import create_app


def _make_png_bytes(color: tuple[int, int, int], label: str) -> bytes:
    img = Image.new("RGB", (120, 120), color=color)
    draw = ImageDraw.Draw(img)
    draw.text((15, 50), label, fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_pdf(
    *,
    pages: int = 1,
    text: str = "DocuProof Certificate",
    fontname: str = "helv",
    title: str = "Certificate",
    author: str = "ZeroBytes",
    image_bytes: bytes | None = None,
) -> bytes:
    doc = pymupdf.open()
    try:
        doc.set_metadata({"title": title, "author": author})
        for idx in range(pages):
            page = doc.new_page(width=595, height=842)
            page.insert_text((72, 100), f"{text} (p{idx + 1})", fontname=fontname, fontsize=13)
            if image_bytes is not None and idx == 0:
                page.insert_image(pymupdf.Rect(72, 150, 192, 270), stream=image_bytes)
        return doc.tobytes()
    finally:
        doc.close()


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.setenv("SQLITE_DB_PATH", str(tmp_path / "data" / "phase6.db"))
    monkeypatch.setenv("UPLOAD_STORAGE_DIR", str(tmp_path / "uploads"))
    return TestClient(create_app())


def _upload_pdf(client: TestClient, name: str, data: bytes) -> str:
    resp = client.post(
        "/api/v1/documents/upload",
        files={"file": (name, data, "application/pdf")},
    )
    assert resp.status_code == 201
    return resp.json()["document_id"]


def test_identical_pdfs(client: TestClient) -> None:
    pdf_bytes = _make_pdf()
    id1 = _upload_pdf(client, "orig.pdf", pdf_bytes)
    id2 = _upload_pdf(client, "copy.pdf", pdf_bytes)

    body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()
    assert body["overall_status"] == "structurally_identical"
    assert body["findings"] == []


def test_metadata_only_modification(client: TestClient) -> None:
    pdf1 = _make_pdf(title="Official Cert", author="Registrar")
    pdf2 = _make_pdf(title="Official Cert", author="External Editor")
    id1 = _upload_pdf(client, "m1.pdf", pdf1)
    id2 = _upload_pdf(client, "m2.pdf", pdf2)

    body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()
    assert body["overall_status"] == "structural_differences_detected"
    assert any(f["category"] == "metadata_change" for f in body["findings"])


def test_changed_font(client: TestClient) -> None:
    pdf1 = _make_pdf(fontname="helv")
    pdf2 = _make_pdf(fontname="tiro")
    id1 = _upload_pdf(client, "f1.pdf", pdf1)
    id2 = _upload_pdf(client, "f2.pdf", pdf2)

    body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()
    assert any(f["category"] == "font_change" for f in body["findings"])


def test_added_and_replaced_embedded_image(client: TestClient) -> None:
    img_a = _make_png_bytes((220, 240, 255), "SEAL_A")
    img_b = _make_png_bytes((255, 220, 220), "SEAL_B")

    pdf_no_img = _make_pdf(image_bytes=None)
    pdf_img_a = _make_pdf(image_bytes=img_a)
    pdf_img_b = _make_pdf(image_bytes=img_b)

    id_none = _upload_pdf(client, "no_img.pdf", pdf_no_img)
    id_a = _upload_pdf(client, "img_a.pdf", pdf_img_a)
    id_b = _upload_pdf(client, "img_b.pdf", pdf_img_b)

    added_body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id_none, "suspected_document_id": id_a},
    ).json()
    assert any(f["category"] == "embedded_image_change" for f in added_body["findings"])

    replaced_body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id_a, "suspected_document_id": id_b},
    ).json()
    assert any(f["category"] == "embedded_image_change" for f in replaced_body["findings"])


def test_changed_page_content_stream_and_added_removed_pages(client: TestClient) -> None:
    pdf_1p_a = _make_pdf(pages=1, text="Aarav Sharma")
    pdf_1p_b = _make_pdf(pages=1, text="Vikram Patel")
    pdf_2p = _make_pdf(pages=2, text="Aarav Sharma")

    id_1a = _upload_pdf(client, "1a.pdf", pdf_1p_a)
    id_1b = _upload_pdf(client, "1b.pdf", pdf_1p_b)
    id_2p = _upload_pdf(client, "2p.pdf", pdf_2p)

    stream_body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id_1a, "suspected_document_id": id_1b},
    ).json()
    assert any(f["category"] == "pdf_object_change" and f["page"] == 1 for f in stream_body["findings"])

    added_page_body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id_1a, "suspected_document_id": id_2p},
    ).json()
    assert any(
        f["category"] == "page_structure_change"
        and f["original_value"] == "1"
        and f["modified_value"] == "2"
        for f in added_page_body["findings"]
    )

    removed_page_body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id_2p, "suspected_document_id": id_1a},
    ).json()
    assert any(
        f["category"] == "page_structure_change"
        and f["original_value"] == "2"
        and f["modified_value"] == "1"
        for f in removed_page_body["findings"]
    )


def test_incremental_update_detection_and_recovery(client: TestClient, tmp_path: Path) -> None:
    base_pdf = _make_pdf(text="Original Revision")
    inc_path = tmp_path / "inc.pdf"
    inc_path.write_bytes(base_pdf)

    doc = pymupdf.open(inc_path)
    try:
        doc[0].insert_text((72, 160), "Appended Incremental Edit", fontsize=12)
        doc.saveIncr()
    finally:
        doc.close()

    inc_bytes = inc_path.read_bytes()
    id_orig = _upload_pdf(client, "base.pdf", base_pdf)
    id_inc = _upload_pdf(client, "inc.pdf", inc_bytes)

    single = client.get(f"/api/v1/documents/{id_inc}/pdf-forensics").json()
    assert single["has_incremental_updates"] is True
    assert single["revision_count"] >= 2
    assert single["recovered_earlier_revisions"] >= 1

    cmp_body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id_orig, "suspected_document_id": id_inc},
    ).json()
    assert any(f["category"] == "incremental_update" for f in cmp_body["findings"])


def test_harmless_reserialization_distinguished(client: TestClient) -> None:
    pdf1 = _make_pdf(text="Immutable Content")
    # Add an unreferenced indirect object without changing pages, metadata, fonts, images, or content
    doc = pymupdf.open(stream=pdf1, filetype="pdf")
    try:
        new_xref = doc.get_new_xref()
        doc.update_object(new_xref, "<< /Note (HarmlessReserialization) >>")
        pdf2 = doc.tobytes()
    finally:
        doc.close()

    id1 = _upload_pdf(client, "s1.pdf", pdf1)
    id2 = _upload_pdf(client, "s2.pdf", pdf2)

    body = client.post(
        "/api/v1/documents/pdf-forensics/compare",
        json={"original_document_id": id1, "suspected_document_id": id2},
    ).json()
    assert body["overall_status"] == "harmless_reserialization"
    assert body["findings"][0]["severity"] == "info"
