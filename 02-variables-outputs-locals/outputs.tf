output "name_prefix" {
  description = "Prefix used for every generated name."
  value       = local.name_prefix
}

output "config_file" {
  value = local_file.config.filename
}

output "app_url" {
  value = "http://localhost:${var.ports["app"]}"
}

# An output that exposes a sensitive value must be marked sensitive too,
# or Terraform refuses to plan.
output "db_password" {
  value     = var.db_password
  sensitive = true
}
