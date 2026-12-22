# StatPro API on Render: keeping data between restarts

## Why data disappears today

The API runs on Render's free plan with `--storage /tmp/statpro-data`. A free web service
has a temporary filesystem and goes to sleep after 15 idle minutes, so every restart,
redeploy or wake-up starts with empty storage. Worksheets, analysis runs and FMEA studies
are lost; the web app then re-seeds the demo data.

## Recommended fix: paid instance with a persistent disk

| Item | Value |
|---|---|
| Instance | Starter (512 MB), about $7 per month |
| Disk | 1 GB at /var/data, about $0.25 per GB per month |
| Storage flag | `--storage /var/data/statpro` |
| Build | `pip install -e ".[api,advanced]"` |

`render.yaml` in the repository root holds these settings. Apply them in one of two ways:

1. Dashboard: StatPro-api → Settings. Change the instance type to Starter, add a disk
   (mount path `/var/data`, 1 GB), then set the build and start commands above.
2. Blueprint: New → Blueprint, pick this repository, and let it match the existing
   `StatPro-api` service.

Notes:

- A service with a disk runs as one instance and has a short pause on each deploy,
  because the disk can be attached to only one instance at a time.
- Data written to `/tmp` before the switch is not carried over.
- Render's free Postgres expires after 30 days, and moving the file store to Postgres
  would need new storage code, so the disk is the smaller change.

## Separate fix that costs nothing: the advanced extra

Today the build installs only `.[api]`. Negative binomial regression, the Gage R&R REML
method and DMAIC Word reports import numpy, scipy, statsmodels or python-docx, so they
fail on the current server. Changing the build command to `.[api,advanced]` fixes this on
any plan; the build takes longer and the instance uses more memory.
