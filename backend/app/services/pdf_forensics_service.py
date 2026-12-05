"""Phase 6 PDF structural forensics service (metadata, fonts, embedded images, objects, incremental updates)."""

from __future__ import annotations

import hashlib
import re
from collections import Counter
from typing import Any, Optional

import pymupdf

from app.schemas.pdf_forensics import (
    PdfFindingCategory,
    PdfSingleInspection,
    PdfStructuralComparisonResponse,
    PdfStructuralFinding,
)
from app.schemas.visual_forensics import SeverityLevel

_EOF_PATTERN = re.compile(rb"%%EOF")
_METADATA_KEYS = (
    "title",
    "author",
    "subject",
    "keywords",
    "creator",
    "producer",
    "creationDate",
    "modDate",
    "format",
)


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _analyze_incremental_updates(raw_bytes: bytes) -> tuple[int, bool, int, list[str]]:
    """Detect appended PDF revisions via %%EOF markers and safely probe earlier revisions."""
    eof_matches = list(_EOF_PATTERN.finditer(raw_bytes))
    revision_count = max(1, len(eof_matches))
    has_incremental = revision_count > 1
    recovered = 0
    warnings: list[str] = []

    if has_incremental:
        for idx, match in enumerate(eof_matches[:-1], start=1):
            slice_bytes = raw_bytes[: match.end()]
            probe: Optional[pymupdf.Document] = None
            try:
                probe = pymupdf.open(stream=slice_bytes, filetype="pdf")
                if len(probe) >= 1:
                    recovered += 1
            except Exception:
                warnings.append(
                    f"Earlier revision {idx} (ending at byte {match.end()}) could not be standalone-parsed."
                )
            finally:
                if probe is not None:
                    probe.close()

    return revision_count, has_incremental, recovered, warnings


def inspect_pdf_structure(
    data: bytes,
    *,
    document_id: str,
    filename: str,
) -> PdfSingleInspection:
    """Inspect internal PDF metadata, fonts, embedded images, objects, pages, and incremental updates."""
    revision_count, has_incremental, recovered_revs, warnings = _analyze_incremental_updates(data)

    doc = pymupdf.open(stream=data, filetype="pdf")
    try:
        raw_meta = doc.metadata or {}
        cleaned_meta: dict[str, str] = {
            key: str(raw_meta[key])
            for key in _METADATA_KEYS
            if raw_meta.get(key) not in (None, "")
        }
        pdf_version = cleaned_meta.get("format")

        # Indirect objects inspection
        xref_len = doc.xref_length()
        obj_types: Counter[str] = Counter()
        indirect_count = max(0, xref_len - 1)
        for xref in range(1, xref_len):
            try:
                t_val = doc.xref_get_key(xref, "Type")
                if t_val[0] == "name" and t_val[1]:
                    obj_types[t_val[1]] += 1
                elif doc.xref_is_stream(xref):
                    obj_types["stream"] += 1
                else:
                    obj_types["dict_or_other"] += 1
            except Exception:
                obj_types["unreadable"] += 1

        all_fonts: list[dict[str, Any]] = []
        all_images: list[dict[str, Any]] = []
        pages_info: list[dict[str, Any]] = []

        for page_idx in range(len(doc)):
            page_num = page_idx + 1
            page = doc.load_page(page_idx)
            rect = page.rect

            # Page content streams
            content_xrefs = page.get_contents() or []
            stream_hashes: list[str] = []
            for cxref in content_xrefs:
                try:
                    stream_bytes = doc.xref_stream(cxref) or b""
                    stream_hashes.append(_sha256_bytes(stream_bytes))
                except Exception:
                    stream_hashes.append("unreadable")

            combined_content_hash = _sha256_bytes(page.read_contents() or b"")

            # Page fonts
            page_fonts: list[dict[str, Any]] = []
            for font_tuple in page.get_fonts(full=True):
                fxref = int(font_tuple[0])
                fext = str(font_tuple[1])
                ftype = str(font_tuple[2])
                basefont = str(font_tuple[3])
                fname = str(font_tuple[4])
                encoding = str(font_tuple[5])
                is_embedded = fxref > 0 and fext.lower() not in ("", "n/a")
                font_entry = {
                    "page": page_num,
                    "xref": fxref,
                    "name": fname,
                    "basefont": basefont,
                    "type": ftype,
                    "encoding": encoding,
                    "embedded": is_embedded,
                    "ext": fext,
                }
                page_fonts.append(font_entry)
                all_fonts.append(font_entry)

            # Page embedded images
            page_images: list[dict[str, Any]] = []
            for img_tuple in page.get_images(full=True):
                ixref = int(img_tuple[0])
                img_w = int(img_tuple[2])
                img_h = int(img_tuple[3])
                colorspace = str(img_tuple[5])
                img_name = str(img_tuple[7])
                img_hash = None
                try:
                    extracted = doc.extract_image(ixref)
                    if extracted and extracted.get("image"):
                        img_hash = _sha256_bytes(extracted["image"])
                except Exception:
                    img_hash = None

                rects = []
                try:
                    for r in page.get_image_rects(ixref):
                        rects.append([round(r.x0, 2), round(r.y0, 2), round(r.x1, 2), round(r.y1, 2)])
                except Exception:
                    rects = []

                img_entry = {
                    "page": page_num,
                    "xref": ixref,
                    "name": img_name,
                    "width": img_w,
                    "height": img_h,
                    "colorspace": colorspace,
                    "sha256": img_hash,
                    "rects": rects,
                }
                page_images.append(img_entry)
                all_images.append(img_entry)

            pages_info.append(
                {
                    "page": page_num,
                    "width": round(float(rect.width), 2),
                    "height": round(float(rect.height), 2),
                    "rotation": int(page.rotation),
                    "content_xrefs": [int(x) for x in content_xrefs],
                    "content_stream_hashes": stream_hashes,
                    "combined_content_sha256": combined_content_hash,
                    "font_count": len(page_fonts),
                    "image_count": len(page_images),
                }
            )

        return PdfSingleInspection(
            document_id=document_id,
            filename=filename,
            pdf_version=pdf_version,
            page_count=len(doc),
            metadata=cleaned_meta,
            revision_count=revision_count,
            has_incremental_updates=has_incremental,
            recovered_earlier_revisions=recovered_revs,
            indirect_object_count=indirect_count,
            object_type_counts=dict(sorted(obj_types.items())),
            fonts=all_fonts,
            embedded_images=all_images,
            pages=pages_info,
            warnings=warnings,
        )
    finally:
        doc.close()


