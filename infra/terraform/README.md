# Terraform — squad-app infrastructure

Provisions per-environment Supabase + Vercel projects and repo-global GitHub
config. Schema is NOT here (it lives in `migrations/`).

## Apply order (updated for Plan 4)

1. `envs/repo` — branch protection, required checks, environments (once)
2. `envs/dev`, `envs/staging`, `envs/prod` — Supabase + Vercel per-environment
3. **`envs/deploy-secrets`** (reads staging/prod workspace outputs; needs `TFE_TOKEN`)

## Credentials

Set `VERCEL_API_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `TF_VAR_vercel_api_token`,
`TF_VAR_github_token`, `TF_VAR_supabase_db_password` (see this repo's onboarding).

## Email

Password reset and email change send a code by email. Supabase's built-in sender only reaches
the project's own team, so each environment needs an email service that speaks SMTP, and a
sender address on a domain that service has verified. Export it before `apply`; without it
everything else still applies:

```bash
export TF_VAR_smtp='{"host":"smtp.example.com","port":587,"user":"...","password":"...","sender_email":"no-reply@example.com"}'
```

With Resend the host is `smtp.resend.com`, the user is `resend` and the password is an API key.
Everyone together gets at most 30 emails an hour; raise `rate_limit_email_sent` in
`modules/data` before a launch.

It also sends the texts in `supabase/templates/`. Whether new accounts must confirm their
email is a separate setting, which this does not touch.

## Keys, and limits per person

Supabase limits sign-ups, logins and codes by address. The app passes on the person's address, and
Supabase takes it only with a secret key of the new kind. A project from before those keys needs
them made once: Settings > API Keys > "Create new API keys". After that `apply` puts the new keys
in Vercel (the variables keep their old names) and turns on Authentication > Rate Limits >
"Enable IP address forwarding". By hand, it is those same three steps. Then redeploy.

Until then everyone shares one allowance, such as 30 sign-ups in five minutes.

## State

Remote state on HCP Terraform (workspaces `squad-app-{repo,dev,staging,prod,deploy-secrets}`,
Local execution mode). Alternative: an S3-compatible (R2) backend.

## Before first apply — fill these placeholders

The committed configs intentionally carry placeholders for account-specific values. Fill them before applying:

- `SQUAD_APP` — your HCP Terraform org name, in every `envs/*/backend.tf` (`repo`, `dev`, `staging`, `prod`, `deploy-secrets`) **and** in `envs/deploy-secrets/terraform.tfvars`.
- `REPLACE_WITH_ORG_SLUG` — your Supabase organization slug, in every `envs/{dev,staging,prod}/terraform.tfvars`.
- `REPLACE_WITH_VERCEL_ORG_ID` — your Vercel org/team id (`vercel teams ls`), in `envs/deploy-secrets/terraform.tfvars`.
- Staging + prod domains — `envs/staging/terraform.tfvars` (`app_site_url`) and `envs/prod/terraform.tfvars` (`app_site_url` / `app_domain`); replace the `.example` values with your real URLs.

Secrets are supplied via environment (never committed): `TF_VAR_vercel_api_token`, `TF_VAR_github_token`, `TF_VAR_supabase_db_password`, and `SUPABASE_ACCESS_TOKEN`.

## Apply procedure

Credentials must be exported (see Credentials above).

> **Important:** Authenticate to HCP Terraform before `init` — run `terraform login` (writes `~/.terraform.d/credentials.tfrc.json`) or set `TF_TOKEN_app_terraform_io=<token>`. State lives on the HCP cloud backend, so `init` needs this.

Apply in this order:

```bash
# 1) Repo-global GitHub config (once)
terraform -chdir=infra/terraform/envs/repo init
terraform -chdir=infra/terraform/envs/repo apply

# 2) dev, then staging, then prod
for env in dev staging prod; do
  terraform -chdir=infra/terraform/envs/$env init
  terraform -chdir=infra/terraform/envs/$env apply
done

# 3) deploy-secrets (last — reads staging/prod workspace outputs; needs TFE_TOKEN
#    plus TF_VAR_github_token and TF_VAR_vercel_api_token exported)
terraform -chdir=infra/terraform/envs/deploy-secrets init
terraform -chdir=infra/terraform/envs/deploy-secrets apply
```

To read an output (e.g. for Plan 4 wiring):

```bash
terraform -chdir=infra/terraform/envs/dev output -raw database_url
```
