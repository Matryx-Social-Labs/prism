# ops

## The production manifests

`ops/prod.api.env.manifest` and `ops/prod.worker.env.manifest` are the repo's record
of what each production service (the Railway API and the Railway worker) runs.

Format, one variable per line:

    # comments are allowed
    PRISM_SOME_FLAG=true
    SOME_API_KEY=SECRET

- `NAME=value`, the value copied verbatim (quotes, spaces and `=` included).
- The value of every secret (keys, tokens, passwords, any URL carrying a credential)
  is replaced by the literal word `SECRET`.
- Everything else is exactly what the service runs.
- A blank value is written as `NAME=` exactly, because a blank is not the same as unset.

**Who writes them.** The founder exports them from Railway. An agent never runs
`railway variables`: it prints the secrets, even redirected. Until the first export
(FA-11) the files are not here, and nothing in the repo invents their values.

**Keeping them true.** Whoever changes a variable in Railway changes its line in the
manifest in the same pull request, or straight after if the change was made in the
Railway dashboard first. A manifest that disagrees with Railway is a bug.

## What reads them

- `docs/FLAGS.md`: every flag with its default and its value in each service.
- `make env-prodlike`: writes a local `.env` that runs production's pipeline settings
  (the non-secret `PRISM_*` lines of the worker manifest over your `.env`; the first old file
  is kept as `.env.bak` and an existing `.env.bak` is never overwritten). It refuses, leaving `.env` alone,
  when the manifest is missing or sets no `PRISM_` setting.
