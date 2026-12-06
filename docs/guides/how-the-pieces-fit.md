# How the pieces fit

**Prototype. Synthetic data only. Not for clinical use.** Wording is `draft-unreviewed`.

Four steps. Each uses one place. Nothing here gives clinical advice.

```
  WRITE            SHARE              USE                 UNDERSTAND
  Studio    -->    Shared library -->  EMR Enhancer  -->   CCIS results
  (build the       (reviewed and       (record a case      (see what the record
   question         published)          with a pathway)     holds and lacks)
   sets)
```

**Write (Studio).** A clinical informatics person writes question sets, puts them in a pathway and adds record checks. They try the checks on made-up records and download one file. Nothing leaves the page until they download it.

**Share (shared library).** A reviewer who did not write the files reads them and approves. Once published, a file is never changed; a fix is a new version. The library is where other apps find approved work.

**Use (EMR Enhancer).** A clinician opens a case and applies a pathway, so the form asks for what that situation needs. A blank is never read as normal. The EMR can hand over a case snapshot with no name or ID.

**Understand (CCIS results).** The snapshot is read against the pathway. Each line says what the record holds, what is missing ("Needs data") and what could not be said. It never gives a verdict or advice.

Start with a task guide: [guides index](README.md).
