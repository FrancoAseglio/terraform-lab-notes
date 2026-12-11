# Locals: named values computed inside the configuration.
# Use them to avoid repeating an expression. Unlike variables, they cannot be
# set from outside.
locals {
  name_prefix = "${var.app_name}-${var.environment}"

  common_labels = {
    app         = var.app_name
    environment = var.environment
    managed_by  = "terraform"
  }

  config = {
    name     = local.name_prefix
    replicas = var.replicas
    ports    = var.ports
    features = var.features
    labels   = local.common_labels
  }
}

# The app's settings, rendered as JSON. jsonencode() turns any value into JSON.
resource "local_file" "config" {
  filename = "${path.module}/out/${local.name_prefix}.json"
  content  = jsonencode(local.config)
}

# A sensitive file: its content is hidden in plan output (but NOT in state).
resource "local_sensitive_file" "db_password" {
  filename        = "${path.module}/out/${local.name_prefix}.password"
  content         = var.db_password
  file_permission = "0600"
}
