# Integration test: `command = apply` with the REAL local provider.
# It writes a real file, checks it, and `terraform test` destroys it at the end.

run "writes_a_valid_config" {
  command = apply

  variables {
    site_name = "it.lab.test"
    upstreams = { app = 3000, admin = 8081 }
  }

  assert {
    condition     = fileexists(local_file.nginx_conf.filename)
    error_message = "The config file was not written."
  }

  assert {
    condition     = length(regexall("upstream ", local_file.nginx_conf.content)) == 2
    error_message = "Expected one upstream block per entry in var.upstreams."
  }
}
