# Lab 12: an nginx config, guarded by every kind of check Terraform has.

locals {
  listen = "${var.port}${var.tls ? " ssl" : ""}"
}

resource "local_file" "nginx_conf" {
  filename = "${path.module}/out/${var.site_name}.conf"
  content = templatefile("${path.module}/site.conf.tftpl", {
    site_name = var.site_name
    listen    = local.listen
    upstreams = var.upstreams
  })

  lifecycle {
    # Layer 2: preconditions. Rules that involve MORE than one variable,
    # checked before this resource is planned.
    precondition {
      condition     = var.environment != "prod" || var.tls
      error_message = "prod requires tls = true."
    }

    # Layer 3: postconditions. Checks on the RESULT, after it is known.
    postcondition {
      condition     = strcontains(self.content, "server_name ${var.site_name};")
      error_message = "The rendered config does not contain the expected server_name."
    }
  }
}

# Layer 4: check blocks. They report problems as WARNINGS and never block an apply.
check "has_upstreams" {
  assert {
    condition     = length(var.upstreams) > 0
    error_message = "No upstreams: every request to this site will fail with 502."
  }
}

output "listen" {
  value = local.listen
}

output "config_file" {
  value = local_file.nginx_conf.filename
}
