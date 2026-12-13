# Lab 06: expressions and functions.
# Most of this lab happens in `terraform console`. The locals below are the
# worked examples; the two files at the end use templates.

locals {
  # --- for expressions: list in, list out (with an optional filter) --------
  active_users = [for u in var.users : u if u.active]
  active_names = [for u in local.active_users : u.name]
  shout_names  = [for u in var.users : upper(u.name)]

  # --- for expressions: list in, map out ----------------------------------
  email_by_name = { for u in var.users : u.name => u.email if u.email != null }

  # Grouping: the `...` collects every value that shares a key into a list.
  names_by_role = { for u in var.users : u.role => u.name... }

  # --- splat: the same attribute from every element -----------------------
  all_names = var.users[*].name

  # --- conditionals --------------------------------------------------------
  is_prod  = var.environment == "prod"
  replicas = local.is_prod ? 3 : 1
  log_mode = local.is_prod ? "warn" : "debug"

  # --- functions that tolerate missing data ------------------------------
  # lookup(map, key, default) and try(expr, fallback)
  carla_email   = lookup(local.email_by_name, "carla", "no-email@example.com")
  first_admin   = try(local.names_by_role["admin"][0], "nobody")
  first_auditor = try(local.names_by_role["auditor"][0], "nobody")

  # --- network math: the same on every cloud -----------------------------
  subnets = { for i, name in ["public", "private", "data"] : name => cidrsubnet(var.vpc_cidr, 8, i) }
}

# A page rendered from a template with a loop and a conditional in it.
resource "local_file" "team_page" {
  filename = "${path.module}/out/team.html"
  content = templatefile("${path.module}/templates/team.html.tftpl", {
    environment = var.environment
    users       = var.users
  })
}

# An nginx config with one block per upstream.
resource "local_file" "nginx_conf" {
  filename = "${path.module}/out/nginx.conf"
  content = templatefile("${path.module}/templates/nginx.conf.tftpl", {
    upstreams = var.upstreams
    log_mode  = local.log_mode
  })
}

output "active_names" {
  value = local.active_names
}

output "names_by_role" {
  value = local.names_by_role
}

output "subnets" {
  value = local.subnets
}
