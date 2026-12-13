# Lab 05: meta-arguments. They work on ANY resource type, whatever the provider.

# --- count: N copies, identified by position (0, 1, 2...) -------------------
resource "local_file" "by_index" {
  count = length(var.servers)

  filename = "${path.module}/out/count-${count.index}.txt"
  content  = "${var.servers[count.index]}\n"
}

# --- for_each over a set: one copy per value, identified by that value ------
resource "local_file" "by_name" {
  for_each = toset(var.servers)

  filename = "${path.module}/out/each-${each.key}.txt"
  content  = "${each.value}\n"
}

# --- for_each over a map: each.key is the name, each.value the settings -----
resource "local_file" "site" {
  for_each = var.sites

  filename = "${path.module}/out/site-${each.key}.conf"
  content  = <<-EOT
    server_name ${each.key};
    listen      ${each.value.port}${each.value.tls ? " ssl" : ""};
  EOT
}

# --- depends_on: a dependency Terraform cannot see in the expressions -------
# terraform_data is built into Terraform (no provider). It is replaced
# whenever a value in `triggers_replace` changes: handy for demos and triggers.
resource "terraform_data" "db_migration" {
  triggers_replace = var.release
}

resource "local_file" "app_ready" {
  filename = "${path.module}/out/app-ready.txt"
  content  = "app may start\n"

  # Nothing in this resource references the migration, but the app must not
  # be marked ready before it has run.
  depends_on = [terraform_data.db_migration]
}

# --- lifecycle --------------------------------------------------------------

# create_before_destroy: on replacement, create the new object first.
resource "terraform_data" "release" {
  triggers_replace = var.release

  lifecycle {
    create_before_destroy = true
  }
}

# ignore_changes: Terraform sets content once and then leaves it alone.
resource "local_file" "banner" {
  filename = "${path.module}/out/banner.txt"
  content  = "Deployed release ${var.release}\n"

  lifecycle {
    ignore_changes = [content]
  }
}

# replace_triggered_by: replace this whenever another resource is replaced.
resource "local_file" "deploy_marker" {
  filename = "${path.module}/out/deploy-marker.txt"
  content  = "deployed\n"

  lifecycle {
    replace_triggered_by = [terraform_data.release]
  }
}

# --- outputs: how to refer to many instances ---------------------------------
output "count_files" {
  value = local_file.by_index[*].filename # splat: a list, in index order
}

output "each_files" {
  value = { for name, f in local_file.by_name : name => f.filename } # a map, by key
}