def compare_pdf_structures(
    orig_bytes: bytes,
    susp_bytes: bytes,
    *,
    original_document_id: str,
    original_filename: str,
    suspected_document_id: str,
    suspected_filename: str,
) -> PdfStructuralComparisonResponse:
    """Compare internal structures of an original reference PDF and a suspected PDF."""
    orig = inspect_pdf_structure(
        orig_bytes,
        document_id=original_document_id,
        filename=original_filename,
    )
    susp = inspect_pdf_structure(
        susp_bytes,
        document_id=suspected_document_id,
        filename=suspected_filename,
    )

    findings: list[PdfStructuralFinding] = []
    warnings = list(dict.fromkeys(orig.warnings + susp.warnings))

    # 1. Incremental update check on suspected PDF
    if susp.has_incremental_updates:
        findings.append(
            PdfStructuralFinding(
                category=PdfFindingCategory.INCREMENTAL_UPDATE,
                original_value=f"{orig.revision_count} revision(s)",
                modified_value=f"{susp.revision_count} revision(s)",
                severity=SeverityLevel.MEDIUM,
                confidence=0.90,
                object_ref="trailer/%%EOF",
                evidence=(
                    f"Detected {susp.revision_count} %%EOF markers indicating appended incremental PDF update(s); "
                    f"recovered {susp.recovered_earlier_revisions} earlier revision(s)."
                ),
                limitations="Digital signatures or legitimate PDF annotations can also append incremental revisions.",
            )
        )

    # 2. Metadata comparison
    all_meta_keys = sorted(set(orig.metadata.keys()) | set(susp.metadata.keys()))
    for key in all_meta_keys:
        ov = orig.metadata.get(key)
        sv = susp.metadata.get(key)
        if ov != sv:
            findings.append(
                PdfStructuralFinding(
                    category=PdfFindingCategory.METADATA_CHANGE,
                    original_value=ov or "(missing)",
                    modified_value=sv or "(missing)",
                    severity=SeverityLevel.LOW if key in ("modDate", "creationDate", "producer") else SeverityLevel.MEDIUM,
                    confidence=0.95,
                    object_ref=f"/Info/{key}",
                    evidence=f"PDF metadata field '{key}' differs between original and suspected documents.",
                    limitations="Metadata changes alone do not prove forgery and may occur during legitimate re-export.",
                )
            )

    # 3. Page count and per-page structure comparison
    if orig.page_count != susp.page_count:
        findings.append(
            PdfStructuralFinding(
                category=PdfFindingCategory.PAGE_STRUCTURE_CHANGE,
                original_value=str(orig.page_count),
                modified_value=str(susp.page_count),
                severity=SeverityLevel.HIGH,
                confidence=1.0,
                object_ref="/Pages/Count",
                evidence=f"Page count changed from {orig.page_count} to {susp.page_count}.",
            )
        )

    shared_pages = min(orig.page_count, susp.page_count)
    for idx in range(shared_pages):
        op = orig.pages[idx]
        sp = susp.pages[idx]
        pnum = idx + 1

        if (op["width"], op["height"]) != (sp["width"], sp["height"]):
            findings.append(
                PdfStructuralFinding(
                    category=PdfFindingCategory.PAGE_STRUCTURE_CHANGE,
                    original_value=f"{op['width']}x{op['height']}",
                    modified_value=f"{sp['width']}x{sp['height']}",
                    page=pnum,
                    object_ref=f"page {pnum} /MediaBox",
                    severity=SeverityLevel.MEDIUM,
                    confidence=0.98,
                    evidence=f"Page {pnum} dimensions changed.",
                )
            )
        if op["rotation"] != sp["rotation"]:
            findings.append(
                PdfStructuralFinding(
                    category=PdfFindingCategory.PAGE_STRUCTURE_CHANGE,
                    original_value=str(op["rotation"]),
                    modified_value=str(sp["rotation"]),
                    page=pnum,
                    object_ref=f"page {pnum} /Rotate",
                    severity=SeverityLevel.LOW,
                    confidence=0.98,
                    evidence=f"Page {pnum} rotation changed.",
                )
            )
        if op["combined_content_sha256"] != sp["combined_content_sha256"]:
            findings.append(
                PdfStructuralFinding(
                    category=PdfFindingCategory.PDF_OBJECT_CHANGE,
                    original_value=op["combined_content_sha256"][:16],
                    modified_value=sp["combined_content_sha256"][:16],
                    page=pnum,
                    object_ref=f"page {pnum} /Contents {sp['content_xrefs']}",
                    severity=SeverityLevel.MEDIUM,
                    confidence=0.92,
                    evidence=f"Page {pnum} content stream bytes differ from original.",
                    limitations="Resaving a PDF with different stream compression can also change content stream bytes.",
                )
            )

        # 4. Page-level font comparison
        orig_fonts = {(f["basefont"], f["type"], f["embedded"]) for f in orig.fonts if f["page"] == pnum}
        susp_fonts = {(f["basefont"], f["type"], f["embedded"]) for f in susp.fonts if f["page"] == pnum}
        if orig_fonts != susp_fonts:
            findings.append(
                PdfStructuralFinding(
                    category=PdfFindingCategory.FONT_CHANGE,
                    original_value=str(sorted(orig_fonts)),
                    modified_value=str(sorted(susp_fonts)),
                    page=pnum,
                    object_ref=f"page {pnum} /Resources/Font",
                    severity=SeverityLevel.MEDIUM,
                    confidence=0.90,
                    evidence=f"Font resources on page {pnum} differ (added, removed, or substituted font).",
                )
            )

        # 5. Page-level embedded image comparison
        orig_imgs = [img for img in orig.embedded_images if img["page"] == pnum]
        susp_imgs = [img for img in susp.embedded_images if img["page"] == pnum]
        orig_hashes = {img["sha256"] for img in orig_imgs if img.get("sha256")}
        susp_hashes = {img["sha256"] for img in susp_imgs if img.get("sha256")}

        if len(orig_imgs) != len(susp_imgs) or orig_hashes != susp_hashes:
            findings.append(
                PdfStructuralFinding(
                    category=PdfFindingCategory.EMBEDDED_IMAGE_CHANGE,
                    original_value=f"count={len(orig_imgs)}, hashes={sorted(h[:12] for h in orig_hashes)}",
                    modified_value=f"count={len(susp_imgs)}, hashes={sorted(h[:12] for h in susp_hashes)}",
                    page=pnum,
                    object_ref=f"page {pnum} /Resources/XObject",
                    severity=SeverityLevel.HIGH,
                    confidence=0.95,
                    evidence=f"Embedded image objects on page {pnum} were added, removed, or replaced.",
                )
            )

    # 6. Indirect object count / type distribution (low-severity structural note)
    has_non_object_findings = len(findings) > 0
    if orig.indirect_object_count != susp.indirect_object_count or orig.object_type_counts != susp.object_type_counts:
        findings.append(
            PdfStructuralFinding(
                category=PdfFindingCategory.PDF_OBJECT_CHANGE,
                original_value=f"objects={orig.indirect_object_count}",
                modified_value=f"objects={susp.indirect_object_count}",
                severity=SeverityLevel.INFO if not has_non_object_findings else SeverityLevel.LOW,
                confidence=0.80,
                object_ref="xref_table",
                evidence="Internal PDF indirect object count or type distribution differs.",
                limitations="Legitimate PDF re-serialization or garbage collection changes object counts.",
            )
        )

    if not findings:
        overall_status = "structurally_identical"
    elif not has_non_object_findings:
        overall_status = "harmless_reserialization"
    else:
        overall_status = "structural_differences_detected"

    return PdfStructuralComparisonResponse(
        original_document_id=original_document_id,
        suspected_document_id=suspected_document_id,
        overall_status=overall_status,  # type: ignore[arg-type]
        findings=findings,
        original_summary=orig,
        suspected_summary=susp,
        warnings=warnings,
    )
