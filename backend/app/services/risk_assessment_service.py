"""Explainable, configurable risk assessment with anomaly deduplication."""

from __future__ import annotations

from collections import defaultdict
from typing import Optional

from app.schemas.forensic_report import (
    RiskAssessment,
    RiskClassification,
    RiskFactorContribution,
    UnifiedFinding,
)

DEFAULT_RISK_WEIGHTS: dict[str, float] = {
    "file_integrity": 5.0,
    "harmless_noise": 2.0,
    "pdf_metadata": 8.0,
    "whitespace_or_punctuation": 8.0,
    "formatting_change": 14.0,
    "pdf_font": 16.0,
    "pdf_structure": 15.0,
    "incremental_update": 18.0,
    "text_change": 18.0,
    "visual_tampering": 22.0,
    "image_splicing": 20.0,
    "copy_move": 25.0,
    "certificate_field_change": 32.0,
    "code_change": 35.0,
}

CATEGORY_MAX_CAPS: dict[str, float] = {
    "file_integrity": 5.0,
    "harmless_noise": 4.0,
    "pdf_metadata": 12.0,
    "whitespace_or_punctuation": 15.0,
    "formatting_change": 24.0,
    "pdf_font": 25.0,
    "pdf_structure": 25.0,
    "incremental_update": 25.0,
    "text_change": 30.0,
    "visual_tampering": 35.0,
    "image_splicing": 30.0,
    "copy_move": 35.0,
    "certificate_field_change": 50.0,
    "code_change": 50.0,
}


def classify_risk(score: int) -> RiskClassification:
    """Map numeric 0–100 risk score to a classification tier."""
    if score >= 75:
        return RiskClassification.CRITICAL
    if score >= 50:
        return RiskClassification.HIGH
    if score >= 25:
        return RiskClassification.MEDIUM
    return RiskClassification.LOW


def assess_risk(
    findings: list[UnifiedFinding],
    *,
    custom_weights: Optional[dict[str, float]] = None,
    limitations: Optional[list[str]] = None,
) -> RiskAssessment:
    """Compute an explainable, deduplicated 0–100 risk score from unified findings."""
    weights = dict(DEFAULT_RISK_WEIGHTS)
    if custom_weights:
        weights.update(custom_weights)

    if not findings:
        base_msg = "No forensic anomalies or differences were detected across executed modules."
        if limitations:
            base_msg += " Note: some checks had limitations (see limitations list)."
        return RiskAssessment(
            risk_score=0,
            risk_classification=RiskClassification.LOW,
            explanation=base_msg,
            contributions=[],
            deduplicated_finding_groups=0,
        )

    grouped_by_category: dict[str, list[UnifiedFinding]] = defaultdict(list)
    for finding in findings:
        grouped_by_category[finding.category].append(finding)

    contributions: list[RiskFactorContribution] = []
    total_score = 0.0
    total_unique_groups = 0

    for category, cat_findings in grouped_by_category.items():
        base_weight = float(weights.get(category, 10.0))
        unique_keys = {
            f.dedup_key or f"{category}:{f.page}:{f.description[:40]}"
            for f in cat_findings
        }
        unique_count = len(unique_keys)
        total_unique_groups += unique_count

        raw_points = base_weight * (1.0 + 0.35 * max(0, unique_count - 1))
        cap = float(CATEGORY_MAX_CAPS.get(category, 35.0))
        applied_points = round(min(cap, raw_points), 2)
        total_score += applied_points

        contributions.append(
            RiskFactorContribution(
                category=category,
                finding_count=len(cat_findings),
                unique_group_count=unique_count,
                weight_applied=base_weight,
                points_contributed=applied_points,
                explanation=(
                    f"{len(cat_findings)} finding(s) deduplicated into {unique_count} unique group(s) "
                    f"at weight {base_weight:.1f} (contributed {applied_points:.1f} pts)."
                ),
            )
        )

    final_score = max(0, min(100, int(round(total_score))))
    classification = classify_risk(final_score)
    top_reasons = ", ".join(
        f"{c.category} (+{c.points_contributed:.0f})"
        for c in sorted(contributions, key=lambda item: item.points_contributed, reverse=True)[:4]
    )
    explanation = (
        f"Assigned {classification.value} risk ({final_score}/100) based on {total_unique_groups} "
        f"deduplicated anomaly group(s): {top_reasons}."
    )
    if limitations:
        explanation += " Unexecuted or limited checks are recorded as limitations and do not inflate risk."

    return RiskAssessment(
        risk_score=final_score,
        risk_classification=classification,
        explanation=explanation,
        contributions=contributions,
        deduplicated_finding_groups=total_unique_groups,
    )
