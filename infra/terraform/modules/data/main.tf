terraform {
  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.0"
    }
  }
}

resource "supabase_project" "this" {
  organization_id   = var.organization_id
  name              = var.project_name
  database_password = var.database_password
  region            = var.region
  instance_size     = var.instance_size

  lifecycle {
    # Changing the password must not silently destroy/recreate the project.
    ignore_changes = [database_password]
  }
}

resource "supabase_settings" "this" {
  project_ref = supabase_project.this.id

  network = jsonencode({
    restrictions = var.network_restrictions
  })

  api = jsonencode({
    db_schema            = "public,storage,graphql_public"
    db_extra_search_path = "public,extensions"
    max_rows             = 1000
  })

  # Two whole documents: picking between two objects would turn the booleans into strings.
  auth = var.smtp == null ? jsonencode(local.auth) : jsonencode(merge(local.auth, {
    smtp_host        = var.smtp.host
    smtp_port        = tostring(var.smtp.port)
    smtp_user        = var.smtp.user
    smtp_pass        = var.smtp.password
    smtp_admin_email = var.smtp.sender_email
    smtp_sender_name = "SQUAD"
    # An hour, for everyone together. Set through the API, it would stay at Supabase's own 2.
    rate_limit_email_sent = 30

    mailer_subjects_recovery              = "Your SQUAD password reset code"
    mailer_templates_recovery_content     = file("${local.templates}/recovery.html")
    mailer_subjects_email_change          = "Your SQUAD code to confirm this email"
    mailer_templates_email_change_content = file("${local.templates}/email_change.html")

    mailer_notifications_password_changed_enabled          = true
    mailer_subjects_password_changed_notification          = "Your SQUAD password was changed"
    mailer_templates_password_changed_notification_content = file("${local.templates}/password_changed.html")
    mailer_notifications_email_changed_enabled             = true
    mailer_subjects_email_changed_notification             = "Your SQUAD email was changed"
    mailer_templates_email_changed_notification_content    = file("${local.templates}/email_changed.html")
  }))
}

# The emails the app sends have the same settings, subjects and files as in
# supabase/config.toml, so change them together. Supabase's built-in sender reaches only the
# project's own team, so they need var.smtp.
locals {
  templates = "${path.module}/../../../../supabase/templates"

  auth = {
    site_url = var.site_url
    # The app asks for six digits, and sends an email change's code to the new address only.
    mailer_otp_length                  = 6
    mailer_secure_email_change_enabled = false
    # Supabase limits sign-ups and logins by address. This makes it count the person's, which the
    # app passes on, instead of our server's.
    security_sb_forwarded_for_enabled = true
  }
}

# Read back the generated keys and pooled connection string.
data "supabase_apikeys" "this" {
  project_ref = supabase_project.this.id
}

data "supabase_pooler" "this" {
  project_ref = supabase_project.this.id
}
