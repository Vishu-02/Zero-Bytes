import { z } from "zod";

/**
 * Client-side mirrors of the validation rules in `docs/API_CONTRACT.md` §2.2.
 * The backend remains authoritative.
 */
export const issueCertificateSchema = z.object({
  recipient_name: z
    .string()
    .trim()
    .min(2, "Student name must be at least 2 characters.")
    .max(120, "Student name must be 120 characters or fewer."),
  student_id: z
    .string()
    .trim()
    .min(2, "Registration number must be at least 2 characters.")
    .max(64, "Registration number must be 64 characters or fewer.")
    .regex(
      /^[A-Za-z0-9_-]+$/,
      "Use only letters, numbers, hyphens, and underscores.",
    ),
  institution_name: z
    .string()
    .trim()
    .min(2, "Institution name must be at least 2 characters.")
    .max(150, "Institution name must be 150 characters or fewer."),
  program_name: z
    .string()
    .trim()
    .min(2, "Course or program must be at least 2 characters.")
    .max(150, "Course or program must be 150 characters or fewer."),
  degree_or_credential: z
    .string()
    .trim()
    .min(2, "Degree or credential must be at least 2 characters.")
    .max(120, "Degree or credential must be 120 characters or fewer."),
  grade_or_score: z
    .string()
    .trim()
    .min(1, "Grade or result is required.")
    .max(40, "Grade or result must be 40 characters or fewer."),
  issue_date: z
    .string()
    .min(1, "Issue date is required.")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD date format.")
    .refine((value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
      );
    }, "Enter a valid calendar date."),
  certificate_id: z
    .string()
    .trim()
    .max(64, "Certificate ID must be 64 characters or fewer.")
    .optional(),
});

export type IssueCertificateFormValues = z.infer<
  typeof issueCertificateSchema
>;
