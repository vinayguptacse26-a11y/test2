Repository: underwriting documents (private)

This repository currently contains an "Underwriting_Document/" folder with sensitive personal documents (Aadhaar, PAN, payslips, bank statements, medical reports, etc.). These files are intentionally excluded from version control to protect personal data.

What I added
- .gitignore: ignores the Underwriting_Document/ folder and common OS/IDE artifacts
- README.md: this file explaining why documents are excluded

If you need to add documents under version control, consider one of the following safer approaches:

- Use Git LFS for large binary documents and add only required, non-sensitive records.
- Store sensitive documents in a secure artifact store (S3, Azure Blob, Google Cloud Storage) with proper access controls and reference them in the repo.
- If these are test fixtures, include small anonymized sample files instead of real PII.

How to add documents intentionally
- To add the entire folder temporarily (NOT recommended): remove "Underwriting_Document/" from .gitignore then git add and commit the files.
- To add a specific file safely: move it to a sanitized location and add only that file. Prefer Git LFS or external storage.

Branch strategy
- I created and pushed a new branch named "v4" containing only repository configuration (README.md and .gitignore). Create a pull request to merge these defaults into the main branch.

Contact
- If you intended these documents to be part of the repository, reply with explicit instructions and confirm you have rights to publish them. I will then assist with an appropriate safe onboarding approach.